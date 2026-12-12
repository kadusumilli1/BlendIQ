"""Person 1: Step 1 (Find) and Step 2 (Read).

CLI:
    python -m backend.tavily_pipeline --website https://example.com \
        --type "coffee shop" --neighborhood "East Austin"

Every raw Tavily response is cached in cache/ so reruns cost nothing.
"""
import argparse
import hashlib
import json
import os
import unicodedata
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlparse

from dotenv import load_dotenv
from pydantic import BaseModel

from backend.analyzer import normalize
from backend.llm import ask_json
from backend.models import Competitor, CompetitorList, ReadStatus

ROOT = Path(__file__).resolve().parent.parent
CACHE_DIR = ROOT / "cache"
THIN_CHARS = 300
MAX_COMPETITORS = 5
MAX_NAME_LOOKUPS = 8

# Aggregators, maps, lists and news are never competitors.
BLOCKED_DOMAINS = (
    "yelp.", "google.", "maps.", "tripadvisor.", "facebook.", "instagram.", "tiktok.",
    "doordash.", "ubereats.", "grubhub.", "opentable.", "reddit.", "timeout.", "eater.",
    "austin360.", "statesman.", "chron.", "austinmonthly.", "culturemap.", "thrillist.",
    "foursquare.", "wanderlog.", "infatuation.", "youtube.", "wikipedia.", "bbb.org",
    "smallcoffeeroasters.", "mapquest.", "vereda.guide", "roastlocal.",
    "tencoffees.", "coffeedash.", "lemon8", "substack.", "beehiiv.",
    "mycoffeeexplorer.", "feastio.", "theaustinthings.", "somuchlife.",
    "whatnow.", "yellowpages.", "birdeye.", "nextdoor.",
    "localspecialtycoffee.", "res-menu.", "ourlocalspotlight.", "grubbio.",
    "filternotes.", "brewatlas.", "tamtam.ai", "nears.me", "dayonelead.",
    "unpacking.coffee", "thewaytocoffee.", "joe.coffee", "singleplatform.",
    "leadiq.", "voyageaustin.", "do512.", "sprudge.", "dailycoffeenews.",
    "elevencoffees.", "bestbiteguide.", "mountbonnell.", "austin-texas.",
    "linkedin.", "tavily.", "brian-coffee-spot.",
)


def _cache_path(kind: str, key: object) -> Path:
    digest = hashlib.sha256(json.dumps(key, sort_keys=True).encode()).hexdigest()[:16]
    return CACHE_DIR / f"{kind}-{digest}.json"


def _cached(kind: str, key: object, fetch):
    """Return (data, from_cache). Saves the raw response on a miss."""
    path = _cache_path(kind, key)
    if path.exists():
        return json.loads(path.read_text()), True
    data = fetch()
    CACHE_DIR.mkdir(exist_ok=True)
    path.write_text(json.dumps(data, indent=2))
    return data, False


def _tavily():
    from tavily import TavilyClient

    key = os.getenv("TAVILY_API_KEY")
    if not key:
        raise RuntimeError("TAVILY_API_KEY is not set. Copy .env.example to .env and add it.")
    return TavilyClient(key)


def _domain(url: str) -> str:
    return urlparse(url).netloc.lower().removeprefix("www.")


def is_blocked(url: str) -> bool:
    host = _domain(url)
    return any(b in host for b in BLOCKED_DOMAINS)


class _CandidatePick(BaseModel):
    competitors: list[Competitor]
    names: list[str]


def _fold(text: str) -> str:
    nfkd = unicodedata.normalize("NFKD", normalize(text))
    return "".join(ch for ch in nfkd if not unicodedata.combining(ch))


def title_matches_name(name: str, title: str) -> bool:
    """Return True if the normalized result title contains the normalized business name."""
    n = _fold(name)
    t = _fold(title)
    if not n or not t:
        return False
    if n in t:
        return True
    if n.startswith("the ") and n[4:] in t:
        return True
    return False


_STOP_WORDS = {"the", "a", "an", "and", "of", "at", "in", "co", "llc", "inc", "bar", "shop", "cafe", "roasters", "coffee"}


