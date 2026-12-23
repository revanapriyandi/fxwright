"""Learned models in the database."""

from __future__ import annotations

from fxwright.brain.core import StrategyModel
from fxwright.config import Config
from fxwright.store import Store

GROWTH = "growth"
_MOST_KEPT = 200
_OLDEST = 90 * 86_400  # seconds; after that the newer model wins in any case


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


def choose(old: list[StrategyModel], new: list[StrategyModel]) -> list[StrategyModel]:
    """A retrained model has to beat the one before it. See docs/research.md, rule R24.

    Both were judged on prices they had not seen. A new model that failed there always replaces the
    old one: the longer history is the better judge, and nothing trades on outdated proof.
    """
    known = {(model.symbol, model.strategy): model for model in old}
    chosen = []
    for model in new:
        before = known.get((model.symbol, model.strategy))
        is_rival = before is not None and before.qualified and model.qualified
        if before is None or not is_rival or model.created - before.created > _OLDEST:
            chosen.append(model)
            continue
        is_better = model.stats["profit_factor"] >= before.stats["profit_factor"]
        chosen.append(model if is_better else before)
    return chosen


def load_models(store: Store) -> list[StrategyModel]:
    return [StrategyModel(**body) for body in store.models()]


def price_source(config: Config) -> str:
    """Prices, spreads and clocks differ per broker server, so history is kept apart."""
    b = config.broker
    return f"{b.type}|{b.server or 'terminal'}|{b.server_timezone}{b.server_offset_hours:+g}"
