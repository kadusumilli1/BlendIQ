"""Compliance: the permits and licenses a business likely needs, from official pages only.

1. Tavily search limited to government sites (.gov, .us) for the business's city and state.
2. Extract the top result pages in one batch.
3. Claude lists permits, each with a sentence copied from one of those pages.
4. Code keeps a permit only if its page was extracted and its quote is on that page.
"""
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urldefrag, urlparse

from backend.analyzer import normalize, quote_in, strip_markdown
from backend.leads import MARKUP
from backend.llm import ask_json
from backend.models import AnalyzeRequest, Permit, PermitList, PermitsResponse
from backend.tavily_pipeline import THIN_CHARS, _cached, _tavily

# Only US government bodies can register .gov. Anyone can register example.us, but names under a
# state code (ci.<city>.<st>.us, co.<county>.<st>.us) are the locality namespace for governments.
SEARCH_DOMAINS = ["*.gov", "*.us"]
MAX_PAGES = 4
PAGE_CHARS = 30_000     # per page sent to Claude
MIN_QUOTE_WORDS = 4
MAX_PERMITS = 15        # the city food page alone lists about six
MAX_QUESTION = 200      # chars of a special request sent to search and Claude


def on_allowed_domain(url: str, state: str = "TX") -> bool:
    """https, and .gov anywhere or .us under the business's own state code."""
    u = urlparse(url)
    host = (u.hostname or "").lower()
    return u.scheme == "https" and host.endswith((".gov", f".{state.lower()}.us"))


def drop_unsourced(permits: list[Permit], extracted_urls: list[str]) -> list[Permit]:
    """Deterministic guard: keep only permits cited from a page we actually extracted."""
    allowed = {u.rstrip("/") for u in extracted_urls}
    return [p for p in permits if p.source_url.rstrip("/") in allowed]


def verify_permits(drafts: list[Permit], pages: dict[str, str]) -> list[Permit]:
    """Keep a permit only if its quote is in the text of the page it cites. pages: {url: text}."""
    by_url = {u.rstrip("/"): (u, text) for u, text in pages.items()}
    kept, seen = [], set()
    for p in drop_unsourced(drafts, list(pages)):
        url, text = by_url[p.source_url.rstrip("/")]
        name = normalize(p.name)
        if not name or name in seen or MARKUP.search(p.quote):
            continue
        if p.quote.rstrip().endswith(":"):     # a lead-in to a list states no requirement
            continue
        if len(normalize(p.quote).split()) < MIN_QUOTE_WORDS or not quote_in(p.quote, text):
            continue
        seen.add(name)
        quote = " ".join(strip_markdown(p.quote).split())
        kept.append(p.model_copy(update={"quote": quote, "source_url": url}))
    return kept[:MAX_PERMITS]


def search_pages(req: AnalyzeRequest, question: str = "") -> tuple[list[str], bool]:
    """Two searches in parallel: the city's permit pages, plus one slot for the state's sales
    tax registration page, which the first search rarely surfaces. With a special request (e.g. outdoor
    tables), both searches are about that request instead."""
    if question:
        queries = [
            f"{req.place} permit required to {question} {req.business_type}",
            f"City of {req.city} {req.state_name} {question} permit application requirements",
        ]
    else:
        queries = [
            f"permits and licenses needed to open a {req.business_type} in {req.place}",
            f"{req.state_name} sales tax permit seller registration who must register to sell",
        ]

    def run(query: str) -> tuple[dict, bool]:
        kw = dict(query=query, include_domains=SEARCH_DOMAINS, search_depth="basic", max_results=6)
        return _cached("permitsearch", kw, lambda: _tavily().search(**kw))

    with ThreadPoolExecutor(max_workers=len(queries)) as pool:
        results = list(pool.map(run, queries))
    city, tax = (
        [urldefrag(r["url"]).url for r in raw.get("results", []) if on_allowed_domain(r["url"], req.state)]
        for raw, _ in results
    )
    ranked = city[:MAX_PAGES - 1] + tax[:1] + city[MAX_PAGES - 1:] + tax[1:]
    urls: dict[str, str] = {}          # "#skipnav" and trailing slashes name the same page
    for url in ranked:
        urls.setdefault(url.rstrip("/"), url)
    return list(urls.values())[:MAX_PAGES], all(cached for _, cached in results)


def read_pages(urls: list[str]) -> tuple[dict[str, str], bool]:
    """One batch extract, keyed by URL (several pages often share one domain)."""
    if not urls:
        return {}, True
    raw, cached = _cached(
        "permitextract", sorted(urls),
        lambda: _tavily().extract(urls=urls, format="markdown"),
    )
    got = {r["url"].rstrip("/"): r.get("raw_content") or "" for r in raw.get("results", [])}
    pages = {u: got[u.rstrip("/")] for u in urls if len(got.get(u.rstrip("/"), "")) >= THIN_CHARS}
    return pages, cached


def list_permits(req: AnalyzeRequest, pages: dict[str, str], question: str = "") -> list[Permit]:
    if not pages:
        return []
    blocks = "\n\n".join(f"=== OFFICIAL PAGE | {url} ===\n{text[:PAGE_CHARS]}" for url, text in pages.items())
    ask = (f"has a special request: \"{question}\". List only the permits, licenses or approvals "
           "needed for that request." if question else
           "wants to know which permits, licenses and registrations the business likely needs.")
    prompt = (
        f"The owner of a {req.business_type} in {req.neighborhood}, {req.place} {ask} "
        "Use ONLY the official pages below. Skip anything that does not apply, and skip every page "
        f"or rule from a different city, county or state than {req.place}.\n\n"
        "For each one give:\n"
        "- name: the permit or license\n"
        "- issuer: the short name of the one agency that grants it, no parentheses\n"
        "- why: one plain sentence on why this business needs it; if it applies only in some cases, "
        "start with 'If you' and say when\n"
        "- quote: one complete sentence or list item from that page stating the requirement, copied "
        "EXACTLY, character for character, as plain text with no links or images; never a lead-in that "
        "ends with a colon (to use a list, continue through the item that applies)\n"
        "- source_url: the URL in that page's header\n\n"
        f"One entry per permit, at most {MAX_PERMITS}, the most essential first.\n\n{blocks}"
    )
    return ask_json(prompt, PermitList).permits


def find_permits(req: AnalyzeRequest, question: str = "") -> PermitsResponse:
    """question: an optional special request, e.g. 'put tables on the sidewalk'."""
    question = " ".join(question.split())[:MAX_QUESTION]
    urls, search_cached = search_pages(req, question)
    pages, extract_cached = read_pages(urls)
    permits = verify_permits(list_permits(req, pages, question), pages)
    cited = len({p.source_url for p in permits})
    if permits:
        summary = (f"{len(permits)} permit{'s' if len(permits) != 1 else ''} found on "
                   f"{cited} official page{'s' if cited != 1 else ''}")
    else:
        summary = f"No permit could be verified on {len(pages)} official page{'s' if len(pages) != 1 else ''}"
    return PermitsResponse(
        request=req,
        question=question,
        permits=permits,
        pages_read=len(pages),
        summary=summary,
        source="cache" if search_cached and extract_cached else "live",
    )