def domain_matches_name(name: str, url: str) -> bool:
    """Return True if the registrable domain label contains a distinctive word from name."""
    host = _domain(url)
    parts = host.split(".")
    if len(parts) < 2:
        return False
    main_label = parts[-3] if len(parts) >= 3 and parts[-2] in ("co", "com", "org", "net") else parts[-2]
    label = main_label.replace("-", "")
    if not label:
        return False
    tokens = [t for t in _fold(name).split() if t not in _STOP_WORDS and len(t) >= 3]
    if not tokens:
        tokens = [t for t in _fold(name).split() if len(t) >= 2]
    return any(t in label for t in tokens)


def pick_official_result(
    name: str,
    results: list[dict],
    owner_url: str,
    seen_domains: set[str] | None = None,
) -> Competitor | None:
    """Pick the first verified own-site result for a business name."""
    owner = _domain(owner_url)
    blocked_seen = seen_domains or set()
    matches: list[tuple[bool, dict]] = []
    for r in results:
        url = r.get("url", "")
        host = _domain(url)
        if not host or is_blocked(url) or host == owner or host in blocked_seen:
            continue
        if not title_matches_name(name, r.get("title", "")):
            continue
        if not domain_matches_name(name, url):
            continue
        is_root = urlparse(url).path in ("", "/")
        matches.append((is_root, r))
    if not matches:
        return None
    # Prefer root homepage URLs over subpages while preserving Tavily order.
    matches.sort(key=lambda item: not item[0])
    # Competitors are businesses, not pages: always keep the site's homepage.
    u = urlparse(matches[0][1]["url"])
    return Competitor(name=name, url=f"{u.scheme}://{u.netloc}/")


def _search_query(query: str, max_results: int = 10) -> tuple[dict, bool]:
    return _cached(
        "search", query,
        lambda: _tavily().search(query=query, search_depth="basic", max_results=max_results),
    )


def search(business_type: str, neighborhood: str, city: str = "Austin") -> tuple[dict, bool]:
    return _search_query(f"{business_type} {neighborhood} {city}")


def find_competitors(business_type: str, neighborhood: str, owner_url: str,
                     city: str = "Austin") -> tuple[list[Competitor], bool]:
    """Step 1. Returns up to 5 real local competitor homepages."""
    queries = [
        f"{business_type} {neighborhood} {city}",
        f"best {business_type} {neighborhood} {city}",
    ]
    with ThreadPoolExecutor(max_workers=2) as pool:
        search_runs = list(pool.map(_search_query, queries))

    from_cache = all(c for _, c in search_runs)
    owner = _domain(owner_url)

    all_results: list[dict] = []
    seen_urls: set[str] = set()
    for raw, _ in search_runs:
        for r in raw.get("results", []):
            url = r.get("url", "")
            if not url or url in seen_urls or _domain(url) == owner:
                continue
            seen_urls.add(url)
            all_results.append(r)

    if not all_results:
        return [], from_cache

    prompt_results = [
        {
            "title": r.get("title", ""),
            "url": r["url"],
            "snippet": r.get("content", "")[:500],
            "blocked": is_blocked(r["url"]),
        }
        for r in all_results
    ]
    prompt = (
        f"A {business_type} in {neighborhood}, {city} (owner domain: {owner}) wants its direct local competitors.\n"
        f"1. In `competitors`, pick up to {MAX_COMPETITORS} results from the list where `blocked` is false AND the URL is a single real local business's own website (not a directory, review site, map, listicle, news article, or chain corporate page).\n"
        f"2. In `names`, list up to {MAX_NAME_LOOKUPS} additional real independent local {business_type} names mentioned in the snippets/titles, in the exact order they appear in the results (exclude the owner's business and any already in `competitors`). Use each business's short common name.\n\n"
        f"{json.dumps(prompt_results, indent=2)}"
    )
    picked = ask_json(prompt, _CandidatePick)

    # Trust code, not the model: verify direct picks against non-blocked Tavily results.
    direct_results = [r for r in all_results if not is_blocked(r["url"])]
    clean: list[Competitor] = []
    seen_domains: set[str] = set()
    seen_names: set[str] = set()

    for c in picked.competitors:
        target_host = _domain(c.url)
        matching = [r for r in direct_results if _domain(r["url"]) == target_host]
        verified = pick_official_result(c.name, matching, owner_url, seen_domains)
        if verified:
            clean.append(verified)
            seen_domains.add(_domain(verified.url))
            seen_names.add(_fold(verified.name))
        if len(clean) >= MAX_COMPETITORS:
            return clean[:MAX_COMPETITORS], from_cache

    # Follow-up Tavily searches for business names pulled from directories/listicles.
    lookup_names: list[str] = []
    for name in picked.names:
        norm = _fold(name)
        if norm and norm not in seen_names:
            seen_names.add(norm)
            lookup_names.append(name.strip())
        if len(lookup_names) >= MAX_NAME_LOOKUPS:
            break

    if lookup_names:
        with ThreadPoolExecutor(max_workers=min(len(lookup_names), 5)) as pool:
            lookups = list(pool.map(
                lambda n: _search_query(f"{n} {city} official website", max_results=10),
                lookup_names,
            ))
        for name, (raw, cached) in zip(lookup_names, lookups):
            from_cache = from_cache and cached
            verified = pick_official_result(name, raw.get("results", []), owner_url, seen_domains)
            if verified:
                clean.append(verified)
                seen_domains.add(_domain(verified.url))
            if len(clean) >= MAX_COMPETITORS:
                break

    return clean[:MAX_COMPETITORS], from_cache


