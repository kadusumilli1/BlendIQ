"""Paid check: do the routed models find and rewrite shared lines as well as Opus? Owned by Person 4.

It calls the real Claude API with your key and costs money. It stops at LIMIT_USD.

    python -m backend.check_routes --smoke   # one Haiku and one Sonnet call
    python -m backend.check_routes           # both, then the same work on Opus

The shops are the fictional ones in data/sample_run.json, so the right answers are known.
"""
import json
import os
import sys
from pathlib import Path

from dotenv import load_dotenv

from backend import analyzer, model_routes, usage
from backend.models import VoiceProfile

ROOT = Path(__file__).resolve().parent.parent
LIMIT_USD = 0.60  # checked before each call, so one Opus call can end a little above it

# Lines no competitor shares. A model that pairs one of these is wrong.
OWN_ONLY = [
    "Rosa has pulled shots on Manor Road since 2014 and still cups every batch.",
    "Our beans come from one family farm in Huila, Colombia.",
    "We roast on Tuesday mornings in a 12-pound roaster you can see from the counter.",
    "Grab the porch swing out front; the Wi-Fi password is on the chalkboard.",
    "Every first Friday, neighbors hang their art on our walls and keep every dollar.",
    "Our kolaches sell out by nine on Saturdays.",
]
THEIRS_ONLY = [
    "Order ahead in our app and skip the line.",
    "We now pour twelve beers on tap after four o'clock.",
    "Book the back room for your next birthday party.",
]


def sample():
    run = json.loads((ROOT / "data" / "sample_run.json").read_text())
    owner_url = run["request"]["website"]
    owner_text = "\n".join([s["owner_line"] for s in run["shared"]] + OWN_ONLY)
    pages = {c["url"]: [] for c in run["competitors"]}
    expected = set()
    for s in run["shared"]:
        for m in s["matches"]:
            pages[m["url"]].append(m["line"])
            expected.add((s["owner_line"], m["line"]))
    names = {c["url"]: c["name"] for c in run["competitors"]}
    pages = {url: "\n".join(lines + THEIRS_ONLY) for url, lines in pages.items()}
    voice = VoiceProfile(**run["request"]["voice"])
    lines = [s["owner_line"] for s in run["shared"]]
    return owner_url, owner_text, names, pages, expected, lines, voice


def use(model: str | None) -> None:
    """Send every checked task to `model`, or to its own route. Never a saved answer."""
    for task, route in ROUTED.items():
        model_routes.ROUTES[task] = model_routes.Route(model or route.model, "medium" if model else route.effort, reuse=False)


ROUTED = {task: model_routes.ROUTES[task] for task in ("SharedList", "RewriteList")}


def check(label: str, model: str | None, smoke: bool) -> None:
    owner_url, owner_text, names, pages, expected, lines, voice = sample()
    use(model)
    urls = list(pages)[:1] if smoke else list(pages)
    found = set()
    for url in urls:
        for shared in analyzer._compare_one(owner_url, owner_text, names[url], url, pages[url]):
            found |= {(shared.owner_line, m.line) for m in shared.matches}
    want = {(o, t) for o, t in expected if any(t in pages[u] for u in urls)}
    print(f"\n== {label}: shared lines ==")
    print(f"found {len(found & want)} of {len(want)} expected pairs, {len(found - want)} extra")
    for o, t in sorted(found - want):
        print(f"  extra: {o!r} ~ {t!r}")
    for o, t in sorted(want - found):
        print(f"  missed: {o!r} ~ {t!r}")
    print(f"== {label}: rewrites ==")
    for batch in ([lines[:2]] if smoke else [lines[:2], lines[2:]]):
        for r in analyzer._rewrite_batch(owner_url, owner_text, batch, voice):
            print(f"  never_say_ok={r.badges.no_never_say} source_ok={r.source_url == owner_url}\n"
                  f"    after: {r.after}\n    fact:  {r.fact_used}")


def main() -> None:
    load_dotenv(ROOT / ".env")
    if not os.getenv("ANTHROPIC_API_KEY"):
        sys.exit("ANTHROPIC_API_KEY is not set in .env.")
    before = usage.spent_today()
    os.environ["BLENDIQ_DAILY_BUDGET_USD"] = str(before + LIMIT_USD)
    smoke = "--smoke" in sys.argv
    try:
        check("routed models", None, smoke)
        if not smoke:
            check("Opus", model_routes.OPUS, smoke)
    finally:
        print(f"\nThis run cost ${usage.spent_today() - before:.4f}")
        print(usage.report())


if __name__ == "__main__":
    main()
