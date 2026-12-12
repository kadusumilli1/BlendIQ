"""Person 4: Find Customers, competitor gaps.

Reads public reviews of the competitors we already found, pulls out what their
customers complained about, and drafts how the owner could answer each one.

Claude finds and writes. Code decides: a gap survives only if its quote is in
text Tavily returned for that competitor and its link points at that page.
"""
import json
import re
from urllib.parse import urlparse

from backend.analyzer import badges_for, normalize, quote_in
from backend.llm import ask_json
from backend.models import (
    AnalyzeRequest, Competitor, FindCustomersResponse, Gap, GapDraft, GapList, PitchList,
)
from backend.tavily_pipeline import THIN_CHARS, _cached, _tavily, read_sites

# Tavily can extract Tripadvisor pages. Yelp extract fails, but its search snippets carry review text.
REVIEW_DOMAINS = ["tripadvisor.com", "yelp.com"]
EXTRACTABLE = ("tripadvisor.com",)
LISTING_HINTS = ("/search", "find_desc", "/Restaurants-", "/Attractions-")
MIN_QUOTE_WORDS = 4
MAX_GAPS = 8


def _host(url: str) -> str:
    return urlparse(url).netloc.lower().removeprefix("www.").removeprefix("m.")


def names_match(name: str, title: str) -> bool:
    """The page title must contain the competitor's full name (normalized)."""
    n = normalize(name)
    return bool(n) and n in normalize(title)


def is_review_page(url: str) -> bool:
    host = _host(url)
    return any(host.endswith(d) for d in REVIEW_DOMAINS) and not any(h in url for h in LISTING_HINTS)


def collect_reviews(competitors: list[Competitor], city: str) -> tuple[dict[str, tuple[str, str]], bool]:
    """Returns ({url: (competitor name, text)}, all_from_cache).

    Text is the extracted page for Tripadvisor and the search snippet for Yelp.
    """
    texts: dict[str, tuple[str, str]] = {}
    to_extract: dict[str, str] = {}
    all_cached = True
    for c in competitors:
        kw = dict(query=f"{c.name} {city} reviews", include_domains=REVIEW_DOMAINS, max_results=5)
        raw, hit = _cached("reviewsearch", kw, lambda: _tavily().search(**kw))
        all_cached &= hit
        for r in raw.get("results", []):
            url = r["url"]
            if not (is_review_page(url) and names_match(c.name, r.get("title", ""))):
                continue
            if _host(url).endswith(EXTRACTABLE):
                to_extract.setdefault(c.name, url)        # first matching page per competitor
            elif r.get("content"):
                texts[url] = (c.name, r["content"])
    if to_extract:
        urls = sorted(to_extract.values())
        raw, hit = _cached("reviewextract", urls, lambda: _tavily().extract(urls=urls, format="markdown"))
        all_cached &= hit
        by_url = {r["url"]: r.get("raw_content") or "" for r in raw.get("results", [])}
        for name, url in to_extract.items():
            if len(by_url.get(url, "")) >= THIN_CHARS:
                texts[url] = (name, by_url[url])
    return texts, all_cached


def verify_gaps(drafts: list[GapDraft], texts: dict[str, tuple[str, str]]) -> list[Gap]:
    """Keep a gap only if its quote is in one competitor's fetched text and its link
    is that page or a link printed on that page. The competitor name comes from code."""
    kept, seen = [], set()
    for d in drafts:
        key = normalize(d.quote)
        if len(key.split()) < MIN_QUOTE_WORDS or key in seen:
            continue
        for url, (name, text) in texts.items():
            if not quote_in(d.quote, text):
                continue
            link = d.review_url if (d.review_url == url or d.review_url in text) else url
            if not is_review_page(link):
                link = url
            date = d.date if d.date and d.date in text else ""
            kept.append(Gap(competitor=name, want=d.want, quote=d.quote, review_url=link,
                            date=date, site=_host(link)))
            seen.add(key)
            break
    kept.sort(key=_year, reverse=True)   # newest first; undated last
    return kept[:MAX_GAPS]


def _year(g: Gap) -> int:
    m = re.search(r"(19|20)\d{2}", g.date)
    return int(m.group()) if m else 0


def find_gaps(req: AnalyzeRequest, texts: dict[str, tuple[str, str]]) -> list[Gap]:
    if not texts:
        return []
    blocks = "\n\n".join(f"=== COMPETITOR: {name} | {url} ===\n{text}" for url, (name, text) in texts.items())
    prompt = (
        f"These are public reviews of {req.business_type}s near {req.neighborhood}, {req.city}. "
        "List complaints or unmet wants that a different nearby shop could answer "
        "(e.g. parking, wait times, no seating, missing menu items, hours, price, noise). "
        "Skip praise and one-off rudeness. For each, copy the complaint EXACTLY as written, "
        "character for character. Set review_url to the link of that specific review if one "
        "is printed next to it, else the page URL from the header. Copy the date as printed "
        f"if one is shown near it, else leave it empty. At most {MAX_GAPS}.\n\n{blocks}"
    )
    return verify_gaps(ask_json(prompt, GapList).gaps, texts)


def add_pitches(gaps: list[Gap], owner_url: str, owner_text: str, req: AnalyzeRequest) -> list[Gap]:
    """One Claude call: how the owner answers each gap, using only facts from their own site."""
    if not gaps or not owner_text:
        return gaps
    v = req.voice
    prompt = (
        "For each numbered customer complaint about a competitor, write a 1-2 sentence line the "
        "owner could post or say to win that customer. Use ONLY facts found in the owner's site "
        "text below. The fact must directly solve the complaint (e.g. a parking complaint needs a "
        "parking fact; shipping beans does not fix parking). If no fact directly solves it, return "
        "an empty pitch for that index. Never claim anything the site doesn't say. Never name or "
        "insult the competitor. Name the fact you used.\n\n"
        f"Tone words: {', '.join(v.tone_words)}\nOwner's own sample: {v.sample}\n"
        f"Never say: {', '.join(v.never_say) or '(none)'}\n"
        f"Mention where natural: {', '.join(v.must_mention) or '(none)'}\n\n"
        f"Complaints:\n{json.dumps([{'index': i, 'want': g.want, 'quote': g.quote} for i, g in enumerate(gaps)], indent=2)}\n\n"
        f"=== OWNER SITE | {owner_url} ===\n{owner_text}"
    )
    for p in ask_json(prompt, PitchList).pitches:
        if 0 <= p.index < len(gaps) and p.pitch.strip():
            g = gaps[p.index]
            g.pitch, g.fact_used, g.badges = p.pitch, p.fact_used, badges_for(p.pitch, v)
    return gaps


def find_customers(req: AnalyzeRequest, competitors: list[Competitor]) -> FindCustomersResponse:
    texts, c1 = collect_reviews(competitors, req.city)
    gaps = find_gaps(req, texts)
    pages, _, c2 = read_sites(req.website, competitors)   # same call as /api/analyze, so usually cached
    gaps = add_pitches(gaps, req.website, pages.get(req.website, ""), req)
    with_reviews = len({name for name, _ in texts.values()})
    return FindCustomersResponse(
        request=req,
        competitors_checked=len(competitors),
        pages_read=len(texts),
        summary=(f"{with_reviews} of {len(competitors)} competitors had readable reviews, "
                 f"{len(gaps)} gap{'s' if len(gaps) != 1 else ''} verified"),
        gaps=gaps,
        source="cache" if (c1 and c2) else "live",
    )
