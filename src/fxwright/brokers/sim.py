"""Simulated broker for backtesting and learning. Same contract as a real broker.

Pessimistic rules: entries fill at the next bar's open plus spread and slippage; when SL and TP
are both touched within one bar the SL wins; a gap through the SL fills at the open.
"""

from __future__ import annotations

from dataclasses import dataclass, replace

import numpy as np

from fxwright.brokers.base import Prices
from fxwright.config import CostConfig
from fxwright.domain import (
    TIMEFRAMES,
    Account,
    Bars,
    ClosedTrade,
    FatalError,
    Order,
    Position,
    SendResult,
    SendStatus,
    SymbolSpec,
    Tick,
)
from fxwright.swap import nights


@dataclass(frozen=True, slots=True)
class Market:
    bars: Bars
    spec: SymbolSpec


class SimBroker:
    def __init__(self, markets: dict[str, Market], costs: CostConfig, balance: float) -> None:
        self._markets = markets
        self._costs = costs
        self._balance = balance
        self._now = 0
        self._index = dict.fromkeys(markets, 0)
        self._bar_seconds = {s: int(np.diff(m.bars.time).min()) for s, m in markets.items()}
        self._open: dict[int, Position] = {}
        self._closed: dict[int, ClosedTrade] = {}
        self._tags: dict[str, int] = {}
        self._next_ticket = 1

    # --- simulated clock ---
    def timeline(self) -> list[int]:
        times = np.unique(np.concatenate([m.bars.time for m in self._markets.values()]))
        return [int(t) for t in times]

    def set_time(self, now: int) -> None:
        self._now = now
        for symbol, market in self._markets.items():
            i, times = self._index[symbol], market.bars.time
            while i < len(times) and times[i] < now:
                i += 1
            self._index[symbol] = i

    def settle(self) -> None:
        """Play out the current bar: check SL/TP for every open position."""
        for position in list(self._open.values()):
            bar = self._current(position.symbol)
            if bar is None:
                continue
            open_, high, low, spread = bar
            slip = self._slip(position.symbol)
            # Longs close at the bid, shorts at the ask.
            shift = 0.0 if position.side > 0 else spread
            adverse, favourable = (low, high) if position.side > 0 else (high, low)
            if position.side * (adverse + shift - position.sl) <= 0:
                gapped = position.side * (open_ + shift - position.sl) < 0
                price = open_ + shift if gapped else position.sl
                self._finish(position, price - position.side * slip)
            elif position.tp and position.side * (favourable + shift - position.tp) >= 0:
                self._finish(position, position.tp)

    # --- Broker contract ---
    def connect(self) -> None: ...

    def close(self) -> None: ...

    def now(self) -> float:
        return float(self._now)

    def account(self) -> Account:
        floating = sum(p.profit for p in self.positions())
        equity = self._balance + floating
        return Account(self._balance, equity, equity, "USD", is_demo=True)

    def spec(self, symbol: str) -> SymbolSpec:
        return self._markets[symbol].spec

    def symbols(self) -> list[str]:
        return list(self._markets)

    def tick(self, symbol: str) -> Tick | None:
        bar = self._current(symbol)
        if bar is None:
            return None
        open_, _, _, spread = bar
        return Tick(self._now, open_, open_ + spread)

    def bars(self, symbol: str, timeframe: str, count: int) -> Bars:
        if symbol not in self._markets:
            raise FatalError(f"There are no prices for {symbol}")
        i, bars = self._index[symbol], self._markets[symbol].bars
        wanted, own = TIMEFRAMES[timeframe], self._bar_seconds[symbol]
        if wanted == own:
            return bars[max(0, i - count) : i]
        if wanted < own:
            raise FatalError(f"There are no bars shorter than {own // 60} minutes")
        ratio = wanted // own
        merged = merge(bars[max(0, i - (count + 1) * ratio) : i], wanted)
        is_open = len(merged) > 0 and int(merged.time[-1]) + wanted > self._now
        return (merged[:-1] if is_open else merged)[-count:]

    def positions(self) -> list[Position]:
        return [replace(p, profit=self._floating(p)) for p in self._open.values()]

    def foreign(self) -> list[Position]:
        return []

    def send(self, order: Order) -> SendResult:
        tick = self.tick(order.symbol)
        if tick is None:
            return SendResult(SendStatus.REJECTED, message="market closed")
        price = (tick.ask if order.side > 0 else tick.bid) + order.side * self._slip(order.symbol)
        ticket, self._next_ticket = self._next_ticket, self._next_ticket + 1
        self._open[ticket] = Position(
            ticket=ticket,
            symbol=order.symbol,
            side=order.side,
            volume=order.volume,
            open_price=price,
            open_time=self._now,
            sl=order.sl,
            tp=order.tp,
            tag=order.tag,
        )
        self._tags[order.tag] = ticket
        return SendResult(SendStatus.FILLED, ticket, price)

    def close_position(self, position: Position) -> SendResult:
        tick = self.tick(position.symbol)
        current = self._open.get(position.ticket)
        if tick is None or current is None:
            return SendResult(
                SendStatus.REJECTED, message="market closed or position already closed"
            )
        price = tick.bid if position.side > 0 else tick.ask
        price -= position.side * self._slip(position.symbol)
        self._finish(current, price)
        return SendResult(SendStatus.FILLED, position.ticket, price)

    def protect(self, position: Position, stop: float) -> SendResult:
        self._open[position.ticket] = replace(self._open[position.ticket], sl=stop)
        return SendResult(SendStatus.FILLED, position.ticket)

    def closed_trade(self, ticket: int) -> ClosedTrade | None:
        return self._closed.get(ticket)

    def find_ticket(self, tag: str, since: float) -> int | None:
        return self._tags.get(tag)

    def cash_flows(self, since: float) -> dict[int, float]:
        return {}

    def prices(self) -> Prices:
        raise FatalError("The simulator has no live prices.")

    # --- internal ---
    def _current(self, symbol: str) -> tuple[float, float, float, float] | None:
        if symbol not in self._markets:
            raise FatalError(f"There are no prices for {symbol}")
        bars, i = self._markets[symbol].bars, self._index[symbol]
        if i >= len(bars) or bars.time[i] != self._now:
            return None
        floor = self._costs.min_spread_ticks * self._markets[symbol].spec.tick_size
        return (
            float(bars.open[i]),
            float(bars.high[i]),
            float(bars.low[i]),
            max(float(bars.spread[i]), floor),
        )

    def _slip(self, symbol: str) -> float:
        return self._costs.slippage_ticks * self._markets[symbol].spec.tick_size

    def _floating(self, p: Position) -> float:
        market, i = self._markets[p.symbol], self._index[p.symbol]
        price = float(market.bars.open[min(i, len(market.bars) - 1)])
        return self._pnl(p, price)

    def _pnl(self, p: Position, price: float) -> float:
        spec = self._markets[p.symbol].spec
        gross = p.side * spec.money(price - p.open_price, p.volume)
        cost = self._costs.commission_per_lot + self.swap(p.symbol, p.side, p.open_time, self._now)
        return gross - cost * p.volume

    def swap(self, symbol: str, side: int, opened: float, closed: float) -> float:
        """What one lot pays for the nights between two moments."""
        charge = self._markets[symbol].spec.nightly_charge(side) + self._costs.swap_per_lot_night
        return charge * float(nights(int(opened), int(closed))) if charge else 0.0

    def _finish(self, p: Position, price: float) -> None:
        pnl = self._pnl(p, price)
        self._balance += pnl
        del self._open[p.ticket]
        self._closed[p.ticket] = ClosedTrade(p.ticket, pnl, self._now, price)


def merge(bars: Bars, seconds: int) -> Bars:
    starts = np.flatnonzero(np.diff(bars.time // seconds, prepend=-1))
    ends = np.append(starts[1:], len(bars)) - 1
    return Bars(
        bars.time[starts] // seconds * seconds,
        bars.open[starts],
        np.maximum.reduceat(bars.high, starts),
        np.minimum.reduceat(bars.low, starts),
        bars.close[ends],
        bars.spread[starts],
    )
