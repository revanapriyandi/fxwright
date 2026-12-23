"""What several commands need."""

from __future__ import annotations

import argparse
import time
from collections.abc import Callable
from typing import NamedTuple, Protocol

from fxwright.brain.core import StrategyModel
from fxwright.brokers import create_broker
from fxwright.brokers.sim import Market
from fxwright.config import Config
from fxwright.data.context import ContextTable, GlobalContext, empty_table
from fxwright.data.history import History
from fxwright.service import (
    price_source,
)
from fxwright.service.pool import Pool, fetch_pool
from fxwright.store import Store
from fxwright.synthetic import synthetic_market

Command = Callable[[argparse.Namespace], int]


class Add(Protocol):
    """Adds one command to the parser and returns it for its options."""

    def __call__(self, name: str, run: Command, text: str) -> argparse.ArgumentParser: ...


def open_store(config: Config) -> Store:
    return Store(config.data_dir / "fxwright.db")


def open_history(config: Config) -> History:
    return History(config.data_dir / "history.db", price_source(config))


def global_context(config: Config) -> GlobalContext | None:
    if not config.brain.use_global_context:
        return None
    return GlobalContext(config.data_dir / "context.json")


class Loaded(NamedTuple):
    data: dict[str, Market]
    context: ContextTable
    pool: Pool  # more markets, only to learn from


def load_data(config: Config, synthetic: bool, to_learn: bool = False) -> Loaded:
    if synthetic:
        markets = {
            m.symbol: synthetic_market(timeframe=m.timeframe, trend=0.15, seed=i)
            for i, m in enumerate(config.markets)
        }
        return Loaded(markets, empty_table(), {})
    context, history, broker = global_context(config), open_history(config), create_broker(config)
    if context:
        context.refresh(time.time())
    years = config.brain.learning.history_years
    broker.connect()
    try:
        data = {
            m.symbol: history.update(broker, m.symbol, m.timeframe, years) for m in config.markets
        }
        pool = fetch_pool(config, broker, history) if to_learn else {}
    finally:
        broker.close()
    return Loaded(data, context.table if context else empty_table(), pool)


def beside_a_coin(stats: dict[str, float]) -> str:
    return (
        f"a random direction at the same moments: {stats['random_mean_r']:+.3f}R, and at least as "
        f"good in {stats['random_as_good']:.0%} of the tries"
    )


def print_models(models: list[StrategyModel]) -> None:
    for m in models:
        s = m.stats
        print(
            f"{'PASS' if m.qualified else 'fail'}  {m.symbol:<10} {m.strategy:<18} "
            f"n={s['trades']:.0f} mean={s['mean_r']:+.3f}R "
            f"(before costs {s['mean_r'] + s['mean_cost_r']:+.3f}R) pf={s['profit_factor']:.2f} "
            f"confidence={s['confidence']:.0%} loss={s['loss_probability']:.0%}"
        )
        print(f"      {beside_a_coin(s)}")
        print(f"      result {m.identity}, attempt {s['trials']:.0f}")
        if m.reasons:
            print(f"      {'; '.join(m.reasons)}")
