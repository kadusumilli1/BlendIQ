"""One shared helper for Claude calls that return validated JSON. Owned by Person 4."""
import os
from typing import TypeVar

import anthropic
from pydantic import BaseModel

MODEL = os.getenv("BLENDIQ_MODEL", "claude-opus-5-5")
T = TypeVar("T", bound=BaseModel)


class ClaudeRefused(RuntimeError):
    pass


def ask_json(prompt: str, schema: type[T], system: str = "") -> T:
    """Send one prompt and return a parsed, schema-validated object."""
    client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from env
    response = client.messages.parse(
        model=MODEL,
        max_tokens=16000,
        system=system or "You are a precise analyst. Return only the requested JSON.",
        messages=[{"role": "user", "content": prompt}],
        output_format=schema,
    )
    if response.stop_reason == "refusal":
        raise ClaudeRefused(f"Claude declined the request ({response.stop_details})")
    return response.parsed_output