def extract_pages(urls: list[str]) -> tuple[dict[str, str], bool]:
    """One batch extract. Returns ({url: markdown} for pages of 300+ chars, from_cache)."""
    if not urls:
        return {}, True
    raw, from_cache = _cached(
        "extract", sorted(urls),
        lambda: _tavily().extract(urls=urls, format="markdown"),
    )
    by_domain = {_domain(r["url"]): r.get("raw_content") or "" for r in raw.get("results", [])}
    pages = {u: by_domain[_domain(u)] for u in urls if len(by_domain.get(_domain(u), "")) >= THIN_CHARS}
    return pages, from_cache


def read_status(owner_url: str, competitors: list[Competitor], pages: dict[str, str]) -> ReadStatus:
    read = sum(1 for c in competitors if c.url in pages)
    total = len(competitors)
    return ReadStatus(
        owner_read=owner_url in pages,
        competitors_total=total,
        competitors_read=read,
        thin_or_skipped=total - read,
        summary=f"{read} of {total} competitors read, {total - read} thin or skipped",
    )


def read_sites(owner_url: str, competitors: list[Competitor]) -> tuple[dict[str, str], ReadStatus, bool]:
    """Step 2. Owner and competitor pages are extracted in parallel.
    Returns ({url: markdown}, status, from_cache). Pages under 300 chars are left out."""
    with ThreadPoolExecutor(max_workers=2) as pool:
        owner = pool.submit(extract_pages, [owner_url])
        rivals = pool.submit(extract_pages, [c.url for c in competitors])
        (p1, c1), (p2, c2) = owner.result(), rivals.result()
    pages = {**p2, **p1}
    return pages, read_status(owner_url, competitors, pages), c1 and c2


def main() -> None:
    load_dotenv(ROOT / ".env")
    p = argparse.ArgumentParser(description="BlendIQ Steps 1-2: find and read competitors")
    p.add_argument("--website", required=True)
    p.add_argument("--type", required=True, dest="business_type")
    p.add_argument("--neighborhood", required=True)
    p.add_argument("--city", default="Austin")
    a = p.parse_args()
    comps, c1 = find_competitors(a.business_type, a.neighborhood, a.website, a.city)
    pages, status, c2 = read_sites(a.website, comps)
    print(json.dumps({
        "competitors": [c.model_dump() for c in comps],
        "read_status": status.model_dump(),
        "chars_per_page": {u: len(t) for u, t in pages.items()},
        "from_cache": {"search": c1, "extract": c2},
    }, indent=2))


if __name__ == "__main__":
    main()
