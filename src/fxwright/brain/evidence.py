"""The evidence gate: the same demands for every kind of strategy."""

from __future__ import annotations

from dataclasses import asdict

import numpy as np

from fxwright.brain import meta as meta_filter
from fxwright.brain.core import StrategyModel
from fxwright.brain.experience import is_failing
from fxwright.brain.replay import Trades
from fxwright.brain.statistics import (
    against_random,
    cross_validate_choice,
    deflated_sharpe,
    max_drawdown,
    profit_factor,
    weekly,
)
from fxwright.config import Config, MarketConfig
from fxwright.domain import FloatArray

_BLOCKS = 10


_COST_STRESS = 0.5


def judge(
    name: str,
    market: MarketConfig,
    config: Config,
    oos: Trades,
    matrix: FloatArray,
    trials: int,
    now: float,
    params: dict[str, float],
    meta: meta_filter.MetaFilter | None = None,
    artifact: str | None = None,
    own: Trades | None = None,
) -> StrategyModel:
    """The evidence gate, identical for every kind of strategy.

    `own` is set when `oos` holds the trades of many markets: the ones of this market. Together they
    have to pass, and this market must not clearly contradict them.
    """
    rules, r = config.brain.learning, oos.r
    pbo, loss = cross_validate_choice(matrix)
    stressed = float((r - _COST_STRESS * oos.cost).mean()) if len(r) else 0.0
    coin, coin_as_good = against_random(r, oos.other, oos.side)
    stats = {
        "trades": float(len(r)),
        "mean_r": float(r.mean()) if len(r) else 0.0,
        "mean_cost_r": float(oos.cost.mean()) if len(r) else 0.0,  # already taken off mean_r
        "stressed_mean_r": stressed,
        "win_rate": float((r > 0).mean()) if len(r) else 0.0,
        "profit_factor": profit_factor(r),
        "max_drawdown_r": max_drawdown(r),
        "confidence": deflated_sharpe(r if own is None else weekly(oos.entry, r), trials),
        "loss_probability": loss,
        "overfit_probability": pbo,
        # Shown beside the result, and no demand: some patterns are right about when, not where to.
        "random_mean_r": coin,
        "random_as_good": coin_as_good,
        "trials": float(trials),
    }
    reasons = []
    if own is not None:
        stats |= {
            "own_trades": float(len(own.r)),
            "own_mean_r": float(own.r.mean()) if len(own.r) else 0.0,
        }
        if is_failing(own.r.tolist()):
            reasons.append(f"clearly loses in {market.symbol}: {stats['own_mean_r']:+.2f}R a trade")
    if len(r) < rules.min_trades:
        reasons.append(f"only {len(r)} test trades, need {rules.min_trades}")
    if stats["profit_factor"] < rules.min_profit_factor:
        reasons.append(f"profit factor {stats['profit_factor']:.2f} < {rules.min_profit_factor:g}")
    if stressed <= 0:
        reasons.append(f"loses money if costs rise by {_COST_STRESS:.0%}")
    if stats["confidence"] < rules.min_confidence:
        reasons.append(f"confidence {stats['confidence']:.0%} < {rules.min_confidence:.0%}")
    if loss > rules.max_loss_probability:
        reasons.append(f"loss probability {loss:.0%} > {rules.max_loss_probability:.0%}")
    return StrategyModel(
        symbol=market.symbol,
        strategy=name,
        timeframe=market.timeframe,
        params=params,
        qualified=not reasons,
        created=now,
        meta=asdict(meta) if meta else None,
        artifact=artifact,
        stats=stats,
        reasons=reasons,
        oos=[[t, value] for t, value in zip(oos.exit.tolist(), r.tolist(), strict=True)],
    )


def block_matrix(runs: list[Trades], start: float, end: float) -> FloatArray:
    edges = np.linspace(start, end, _BLOCKS + 1)
    return np.array([np.histogram(t.entry, edges, weights=t.r)[0] for t in runs]).T
