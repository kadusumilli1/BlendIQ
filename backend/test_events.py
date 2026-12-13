"""Community Events: deterministic verify rules and the sample-events contract. No keys."""
import json
from pathlib import Path

from fastapi.testclient import TestClient

from backend.events import verify_events
from backend.main import app
from backend.models import CommunityEvent, EventsResponse

SAMPLE = Path(__file__).resolve().parent.parent / "data" / "sample_events.json"
client = TestClient(app)

PAGE = "https://eastside.example/farmers-market"
TEXT = (
    "# Eastside Farmers Market\n\n"
    "Join us every Saturday at Mueller Lake Park.\n\n"
    "Date: Saturday, April 12, 2026\n\n"
    "Local coffee and food vendors welcome."
)
PAGES = {PAGE: TEXT}


def draft(**kw) -> CommunityEvent:
    base = dict(
        name="Eastside Farmers Market",
        date="Saturday, April 12, 2026",
        place="Mueller Lake Park",
        why="Neighborhood foot traffic for a coffee cart.",
        idea="Apply for a Saturday pop-up booth with drip and cold brew.",
        quote="Local coffee and food vendors welcome.",
        source_url=PAGE,
    )
    return CommunityEvent(**{**base, **kw})


def test_verified_event_keeps_quote_and_printed_date():
    [e] = verify_events([draft()], PAGES)
    assert e.name == "Eastside Farmers Market"
    assert e.source_url == PAGE
    assert e.date == "Saturday, April 12, 2026"
    assert e.quote == "Local coffee and food vendors welcome."


def test_invented_quote_is_dropped():
    assert verify_events([draft(quote="Free espresso for every vendor")], PAGES) == []


def test_unknown_source_url_is_dropped():
    assert verify_events([draft(source_url="https://evil.example/x")], PAGES) == []


def test_unprinted_date_is_cleared():
    [e] = verify_events([draft(date="Never Happening 2099")], PAGES)
    assert e.date == ""


def test_quote_with_link_or_image_markup_is_dropped():
    fake = "Local coffee and food vendors welcome. ![steal](https://x.example/i)"
    assert verify_events([draft(quote=fake)], PAGES) == []
    assert verify_events([draft(quote="see [vendors](https://x.example) here")], PAGES) == []


def test_duplicate_names_are_dropped_and_cap_applies():
    drafts = [
        draft(name="Eastside Farmers Market"),
        draft(name="eastside farmers market", quote="Join us every Saturday at Mueller Lake Park."),
        draft(name="Other Market", quote="Join us every Saturday at Mueller Lake Park."),
    ]
    kept = verify_events(drafts, PAGES)
    assert len(kept) == 2
    assert {e.name for e in kept} == {"Eastside Farmers Market", "Other Market"}


def test_trailing_slash_source_url_matches_extracted_page():
    [e] = verify_events([draft(source_url=PAGE + "/")], PAGES)
    assert e.source_url == PAGE


def test_sample_events_match_schema_and_rules():
    run = EventsResponse.model_validate(json.loads(SAMPLE.read_text()))
    assert run.source == "sample"
    assert run.pages_read >= 0
    assert isinstance(run.summary, str)
    for e in run.events:
        assert e.name and e.quote and e.source_url.startswith("https://")
        assert "](" not in e.quote and "![" not in e.quote
        assert e.why and e.idea


def test_sample_events_endpoint_and_503_without_keys(monkeypatch):
    assert client.get("/api/sample-events").json()["source"] == "sample"
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    monkeypatch.delenv("TAVILY_API_KEY", raising=False)
    body = json.loads(SAMPLE.read_text())["request"]
    res = client.post("/api/events", json=body)
    assert res.status_code == 503


def test_title_only_or_short_quote_is_dropped():
    # A listing page that only prints the event title is not evidence (lead review)
    title = "Local coffee and food vendors welcome."
    assert verify_events([draft(name=title, quote=title)], PAGES) == []
    assert verify_events([draft(quote="vendors welcome")], PAGES) == []


def test_quote_with_appended_bare_url_is_dropped():
    # quote_in strips URLs, so an invented URL tacked onto a real quote would pass (Codex review 2)
    q = "Local coffee and food vendors welcome. https://invented.example/apply"
    assert verify_events([draft(quote=q)], PAGES) == []


def test_date_far_from_quote_is_cleared():
    # A date printed elsewhere on the page belongs to another event (Codex review 2)
    far = "Date: Sunday, May 3, 2026\n\n" + ("Other news. " * 80) + "\n\n" + TEXT
    kept = verify_events([draft(date="Sunday, May 3, 2026")], {PAGE: far})
    assert len(kept) == 1 and kept[0].date == ""
    kept = verify_events([draft()], {PAGE: far})
    assert kept[0].date == "Saturday, April 12, 2026"


def test_extract_never_borrows_another_page_on_same_host(monkeypatch):
    import backend.events as ev
    other = {"results": [{"url": "https://eastside.example/archive", "raw_content": "x" * 5000}]}
    monkeypatch.setattr(ev, "_cached", lambda kind, kw, fn: (other, True))
    pages, _ = ev._extract([PAGE])
    assert pages == {}
