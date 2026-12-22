"""Turns closed trades and the equity log into the figures a trader reviews."""

from __future__ import annotations

import math
from collections import defaultdict
from collections.abc import Callable, Hashable, Iterable
from dataclasses import dataclass
from datetime import datetime
from itertools import groupby, pairwise
from typing import Any, TypeVar
from zoneinfo import ZoneInfo

DAY = 86_400
_TRADING_DAYS = 252
_CURVE_POINTS = 60
_BIN = 0.5  # width of a histogram bar in R
_FIRST_BIN, _LAST_BIN = -4, 7
_Key = TypeVar("_Key", bound=Hashable)


@dataclass(frozen=True, slots=True)
class Trade:
    symbol: str
    strategy: str
    opened: float
    closed: float
    pnl: float
    r: float | None  # result in multiples of the amount risked


EquityPoint = tuple[float, float, float]  # time, equity, balance


def summarize(trades: list[Trade]) -> dict[str, Any]:
    """The headline figures of a set of trades. None means it cannot be calculated."""
    results = [t.pnl for t in trades]
    wins, losses = [x for x in results if x > 0], [-x for x in results if x < 0]
    multiples = [t.r for t in trades if t.r is not None]
    average_win, average_loss = _mean(wins), _mean(losses)
    return {
        "trades": len(trades),
        "pnl": sum(results),
        "win_rate": len(wins) / len(trades) if trades else None,
        "profit_factor": sum(wins) / sum(losses) if losses else None,
        "expectancy_r": _mean(multiples),
        "average_win": average_win,
        "average_loss": average_loss,
        "payoff": average_win / average_loss if average_win and average_loss else None,
        "best": max(results, default=None),
        "worst": min(results, default=None),
        "win_streak": _longest_run(x > 0 for x in results),
        "loss_streak": _longest_run(x < 0 for x in results),
        "hold_hours": _mean([(t.closed - t.opened) / 3600 for t in trades]),
    }


def _mean(values: list[float]) -> float | None:
    return sum(values) / len(values) if values else None


def _longest_run(flags: Iterable[bool]) -> int:
    return max((len(list(run)) for flag, run in groupby(flags) if flag), default=0)


def drawdown(points: list[EquityPoint]) -> list[tuple[float, float, float]]:
    """(time, equity, percent below the highest equity so far)."""
    out, peak = [], 0.0
    for when, equity, _ in points:
        peak = max(peak, equity)
        out.append((when, equity, (equity / peak - 1) * 100 if peak > 0 else 0.0))
    return out


def sharpe(points: list[EquityPoint], zone: ZoneInfo) -> float | None:
    """Yearly Sharpe ratio of the daily changes. Weekends do not count as quiet days."""
    closing: dict[str, float] = {}
    for when, equity, _ in points:
        local = datetime.fromtimestamp(when, zone)
        if local.weekday() < 5:
            closing[local.date().isoformat()] = equity
    values = list(closing.values())
    changes = [b / a - 1 for a, b in pairwise(values) if a > 0]
    if len(changes) < 5:
        return None  # a ratio from a few days would only look precise
    mean = sum(changes) / len(changes)
    spread = math.sqrt(sum((c - mean) ** 2 for c in changes) / (len(changes) - 1))
    return mean / spread * math.sqrt(_TRADING_DAYS) if spread > 1e-12 else None


def by(trades: list[Trade], key: Callable[[Trade], _Key]) -> dict[_Key, list[Trade]]:
    groups: dict[_Key, list[Trade]] = defaultdict(list)
    for trade in trades:
        groups[key(trade)].append(trade)
    return groups


def per_day(trades: list[Trade], zone: ZoneInfo) -> list[dict[str, Any]]:
    days = by(trades, lambda t: datetime.fromtimestamp(t.closed, zone).date().isoformat())
    return [
        {"date": date, "pnl": sum(t.pnl for t in group), "trades": len(group)}
        for date, group in sorted(days.items())
    ]


def per_slot(trades: list[Trade], slots: int, slot: Callable[[Trade], int]) -> list[dict[str, Any]]:
    """Totals per hour or weekday, with empty slots kept."""
    groups = by(trades, slot)
    return [
        {
            "slot": i,
            "trades": len(groups.get(i, [])),
            "pnl": sum(t.pnl for t in groups.get(i, [])),
        }
        for i in range(slots)
    ]


def compare(trades: list[Trade], key: Callable[[Trade], str]) -> list[dict[str, Any]]:
    """One row per strategy or market, best first, with a small curve of its results."""
    rows = [
        {"name": name, **summarize(group), "curve": _running_total(group)}
        for name, group in by(trades, key).items()
    ]
    return sorted(rows, key=lambda row: -row["pnl"])


def _running_total(trades: list[Trade]) -> list[float]:
    total, out = 0.0, [0.0]
    for trade in trades:
        total += trade.pnl
        out.append(total)
    step = max(1, math.ceil(len(out) / _CURVE_POINTS))
    return [value for i, value in enumerate(out) if (len(out) - 1 - i) % step == 0]


def histogram(trades: list[Trade]) -> list[dict[str, Any]]:
    """How many trades ended in each range of R. The outer bins hold everything beyond."""
    counts: dict[int, int] = defaultdict(int)
    for trade in trades:
        if trade.r is not None:
            counts[min(max(math.floor(trade.r / _BIN), _FIRST_BIN), _LAST_BIN)] += 1
    return [
        {"from": i * _BIN, "to": (i + 1) * _BIN, "trades": counts[i]}
        for i in range(_FIRST_BIN, _LAST_BIN + 1)
    ]


def report(
    trades: list[Trade], points: list[EquityPoint], days: float, now: float, zone: ZoneInfo
) -> dict[str, Any]:
    """Everything about the last `days` (0: since the beginning), next to the period before."""
    start = now - days * DAY if days else 0.0
    current = [t for t in trades if t.closed >= start]
    before = [t for t in trades if start - days * DAY <= t.closed < start]
    window = [p for p in points if p[0] >= start]
    curve = drawdown(window)

    def local(trade: Trade) -> datetime:
        return datetime.fromtimestamp(trade.closed, zone)

    return {
        "summary": summarize(current)
        | {
            "max_drawdown": -min((d for _, _, d in curve), default=0.0),
            "sharpe": sharpe(window, zone),
        },
        "previous": summarize(before) if days and before else None,
        "start_equity": window[0][1] if window else None,
        "equity": curve,
        "days": per_day(current, zone),
        "hours": per_slot(current, 24, lambda t: local(t).hour),
        "weekdays": per_slot(current, 7, lambda t: local(t).weekday()),
        "strategies": compare(current, lambda t: t.strategy),
        "markets": compare(current, lambda t: t.symbol),
        "histogram": histogram(current),
    }
