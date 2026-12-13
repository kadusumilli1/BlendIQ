"""Content Calendar: deterministic post checks and the sample contract. No keys."""
import json
from pathlib import Path

from fastapi.testclient import TestClient

from backend.content import pick_posts
from backend.main import app
from backend.models import AnalyzeRequest, ContentPlanResponse, PostDraft, VoiceProfile

SAMPLE = Path(__file__).resolve().parent.parent / "data" / "sample_content.json"
client = TestClient(app)

URL = "https://gym.example"
SITE = (
    "Every class is 60 minutes and led by a qualified coach.\n\n"
    "Book your free intro session at our Shaenfield Rd gym.\n\n"
    "We run nutrition programs alongside CrossFit and personal training."
)
REQ = AnalyzeRequest(website=URL, business_type="gym", neighborhood="NW", city="San Antonio",
                     state="TX", voice=VoiceProfile(never_say=["cheap"]))


def d(day, text, fact, angle="x"):
    return PostDraft(day=day, angle=angle, text=text, fact=fact)


def test_keeps_one_verified_post_per_day_in_order():
    posts = pick_posts([
        d(2, "Come meet our nutrition coaches this week.", "We run nutrition programs alongside CrossFit and personal training."),
        d(0, "Sixty minutes, one coach watching your form the whole time.", "Every class is 60 minutes and led by a qualified coach."),
        d(0, "A second Monday option that should be ignored.", "Book your free intro session at our Shaenfield Rd gym."),
    ], URL, SITE, REQ)
    assert [p.day for p in posts] == [0, 2]
    assert posts[0].text.startswith("Sixty") and posts[0].source_url == URL


def test_rejects_fact_not_on_site_and_falls_back_to_next_option():
    [p] = pick_posts([
        d(1, "Members see results in 30 days.", "Most members see their fitness improve within 30 days."),
        d(1, "Your first visit is free, on Shaenfield Rd.", "Book your free intro session at our Shaenfield Rd gym."),
    ], URL, SITE, REQ)
    assert p.fact.startswith("Book your free intro")


def test_rejects_reused_fact_and_near_duplicate_text():
    fact = "Every class is 60 minutes and led by a qualified coach."
    text = "Every class is 60 minutes and led by a qualified coach who checks your form."
    posts = pick_posts([
        d(0, text, fact),
        d(1, "Different words entirely about the same class.", fact),               # same fact
        d(2, text + " Join us.", "Book your free intro session at our Shaenfield Rd gym."),  # same wording
    ], URL, SITE, REQ)
    assert [p.day for p in posts] == [0]


def test_rejects_never_say_and_short_facts():
    posts = pick_posts([
        d(0, "The cheap way to get fit.", "Every class is 60 minutes and led by a qualified coach."),
        d(1, "Book now.", "Book your free intro"),
    ], URL, SITE, REQ)
    assert posts == []


def test_sample_content_plan_matches_contract():
    data = ContentPlanResponse.model_validate(json.loads(SAMPLE.read_text()))
    assert data.source == "sample"
    assert [p.day for p in data.posts] == sorted({p.day for p in data.posts})
    r = client.get("/api/sample-content-plan")
    assert r.status_code == 200 and r.json()["posts"]


def test_content_plan_needs_keys_or_valid_body(monkeypatch):
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    r = client.post("/api/content-plan", json={"request": REQ.model_dump()})
    assert r.status_code == 503


def test_long_avoid_list_is_accepted(monkeypatch):
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    r = client.post("/api/content-plan", json={"request": REQ.model_dump(), "avoid": ["x"] * 60})
    assert r.status_code == 503   # reached the key check, not a 422 on the body
