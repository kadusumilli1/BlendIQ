"""STRETCH (start only after 1:45 PM and only once the core demo works).

City of Austin permits panel:
1. Tavily search limited to City of Austin / Texas state domains (ALLOWED_DOMAINS).
2. Extract the top 3 result URLs.
3. Claude lists permits the business likely needs: name, issuer, exact source URL.
4. Code drops any permit whose source_url is not one of the extracted pages (drop_unsourced).
"""
from pydantic import BaseModel

ALLOWED_DOMAINS = ["austintexas.gov", "texas.gov", "tabc.texas.gov", "dshs.texas.gov", "comptroller.texas.gov"]


class Permit(BaseModel):
    name: str
    issuer: str
    source_url: str


def drop_unsourced(permits: list[Permit], extracted_urls: list[str]) -> list[Permit]:
    """Deterministic guard: keep only permits cited from a page we actually extracted."""
    allowed = {u.rstrip("/") for u in extracted_urls}
    return [p for p in permits if p.source_url.rstrip("/") in allowed]


def find_permits(business_type: str, city: str = "Austin") -> list[Permit]:
    """TODO(stretch): search(include_domains=ALLOWED_DOMAINS) -> extract top 3 -> ask_json -> drop_unsourced."""
    raise NotImplementedError("Permits panel is a post-1:45 PM stretch goal")
