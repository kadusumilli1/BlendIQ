"""Unit tests for the deterministic parts of tavily_pipeline.py. No network, no keys."""
from backend.models import Competitor
from backend.tavily_pipeline import (
    domain_matches_name,
    is_blocked,
    pick_official_result,
    read_status,
    title_matches_name,
)


def test_is_blocked_catches_directories_and_listicles():
    blocked = [
        "https://smallcoffeeroasters.com/austin",
        "https://www.mapquest.com/us/texas/flat-track-coffee",
        "https://www.vereda.guide/roasters/fleet-coffee",
        "https://roastlocal.com/tx/austin",
        "https://tencoffees.com/the-best-coffee-roasters-in-austin",
        "https://coffeedash.com/austin",
        "https://www.lemon8-app.com/experience/best-coffee-east-austin",
        "https://austincoffee.substack.com/p/east-side",
        "https://fleet-coffee.res-menu.net",
        "https://www.localspecialtycoffee.com/specialty-coffee-place/flat-track-coffee",
    ]
    for url in blocked:
        assert is_blocked(url), f"Expected {url} to be blocked"

    allowed = [
        "https://flattrackcoffee.com/",
        "https://fleetcoffee.com",
        "https://cuveecoffee.com",
        "https://www.figure8coffeepurveyors.com",
    ]
    for url in allowed:
        assert not is_blocked(url), f"Expected {url} to be allowed"


def test_title_matches_name_normalizes_accents_punctuation_and_the():
    assert title_matches_name("Flat Track Coffee", "Flat Track Coffee Roasters - Austin, Texas")
    assert title_matches_name("Cuvée Coffee", "Cuvee Coffee | Specialty Roaster")
    assert title_matches_name("The Brew & Brew", "Brew & Brew — East Austin")
    assert not title_matches_name("Flat Track Coffee", "10 Best Coffee Shops in East Austin")
    assert not title_matches_name("", "Flat Track Coffee")


def test_domain_matches_name_rejects_subdomains_and_aggregators():
    assert domain_matches_name("Flat Track Coffee", "http://www.flattrackcoffee.com")
    assert domain_matches_name("Figure 8 Coffee", "https://www.figure8coffeepurveyors.com")
    assert domain_matches_name("Cuvée Coffee", "https://cuveecoffee.com")
    assert not domain_matches_name("Fleet Coffee", "https://fleet-coffee.res-menu.net")
    assert not domain_matches_name("Cenote", "https://cenote.grubbio.com")
    assert not domain_matches_name(
        "Flat Track Coffee",
        "https://www.localspecialtycoffee.com/specialty-coffee-place/flat-track-coffee",
    )


def test_pick_official_result_prefers_root_and_enforces_all_checks():
    owner = "https://desnudocoffee.com/"
    results = [
        {"url": "https://www.yelp.com/biz/flat-track-coffee", "title": "Flat Track Coffee"},
        {"url": "https://desnudocoffee.com/", "title": "Flat Track Coffee"},  # owner domain
        {"url": "https://someblog.com/best", "title": "Best Coffee"},  # title & domain mismatch
        {"url": "https://flattrackcoffee.com/pages/contact", "title": "Contact Flat Track Coffee"},
        {"url": "https://flattrackcoffee.com/", "title": "Flat Track Coffee Roasters"},
    ]
    picked = pick_official_result("Flat Track Coffee", results, owner)
    assert picked == Competitor(name="Flat Track Coffee", url="https://flattrackcoffee.com/")
    # A subpage-only match is cut back to the homepage
    sub = pick_official_result("Flat Track Coffee", results[3:4], owner)
    assert sub == Competitor(name="Flat Track Coffee", url="https://flattrackcoffee.com/")

    # Skips already-seen domain
    assert pick_official_result(
        "Flat Track Coffee", results, owner, seen_domains={"flattrackcoffee.com"}
    ) is None


def test_read_status_counts_read_and_thin_competitors():
    comps = [
        Competitor(name="A", url="https://a.example"),
        Competitor(name="B", url="https://b.example"),
    ]
    pages = {"https://owner.example": "x" * 400, "https://a.example": "y" * 400}
    status = read_status("https://owner.example", comps, pages)
    assert status.owner_read is True
    assert status.competitors_total == 2
    assert status.competitors_read == 1
    assert status.thin_or_skipped == 1
    assert status.summary == "1 of 2 competitors read, 1 thin or skipped"
