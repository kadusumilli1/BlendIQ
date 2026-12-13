"""Person 4: Find Customers, competitor gaps.

Reads public reviews of the competitors we already found, pulls out what their
customers complained about, and drafts how the owner could answer each one.

Claude finds and writes. Code decides: a gap survives only if its quote is in
text Tavily returned for that competitor and its link points at that page.
"""
import json
import re
from concurrent.futures import Future, ThreadPoolExecutor
from urllib.parse import urlparse

from backend.analyzer import badges_for, normalize, quote_in
from backend.llm import ask_json
from backend.models import (
    US_STATES, AnalyzeRequest, Competitor, FindCustomersResponse, Gap, GapDraft, GapList, PitchList,
)
from backend.tavily_pipeline import THIN_CHARS, _cached, _tavily, read_sites

# Tavily can extract Tripadvisor pages. Yelp extract fails, but its search snippets carry review text.
REVIEW_DOMAINS = ["tripadvisor.com", "yelp.com"]
EXTRACTABLE = ("tripadvisor.com",)
# Only a business's own review pages count; photos, FAQs, search and list pages do not.
REVIEW_PATHS = {
    "tripadvisor.com": re.compile(r"^/(ShowUserReviews|Restaurant_Review|Attraction_Review|Hotel_Review)-"),
    "yelp.com": re.compile(r"^/biz/[^/]+/?$"),
}
# Link or image markup inside a quote could carry words that are not in the review.
MARKUP = re.compile(r"!\[|\]\(|https?://|<[a-zA-Z/]")
LINK_END = set(")]>\"' \n\t")
MIN_QUOTE_WORDS = 4
MAX_GAPS = 8
MAX_PRAISE = 6
MAX_OWN = 6             # complaints and praise kept from the owner's own reviews
PER_COMPETITOR = 3      # gaps kept per competitor before the newest-first merge


def _host(url: str) -> str:
    return urlparse(url).netloc.lower().removeprefix("www.").removeprefix("m.")


def names_match(name: str, title: str) -> bool:
    """The page title must contain the competitor's full name (normalized)."""
    n = normalize(name)
    return bool(n) and n in normalize(title)


def is_review_page(url: str) -> bool:
    u = urlparse(url)
    host = _host(url)
    for domain, path in REVIEW_PATHS.items():
        if (host == domain or host.endswith("." + domain)) and u.scheme == "https":
            return bool(path.match(u.path))
    return False


def _squash(text: str) -> str:
    return re.sub(r"[^a-z0-9]", "", text.lower().replace("&", "and").replace("%27", ""))


def _listing(url: str) -> tuple[str, str]:
    """(business-and-city, city part) as the review URL spells them.
    Yelp: /biz/name-city-2. Tripadvisor: ...-Name_Words-City_State.html."""
    path = urlparse(url).path.rstrip("/")
    if path.startswith("/biz/"):
        slug = _squash(re.sub(r"-\d+$", "", path.removeprefix("/biz/")))
        return slug, slug
    parts = path.removesuffix(".html").split("-")
    return (_squash("".join(parts[-2:])), _squash(parts[-1])) if len(parts) > 1 else ("", "")


def in_city(url: str, city: str) -> bool:
    """The review page's URL places it in this city: a Yelp slug ends with it, a Tripadvisor
    path's location starts with it. Stops a same-name business elsewhere from being read."""
    c, (_, where) = _squash(city), _listing(url)
    return bool(c) and (where.endswith(c) if urlparse(url).path.startswith("/biz/") else where.startswith(c))


def is_own_listing(url: str, text: str, name: str, city: str, state: str) -> bool:
    """Strict match for the owner's own page: the URL spells exactly this name and city, and the
    result text does not put that city in another state (Yelp URLs carry no state)."""
    listing, _ = _listing(url)
    yelp = urlparse(url).path.startswith("/biz/")
    if listing != _squash(name) + _squash(city) + ("" if yelp else _squash(US_STATES[state])):
        return False
    if not city:
        return False
    codes = {v.lower(): k for k, v in US_STATES.items()} | {k.lower(): k for k in US_STATES}
    names = "|".join(sorted(US_STATES.values(), key=len, reverse=True) + list(US_STATES))
    found = re.findall(rf"(?i:{re.escape(city)}),\s*({names})\b", text)
    return not found or state in {codes[f.lower()] for f in found}


