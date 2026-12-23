"""How many attempts luck has had. The more there were, the stronger the evidence has to be.

Every strategy ever tried on a market counts, also after the owner moved on to another market, bar
length or cost setting: looking around until something passes is what makes luck look like skill.
"""

from __future__ import annotations

from fxwright.brain.identity import of_settings
from fxwright.config import Config

KEY = "tried"  # in the store: when each combination was tried first
_MONTH = 30 * 86_400
_VARIANTS = 2  # each one is judged with and without its meta filter


def _names(config: Config) -> list[str]:
    learning = config.brain.learning.model_dump(include={"learn_from", "use_indicators", "folds"})
    rules = of_settings(
        config.costs.model_dump(),
        learning,
        config.brain.max_spread_to_stop,
        config.risk.close_before_weekend,
    )[:8]
    return [
        f"{m.symbol} {m.timeframe} {name} {rules}" for m in config.markets for name in m.strategies
    ]


def add(config: Config, tried: dict[str, float], now: float) -> dict[str, float]:
    return dict.fromkeys(_names(config), now) | tried


def count(config: Config, tried: dict[str, float], now: float, researched: int = 0) -> int:
    """`researched`: ideas tested by hand, on the same prices."""
    # Retraining tries again on mostly the same prices, so each month of new ones counts once more.
    # ponytail: a round per month is a judgement call; estimate the correlation if it matters.
    names = _names(config)
    rounds = sum(int(max(now - tried.get(name, now), 0) / _MONTH) for name in names)
    return _VARIANTS * (len(set(names) | set(tried)) + rounds) + researched
