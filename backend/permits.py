"""STRETCH (start only after 1:45 PM and only once the core demo works).

City of Austin permits panel:
1. Tavily search limited to City of Austin / Texas state domains (ALLOWED_DOMAINS).
2. Extract the top 3 result URLs.
3. Claude lists permits the business likely needs: name, issuer, exact source URL.
4. Code drops any permit whose source_url is not one of the extracted pages (drop_unsourced).
"""
from backend.models import AnalyzeRequest, Permit, PermitsResponse

ALLOWED_DOMAINS = ["austintexas.gov", "texas.gov", "tabc.texas.gov", "dshs.texas.gov", "comptroller.texas.gov"]


def drop_unsourced(permits: list[Permit], extracted_urls: list[str]) -> list[Permit]:
    """Deterministic guard: keep only permits cited from a page we actually extracted."""
    allowed = {u.rstrip("/") for u in extracted_urls}
    return [p for p in permits if p.source_url.rstrip("/") in allowed]


def find_permits(req: AnalyzeRequest) -> PermitsResponse:
    """TODO: search(include_domains=ALLOWED_DOMAINS) -> extract top 3 -> ask_json(PermitList) -> drop_unsourced."""
    raise NotImplementedError("Compliance search is being built")
