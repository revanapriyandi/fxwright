"""Portfolio backtest: the real engine and risk guards on top of the simulated broker."""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np

from fxwright.brain.core import Brain, StrategyModel
from fxwright.brain.statistics import profit_factor
from fxwright.brokers.sim import Market, SimBroker
from fxwright.config import Config
from fxwright.data.context import ContextTable, empty_table
from fxwright.engine import Engine
from fxwright.store import Store


@dataclass(frozen=True, slots=True)
class BacktestReport:
    start_balance: float
    end_equity: float
    trades: int
    win_rate: float
    profit_factor: float
    max_drawdown: float
    halted: str | None
    curve: list[tuple[float, float]] = field(default_factory=list)  # (time, equity)

    def __str__(self) -> str:
        change = self.end_equity / self.start_balance - 1
        lines = [
            f"Equity        {self.start_balance:,.2f} -> {self.end_equity:,.2f} ({change:+.1%})",
            f"Trades        {self.trades}, {self.win_rate:.0%} winners",
            f"Profit factor {self.profit_factor:.2f}",
            f"Max drawdown  {self.max_drawdown:.1%}",
        ]
        if self.halted:
            lines.append(f"Halted        {self.halted}")
        return "\n".join(lines)


def run_backtest(
    config: Config,
    data: dict[str, Market],
    balance: float,
    models: list[StrategyModel],
    context: ContextTable | None = None,
) -> BacktestReport:
    """Advisors stay out: there is no trustworthy history of news or LLM answers."""
    config = config.model_copy(update={"mode": "demo"})
    broker, store, brain = (
        SimBroker(data, config.costs, balance),
        Store(":memory:"),
        Brain(config, needs_proof=False),
    )
    brain.load(models)
    brain.context = context or empty_table()
    engine = Engine(config, broker, store, brain, notify=lambda _: None)
    equity: list[float] = []
    times = broker.timeline()
    for now in times:
        broker.set_time(now)
        equity.append(engine.step().equity)
        broker.settle()
    engine.executor.reconcile()
    pnl = np.array([row["pnl"] for row in store.closed_since(0)], dtype=float)
    curve = np.array([balance, *equity, broker.account().equity])
    peak = np.maximum.accumulate(curve)
    return BacktestReport(
        start_balance=balance,
        end_equity=float(curve[-1]),
        trades=len(pnl),
        win_rate=float((pnl > 0).mean()) if len(pnl) else 0.0,
        profit_factor=profit_factor(pnl),
        max_drawdown=float(((peak - curve) / peak).max()),
        halted=engine.guard.halted,
        curve=list(zip(map(float, times), equity, strict=True)),
    )
