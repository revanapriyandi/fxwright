"""Draws pictures and stores their numbers for the web interface."""

from __future__ import annotations

import logging
import shutil
from datetime import UTC, datetime
from pathlib import Path

from fxwright.brain.core import Brain, StrategyModel
from fxwright.brain.forecast import AIForecast, Forecaster
from fxwright.brain.market_state import CONTEXT_BARS
from fxwright.brokers.base import Broker
from fxwright.charts import learning_chart, outlook_chart, outlook_data
from fxwright.config import Config, MarketConfig
from fxwright.domain import Bars, BrokerError
from fxwright.notify import Notifier
from fxwright.store import Store

log = logging.getLogger(__name__)


class Artist:
    """A drawing problem must never stop trading, so every method swallows its errors."""

    def __init__(
        self, config: Config, broker: Broker, store: Store, brain: Brain, notify: Notifier
    ) -> None:
        self._config, self._broker, self._store = config, broker, store
        self._brain, self._notify = brain, notify
        self._folder = config.data_dir / "charts"

    def all_outlooks(self) -> None:
        for market in self._config.markets:
            try:
                bars = self._broker.bars(market.symbol, market.timeframe, CONTEXT_BARS)
            except BrokerError as exc:
                log.warning("No outlook for %s yet: %s", market.symbol, exc)
                continue
            if len(bars):
                self.outlook(market, bars, "waiting for the next bar")

    def outlook(self, market: MarketConfig, bars: Bars, outcome: str) -> None:
        """Called after every closed bar."""
        try:
            positions = self._broker.positions()
            position = next((p for p in positions if p.symbol == market.symbol), None)
            data = outlook_data(
                market.symbol,
                market.timeframe,
                bars,
                self._forecaster(market),
                self._brain.context,
                self._broker.spec(market.symbol),
                position,
                outcome,
            )
            self._store.set(f"outlook:{market.symbol}", data)
            path = self._folder / f"outlook_{market.symbol}.png"
            outlook_chart(path, bars, data, position)
            if outcome == "opened":
                self._keep(path, market.symbol, int(bars.time[-1]))
        except Exception:
            log.exception("Drawing the outlook failed")

    def _forecaster(self, market: MarketConfig) -> Forecaster | None:
        if AIForecast.name not in market.strategies:
            return None
        strategy = self._brain.strategy(market, AIForecast.name)
        return strategy.forecaster if isinstance(strategy, AIForecast) else None

    def _keep(self, picture: Path, symbol: str, bar_time: int) -> None:
        """The picture of a new trade stays, while the outlook is redrawn on the next bar."""
        stamp = datetime.fromtimestamp(bar_time, UTC).strftime("%Y%m%d_%H%M")
        copy = self._folder / "trades" / f"{stamp}_{symbol}.png"
        copy.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(picture, copy)
        self._notify(f"Chart of the new {symbol} trade, {stamp} UTC", copy)

    def learning(self, models: list[StrategyModel]) -> None:
        try:
            for market in self._config.markets:
                mine = [m for m in models if m.symbol == market.symbol]
                path = self._folder / f"learning_{market.symbol}.png"
                learning_chart(path, market.symbol, mine)
        except Exception:
            log.exception("Drawing the learning report failed")
