"""What each Claude call cost, and the daily cap. Owned by Person 4.

One JSON line per call in cache/usage.jsonl (gitignored). Never prompt or answer
text, never a key.

    python -m backend.usage     # today's calls and cost per task
"""
import json
import os
import threading
from datetime import datetime
from pathlib import Path

USAGE_LOG = Path(__file__).resolve().parent.parent / "cache" / "usage.jsonl"
DEFAULT_BUDGET_USD = 2.00
_lock = threading.Lock()


class BudgetExceeded(RuntimeError):
    pass


def daily_budget() -> float:
    return float(os.getenv("BLENDIQ_DAILY_BUDGET_USD") or DEFAULT_BUDGET_USD)


def record(**fields) -> None:
    line = json.dumps({"ts": datetime.now().astimezone().isoformat(timespec="seconds"), **fields})
    with _lock:
        USAGE_LOG.parent.mkdir(exist_ok=True)
        with USAGE_LOG.open("a") as f:
            f.write(line + "\n")


def today() -> list[dict]:
    """Today's lines (server local day). A damaged line is skipped."""
    if not USAGE_LOG.exists():
        return []
    day = datetime.now().astimezone().date().isoformat()
    with _lock:  # never read a line another thread is still writing
        text = USAGE_LOG.read_text()
    rows = []
    for line in text.splitlines():
        try:
            row = json.loads(line)
        except ValueError:
            continue
        if str(row.get("ts", "")).startswith(day):
            rows.append(row)
    return rows


def spent_today() -> float:
    return sum(row.get("cost_usd", 0.0) for row in today())


def check_budget() -> None:
    """Refuse a new call once today's spend has reached the cap. Calls already in
    flight finish, so a parallel step can pass the cap by their own cost."""
    budget = daily_budget()
    if spent_today() >= budget:
        raise BudgetExceeded(
            f"Daily AI budget of ${budget:.2f} reached. Saved results still work. It resets at midnight."
        )


def report() -> str:
    by_task: dict[tuple[str, str], list[float]] = {}
    for row in today():
        by_task.setdefault((row.get("task", "?"), row.get("model", "?")), []).append(row.get("cost_usd", 0.0))
    lines = [f"{task:16} {model:20} {len(costs):4} calls  ${sum(costs):.4f}"
             for (task, model), costs in sorted(by_task.items())]
    lines.append(f"Today: ${spent_today():.4f} of ${daily_budget():.2f}")
    return "\n".join(lines)


if __name__ == "__main__":
    print(report())
