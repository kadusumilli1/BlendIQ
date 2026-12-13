"""Compliance: the deterministic checks in permits.py and the sample-permits contract. No network."""
import json
from pathlib import Path

from fastapi.testclient import TestClient

from backend import permits
from backend.leads import MARKUP
from backend.main import app
from backend.models import AnalyzeRequest, Permit, PermitList, PermitsResponse

ROOT = Path(__file__).resolve().parent.parent
SAMPLE = ROOT / "data" / "sample_permits.json"
client = TestClient(app)

FOOD = "https://www.austintexas.gov/health/fixed-food-establishments"
TAX = "https://comptroller.texas.gov/taxes/sales/faq/permit.php"
PAGES = {
    FOOD: ("## [Permits](https://www.austintexas.gov/x)\n\nTo operate a food business in Austin, you must "
           "obtain a **Food Enterprise Operating Permit**.\n\nYou need a permit if you:"),
    TAX: "As a seller, you must have a tax permit for each active place of business.",
}
QUOTE = "you must obtain a Food Enterprise Operating Permit."
REQ = AnalyzeRequest(website="https://x.example", business_type="coffee shop", neighborhood="East Austin")


def permit(**kw) -> Permit:
    base = dict(name="Food Enterprise Permit", issuer="Austin Public Health", why="You serve food.",
                quote=QUOTE, source_url=FOOD)
    return Permit(**{**base, **kw})


def test_verified_permit_is_kept_and_quote_is_plain_text():
    [p] = permits.verify_permits([permit(quote="obtain a **Food Enterprise Operating Permit**")], PAGES)
    assert p.quote == "obtain a Food Enterprise Operating Permit" and p.source_url == FOOD
    [p] = permits.verify_permits([permit(source_url=FOOD + "/")], PAGES)
    assert p.source_url == FOOD                      # the extracted URL, not the model's spelling


def test_invented_or_borrowed_quote_is_dropped():
    assert permits.verify_permits([permit(quote="Every shop needs a mayor's coffee license")], PAGES) == []
    # real text, but from another page than the one cited
    assert permits.verify_permits([permit(source_url=TAX)], PAGES) == []


def test_page_that_was_not_extracted_is_dropped():
    assert permits.verify_permits([permit(source_url="https://www.austintexas.gov/other")], PAGES) == []
    assert permits.drop_unsourced([permit()], []) == []


def test_markup_short_and_lead_in_quotes_are_dropped():
    bad = [
        "[Permits](https://www.austintexas.gov/x) To operate a food business",
        "you must obtain a ![buy now](i.png) Food Enterprise Operating Permit",
        "a food business",          # under 4 words
        "You need a permit if you:",
        "",
    ]
    for quote in bad:
        assert permits.verify_permits([permit(quote=quote)], PAGES) == [], quote


def test_duplicate_names_are_merged():
    again = permit(name="food enterprise permit!", quote="To operate a food business in Austin")
    assert len(permits.verify_permits([permit(), again], PAGES)) == 1


def test_only_https_government_domains_are_allowed():
    for url in (FOOD, "https://texas.gov/a", "https://www.portland.gov/ppd", "https://sos.oregon.gov/x",
                "https://co.travis.tx.us/a"):
        assert permits.on_allowed_domain(url), url
    assert permits.on_allowed_domain("https://www.ci.boulder.co.us/permits", "CO")
    assert not permits.on_allowed_domain("https://www.ci.boulder.co.us/permits", "OR")   # another state's locality
    for url in ("http://www.austintexas.gov/a", "https://austintexas.gov.evil.com/a",
                "https://evil.com/?u=texas.gov", "https://permits.us/a", "https://shop.example.us/a",
                "https://evil.com/a.gov"):
        assert not permits.on_allowed_domain(url), url


def test_searches_name_the_city_and_state(monkeypatch):
    seen = []
    monkeypatch.setattr(permits, "_cached", lambda kind, kw, fetch: (seen.append(kw) or {"results": []}, True))
    req = AnalyzeRequest(website="https://x.example", business_type="bakery", neighborhood="Pearl", city="Portland", state="or")
    permits.search_pages(req)
    assert req.state == "OR" and req.place == "Portland, Oregon"
    assert "Portland, Oregon" in seen[0]["query"] and "Oregon sales tax" in seen[1]["query"]
    assert all(kw["include_domains"] == ["*.gov", "*.us"] for kw in seen)


