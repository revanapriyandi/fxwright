"""Tools that only read."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

import numpy as np

from fxwright.domain import CHART_TIMEFRAMES
from fxwright.indicators import INDICATORS, compute
from fxwright.web import views
from fxwright.web.agent.tool import FRAME, LINK, NUMBER, STUDIES, SYMBOL, TEXT, Tool

if TYPE_CHECKING:
    from fxwright.web.app import App

_LONGEST_ARTICLE = 20_000


def _markets(app: App, given: dict[str, Any]) -> Any:
    rows = app.feed.markets(search=str(given.get("search", "")))["markets"]
    keys = ("name", "group", "bid", "ask", "change", "rating")
    return [{key: row[key] for key in keys} for row in rows]


def _chart(app: App, given: dict[str, Any]) -> Any:
    """The market in numbers a reader can use, instead of thousands of prices."""
    bars = app.feed.bars(given["symbol"], given["timeframe"], 300)
    names = given.get("indicators") or ["ema", "rsi", "macd", "atr", "adx", "bands"]
    studies = {
        name: {
            line.name: _last(values)
            for line, values in zip(INDICATORS[name].lines, compute(name, bars), strict=True)
        }
        for name in names
        if name in INDICATORS
    }
    recent = bars[-30:]
    day = max(86_400 // CHART_TIMEFRAMES[given["timeframe"]], 1)
    return {
        "last_price": float(bars.close[-1]),
        "change_24h_pct": float(bars.close[-1] / bars.close[-min(day, len(bars) - 1)] - 1) * 100,
        "highest_300_bars": float(bars.high.max()),
        "lowest_300_bars": float(bars.low.min()),
        "indicators_now_and_5_bars_ago": studies,
        "last_30_bars_open_high_low_close": np.round(
            np.column_stack([recent.open, recent.high, recent.low, recent.close]), 6
        ).tolist(),
        "note": "The last bar is still forming. Oldest first.",
    }


def _last(values: Any) -> list[float | None]:
    known = values[~np.isnan(values)]
    return [float(known[-1]), float(known[-6])] if len(known) >= 6 else [None, None]


def _news(app: App, _: dict[str, Any]) -> Any:
    calendar = app.events()
    soon = [e for e in calendar["events"] if e["mine"] and e["impact"] in ("High", "Medium")]
    keys = ("title", "time", "link", "chance")
    return {
        "events_this_week": soon,
        "headlines": [{key: h[key] for key in keys} for h in app.headlines()[:40]],
    }


def _evidence(app: App, _: dict[str, Any]) -> Any:
    keys = ("symbol", "strategy", "timeframe", "qualified", "gate")
    found = app.with_store(views.models)
    return [{key: model[key] for key in keys} for model in found]


def _results(app: App, given: dict[str, Any]) -> Any:
    days = float(given["days"])
    report = app.with_store(lambda config, store: views.report(config, store, days, "", ""))
    return {
        "of_the_bot": {key: report[key] for key in ("summary", "strategies", "markets")},
        "whole_account": app.trading.history(days)["trades"][:50],
    }


def _decisions(app: App, _: dict[str, Any]) -> Any:
    return app.with_store(lambda _, store: views.decisions(store, 30, "", ""))


def _status(app: App, _: dict[str, Any]) -> Any:
    config = app.config()
    status = app.state()["status"]
    keys = ("bot", "mode", "practice", "halted", "limits", "today", "week", "weekend")
    return {
        **{key: status[key] for key in keys},
        "risk_rules": config.risk.model_dump(mode="json"),
        "markets_of_the_bot": [m.model_dump() for m in config.markets],
    }


def _library(app: App, given: dict[str, Any]) -> Any:
    keys = ("title", "time", "link")
    return [{key: row[key] for key in keys} for row in app.library(given["name"])]


def _article(app: App, given: dict[str, Any]) -> Any:
    page = app.reader.open(given["link"])
    text = "\n".join(block["text"] for block in page["blocks"]) or page["teaser"]
    return {"title": page["title"], "source": page["source"], "text": text[:_LONGEST_ARTICLE]}


def _settings(app: App, _: dict[str, Any]) -> Any:
    return app.config().model_dump(mode="json")  # passwords and keys live elsewhere


def _world(app: App, _: dict[str, Any]) -> Any:
    """The last value of each gauge, and the one a month earlier."""
    gauges = views.context(app.config())["series"]
    return {
        name: {"now": rows[-1], "before": rows[-22:][0]} for name, rows in gauges.items() if rows
    }


def _log(app: App, given: dict[str, Any]) -> Any:
    if given["source"] == "bot":
        return views.log_tail(app.config(), 80)
    return app.trading.log(given["source"])[:80]


LOOK: dict[str, Tool] = {
    "get_status": Tool(
        "look",
        "State of the trading bot: whether it runs, today's results, how much of each safety "
        "limit is used, the risk rules and the markets it trades.",
        {},
        _status,
    ),
    "get_account": Tool(
        "look",
        "The MetaTrader 5 account: equity, margin, every open position and every waiting order, "
        "including the ones the owner opened by hand.",
        {},
        lambda app, _: app.trading.account(),
    ),
    "get_markets": Tool(
        "look",
        "Price list of the broker with the bot's rating of each market: `cost` is the spread in "
        "percent of a normal stop, `volume` the lots a normal trade would have.",
        {
            "search": {
                "type": "string",
                "description": "Part of a name or group, e.g. jpy or metals",
            }
        },
        _markets,
        optional=("search",),
    ),
    "get_chart": Tool(
        "look",
        "Prices and indicators of one market. Use it before any opinion about a market. Choose "
        "the indicators that answer the question.",
        {
            "symbol": SYMBOL,
            "timeframe": FRAME,
            "indicators": STUDIES,
        },
        _chart,
        optional=("indicators",),
    ),
    "get_news": Tool(
        "look",
        "Economic events of this week for the currencies of the bot, and the latest headlines.",
        {},
        _news,
    ),
    "get_evidence": Tool(
        "look",
        "How each strategy did on prices it had never seen. `qualified` is the only sign that a "
        "strategy has an edge.",
        {},
        _evidence,
    ),
    "get_experience": Tool(
        "look",
        "What the bot learned from its own trades: how the trades went that each AI voice doubted "
        "or let pass, and the lessons written after earlier trades.",
        {},
        lambda app, _: app.with_store(views.experience),
    ),
    "get_results": Tool(
        "look",
        "Closed trades of the bot and of the whole account over the last days, with figures.",
        {"days": NUMBER},
        _results,
    ),
    "get_decisions": Tool(
        "look", "The last 30 decisions of the bot and its reasons.", {}, _decisions
    ),
    "read_article": Tool(
        "look",
        "The full text of a headline or article. Read it before you rely on a headline.",
        {"link": LINK},
        _article,
    ),
    "get_library": Tool(
        "look",
        "Articles about trading, or free programs, of the MQL5 community.",
        {"name": {"type": "string", "enum": ["articles", "code"]}},
        _library,
    ),
    "get_world": Tool(
        "look",
        "Gauges of the world economy that the bot learns from, such as the VIX, policy "
        "uncertainty and interest rates.",
        {},
        _world,
    ),
    "get_settings": Tool("look", "Every setting of the bot.", {}, _settings),
    "get_alerts": Tool(
        "look", "Price alerts, waiting and reached.", {}, lambda app, _: app.alerts.all()
    ),
    "get_log": Tool(
        "look",
        "The latest lines of a log: of the bot, of the MetaTrader 5 terminal, or of its experts. "
        "Use it when something does not work.",
        {"source": {"type": "string", "enum": ["bot", "terminal", "experts"]}},
        _log,
    ),
    "get_tests": Tool(
        "look",
        "Results of the latest tests, such as the setup check or a replay of the past.",
        {},
        lambda app, _: app.jobs.state,
    ),
    "save_notes": Tool(
        "look",
        "Replace your own notes. They are all you remember the next time you wake up: open ideas, "
        "what you are waiting for, and what you learned. Keep them short.",
        {"text": TEXT},
        lambda app, given: app.agent.save_notes(str(given["text"])),
    ),
}
