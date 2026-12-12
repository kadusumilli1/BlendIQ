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
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlparse

from dotenv import load_dotenv

from backend.llm import ask_json
from backend.models import Competitor, CompetitorList, ReadStatus

ROOT = Path(__file__).resolve().parent.parent
CACHE_DIR = ROOT / "cache"
THIN_CHARS = 300
MAX_COMPETITORS = 5

# Aggregators, maps, lists and news are never competitors.
BLOCKED_DOMAINS = (
    "yelp.", "google.", "maps.", "tripadvisor.", "facebook.", "instagram.", "tiktok.",
    "doordash.", "ubereats.", "grubhub.", "opentable.", "reddit.", "timeout.", "eater.",
    "austin360.", "statesman.", "chron.", "austinmonthly.", "culturemap.", "thrillist.",
    "foursquare.", "wanderlog.", "infatuation.", "youtube.", "wikipedia.", "bbb.org",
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


def search(business_type: str, neighborhood: str, city: str = "Austin") -> tuple[dict, bool]:
    query = f"{business_type} {neighborhood} {city}"
    return _cached(
        "search", query,
        lambda: _tavily().search(query=query, search_depth="basic", max_results=10),
    )


def find_competitors(business_type: str, neighborhood: str, owner_url: str,
                     city: str = "Austin") -> tuple[list[Competitor], bool]:
    """Step 1. Returns up to 5 real local competitor homepages."""
    raw, from_cache = search(business_type, neighborhood, city)
    owner = _domain(owner_url)
    candidates = [
        {"title": r.get("title", ""), "url": r["url"], "snippet": r.get("content", "")[:300]}
        for r in raw.get("results", [])
        if not is_blocked(r["url"]) and _domain(r["url"]) != owner
    ]
    if not candidates:
        return [], from_cache
    prompt = (
        f"A {business_type} in {neighborhood}, {city} wants its direct local competitors.\n"
        f"From these search results, pick up to {MAX_COMPETITORS} that are a single real local "
        "business's own website. Exclude directories, review sites, maps, 'best of' lists, "
        "news articles, chains' corporate pages, and the owner's site. Use the business name "
        "and the site's homepage URL (scheme + domain).\n\n"
        f"{json.dumps(candidates, indent=2)}"
    )
    picked = ask_json(prompt, CompetitorList).competitors
    # Trust code, not the model: keep only URLs that came from the search results.
    allowed = {_domain(c["url"]) for c in candidates}
    clean = [c for c in picked if _domain(c.url) in allowed and not is_blocked(c.url)]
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
