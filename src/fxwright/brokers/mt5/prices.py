"""Prices of MetaTrader 5 for the screens: every symbol, live quotes and the forming bar."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

import numpy as np

from fxwright.brokers.base import Funds
from fxwright.domain import CHART_TIMEFRAMES, Bars, Instrument, SymbolSpec

if TYPE_CHECKING:
    from fxwright.brokers.mt5.adapter import MT5Broker

_FULL_TRADING = 4  # SYMBOL_TRADE_MODE_FULL
# The terminal sends quotes only for symbols in its Market Watch. Some brokers list thousands.
_MOST_WATCHED = 300


class MT5Prices:
    """Shares the connection rules of the broker adapter, but only reads."""

    def __init__(self, broker: MT5Broker) -> None:
        self._broker = broker

    def connect(self) -> None:
        self._broker.connect()

    def close(self) -> None:
        self._broker.close()

    def timeframes(self) -> list[str]:
        return list(CHART_TIMEFRAMES)

    def catalog(self) -> list[Instrument]:
        found = [s for s in self._broker.need("symbols_get") if s.trade_mode]
        for info in found[:_MOST_WATCHED]:
            if not info.visible:
                self._broker.module.symbol_select(info.name, True)
        return [_instrument(info) for info in found]

    def quotes(self, symbols: list[str]) -> dict[str, tuple[float, float]]:
        out = {}
        for name in symbols:
            tick = self._broker.module.symbol_info_tick(name)
            if tick is not None and tick.bid > 0:
                out[name] = (float(tick.bid), float(tick.ask))
        return out

    def candles(self, symbol: str, timeframe: str, count: int, end: float | None = None) -> Bars:
        return self._broker.rates(symbol, timeframe, count, 0, end)

    def spec(self, symbol: str) -> SymbolSpec:
        return self._broker.spec(symbol)

    def ping_ms(self) -> float:
        return float(self._broker.need("terminal_info").ping_last) / 1000  # in microseconds

    def funds(self) -> Funds:
        account = self._broker.need("account_info")
        profits = {p.ticket: p.profit for p in self._broker.positions()}
        return Funds(account.equity, account.balance, profits)


def _instrument(info: Any) -> Instrument:
    group, _, _ = info.path.partition("\\")
    return Instrument(
        name=info.name,
        description=info.description,
        group=group if group != info.name else "",
        digits=info.digits,
        bid=info.bid,
        ask=info.ask,
        change=float(np.nan_to_num(info.price_change)),
        high=info.bidhigh,
        low=info.bidlow,
        tradable=info.trade_mode == _FULL_TRADING,
    )