def link_on_page(link: str, text: str) -> bool:
    """True if the whole link is printed in the text, not just a prefix of a longer URL."""
    start = text.find(link)
    while start != -1:
        end = start + len(link)
        if end == len(text) or text[end] in LINK_END:
            return True
        start = text.find(link, start + 1)
    return False


def reviews_for(c: Competitor, city: str, own_state: str = "") -> tuple[dict[str, tuple[str, str]], bool]:
    """One competitor's review text: ({url: (name, text)}, from_cache).

    Text is the extracted page for Tripadvisor and the search snippet for Yelp.
    """
    texts: dict[str, tuple[str, str]] = {}
    # Quoted name + city finds that exact business; adding the state or "reviews" ranked
    # similar businesses above it in live tests. in_city() still checks the city.
    query = f'"{c.name}" {city}'
    kw = dict(query=query, include_domains=REVIEW_DOMAINS, max_results=5)
    raw, cached = _cached("reviewsearch", kw, lambda: _tavily().search(**kw))
    page = ""
    for r in raw.get("results", []):
        url = r["url"]
        title = r.get("title", "")
        if not is_review_page(url):
            continue
        if own_state:    # the owner's own reviews: another business must never be shown as theirs
            if not is_own_listing(url, f"{title} {r.get('content') or ''}", c.name, city, own_state):
                continue
        elif not (names_match(c.name, title) and in_city(url, city)):
            continue
        if _host(url).endswith(EXTRACTABLE):
            page = page or url                            # first matching page
        elif r.get("content"):
            texts[url] = (c.name, r["content"])
    if page:
        ex, hit = _cached("reviewextract", [page], lambda: _tavily().extract(urls=[page], format="markdown"))
        cached &= hit
        text = next((r.get("raw_content") or "" for r in ex.get("results", [])), "")
        if len(text) >= THIN_CHARS:
            texts[page] = (c.name, text)
    return texts, cached


def verify_gaps(drafts: list[GapDraft], texts: dict[str, tuple[str, str]]) -> list[Gap]:
    """Keep a gap only if its quote is in one competitor's fetched text and its link
    is that page or a link printed on that page. The competitor name comes from code."""
    kept, seen = [], set()
    for d in drafts:
        key = normalize(d.quote)
        if len(key.split()) < MIN_QUOTE_WORDS or key in seen or MARKUP.search(d.quote):
            continue
        for url, (name, text) in texts.items():
            if not quote_in(d.quote, text):
                continue
            ok = d.review_url == url or (is_review_page(d.review_url) and link_on_page(d.review_url, text))
            link = d.review_url if ok else url
            date = d.date if d.date and d.date in text else ""
            kept.append(Gap(competitor=name, kind=d.kind, want=d.want, quote=d.quote, review_url=link,
                            date=date, site=_host(link)))
            seen.add(key)
            break
    kept.sort(key=_year, reverse=True)   # newest first; undated last
    return kept[:MAX_GAPS]


def _year(g: Gap) -> int:
    m = re.search(r"(19|20)\d{2}", g.date)
    return int(m.group()) if m else 0


def find_gaps(req: AnalyzeRequest, texts: dict[str, tuple[str, str]], limit: int = MAX_GAPS) -> list[Gap]:
    if not texts:
        return []
    blocks = "\n\n".join(f"=== COMPETITOR: {name} | {url} ===\n{text}" for url, (name, text) in texts.items())
    prompt = (
        f"These are public reviews of {req.business_type}s near {req.neighborhood}, {req.place}. "
        "List complaints or unmet wants that a different nearby shop could answer "
        "(e.g. parking, wait times, no seating, missing menu items, hours, price, noise). "
        "Skip one-off rudeness. Also list up to 2 specific things customers praise (kind=praise), "
        "e.g. short waits or a named service; skip generic praise like 'great place'. "
        "For each, copy the review text EXACTLY as written, "
        "character for character. Set review_url to the link of that specific review if one "
        "is printed next to it, else the page URL from the header. Copy the date as printed "
        f"if one is shown near it, else leave it empty. At most {limit}.\n\n{blocks}"
    )
    return verify_gaps(ask_json(prompt, GapList).gaps, texts)[:limit]


