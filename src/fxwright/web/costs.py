"""What a trade costs in each market, and at which hours the prices move."""

from __future__ import annotations

import time
from typing import Any

import numpy as np

from fxwright.brain.market_state import atr
from fxwright.brokers.base import names_at
from fxwright.config import Config, CostConfig
from fxwright.config.schema import FOREX
from fxwright.domain import Bars, BrokerError, FatalError, SymbolSpec
from fxwright.web.feed import Feed

_STOP = 2.0  # usual bars, a common distance
_BARS, _HOURS = 200, 24 * 65
_FRESH = 60.0


def cost_of(
    spec: SymbolSpec, bars: Bars, quote: tuple[float, float] | None, costs: CostConfig
) -> dict[str, Any]:
    """In parts of the risk, so that gold and euro can be compared."""
    usual, spread = atr(bars, 14), float(np.median(bars.spread))
    stop = _STOP * usual
    at_risk = spec.money(stop, 1.0)
    slip = 2 * costs.slippage_ticks * spec.tick_size
    paid = spec.money(spread + slip, 1.0) + costs.commission_per_lot

    def night(side: int) -> float:
        return (spec.nightly_charge(side) + costs.swap_per_lot_night) / at_risk if at_risk else 0.0

    return {
        "tick_size": spec.tick_size,
        "spread_now": quote[1] - quote[0] if quote else None,
        "usual_spread": spread,
        "bar_range": usual,
        "cost_r": paid / at_risk if at_risk else None,
        "cost_money": paid * spec.volume_min,
        "smallest_lot": spec.volume_min,
        "night_buy_r": night(1),
        "night_sell_r": night(-1),
    }


def by_hour(bars: Bars) -> list[dict[str, Any]]:
    """The usual range and spread of each hour of the day, in UTC."""
    hours = bars.time // 3600 % 24
    found = []
    for hour in range(24):
        mask = hours == hour
        if mask.any():
            moved = float(np.median(bars.high[mask] - bars.low[mask]))
            found.append(
                {"hour": hour, "range": moved, "spread": float(np.median(bars.spread[mask]))}
            )
    return found


class Costs:
    def __init__(self, feed: Feed) -> None:
        self._feed = feed
        self._kept: tuple[float, str, dict[str, Any]] = (0.0, "", {})

    def table(self, config: Config) -> dict[str, Any]:
        mine = [m.symbol for m in config.markets]
        timeframe, key = config.markets[0].timeframe, config.model_dump_json(include={"markets"})
        when, before, kept = self._kept
        if time.monotonic() - when < _FRESH and before == key:
            return kept
        names = [*mine, *names_at(self._feed.names(), FOREX, set(mine))]
        quotes = self._feed.live(names)["quotes"]
        rows = []
        for name in names:
            try:
                spec, bars = self._feed.spec(name), self._feed.bars(name, timeframe, _BARS)
            except (BrokerError, FatalError):
                continue  # one market less
            if len(bars) > 20:
                row = cost_of(spec, bars, quotes.get(name), config.costs)
                rows.append({"symbol": name, "mine": name in mine, **row})
        answer = {"timeframe": timeframe, "rows": rows}
        self._kept = (time.monotonic(), key, answer)
        return answer

    def hours(self, symbol: str) -> dict[str, Any]:
        bars = self._feed.bars(symbol, "H1", _HOURS)
        if len(bars) < 24:
            raise FatalError(f"There are not enough hourly prices of {symbol}.")
        days = len(np.unique(bars.time // 86_400))
        tick = self._feed.spec(symbol).tick_size
        return {"symbol": symbol, "tick_size": tick, "days": days, "hours": by_hour(bars)}
