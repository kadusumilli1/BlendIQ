"""Find Customers: the deterministic checks in leads.py and the sample-leads contract. No keys."""
import json
from pathlib import Path

from fastapi.testclient import TestClient

from backend.analyzer import badges_for
from backend.leads import is_review_page, link_on_page, names_match, verify_gaps
from backend.main import app
from backend.models import FindCustomersResponse, GapDraft

SAMPLE = Path(__file__).resolve().parent.parent / "data" / "sample_leads.json"
client = TestClient(app)

PAGE = "https://www.tripadvisor.com/Restaurant_Review-g1-d2-Reviews-Flat_Track_Coffee-Austin_Texas.html"
REVIEW = "https://www.tripadvisor.com/ShowUserReviews-g1-d2-r99-Flat_Track_Coffee-Austin_Texas.html"
TEXT = (f"### [NO PARKING]({REVIEW})\n\nThere were 4 (FOUR) parking spots in front of the store "
        "and we ended up not getting parking.\n\nDate visited:\n\nFebruary 2024")
TEXTS = {PAGE: ("Flat Track Coffee", TEXT)}


def draft(**kw) -> GapDraft:
    base = dict(competitor="Flat Track", want="Parking", review_url=REVIEW, date="February 2024",
                quote="There were 4 (FOUR) parking spots in front of the store")
    return GapDraft(**{**base, **kw})


def test_verified_gap_keeps_review_link_and_code_owned_name():
    [g] = verify_gaps([draft()], TEXTS)
    assert g.competitor == "Flat Track Coffee"      # from code, not the model
    assert g.review_url == REVIEW and g.site == "tripadvisor.com" and g.date == "February 2024"


def test_invented_quote_is_dropped():
    assert verify_gaps([draft(quote="The baristas were rude and the coffee was cold")], TEXTS) == []


def test_unknown_link_falls_back_to_the_fetched_page_and_unseen_date_is_cleared():
    [g] = verify_gaps([draft(review_url="https://evil.example/x", date="March 2026")], TEXTS)
    assert g.review_url == PAGE and g.date == ""


def test_short_and_duplicate_quotes_are_dropped():
    gaps = verify_gaps([draft(quote="no parking"), draft(), draft()], TEXTS)
    assert len(gaps) == 1


def test_quote_with_link_or_image_markup_is_dropped():
    # quote_in() strips markup, so invented words could hide inside it (Codex review)
    fake = "There were 4 (FOUR) parking spots in front of the store ![The staff stole my wallet](https://x.example/i)"
    assert verify_gaps([draft(quote=fake)], TEXTS) == []


def test_homepage_or_url_prefix_is_not_accepted_as_review_link():
    [g] = verify_gaps([draft(review_url="https://www.tripadvisor.com")], TEXTS)
    assert g.review_url == PAGE
    assert not link_on_page(REVIEW[:-10], TEXT) and link_on_page(REVIEW, TEXT)


def test_review_page_and_name_rules():
    assert is_review_page(REVIEW) and is_review_page(PAGE)
    assert is_review_page("https://www.yelp.com/biz/fleet-coffee-austin-2")
    assert not is_review_page("https://www.yelp.com/search?find_desc=coffee")
    assert not is_review_page("https://www.yelp.com/biz_photos/fleet-coffee-austin-2")
    assert not is_review_page("https://www.tripadvisor.com/FAQ-g30196-d7367872-Flat_Track.html")
    assert not is_review_page("https://notyelp.com/biz/fleet-coffee")
    assert not is_review_page("https://flattrackcoffee.com/")
    assert names_match("Figure 8 Coffee Purveyors", "Figure 8 Coffee Purveyors - Austin - Tripadvisor")
    assert not names_match("Fleet Coffee", "FLEET MAINTENANCE OF TEXAS - Yelp")


def test_sample_leads_match_schema_and_rules():
    run = FindCustomersResponse.model_validate(json.loads(SAMPLE.read_text()))
    assert run.source == "sample" and run.gaps
    for g in run.gaps:
        assert g.review_url.startswith("https://") and g.site in g.review_url and g.quote
        if g.pitch:
            assert g.badges == badges_for(g.pitch, run.request.voice)
        else:
            assert g.badges is None


def test_sample_leads_endpoint_and_503_without_keys(monkeypatch):
    assert client.get("/api/sample-leads").json()["source"] == "sample"
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    monkeypatch.delenv("TAVILY_API_KEY", raising=False)
    body = json.loads(SAMPLE.read_text())
    res = client.post("/api/find-customers", json={"request": body["request"], "competitors": []})
    assert res.status_code == 503


def test_review_page_must_name_the_city():
    from backend.leads import in_city
    assert in_city("https://www.yelp.com/biz/optimal-wellness-and-chiropractic-austin", "Austin")
    assert not in_city("https://www.yelp.com/biz/optimal-wellness-concord-4", "Austin")
    assert not in_city("https://www.tripadvisor.com/Attraction_Review-g60933-d1-Reviews-LUMEN-Albuquerque_New_Mexico.html", "Austin")


def test_praise_keeps_its_kind_through_verification():
    from backend.leads import verify_gaps
    from backend.models import GapDraft
    url = "https://www.yelp.com/biz/x-austin"
    texts = {url: ("X Clinic", "Dr. James always gets me in the same day, no waiting at all.")}
    d = GapDraft(competitor="?", kind="praise", want="same-day visits",
                 quote="always gets me in the same day, no waiting", review_url=url)
    kept = verify_gaps([d], texts)
    assert len(kept) == 1 and kept[0].kind == "praise" and kept[0].competitor == "X Clinic"
