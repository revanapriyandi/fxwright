"""Everything the bot has learned and measured about one market, as facts for the AI."""

from __future__ import annotations

from typing import Any

import numpy as np

from fxwright.brain.core import Brain, propose
from fxwright.brain.forecast import AIForecast
from fxwright.brain.market_state import atr, regime
from fxwright.brain.picture import describe
from fxwright.config import MarketConfig
from fxwright.domain import TIMEFRAMES, Bars, SymbolSpec, Tick

_RECENT = 24
_WIDEST_SPREAD = 0.5  # the AI sees expensive proposals too, with their cost


def gather(
    brain: Brain,
    market: MarketConfig,
    bars: Bars,
    larger: Bars,
    tick: Tick,
    spec: SymbolSpec,
    now: float,
    inner: Bars | None = None,
) -> dict[str, Any]:
    """`inner` holds shorter bars since the last close, for a look between two closes."""
    closed = int(bars.time[-1]) + TIMEFRAMES[market.timeframe]
    # What a strategy saw at the last close is still its answer until the next one.
    at = closed if closed < now < closed + TIMEFRAMES[market.timeframe] else now
    return {
        "market": market.symbol,
        "bar_length": market.timeframe,
        "bid": tick.bid,
        "ask": tick.ask,
        "spread": spec.round_price(tick.spread),
        "usual_bar_range": float(f"{atr(bars, 14):.5g}"),
        "regime": regime(bars),
        "trained_model": _forecast(brain, market, bars),
        "strategies": _strategies(brain, market, bars, tick, spec, at),
        "chart": {**describe(bars), "last_bars_open_high_low_close": _recent(bars)},
        "larger_chart": describe(larger) if len(larger) else None,
        "running_bar": _running(inner, closed, tick, now),
    }


def _running(inner: Bars | None, closed: int, tick: Tick, now: float) -> dict[str, Any]:
    """The bar that is not finished yet. Nothing in it is missing or late."""
    found: dict[str, Any] = {"minutes_since_last_close": max(round((now - closed) / 60), 0)}
    since = None if inner is None else inner[int(np.searchsorted(inner.time, closed)) :]
    if since is not None and len(since):
        found |= {
            "open": float(since.open[0]),
            "high": max(float(since.high.max()), tick.bid),
            "low": min(float(since.low.min()), tick.bid),
        }
    return {**found, "now": tick.bid}


def _recent(bars: Bars) -> list[list[float]]:
    last = bars[-_RECENT:]
    rows = np.column_stack([last.open, last.high, last.low, last.close])
    return [[float(f"{value:.6g}") for value in row] for row in rows]


def _forecast(brain: Brain, market: MarketConfig, bars: Bars) -> dict[str, float] | None:
    strategy = brain.strategy(market, AIForecast.name)
    if not isinstance(strategy, AIForecast) or strategy.forecaster is None:
        return None  # still learning
    chances = strategy.chances(bars)
    if chances is None:
        return None
    return {
        "chance_buy_wins": round(chances[0], 3),
        "chance_sell_wins": round(chances[1], 3),
        "chance_needed": round(strategy.forecaster.threshold, 3),
    }


def _strategies(
    brain: Brain, market: MarketConfig, bars: Bars, tick: Tick, spec: SymbolSpec, now: float
) -> list[dict[str, Any]]:
    out = []
    for name in market.strategies:
        model = brain.model(market.symbol, name)
        candidate, reason = propose(
            brain.strategy(market, name), market, bars, tick, spec, now, _WIDEST_SPREAD
        )
        found: dict[str, Any] = {"name": name, "now": reason.removeprefix(f"{name}: ")}
        if candidate:
            signal = candidate.signal
            entry = tick.ask if signal.side > 0 else tick.bid
            found |= {
                "side": "buy" if signal.side > 0 else "sell",
                "stop": spec.round_price(entry - signal.side * signal.stop_distance),
                "target": spec.round_price(entry + signal.side * signal.target_distance),
            }
        if model and model.stats:
            found["on_unseen_prices"] = {
                "proven": model.qualified,
                "trades": model.stats["trades"],
                "profit_factor": round(model.stats["profit_factor"], 2),
                "mean_result_in_r": round(model.stats["mean_r"], 3),
                "mean_costs_in_r": round(model.stats.get("mean_cost_r", 0.0), 3),
            }
            if "own_trades" in model.stats:  # the figures above are of many markets together
                found["on_unseen_prices"]["in_this_market"] = {
                    "trades": model.stats["own_trades"],
                    "mean_result_in_r": round(model.stats["own_mean_r"], 3),
                }
        out.append(found)
    return out
