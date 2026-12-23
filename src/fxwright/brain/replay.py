"""Trade one strategy through history with the decision code of live trading."""

from __future__ import annotations

from dataclasses import dataclass, fields

import numpy as np

from fxwright.brain.core import propose
from fxwright.brain.market_state import CONTEXT_BARS, FEATURES
from fxwright.brain.strategies import Strategy
from fxwright.brokers.sim import Market, SimBroker
from fxwright.config import Config, MarketConfig
from fxwright.domain import TIMEFRAMES, ClosedTrade, FloatArray, Order, SendStatus, Signal, Tick
from fxwright.risk import weekend_near


@dataclass(frozen=True, slots=True)
class Trades:
    entry: FloatArray
    exit: FloatArray
    r: FloatArray  # net result in multiples of risk
    cost: FloatArray  # spread, slippage, commission and swap, also in multiples of risk
    x: FloatArray  # features at entry
    side: FloatArray  # 1 for a buy, -1 for a sell
    other: FloatArray  # net result of the opposite direction at the same moment

    def __getitem__(self, mask: np.ndarray) -> Trades:
        """A selection by mask, or another order by index."""
        return Trades(*(getattr(self, field.name)[mask] for field in fields(self)))


def join_trades(parts: list[Trades]) -> Trades:
    none = np.empty(0)
    every = [Trades(none, none, none, none, np.empty((0, len(FEATURES))), none, none), *parts]
    return Trades(
        *(np.concatenate([getattr(t, field.name) for t in every]) for field in fields(Trades))
    )


def _order(signal: Signal, side: int, tick: Tick) -> Order:
    price = tick.ask if side > 0 else tick.bid
    return Order(
        tag=str(tick.time),
        symbol=signal.symbol,
        side=side,
        volume=1.0,
        sl=price - side * signal.stop_distance,
        tp=price + side * signal.target_distance,
    )


def _ended(
    sim: SimBroker, ticket: int, now: int, until: float, flat_weekend: bool
) -> ClosedTrade | None:
    position = next(iter(sim.positions()), None)
    if position and (now >= until or (flat_weekend and weekend_near(now))):
        sim.close_position(position)
    return sim.closed_trade(ticket)


def _opposite(signal: Signal, data: Market, config: Config, opened: int, until: float) -> float:
    """The money that the other direction would have made, with the same stop, target and end."""
    first, last = np.searchsorted(data.bars.time, [opened, until]).tolist()
    sim = SimBroker(
        {signal.symbol: Market(data.bars[first : last + 1], data.spec)}, config.costs, 0
    )
    ticket = 0
    for now in sim.timeline():
        sim.set_time(now)
        if not ticket:
            tick = sim.tick(signal.symbol)
            assert tick is not None  # noqa: S101 - the trade itself was opened here
            ticket = sim.send(_order(signal, -signal.side, tick)).ticket
        elif done := _ended(sim, ticket, now, until, config.risk.close_before_weekend):
            return done.pnl
        sim.settle()
    done = sim.closed_trade(ticket)  # the prices may end before the trade does
    return done.pnl if done else sim.positions()[0].profit


def replay(strategy: Strategy, market: MarketConfig, data: Market, config: Config) -> Trades:
    """Run one strategy on the simulated broker using the same decision code as live."""
    sim = SimBroker({market.symbol: data}, config.costs, balance=0.0)
    spec, seconds = data.spec, TIMEFRAMES[market.timeframe]
    flat_weekend = config.risk.close_before_weekend
    slippage = 2 * config.costs.slippage_ticks * spec.tick_size
    rows: list[tuple[float, float, float, float, int, float]] = []
    inputs: list[list[float]] = []
    pending: tuple[int, Signal, int, float, float, list[float]] | None = None

    for now in sim.timeline():
        sim.set_time(now)
        if pending is not None:
            ticket, signal, opened, risk, cost, x = pending
            until = opened + strategy.max_hold_bars * seconds
            if done := _ended(sim, ticket, now, until, flat_weekend):
                cost += sim.swap(market.symbol, signal.side, opened, done.close_time)
                other = _opposite(signal, data, config, opened, until) / risk
                rows.append(
                    (opened, done.close_time, done.pnl / risk, cost / risk, signal.side, other)
                )
                inputs.append(x)
                pending = None
        if pending is None:
            bars = sim.bars(market.symbol, market.timeframe, CONTEXT_BARS)
            tick = sim.tick(market.symbol)
            if tick is not None:
                candidate, _ = propose(
                    strategy, market, bars, tick, spec, now, config.brain.max_spread_to_stop
                )
                if candidate and not (flat_weekend and weekend_near(now + 4 * 3600)):
                    s = candidate.signal
                    result = sim.send(_order(s, s.side, tick))
                    if result.status is SendStatus.FILLED:
                        fee = config.costs.commission_per_lot
                        risk = spec.money(s.stop_distance, 1.0) + fee
                        cost = spec.money(tick.spread + slippage, 1.0) + fee
                        pending = (result.ticket, s, now, risk, cost, candidate.features)
        sim.settle()

    entry, exit_, r, cost_r, side, others = np.array(rows, dtype=float).reshape(len(rows), 6).T
    x_all = np.array(inputs, dtype=float).reshape(len(rows), len(FEATURES))
    return Trades(entry, exit_, r, cost_r, x_all, side, others)
