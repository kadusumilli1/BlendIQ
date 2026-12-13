"""Which model answers which task, and what it costs. Owned by Person 4.

The task is the name of the answer schema, so callers only pass the schema to
ask_json(). There is no default model: an unlisted schema is an error.

Opus is never a starting route. It is reached only when a cheaper model's answer
fails schema validation (see NEXT_MODEL).
"""
from dataclasses import dataclass

HAIKU = "claude-haiku-5-5"
SONNET = "claude-sonnet-5-5"
OPUS = "claude-opus-5-5"

# One step up, taken only after a truncated or invalid answer.
NEXT_MODEL = {HAIKU: SONNET, SONNET: OPUS}
ESCALATED_EFFORT = "medium"
# A ceiling, not a spend. A low one truncates answers and forces a costlier retry.
MAX_TOKENS = 16000


@dataclass(frozen=True)
class Route:
    model: str
    effort: str        # always set: Sonnet would otherwise default to high
    reuse: bool = True  # answer a repeated request from the saved answer


ROUTES: dict[str, Route] = {
    "_CandidatePick": Route(HAIKU, "low"),           # pick competitors
    "SharedList": Route(HAIKU, "high"),              # find shared lines
    "RewriteList": Route(SONNET, "low"),             # rewrite lines
    "GapList": Route(HAIKU, "medium"),               # read reviews
    "PitchList": Route(HAIKU, "medium"),             # short pitches
    "EventList": Route(HAIKU, "medium"),             # local events
    "PermitList": Route(SONNET, "medium"),           # permits
    "PostList": Route(SONNET, "low", reuse=False),   # "Write new posts" must be new
}

# USD per million tokens (input, output), Anthropic first-party rates, 2026-11.
# Haiku's higher tier applies to prompts over 100K tokens.
PRICES = {HAIKU: (0.10, 0.50), SONNET: (2.00, 10.00), OPUS: (4.00, 20.00)}
HAIKU_LONG_PRICE = (0.50, 2.50)
# A model not listed above, such as a refusal fallback. Set high so the cap still holds.
UNKNOWN_PRICE = (10.00, 50.00)


class UnroutedTask(KeyError):
    pass


def route_for(schema: type) -> Route:
    try:
        return ROUTES[schema.__name__]
    except KeyError:
        raise UnroutedTask(f"No model route for {schema.__name__}. Add it to backend/model_routes.py.") from None


def cost_usd(model: str, input_tokens: int, output_tokens: int) -> float:
    """Price one call. A dated ID ("claude-haiku-5-5-20261101") is priced as its family."""
    family = next((m for m in PRICES if model == m or model.startswith(f"{m}-2")), None)
    price_in, price_out = PRICES.get(family, UNKNOWN_PRICE)
    if family == HAIKU and input_tokens > 100_000:
        price_in, price_out = HAIKU_LONG_PRICE
    return (input_tokens * price_in + output_tokens * price_out) / 1_000_000
