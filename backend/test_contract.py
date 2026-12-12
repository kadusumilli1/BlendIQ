"""Contract tests: the fixture and the API agree with backend/models.py. No keys needed."""
import json
from pathlib import Path

from fastapi.testclient import TestClient

from backend.analyzer import badges_for
from backend.main import app
from backend.models import AnalyzeResponse

SAMPLE = Path(__file__).resolve().parent.parent / "data" / "sample_run.json"
client = TestClient(app)


def test_sample_run_matches_schema_and_its_own_rules():
    run = AnalyzeResponse.model_validate(json.loads(SAMPLE.read_text()))
    assert run.score == round(100 * len(run.shared) / run.owner_sentence_count)
    rs = run.read_status
    assert rs.competitors_read + rs.thin_or_skipped == rs.competitors_total == len(run.competitors)
    urls = {c.url for c in run.competitors}
    assert all(m.url in urls for s in run.shared for m in s.matches)
    for r in run.rewrites:  # badges in the fixture are what code would compute
        assert r.badges == badges_for(r.after, run.request.voice)


def test_health_and_sample_endpoints():
    assert client.get("/health").json()["ok"] is True
    res = client.get("/api/sample-run")
    assert res.status_code == 200 and res.json()["source"] == "sample"


def test_analyze_without_keys_returns_clear_503(monkeypatch):
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    monkeypatch.delenv("TAVILY_API_KEY", raising=False)
    res = client.post("/api/analyze", json={"website": "https://x.example", "business_type": "coffee shop", "neighborhood": "East Austin"})
    assert res.status_code == 503
