"""One shared helper for Claude calls that return validated JSON. Owned by Person 4.

The model comes from model_routes.py (by schema name), spend is logged and capped
by usage.py, and a repeated request is answered from cache/.
"""
import hashlib
import json
import os
import threading
import time
from pathlib import Path
from typing import TypeVar

import anthropic
from pydantic import BaseModel, ValidationError

from backend import usage
from backend.model_routes import ESCALATED_EFFORT, HAIKU, MAX_TOKENS, NEXT_MODEL, Route, cost_usd, route_for

ANSWER_DIR = Path(__file__).resolve().parent.parent / "cache"
ANSWER_TTL_SECONDS = 7 * 24 * 3600
T = TypeVar("T", bound=BaseModel)


class ClaudeRefused(RuntimeError):
    pass


class BadAnswer(RuntimeError):
    """The answer was truncated or did not match the schema, on every model tried."""


def ask_json(prompt: str, schema: type[T], system: str = "") -> T:
    """Send one prompt and return a parsed, schema-validated object."""
    route = route_for(schema)
    system = system or "You are a precise analyst. Return only the requested JSON."
    json_schema = anthropic.transform_schema(schema)
    saved = ANSWER_DIR / f"llm-{_key(route, system, prompt, json_schema)}.json"

    if route.reuse:
        answer = _load(saved, schema)
        if answer is not None:
            usage.record(task=schema.__name__, model=route.model, cost_usd=0.0, cached=True)
            return answer

    model, effort = route.model, route.effort
    client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from env
    while True:
        usage.check_budget()
        response = _call(client, model, effort, system, prompt, json_schema)
        _record(schema.__name__, model, effort, response)
        if response.stop_reason == "refusal":
            raise ClaudeRefused(f"Claude declined the request ({response.stop_details})")
        text = "".join(block.text for block in response.content if block.type == "text")
        if response.stop_reason == "model_context_window_exceeded":
            # The prompt is too big. A costlier model would be billed for the same failure.
            raise BadAnswer(f"The {schema.__name__} prompt is too large for {model}")
        if response.stop_reason != "max_tokens":
            try:
                answer = schema.model_validate_json(text)
                break
            except ValidationError:
                pass
        if model not in NEXT_MODEL:
            raise BadAnswer(f"No valid {schema.__name__} answer from {model} ({response.stop_reason})")
        model, effort = NEXT_MODEL[model], ESCALATED_EFFORT

    if route.reuse:
        saved.parent.mkdir(exist_ok=True)
        # Write then rename, so a parallel call never reads half an answer.
        part = saved.with_suffix(f".{threading.get_ident()}.tmp")
        part.write_text(answer.model_dump_json())
        os.replace(part, saved)
    return answer


def _call(client, model, effort, system, prompt, json_schema):
    request = dict(
        model=model,
        max_tokens=MAX_TOKENS,
        system=system,
        messages=[{"role": "user", "content": prompt}],
        output_config={"effort": effort, "format": {"type": "json_schema", "schema": json_schema}},
    )
    if model == HAIKU:  # Haiku has no server-side refusal fallback
        return client.messages.create(**request)
    return client.beta.messages.create(**request, betas=["server-side-fallback-2026-07-01"],
                                       fallbacks="default")


def _record(task: str, model: str, effort: str, response) -> None:
    u = response.usage
    # Prompt caching is not used; any cache tokens are priced as input (an upper bound).
    cache_read = u.cache_read_input_tokens or 0
    cache_write = u.cache_creation_input_tokens or 0
    usage.record(
        task=task, model=model, served_model=response.model, effort=effort,
        input_tokens=u.input_tokens, output_tokens=u.output_tokens,
        cache_read_tokens=cache_read, cache_write_tokens=cache_write,
        cost_usd=cost_usd(response.model, u.input_tokens + cache_read + cache_write, u.output_tokens),
        cached=False, stop_reason=response.stop_reason, request_id=getattr(response, "_request_id", None),
    )


def _key(route: Route, system: str, prompt: str, json_schema: dict) -> str:
    raw = json.dumps([route.model, route.effort, system, prompt, json_schema], sort_keys=True)
    return hashlib.sha256(raw.encode()).hexdigest()[:16]


def _load(path: Path, schema: type[T]) -> T | None:
    try:
        if time.time() - path.stat().st_mtime > ANSWER_TTL_SECONDS:
            return None
        return schema.model_validate_json(path.read_text())
    except (OSError, ValidationError):
        return None
