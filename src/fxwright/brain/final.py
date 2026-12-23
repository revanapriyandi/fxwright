"""One last look at an idea that passed, on the days after its test.

Whoever looks at these days twice chooses with them, and then they prove nothing. So the result is
kept, and shown again instead of computed again.
"""

from __future__ import annotations

from datetime import date
from typing import Any

from fxwright.brain.hypothesis import Hypothesis, Notebook, cut, trades_of
from fxwright.brain.identity import of_prices
from fxwright.brain.statistics import deflated_sharpe, weekly
from fxwright.brokers.sim import Market
from fxwright.config import Config
from fxwright.domain import FatalError

_LEAST = 30


def final_look(
    idea: Hypothesis,
    data: dict[str, Market],
    config: Config,
    notebook: Notebook,
    today: date,
    now: float,
) -> dict[str, Any]:
    rows = [row for row in notebook.rows() if row["rule"] == idea.rule]
    for row in rows:
        if row.get("is_final"):
            return {**row, "is_known": True}
    if not any(row["passed"] for row in rows):
        raise FatalError("Only an idea that passed its test gets a final look.")
    if today <= idea.until:
        raise FatalError(f"There are no days after {idea.until} yet.")
    later = idea.model_copy(update={"since": idea.until, "until": today})
    data = cut(later, data)
    trades = trades_of(later, data, config)
    if len(trades.r) < _LEAST:
        raise FatalError(
            f"Only {len(trades.r)} trades since {idea.until}, and it takes {_LEAST}. "
            "Try again later; nothing was looked at."
        )
    # Nothing was chosen with these days, so there is one attempt only.
    confidence = deflated_sharpe(weekly(trades.entry, trades.r), 1)
    mean, least = float(trades.r.mean()), config.brain.learning.min_confidence
    row = {
        "time": now,
        "name": idea.name,
        "why": idea.why,
        "rule": idea.rule,
        "data": of_prices(data),
        "is_final": True,
        "days": [str(idea.until), str(today)],
        "passed": mean > 0 and confidence >= least,
        "stats": {
            "trades": float(len(trades.r)),
            "mean_r": mean,
            "mean_cost_r": float(trades.cost.mean()),
            "confidence": confidence,
        },
        "reasons": [] if confidence >= least else [f"confidence {confidence:.0%} < {least:.0%}"],
    }
    notebook.add(row)
    return {**row, "is_known": False}
