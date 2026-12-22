"""Read-only answers for the screens, taken from the bot's own database and files."""

from __future__ import annotations

import json
import time
from datetime import datetime
from functools import lru_cache
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

from fxwright.brain.experience import ENOUGH, judge
from fxwright.brain.forecast import Forecaster
from fxwright.config import Config, LearningConfig, MarketConfig
from fxwright.data.context import SERIES
from fxwright.data.news import Calendar
from fxwright.domain import TIMEFRAMES
from fxwright.files import read
from fxwright.lessons import KEY as LESSONS
from fxwright.risk import RiskGuard, weekend_near
from fxwright.service.models import GROWTH
from fxwright.store import Store
from fxwright.web import analytics

DAY = 86_400
_ORDER = ("tag", "ticket", "symbol", "strategy", "side", "volume", "risk_money", "price")


def _thin(rows: list[Any], limit: int = 700) -> list[Any]:
    """No screen shows more points than this. The newest one always stays."""
    if len(rows) <= limit:
        return rows
    step = len(rows) / limit
    return [rows[int(i * step)] for i in range(limit)] + [rows[-1]]


def overview(config: Config, store: Store) -> dict[str, Any]:
    now = time.time()
    beat, risk = store.get("heartbeat") or {}, store.get("risk") or {}
    local = datetime.fromtimestamp(now, ZoneInfo(config.risk.day_timezone))
    midnight = local.replace(hour=0, minute=0, second=0, microsecond=0).timestamp()
    today, week = store.closed_since(midnight), store.closed_since(now - 7 * DAY)

    floating = {p["ticket"]: p for p in beat.get("positions", [])}
    positions = []
    for row in store.orders("open"):
        live = floating.get(row["ticket"], {})
        positions.append(
            {k: row[k] for k in _ORDER}
            | {"opened": row["created"], "expires": row["expires"]}
            | {k: live.get(k) or row[k] for k in ("sl", "tp")}
            | {"profit": live.get("profit")}
        )

    limits, equity = None, beat.get("equity")
    if equity and risk.get("day_equity"):
        r, peak = config.risk, max(risk["peak"], equity)
        limits = {
            "daily_loss": [max(1 - equity / risk["day_equity"], 0) * 100, r.max_daily_loss_pct],
            "drawdown": [(1 - equity / peak) * 100, r.max_drawdown_pct],
            "trades": [store.opened_since(midnight), r.max_trades_per_day],
            "losses": [sum(t["pnl"] < 0 for t in today), r.max_losses_per_day],
            "positions": [len(positions), r.max_open_positions],
        }
    learned = store.get("learned")
    return {
        "now": now,
        "mode": config.mode,
        "practice": config.broker.type == "practice",
        "beat": {k: v for k, v in beat.items() if k not in ("positions", "suspended", "quotes")},
        "suspended": beat.get("suspended", []),
        "halted": RiskGuard(config.risk, store).halted,
        "positions": positions,
        "unresolved": len(store.orders("sending", "unknown")),
        "limits": limits,
        "today": {"count": len(today), "pnl": sum(t["pnl"] for t in today)},
        "week": {"count": len(week), "pnl": sum(t["pnl"] for t in week)},
        "learned": learned["time"] if learned else None,
        "learning": store.get("learning"),
        "relearn_hours": config.brain.learning.relearn_hours,
        "weekend": weekend_near(now),
        "next_decision": min(
            _next_close(store, m.symbol, m.timeframe, now) for m in config.markets
        ),
        "markets": [_market(store, m, beat.get("quotes") or {}) for m in config.markets],
    }


def _market(store: Store, market: MarketConfig, quotes: dict[str, Any]) -> dict[str, Any]:
    """A line of the watch list: last price, change over a day and a small curve."""
    outlook = store.get(f"outlook:{market.symbol}") or {}
    close, times = outlook.get("close") or [], outlook.get("time") or []
    price = quotes.get(market.symbol, {}).get("bid") or (close[-1] if close else None)
    day_ago = next((c for t, c in zip(times, close, strict=True) if t >= times[-1] - DAY), None)
    return {
        "symbol": market.symbol,
        "timeframe": market.timeframe,
        "price": price,
        "change": (price / day_ago - 1) * 100 if price and day_ago else None,
        "curve": close[-48:],
        "buy": (outlook.get("buy") or [None])[-1],
        "sell": (outlook.get("sell") or [None])[-1],
        "threshold": outlook.get("threshold"),
        "regime": outlook.get("regime"),
        "outcome": outlook.get("outcome"),
    }


