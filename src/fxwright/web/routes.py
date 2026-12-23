"""Which address answers which question. Adding an endpoint means adding one line."""

from __future__ import annotations

import json
from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any

from fxwright import live
from fxwright.domain import FatalError
from fxwright.indicators import INDICATORS
from fxwright.web import lab, settings, team, views
from fxwright.web.app import App
from fxwright.web.export import export
from fxwright.web.feed import MOST_MARKETS
from fxwright.web.inputs import json_object, number, problem
from fxwright.web.pick import pick

_MOST_DECISIONS, _MOST_STUDIES = 1000, 20


@dataclass(frozen=True, slots=True)
class Request:
    app: App
    query: dict[str, str]
    raw: bytes = field(default=b"", repr=False)
    is_here: bool = False  # sent from this very computer

    @property
    def body(self) -> dict[str, Any]:
        return json_object(self.raw)


Route = Callable[[Request], Any]


def _decisions(r: Request) -> Any:
    limit = int(min(number(r.query, "limit", 100), _MOST_DECISIONS))
    symbol, outcome = r.query.get("symbol", ""), r.query.get("outcome", "")
    return r.app.with_store(lambda _, store: views.decisions(store, limit, symbol, outcome))


def _report(r: Request) -> Any:
    days = number(r.query, "days", 0)
    symbol, strategy = r.query.get("symbol", ""), r.query.get("strategy", "")
    return r.app.with_store(lambda c, store: views.report(c, store, days, symbol, strategy))


def _markets(r: Request) -> Any:
    names = r.query.get("names")
    return r.app.feed.markets(
        search=r.query.get("search", "")[:50],
        group=r.query.get("group", ""),
        names=names.split(",") if names else None,
        only_good=r.query.get("good") == "1",
        limit=max(1, min(int(number(r.query, "limit", MOST_MARKETS)), MOST_MARKETS)),
    )


def _candles(r: Request) -> Any:
    symbol, timeframe = r.query.get("symbol", ""), r.query.get("timeframe", "H1")
    end = number(r.query, "end") if "end" in r.query else None
    try:
        studies = json.loads(r.query.get("studies", "[]"))
    except ValueError as exc:
        raise problem("studies", "not valid JSON") from exc
    count = int(number(r.query, "count", 1000))
    return r.app.feed.candles(symbol, timeframe, count, end, studies[:_MOST_STUDIES])


def _market(r: Request) -> Any:
    key = f"outlook:{r.query.get('symbol', '')}"
    return r.app.with_store(lambda _, store: store.get(key))


def _import(r: Request) -> Any:
    return r.app.import_csv(r.query.get("symbol", ""), r.query.get("timeframe", ""), r.raw)


def _write_rule(r: Request) -> Any:
    r.app.playbook().write(str(r.body.get("name", "")), str(r.body.get("text", "")))
    return r.app.playbook().files()


def _remove_rule(r: Request) -> Any:
    r.app.playbook().remove(str(r.body.get("name", "")))
    return r.app.playbook().files()


def _pick(r: Request) -> Any:
    if not r.is_here:
        raise FatalError("The file window opens on the computer that runs FXWright, not here.")
    return {"path": pick(str(r.body.get("start") or ""))}


def _autostart(r: Request) -> Any:
    return {"autostart": settings.autostart(r.app.path, bool(r.body.get("enable")))}


