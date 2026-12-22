"""Learned models in the database."""

from __future__ import annotations

from fxwright.brain.core import StrategyModel
from fxwright.config import Config
from fxwright.store import Store

GROWTH = "growth"
_MOST_KEPT = 200


def save_models(store: Store, models: list[StrategyModel], fingerprint: str, now: float) -> None:
    for model in models:
        store.save_model(model)
    store.set("learned", {"time": now, "fingerprint": fingerprint})
    # The result on unseen prices after every round of learning shows whether it gets better.
    rows = [
        {
            "symbol": model.symbol,
            "strategy": model.strategy,
            "factor": model.stats.get("profit_factor"),
            "qualified": model.qualified,
        }
        for model in models
    ]
    store.set(GROWTH, [*store.get(GROWTH, []), {"time": now, "rows": rows}][-_MOST_KEPT:])


def load_models(store: Store) -> list[StrategyModel]:
    return [StrategyModel(**body) for body in store.models()]


def price_source(config: Config) -> str:
    """Prices, spreads and clocks differ per broker server, so history is kept apart."""
    b = config.broker
    return f"{b.type}|{b.server or 'terminal'}|{b.server_timezone}{b.server_offset_hours:+g}"
