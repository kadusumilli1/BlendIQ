"""Community Events: nearby events a local business could join, sponsor or partner with.

Claude finds and writes. Code decides: an event survives only if its quote is in a page
Tavily returned and its source_url is that page.
"""
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlparse

from backend.analyzer import normalize, quote_in
from backend.leads import MARKUP
from backend.llm import ask_json
from backend.models import AnalyzeRequest, CommunityEvent, EventList, EventsResponse
from backend.tavily_pipeline import THIN_CHARS, _cached, _tavily, is_blocked

MAX_EVENTS = 8
MIN_QUOTE_WORDS = 6     # a bare event title is not evidence of what the event is
MAX_PAGES = 5
DATE_WINDOW = 400       # a date must be printed this close to the quote, not anywhere on the page


def _domain(url: str) -> str:
    return urlparse(url).netloc.lower().removeprefix("www.")


def _search(query: str) -> tuple[dict, bool]:
    """One Tavily search, cached. time_range=month keeps results current."""
    kw = dict(query=query, search_depth="basic", max_results=10, time_range="month")
    return _cached("eventsearch", kw, lambda: _tavily().search(**kw))


def _pick_urls(raw_lists: list[dict]) -> list[str]:
    """Best ~5 event pages: first unique non-blocked URLs across both searches."""
    seen_url: set[str] = set()
    seen_host: set[str] = set()
    out: list[str] = []
    for raw in raw_lists:
        for r in raw.get("results", []):
            url = (r.get("url") or "").strip()
            if not url or url in seen_url or is_blocked(url):
                continue
            host = _domain(url)
            if host in seen_host:
                continue
            seen_url.add(url)
            seen_host.add(host)
            out.append(url)
            if len(out) >= MAX_PAGES:
                return out
    return out


def _extract(urls: list[str]) -> tuple[dict[str, str], bool]:
    """One batch extract. Returns ({url: markdown} for pages of 300+ chars, from_cache)."""
    if not urls:
        return {}, True
    raw, from_cache = _cached(
        "eventextract", sorted(urls),
        lambda: _tavily().extract(urls=urls, format="markdown"),
    )
    by_url = {r["url"]: r.get("raw_content") or "" for r in raw.get("results", [])}
    # Exact URL only (allowing a trailing-slash difference). Never borrow another
    # page's text from the same host: it would be stored under the wrong URL.
    by_norm = {u.rstrip("/"): t for u, t in by_url.items()}
    pages: dict[str, str] = {}
    for u in urls:
        text = by_url.get(u) or by_norm.get(u.rstrip("/"), "")
        if len(text) >= THIN_CHARS:
            pages[u] = text
    return pages, from_cache


def _date_near_quote(date: str, quote: str, text: str) -> bool:
    """True if the date is printed within DATE_WINDOW chars of the quote on the page."""
    page, q, d = normalize(text), normalize(quote), normalize(date)
    if not d:
        return False
    at = page.find(q)
    if at < 0:
        return False
    return d in page[max(0, at - DATE_WINDOW): at + len(q) + DATE_WINDOW]


def verify_events(drafts: list[CommunityEvent], pages: dict[str, str]) -> list[CommunityEvent]:
    """Keep an event only if source_url is an extracted page and its quote appears there.

    Reject quotes with link/image markdown. Clear a date that is not printed on that page.
    De-duplicate by name. Cap at MAX_EVENTS.
    """
    by_norm = {u.rstrip("/"): (u, t) for u, t in pages.items()}
    kept: list[CommunityEvent] = []
    seen_names: set[str] = set()
    for e in drafts:
        raw_url = (e.source_url or "").strip()
        hit = pages.get(raw_url) or by_norm.get(raw_url.rstrip("/"))
        if hit is None:
            continue
        if isinstance(hit, tuple):
            url, text = hit
        else:
            url, text = raw_url, hit
        quote = e.quote or ""
        if MARKUP.search(quote):
            continue
        if len(normalize(quote).split()) < MIN_QUOTE_WORDS or normalize(quote) == normalize(e.name):
            continue
        if not quote_in(quote, text):
            continue
        name_key = normalize(e.name)
        if not name_key or name_key in seen_names:
            continue
        date = e.date if e.date and _date_near_quote(e.date, quote, text) else ""
        kept.append(CommunityEvent(
            name=e.name.strip(),
            date=date,
            place=(e.place or "").strip(),
            why=(e.why or "").strip(),
            idea=(e.idea or "").strip(),
            quote=quote.strip(),
            source_url=url,
        ))
        seen_names.add(name_key)
        if len(kept) >= MAX_EVENTS:
            break
    return kept

def find_events(req: AnalyzeRequest) -> EventsResponse:
    """Search → extract → Claude EventList → verify. Summary like '6 events on 4 pages'."""
    q1 = f"{req.neighborhood} {req.place} community events this month"
    q2 = f"{req.place} farmers market festival {req.business_type} pop-up vendors"
    with ThreadPoolExecutor(max_workers=2) as pool:
        f1 = pool.submit(_search, q1)
        f2 = pool.submit(_search, q2)
        (raw1, c1), (raw2, c2) = f1.result(), f2.result()

    urls = _pick_urls([raw1, raw2])
    pages, c_ex = _extract(urls)
    all_cached = c1 and c2 and c_ex

    if not pages:
        return EventsResponse(
            request=req,
            events=[],
            pages_read=0,
            summary="0 events on 0 pages",
            source="cache" if all_cached else "live",
        )

    blocks = "\n\n".join(f"=== PAGE | {url} ===\n{text}" for url, text in pages.items())
    prompt = (
        f"A local {req.business_type} in {req.neighborhood}, {req.place} wants upcoming community "
        "events it could join, sponsor, run a pop-up at, or partner with.\n"
        "From the extracted pages below, list concrete upcoming events (festivals, markets, "
        "neighborhood nights, pop-up calls, charity runs, etc.). Skip generic directory "
        "homepages with no specific event.\n"
        "For each event return:\n"
        "- name: the event's real name\n"
        "- date: exactly as printed on that page (or empty)\n"
        "- place: venue or neighborhood as printed (or empty)\n"
        "- why: one short sentence on why it fits this business\n"
        "- idea: one concrete action (sponsor a booth, bring a pop-up cart, donate coffee, "
        "partner on a tasting, etc.)\n"
        "- quote: one sentence copied EXACTLY from that page, character for character "
        "(no markdown links or images)\n"
        "- source_url: the PAGE URL from the header of the page that quote came from\n"
        f"Return at most {MAX_EVENTS} events.\n\n{blocks}"
    )
    drafts = ask_json(prompt, EventList).events
    events = verify_events(drafts, pages)
    n_pages = len({e.source_url for e in events})
    return EventsResponse(
        request=req,
        events=events,
        pages_read=len(pages),
        summary=f"{len(events)} event{'s' if len(events) != 1 else ''} on {n_pages} page{'s' if n_pages != 1 else ''}",
        source="cache" if all_cached else "live",
    )
