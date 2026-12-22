"""What the AI wants to do, turned into a trade that fits the settings, or into a reason against it.

The AI names a direction, a stop and a target. Everything that can cost money is decided here and in
risk.py: the size, the limits, and whether it may act at all.
"""

from __future__ import annotations

from typing import Any, Literal, NamedTuple

from fxwright.brain.experience import is_failing
from fxwright.config import Config
from fxwright.domain import Signal, SymbolSpec, Tick
from fxwright.store import Store

STRATEGY = "ai_agent"  # its name in the journal, next to those of the strategies
LEAST_SHARE = 0.1
_RECORD = 50
_LEAST_REWARD = 0.5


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


def record(store: Store) -> dict[str, Any]:
    """How the AI's own trades went, in multiples of the risk."""
    results = store.recent_r("", STRATEGY, 0, _RECORD)
    return {
        "trades": len(results),
        "mean_r": round(sum(results) / len(results), 2) if results else None,
        "won": sum(r > 0 for r in results),
        "failing": is_failing(results),
    }


def mandate(config: Config, store: Store) -> Mandate:
    """How far the AI may go right now. Real money takes a yes of its own and a decent record."""
    agent = config.agent
    if agent.permission == "look":
        return Mandate("look")
    if agent.permission == "suggest":
        return Mandate("ask")
    if config.mode == "live":
        if not agent.accept_live_risk:
            return Mandate("ask", "Acting alone with real money still needs your yes.")
        if record(store)["failing"]:
            return Mandate("ask", "Its latest trades lost clearly, so it asks before every trade.")
    return Mandate("act")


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