def find_own(req: AnalyzeRequest, texts: dict[str, tuple[str, str]], limit: int = MAX_OWN) -> list[Gap]:
    """The owner's own reviews: what customers complain about (to fix) and praise (to keep saying)."""
    if not texts:
        return []
    blocks = "\n\n".join(f"=== REVIEWS OF: {name} | {url} ===\n{text}" for url, (name, text) in texts.items())
    prompt = (
        f"These are public reviews of the owner's own {req.business_type} in {req.neighborhood}, {req.place}. "
        "List specific complaints the owner could fix (kind=complaint), e.g. wait times, hours, parking, "
        "cleanliness, price, a missing item; skip one-off rudeness. Also list up to 3 specific things "
        "customers praise (kind=praise), e.g. a named staff member, a dish, a service; skip generic praise "
        "like 'great place'. For each, set competitor to the business name in the header, copy the review "
        "text EXACTLY as written, character for character, and set review_url to the link of that specific "
        "review if one is printed next to it, else the page URL from the header. Copy the date as printed "
        f"if one is shown near it, else leave it empty. At most {limit}.\n\n{blocks}"
    )
    return verify_gaps(ask_json(prompt, GapList).gaps, texts)[:limit]


def _own_reviews(req: AnalyzeRequest, business_name: str) -> tuple[int, list[Gap], bool]:
    """(pages read, verified complaints and praise, from_cache) for the owner's own business."""
    if not business_name.strip():
        return 0, [], True
    me = Competitor(name=business_name.strip(), url=req.website)
    texts, cached = reviews_for(me, req.city, req.state)
    return len(texts), find_own(req, texts), cached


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


def _one_competitor(c: Competitor, req: AnalyzeRequest, owner: Future) -> tuple[int, list[Gap], list[Gap], bool]:
    """search -> read -> gaps -> pitches for one competitor.
    Returns (pages read, complaint gaps, praise, from_cache)."""
    texts, cached = reviews_for(c, req.city)
    found = find_gaps(req, texts, PER_COMPETITOR + 2)
    gaps = [g for g in found if g.kind == "complaint"][:PER_COMPETITOR]
    praise = [g for g in found if g.kind == "praise"][:2]
    gaps = add_pitches(gaps, req.website, owner.result()[0].get(req.website, ""), req)
    return len(texts), gaps, praise, cached


def find_customers(req: AnalyzeRequest, competitors: list[Competitor], business_name: str = "") -> FindCustomersResponse:
    """Every competitor runs its own pipeline in parallel; the owner's site and own reviews are read alongside."""
    with ThreadPoolExecutor(max_workers=len(competitors) + 2) as pool:
        owner = pool.submit(lambda: read_sites(req.website, competitors))   # same call as /api/analyze, usually cached
        mine = pool.submit(_own_reviews, req, business_name)
        runs = list(pool.map(lambda c: _one_competitor(c, req, owner), competitors))
        own_pages, own, own_cached = mine.result()
    gaps = sorted((g for _, gs, _, _ in runs for g in gs), key=_year, reverse=True)[:MAX_GAPS]
    praise = [p for _, _, ps, _ in runs for p in ps][:MAX_PRAISE]
    pages = sum(n for n, _, _, _ in runs)
    with_reviews = sum(1 for n, _, _, _ in runs if n)
    all_cached = all(c for _, _, _, c in runs) and owner.result()[2] and own_cached
    return FindCustomersResponse(
        request=req,
        competitors_checked=len(competitors),
        pages_read=pages + own_pages,
        summary=(f"{with_reviews} of {len(competitors)} competitors had readable reviews, "
                 f"{len(gaps)} gap{'s' if len(gaps) != 1 else ''} verified"
                 + (f", {len(praise)} thing{'s' if len(praise) != 1 else ''} customers love" if praise else "")
                 + (f", {len(own)} from your own reviews" if own else "")),
        gaps=gaps,
        praise=praise,
        own=own,
        source="cache" if all_cached else "live",
    )
