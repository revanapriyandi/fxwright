"""Trade one strategy through history with the decision code of live trading."""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from fxwright.brain.core import propose
from fxwright.brain.market_state import CONTEXT_BARS, FEATURES
from fxwright.brain.strategies import Strategy
from fxwright.brokers.sim import Market, SimBroker
from fxwright.config import Config, MarketConfig
from fxwright.domain import TIMEFRAMES, FloatArray, Order, SendStatus
from fxwright.risk import weekend_near


@dataclass(frozen=True, slots=True)
class Trades:
    entry: FloatArray
    exit: FloatArray
    r: FloatArray  # net result in multiples of risk
    cost: FloatArray  # spread, slippage, commission and swap, also in multiples of risk
    x: FloatArray  # features at entry

    def __getitem__(self, mask: np.ndarray) -> Trades:
        """A selection by mask, or another order by index."""
        return Trades(
            self.entry[mask], self.exit[mask], self.r[mask], self.cost[mask], self.x[mask]
        )


def join_trades(parts: list[Trades]) -> Trades:
    none = np.empty(0)
    empty = Trades(none, none, none, none, np.empty((0, len(FEATURES))))
    every = [empty, *parts]
    return Trades(
        np.concatenate([t.entry for t in every]),
        np.concatenate([t.exit for t in every]),
        np.concatenate([t.r for t in every]),
        np.concatenate([t.cost for t in every]),
        np.concatenate([t.x for t in every]),
    )


def replay(strategy: Strategy, market: MarketConfig, data: Market, config: Config) -> Trades:
    """Run one strategy on the simulated broker using the same decision code as live."""
    sim = SimBroker({market.symbol: data}, config.costs, balance=0.0)
    spec, seconds = data.spec, TIMEFRAMES[market.timeframe]
    flat_weekend = config.risk.close_before_weekend
    slippage = 2 * config.costs.slippage_ticks * spec.tick_size
    rows: list[tuple[float, float, float, float]] = []
    inputs: list[list[float]] = []
    pending: tuple[int, int, float, float, float, list[float]] | None = None

    for now in sim.timeline():
        sim.set_time(now)
        if pending is not None:
            ticket, side, opened, risk, cost, x = pending
            position = next(iter(sim.positions()), None)
            expired = now >= opened + strategy.max_hold_bars * seconds
            if position and (expired or (flat_weekend and weekend_near(now))):
                sim.close_position(position)
            done = sim.closed_trade(ticket)
            if done:
                cost += sim.swap(market.symbol, side, opened, done.close_time)
                rows.append((opened, done.close_time, done.pnl / risk, cost / risk))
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
                    price = tick.ask if s.side > 0 else tick.bid
                    result = sim.send(
                        Order(
                            tag=str(now),
                            symbol=s.symbol,
                            side=s.side,
                            volume=1.0,
                            sl=price - s.side * s.stop_distance,
                            tp=price + s.side * s.target_distance,
                        )
                    )
                    if result.status is SendStatus.FILLED:
                        fee = config.costs.commission_per_lot
                        risk = spec.money(s.stop_distance, 1.0) + fee
                        cost = spec.money(tick.spread + slippage, 1.0) + fee
                        pending = (result.ticket, s.side, now, risk, cost, candidate.features)
        sim.settle()

    table = np.array(rows, dtype=float).reshape(len(rows), 4)
    x_all = np.array(inputs, dtype=float).reshape(len(rows), len(FEATURES))
    return Trades(table[:, 0], table[:, 1], table[:, 2], table[:, 3], x_all)
