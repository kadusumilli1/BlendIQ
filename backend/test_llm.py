"""Model routing, spend log, daily cap and saved answers. The API is faked; no keys."""
import json
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from pydantic import BaseModel

from backend import llm, model_routes, usage
from backend.analyzer import RewriteList, SharedList
from backend.main import app
from backend.model_routes import HAIKU, OPUS, SONNET

SECRET_PROMPT = "our private prompt text"


@pytest.fixture(autouse=True)
def isolated(tmp_path, monkeypatch):
    monkeypatch.setattr(usage, "USAGE_LOG", tmp_path / "usage.jsonl")
    monkeypatch.setattr(llm, "ANSWER_DIR", tmp_path)
    monkeypatch.delenv("BLENDIQ_DAILY_BUDGET_USD", raising=False)


def fake_api(monkeypatch, *answers, stop="end_turn"):
    """Replace the SDK client; each call pops the next answer. Returns the calls made."""
    calls, queue = [], list(answers)

    def create(**request):
        calls.append(request)
        return SimpleNamespace(
            model=request["model"], stop_reason=stop, stop_details=None,
            content=[SimpleNamespace(type="text", text=queue.pop(0))],
            usage=SimpleNamespace(input_tokens=1000, output_tokens=100,
                                  cache_read_input_tokens=0, cache_creation_input_tokens=0),
        )

    client = SimpleNamespace(messages=SimpleNamespace(create=create),
                             beta=SimpleNamespace(messages=SimpleNamespace(create=create)))
    monkeypatch.setattr(llm.anthropic, "Anthropic", lambda: client)
    return calls


def log():
    return [json.loads(line) for line in usage.USAGE_LOG.read_text().splitlines()]


def test_every_schema_the_app_asks_for_has_a_route():
    from backend.analyzer import RewriteList, SharedList
    from backend.leads import GapList, PitchList
    from backend.models import EventList, PostList
    from backend.permits import PermitList
    from backend.tavily_pipeline import _CandidatePick
    schemas = [RewriteList, SharedList, GapList, PitchList, EventList, PostList, PermitList, _CandidatePick]
    assert {s.__name__ for s in schemas} == set(model_routes.ROUTES)
    assert all(model_routes.route_for(s).model in (HAIKU, SONNET) for s in schemas)  # never Opus first


def test_unlisted_schema_is_an_error_not_a_default_model(monkeypatch):
    class Unlisted(BaseModel):
        x: int

    calls = fake_api(monkeypatch)
    with pytest.raises(model_routes.UnroutedTask):
        llm.ask_json("p", Unlisted)
    assert calls == []


def test_call_uses_the_route_and_logs_cost_without_prompt_text(monkeypatch):
    calls = fake_api(monkeypatch, '{"shared": []}')
    llm.ask_json(SECRET_PROMPT, SharedList)
    assert calls[0]["model"] == HAIKU and calls[0]["output_config"]["effort"] == "high"
    [row] = log()
    assert row["task"] == "SharedList" and row["cost_usd"] == pytest.approx((1000 * 0.10 + 100 * 0.50) / 1e6)
    assert SECRET_PROMPT not in usage.USAGE_LOG.read_text()


def test_opus_only_after_both_cheaper_models_fail(monkeypatch):
    calls = fake_api(monkeypatch, "not json", '{"wrong": 1}', '{"shared": []}')
    llm.ask_json("p", SharedList)
    assert [c["model"] for c in calls] == [HAIKU, SONNET, OPUS]
    assert len(log()) == 3  # failed attempts are billed, so they are logged


def test_truncated_answer_from_the_top_model_raises(monkeypatch):
    calls = fake_api(monkeypatch, "{}", "{}", "{}", stop="max_tokens")
    with pytest.raises(llm.BadAnswer):
        llm.ask_json("p", SharedList)
    assert len(calls) == 3


def test_repeated_request_is_free_but_new_posts_are_always_new(monkeypatch):
    from backend.models import PostList
    calls = fake_api(monkeypatch, '{"shared": []}', '{"posts": []}', '{"posts": []}')
    llm.ask_json("p", SharedList)
    llm.ask_json("p", SharedList)
    llm.ask_json("q", PostList)
    llm.ask_json("q", PostList)
    assert len(calls) == 3
    assert [r["cached"] for r in log()] == [False, True, False, False]


def test_at_the_cap_no_call_is_made(monkeypatch):
    calls = fake_api(monkeypatch)
    monkeypatch.setenv("BLENDIQ_DAILY_BUDGET_USD", "0.50")
    usage.record(task="x", model=OPUS, cost_usd=0.50)
    with pytest.raises(usage.BudgetExceeded):
        llm.ask_json("p", RewriteList)
    assert calls == []


def test_over_the_cap_a_route_answers_429_with_a_plain_message(monkeypatch):
    from backend import content
    monkeypatch.setenv("ANTHROPIC_API_KEY", "test")
    monkeypatch.setenv("TAVILY_API_KEY", "test")

    def over(body):
        raise usage.BudgetExceeded("Daily AI budget of $2.00 reached.")

    monkeypatch.setattr(content, "plan_week", over)
    req = {"website": "https://x.example", "business_type": "gym", "neighborhood": "NW"}
    res = TestClient(app).post("/api/content-plan", json={"request": req})
    assert res.status_code == 429 and "budget" in res.json()["detail"]