def _next_close(store: Store, symbol: str, timeframe: str, now: float) -> float:
    """Follows the last known bar, because brokers place H4 and D1 bars differently."""
    seconds = TIMEFRAMES[timeframe]
    times = (store.get(f"outlook:{symbol}") or {}).get("time") or [0]
    anchor = times[-1] % seconds
    return float(((now - anchor) // seconds + 1) * seconds + anchor)


def trades(store: Store) -> list[dict[str, Any]]:
    keys = (*_ORDER, "created", "closed", "pnl", "sl", "tp", "exit_price")
    return [
        {k: row[k] for k in keys}
        | {"r": row["pnl"] / row["risk_money"] if row["risk_money"] else None}
        for row in reversed(store.closed_since(0)[-5000:])
    ]


def decisions(store: Store, limit: int, symbol: str, outcome: str) -> list[dict[str, Any]]:
    rows = store.decisions(limit, symbol, outcome)
    return [{**dict(row), "reasons": json.loads(row["reasons"])} for row in rows]


@lru_cache(maxsize=16)
def _importance(artifact: str) -> dict[str, float]:
    forecaster = Forecaster.load(artifact)
    return forecaster.importance() if forecaster else {}


def _gate(stats: dict[str, float], rules: LearningConfig) -> list[dict[str, Any]]:
    """The demands of brain/evidence.py, one by one."""
    most = rules.max_loss_probability
    rows = [
        ("trades", rules.min_trades, stats["trades"] >= rules.min_trades),
        (
            "profit_factor",
            rules.min_profit_factor,
            stats["profit_factor"] >= rules.min_profit_factor,
        ),
        ("stressed_mean_r", 0, stats["stressed_mean_r"] > 0),
        ("confidence", rules.min_confidence, stats["confidence"] >= rules.min_confidence),
        ("loss_probability", most, stats["loss_probability"] <= most),
    ]
    return [{"id": name, "value": stats[name], "need": need, "ok": ok} for name, need, ok in rows]


def models(config: Config, store: Store) -> list[dict[str, Any]]:
    """Every strategy with its evidence, measured against the current requirements."""
    rules, out = config.brain.learning, []
    for body in store.models():
        total, curve = 0.0, []
        for when, r in body["oos"]:
            total += r
            curve.append([when, total])
        keys = ("symbol", "strategy", "timeframe", "params", "qualified", "created", "stats")
        out.append(
            {k: body[k] for k in keys}
            | {
                "gate": _gate(body["stats"], rules),
                "curve": _thin(curve, 400),
                "importance": _importance(body["artifact"]) if body["artifact"] else {},
            }
        )
    return out


def report(config: Config, store: Store, days: float, symbol: str, strategy: str) -> dict[str, Any]:
    trades = [
        analytics.Trade(
            symbol=row["symbol"],
            strategy=row["strategy"],
            opened=row["created"],
            closed=row["closed"],
            pnl=row["pnl"],
            r=row["pnl"] / row["risk_money"] if row["risk_money"] else None,
        )
        for row in store.closed_since(0)
        if symbol in ("", row["symbol"]) and strategy in ("", row["strategy"])
    ]
    zone = ZoneInfo(config.risk.day_timezone)
    answer = analytics.report(trades, store.equity(0), days, time.time(), zone)
    return answer | {"equity": _thin(answer["equity"])}


@lru_cache(maxsize=2)
def _context(path: Path, modified: float) -> dict[str, list[tuple[str, float]]]:
    series = json.loads(read(path))
    return {name: sorted(series.get(name, {}).items())[-260:] for name in SERIES}


def context(config: Config) -> dict[str, Any]:
    path = config.data_dir / "context.json"
    return {
        "series": _context(path, path.stat().st_mtime) if path.exists() else {},
        "enabled": config.brain.use_global_context,
        "turmoil": config.brain.turmoil.model_dump(),
    }


def experience(_: Config, store: Store) -> dict[str, Any]:
    """The record of every advisor, and the lessons from the bot's own trades."""
    records = [judge(voice, results) for voice, results in store.voices().items()]
    return {
        "voices": [record._asdict() for record in records],
        "enough": ENOUGH,
        "lessons": store.get(LESSONS, []),
        "growth": store.get(GROWTH, []),
    }


def events(config: Config, calendar: Calendar, now: float) -> dict[str, Any]:
    news, names = config.brain.news, " ".join(m.symbol.upper() for m in config.markets)
    blocking = set(calendar.between(names, now - DAY, now + 7 * DAY))
    return {
        "enabled": news.enabled,
        "available": calendar.available(now),
        "before": news.minutes_before,
        "after": news.minutes_after,
        "events": [
            e._asdict() | {"mine": e.currency in names, "blocks": news.enabled and e in blocking}
            for e in calendar.all(now - 7 * DAY, now + 7 * DAY)
        ],
    }


def pictures(config: Config) -> list[dict[str, Any]]:
    folder = config.data_dir / "charts"
    found = [(p, p.stat().st_mtime) for p in folder.rglob("*.png")] if folder.exists() else []
    found.sort(key=lambda item: -item[1])
    return [
        {"name": p.stem, "url": f"/charts/{p.relative_to(folder).as_posix()}", "time": when}
        for p, when in found[:120]
    ]


def log_tail(config: Config, lines: int = 200) -> list[str]:
    path = config.data_dir / "logs" / "fxwright.log"
    if not path.exists():
        return []
    with path.open("rb") as file:
        file.seek(max(path.stat().st_size - 100_000, 0))
        return file.read().decode("utf-8", "replace").splitlines()[-lines:]
