"""What the bot sees now: prices, open trade and the AI estimate."""

from __future__ import annotations

from dataclasses import asdict
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import numpy as np

from fxwright.brain.forecast import Forecaster
from fxwright.brain.forecast_data import features
from fxwright.brain.market_state import atr, regime
from fxwright.charts.style import DOWN, INK, MUTED, SERIES, UP, new_figure, save_figure
from fxwright.data.context import ContextTable
from fxwright.domain import TIMEFRAMES, Bars, FloatArray, Position, SymbolSpec

_SHOWN = 120  # bars in the picture; the web interface gets all of them
_FAST, _SLOW = 20, 50


def _average(close: FloatArray, span: int) -> list[float]:
    """Exponential moving average, for the eye only: the strategies do not read it."""
    out, weight = [float(close[0])], 2 / (span + 1)
    for price in close[1:].tolist():
        out.append(out[-1] + weight * (price - out[-1]))
    return out


def outlook_data(
    symbol: str,
    timeframe: str,
    bars: Bars,
    forecaster: Forecaster | None,
    context: ContextTable,
    spec: SymbolSpec,
    position: Position | None,
    note: str,
) -> dict[str, Any]:
    """What the web interface draws: recent bars, the AI's estimates and the contract rules."""
    seconds = TIMEFRAMES[timeframe]
    data: dict[str, Any] = {
        "symbol": symbol,
        "timeframe": timeframe,
        "seconds": seconds,
        "outcome": note,
        "time": bars.time.tolist(),
        "open": bars.open.tolist(),
        "high": bars.high.tolist(),
        "low": bars.low.tolist(),
        "close": bars.close.tolist(),
        "fast": _average(bars.close, _FAST),
        "slow": _average(bars.close, _SLOW),
        "spread": float(bars.spread[-1]),
        "atr": atr(bars, 14),
        "regime": regime(bars) if len(bars) > 100 else None,
        "spec": asdict(spec),
        "position": asdict(position) if position else None,
    }
    if forecaster:
        directional, levels = features(bars, seconds, context)
        chances = forecaster.chances(directional, levels)
        data |= {
            "buy": chances[:, 0].tolist(),
            "sell": chances[:, 1].tolist(),
            "threshold": forecaster.threshold,
        }
    return data


def outlook_chart(path: Path, bars: Bars, data: dict[str, Any], position: Position | None) -> Path:
    """Recent candles, open trade levels and what the AI expects next."""
    view = bars[-_SHOWN:]
    symbol, timeframe, bar_seconds = data["symbol"], data["timeframe"], data["seconds"]
    note, forecaster = data["outcome"], "buy" in data
    x = np.arange(len(view))
    when = datetime.fromtimestamp(int(bars.time[-1]) + bar_seconds, UTC).strftime("%d %b %Y %H:%M")
    figure, axes = new_figure(
        [3, 1.2] if forecaster else [1], f"{symbol} {timeframe} outlook", f"{when} UTC · {note}"
    )
    price = axes[0]
    colors = np.where(view.close >= view.open, UP, DOWN)
    price.vlines(x, view.low, view.high, colors=colors.tolist(), linewidth=1)
    body = np.maximum(np.abs(view.close - view.open), (view.high.max() - view.low.min()) * 1e-3)
    price.bar(x, body, bottom=np.minimum(view.open, view.close), width=0.65, color=colors)
    price.set_xlim(-1, len(view) + 12)
    if position is not None:
        levels = (("Entry", position.open_price), ("Stop", position.sl), ("Target", position.tp))
        for name, level in levels:
            price.axhline(level, color=INK, linewidth=1, linestyle="-" if name == "Entry" else "--")
            price.annotate(
                f"{name} {level:g}", (len(view) + 11.5, level), ha="right", va="bottom", color=INK
            )

    if forecaster:
        panel = axes[1]
        for name, color in (("Buy", SERIES[0]), ("Sell", SERIES[1])):
            chances = np.array(data[name.lower()][-_SHOWN:]) * 100
            panel.plot(x, chances, color=color, linewidth=2, label=name)
        limit = data["threshold"] * 100
        panel.axhline(limit, color=INK, linewidth=1, linestyle="--")
        panel.annotate(
            f"needs {limit:.0f}%", (len(view) + 11.5, limit), ha="right", va="bottom", color=INK
        )
        panel.set_xlim(price.get_xlim())
        panel.margins(y=0.25)
        panel.set_title(
            "AI estimate: chance the trade wins, %", loc="left", fontsize=10, color=MUTED
        )
        panel.legend(frameon=False, ncols=2, loc="upper right", fontsize=9, labelcolor=INK)
        price.set_xticks([])
    ticks = x[:: max(len(x) // 8, 1)]
    labels = [
        datetime.fromtimestamp(int(view.time[i]), UTC).strftime("%d %b\n%H:%M") for i in ticks
    ]
    axes[-1].set_xticks(ticks, labels)
    return save_figure(figure, path)