GET: dict[str, Route] = {
    "/api/state": lambda r: r.app.state(),
    "/api/settings": lambda r: r.app.settings(),
    "/api/terminals": lambda r: r.app.terminals(),
    "/api/markets": _markets,
    "/api/candles": _candles,
    "/api/indicators": lambda r: [found.describe() for found in INDICATORS.values()],
    "/api/headlines": lambda r: r.app.headlines(),
    "/api/library": lambda r: r.app.library(r.query.get("name", "")),
    "/api/article": lambda r: r.app.reader.open(r.query.get("link", "")),
    "/api/account": lambda r: r.app.trading.account(),
    "/api/history": lambda r: r.app.trading.history(number(r.query, "days", 90)),
    "/api/journal": lambda r: r.app.trading.log(r.query.get("source", "")),
    "/api/alerts": lambda r: r.app.alerts.all(),
    "/api/agent": lambda r: r.app.agent.state(),
    "/api/team": lambda r: r.app.with_store(team.overview),
    "/api/team/live": lambda r: {
        **live.watch(r.app.config().data_dir),
        **r.app.team.conversation(),
    },
    "/api/thoughts": lambda r: r.app.with_store(
        lambda _, store: team.thoughts(
            store, int(number(r.query, "limit", 60)), r.query.get("symbol", "")
        )
    ),
    "/api/thought": lambda r: r.app.with_store(
        lambda config, store: team.thought(config, store, int(number(r.query, "id")))
    ),
    "/api/events": lambda r: r.app.events(),
    "/api/report": _report,
    "/api/market": _market,
    "/api/decisions": _decisions,
    "/api/ai/health": lambda r: r.app.ai_health(),
    "/api/ai/quota": lambda r: r.app.budgets.all(),
    "/api/research": lambda r: lab.research(r.app.config()),
    "/api/what-if": lambda r: r.app.with_store(lab.what_if),
    "/api/strength": lambda r: r.app.strength.now(r.app.config()),
    "/api/costs": lambda r: r.app.costs.table(r.app.config()),
    "/api/hours": lambda r: r.app.costs.hours(r.query.get("symbol", "")),
    "/api/export": lambda r: r.app.with_store(
        lambda config, store: export(config, store, r.query.get("what", ""))
    ),
    "/api/experience": lambda r: r.app.with_store(views.experience),
    "/api/models": lambda r: r.app.with_store(views.models),
    "/api/trades": lambda r: r.app.with_store(lambda _, store: views.trades(store)),
    "/api/context": lambda r: views.context(r.app.config()),
    "/api/pictures": lambda r: views.pictures(r.app.config()),
    "/api/playbook": lambda r: r.app.playbook().files(),
    "/api/stored": lambda r: r.app.stored(),
    "/api/log": lambda r: views.log_tail(r.app.config()),
}

POST: dict[str, Route] = {
    "/api/bot": lambda r: r.app.control(r.body),
    "/api/settings": lambda r: r.app.save(r.body),
    "/api/jobs": lambda r: r.app.start_job(r.body),
    "/api/size": lambda r: r.app.size(r.body),
    "/api/order/check": lambda r: r.app.trading.check(r.body),
    "/api/order": lambda r: r.app.trading.place(r.body),
    "/api/position": lambda r: r.app.trading.change(r.body),
    "/api/alerts": lambda r: r.app.alerts.add(r.body),
    "/api/alerts/remove": lambda r: r.app.alerts.remove(r.body),
    "/api/agent": lambda r: r.app.agent.act(r.body),
    "/api/article/summary": lambda r: r.app.reader.summary(
        str(r.body.get("link", "")), str(r.body.get("language", "en"))
    ),
    "/api/ai/models": lambda r: r.app.models(r.body),
    "/api/team/try": lambda r: r.app.team.attempt(r.body),
    "/api/team/say": lambda r: r.app.team.say(r.body),
    "/api/team/measure": lambda r: r.app.team.measure(r.body),
    "/api/screen": lambda r: r.app.screen.act(r.body),
    "/api/terminal": lambda r: r.app.show_terminal(),
    "/api/ai/check": lambda r: r.app.check_ai(r.body),
    "/api/insight": lambda r: r.app.insights.ask(r.body),
    "/api/jev": lambda r: r.app.check_jev(r.body),
    "/api/telegram": lambda r: r.app.telegram(),
    "/api/plan": lambda r: r.app.plan(r.body),
    "/api/playbook": _write_rule,
    "/api/playbook/remove": _remove_rule,
    "/api/pick-file": _pick,
    "/api/erase": lambda r: r.app.erase(r.body),
    "/api/import": _import,
    "/api/autostart": _autostart,
}
