"""Markets that the model learns from although nobody trades them."""

from __future__ import annotations

import logging
from collections.abc import Callable

from fxwright.brain.forecast import AIForecast
from fxwright.brokers.base import Broker, names_at
from fxwright.brokers.sim import Market
from fxwright.config import Config
from fxwright.data.history import History
from fxwright.domain import BrokerError, FatalError

log = logging.getLogger(__name__)
Pool = dict[str, dict[str, Market]]  # by timeframe, then by symbol


def fetch_pool(
    config: Config, broker: Broker, history: History, alive: Callable[[], None] = lambda: None
) -> Pool:
    """`alive` is called after every market, because all of them together can take minutes."""
    rules, pool = config.brain.learning, Pool()
    timeframes = {m.timeframe for m in config.markets if AIForecast.name in m.strategies}
    if not timeframes or not rules.learn_from:
        return pool
    offered = broker.symbols()
    for timeframe in sorted(timeframes):
        traded = {m.symbol for m in config.markets if m.timeframe == timeframe}
        pool[timeframe] = {}
        for symbol in names_at(offered, rules.learn_from, traded):
            try:
                pool[timeframe][symbol] = history.update(
                    broker, symbol, timeframe, rules.history_years
                )
            except (BrokerError, FatalError) as exc:  # one market less to learn from
                log.warning("Not learning from %s: %s", symbol, exc)
            alive()
    return pool