def test_search_takes_city_pages_plus_one_tax_page(monkeypatch):
    def fake_cached(kind, kw, fetch):
        if "sales tax" in kw["query"]:
            urls = [TAX + "#skipnav", "https://comptroller.texas.gov/other"]
        else:
            urls = [FOOD, "https://yelp.com/x", "https://www.austintexas.gov/b", FOOD + "/",
                    "https://www.austintexas.gov/c", "https://www.austintexas.gov/d"]
        return {"results": [{"url": u} for u in urls]}, True

    monkeypatch.setattr(permits, "_cached", fake_cached)
    urls, cached = permits.search_pages(REQ)
    assert cached and urls == [FOOD, "https://www.austintexas.gov/b", TAX, "https://www.austintexas.gov/c"]


def test_read_pages_keys_by_url_and_drops_thin_pages(monkeypatch):
    raw = {"results": [{"url": FOOD, "raw_content": "a" * 400}, {"url": TAX, "raw_content": "thin"}]}
    monkeypatch.setattr(permits, "_cached", lambda kind, key, fetch: (raw, False))
    pages, cached = permits.read_pages([FOOD, TAX])
    assert list(pages) == [FOOD] and not cached


def test_find_permits_counts_and_reports_cache(monkeypatch):
    tax = permit(name="Sales Tax Permit", source_url=TAX, quote="you must have a tax permit for each")
    fake = permit(name="Made Up", quote="This sentence is on no page at all")
    monkeypatch.setattr(permits, "search_pages", lambda req, q="": (list(PAGES), True))
    monkeypatch.setattr(permits, "read_pages", lambda urls: (PAGES, True))
    monkeypatch.setattr(permits, "ask_json", lambda prompt, schema: PermitList(permits=[permit(), tax, fake]))
    res = permits.find_permits(REQ)
    assert res.summary == "2 permits found on 2 official pages"
    assert res.source == "cache" and res.pages_read == 2


def test_no_pages_means_no_claude_call(monkeypatch):
    monkeypatch.setattr(permits, "search_pages", lambda req, q="": ([], False))
    monkeypatch.setattr(permits, "ask_json", lambda *a: (_ for _ in ()).throw(AssertionError("called")))
    res = permits.find_permits(REQ)
    assert res.permits == [] and res.pages_read == 0 and res.source == "live"


def test_sample_permits_match_schema_and_rules():
    res = PermitsResponse.model_validate(json.loads(SAMPLE.read_text()))
    assert res.source == "sample" and res.permits
    run = json.loads((ROOT / "data" / "sample_run.json").read_text())
    assert res.request.model_dump() == run["request"]
    assert len({p.name for p in res.permits}) == len(res.permits)
    assert len({p.source_url for p in res.permits}) <= res.pages_read
    for p in res.permits:
        assert permits.on_allowed_domain(p.source_url), p.source_url
        assert p.name and p.issuer and len(p.quote.split()) >= permits.MIN_QUOTE_WORDS
        assert not MARKUP.search(p.quote)


def test_sample_permits_endpoint_and_503_without_keys(monkeypatch):
    assert client.get("/api/sample-permits").json()["source"] == "sample"
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    monkeypatch.delenv("TAVILY_API_KEY", raising=False)
    assert client.post("/api/permits", json=REQ.model_dump()).status_code == 503


def test_special_request_drives_search_and_prompt(monkeypatch):
    seen = {}
    def fake_cached(kind, kw, fetch):
        seen.setdefault("queries", []).append(kw["query"])
        return {"results": [{"url": FOOD}]}, True
    monkeypatch.setattr(permits, "_cached", fake_cached)
    urls, _ = permits.search_pages(REQ, "put tables on the sidewalk")
    assert urls == [FOOD]
    assert all("tables on the sidewalk" in q for q in seen["queries"])
    assert not any("sales and use tax" in q for q in seen["queries"])

    monkeypatch.setattr(permits, "search_pages", lambda req, q="": (list(PAGES), True))
    monkeypatch.setattr(permits, "read_pages", lambda urls: (PAGES, True))
    def fake_ask(prompt, schema):
        seen["prompt"] = prompt
        return PermitList(permits=[permit()])
    monkeypatch.setattr(permits, "ask_json", fake_ask)
    res = permits.find_permits(REQ, "  put tables\n on the sidewalk ")
    assert res.question == "put tables on the sidewalk"
    assert 'special request: "put tables on the sidewalk"' in seen["prompt"]


def test_ask_endpoint_validates_question_and_needs_keys(monkeypatch):
    body = {"request": REQ.model_dump(), "question": "x"}
    assert client.post("/api/permits/ask", json=body).status_code == 422
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    monkeypatch.delenv("TAVILY_API_KEY", raising=False)
    body["question"] = "put tables on the sidewalk"
    assert client.post("/api/permits/ask", json=body).status_code == 503
