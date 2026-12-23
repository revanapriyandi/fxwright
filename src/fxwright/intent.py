"""What the AI wants to do, turned into a trade that fits the settings, or into a reason against it.

The AI names a direction, a stop and a target. Everything that can cost money is decided here and in
risk.py: the size, the limits, and whether it may act at all.
"""

from __future__ import annotations

from typing import Any, Literal, NamedTuple

import numpy as np

from fxwright.brain.experience import is_failing
from fxwright.config import Config
from fxwright.domain import Bars, Signal, SymbolSpec, Tick
from fxwright.store import Store

STRATEGY = "ai_agent"  # its name in the journal, next to those of the strategies
LEAST_SHARE = 0.1
_RECORD = 50
_LEAST_REWARD = 0.5
_WIDE_SPREAD, _SMALL_SPREAD = 1.5, 0.05  # of the usual one, and of the stop


class Mandate(NamedTuple):
    may: Literal["look", "ask", "act"]
    why: str = ""  # it asks although the owner allowed it to act


class Intent(NamedTuple):
    symbol: str
    side: int
    stop: float
    target: float  # 0: none
    share: float = 1.0  # of the usual risk
    reason: str = ""
    chance: float = 0.0  # to reach the target before the stop, as the AI sees it
    record: str = ""  # whose earlier chances correct this one


def record(store: Store, since: float = 0) -> dict[str, Any]:
    """How the AI's own trades went, in multiples of the risk."""
    results = store.recent_r("", STRATEGY, since, _RECORD)
    return {
        "trades": len(results),
        "mean_r": round(sum(results) / len(results), 2) if results else None,
        "won": sum(r > 0 for r in results),
        "failing": is_failing(results),
    }


def mandate(config: Config) -> Mandate:
    """How far the AI may go. Real money takes a yes of its own, given once in the setup."""
    agent = config.agent
    if agent.permission == "look":
        return Mandate("look")
    if agent.permission == "suggest":
        return Mandate("ask")
    if config.mode == "live" and not agent.accept_live_risk:
        return Mandate("ask", "Acting alone with real money still needs your yes.")
    return Mandate("act")


def spread_problem(bars: Bars, tick: Tick, stop_distance: float) -> str:
    """The spread at news and at night can be several times the usual one of the same hour."""
    if tick.spread <= stop_distance * _SMALL_SPREAD:
        return ""
    hours = bars.time // 3600 % 24
    same = bars.spread[(hours == hours[-1]) & (bars.spread > 0)]
    usual = float(np.median(same)) if len(same) >= 5 else 0.0
    if usual and tick.spread > usual * _WIDE_SPREAD:
        return f"the spread is {tick.spread / usual:.1f} times the usual one of this hour"
    return ""


def to_signal(want: Intent, tick: Tick, spec: SymbolSpec, max_spread: float) -> Signal | str:
    """A signal like that of a strategy, or why this trade makes no sense."""
    entry = tick.ask if want.side > 0 else tick.bid
    distance = want.side * (entry - want.stop)
    reward = want.side * (want.target - entry) if want.target else 0.0
    if want.stop <= 0 or distance <= 0:
        return "the stop is on the wrong side of the price"
    if want.target and reward < distance * _LEAST_REWARD:
        return "the target must be at least half as far as the stop"
    if min(distance, reward or distance) <= spec.min_stop_distance + tick.spread:
        return "stop or target too close"
    if tick.spread > distance * max_spread:
        return f"spread eats {tick.spread / distance:.0%} of the stop"
    return Signal(STRATEGY, want.symbol, want.side, distance, reward, 0)
