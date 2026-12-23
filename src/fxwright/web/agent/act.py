"""Tools that touch the account, the bot or its settings."""

from __future__ import annotations

import json
from typing import TYPE_CHECKING, Any

from fxwright.domain import FatalError
from fxwright.web.agent import orders
from fxwright.web.agent.tool import NUMBER, REASON, SYMBOL, TEXT, TICKET, Tool

if TYPE_CHECKING:
    from fxwright.web.app import App

# Real money, the connection, programs and its own permissions are for the owner alone.
_LOCKED = (
    "mode",
    "accept_live_risk",
    "broker",
    "plugins",
    "data_dir",
    "playbook_dir",
    "ai",
    "agent",
)


def _raw(app: App) -> dict[str, Any]:
    return app.config().model_dump(mode="json")


def _set_market(app: App, given: dict[str, Any]) -> Any:
    raw = _raw(app)
    rest = [m for m in raw["markets"] if m["symbol"] != given["symbol"]]
    if given["active"]:
        first = raw["markets"][0]
        rest.append({**first, "symbol": given["symbol"]})
    app.save({"config": {**raw, "markets": rest}})
    return {"markets": [m["symbol"] for m in rest], "note": "The bot uses it after a restart."}


def _value(text: Any) -> Any:
    try:
        return json.loads(text) if isinstance(text, str) else text
    except ValueError:
        return text  # a word without its quotes


def _change_setting(app: App, given: dict[str, Any]) -> Any:
    *parents, last = str(given["path"]).split(".")
    if (parents or [last])[0] in _LOCKED:
        raise FatalError("Only the owner can change this, on the settings page.")
    raw = _raw(app)
    place: Any = raw
    for part in parents:
        place = place.get(part) if isinstance(place, dict) else None
    if not isinstance(place, dict) or last not in place:
        raise FatalError("There is no such setting.")
    before, place[last] = place[last], _value(given["value"])
    app.save({"config": raw})
    return {"before": before, "now": place[last], "note": "The bot uses it after a restart."}


def _change_stop(app: App, given: dict[str, Any]) -> Any:
    orders.check_stop(app, given)
    return app.trading.change({**given, "action": "modify"})


def _write_rule(app: App, given: dict[str, Any]) -> Any:
    app.playbook().write(str(given["name"]), str(given["text"]))
    return {"saved": given["name"]}


ORDER = {
    "symbol": SYMBOL,
    "side": {"type": "integer", "enum": [1, -1], "description": "1 buys, -1 sells"},
    "sl": {"type": "number", "description": "Stop loss price. Always required"},
    "tp": {"type": "number", "description": "Target price, 0 for none"},
    "share": {
        "type": "number",
        "description": "Share of the usual risk, 0.1 to 1. Smaller when you are less sure",
    },
    "reason": {"type": "string", "description": "Why, in one or two sentences for the owner"},
}

ACT: dict[str, Tool] = {
    "place_order": Tool(
        "act",
        "Open a position at the current price. The size follows from the stop and the risk rules "
        "of the owner, and every limit of the settings is checked. Place the stop where the idea "
        "is wrong, not at a round number. To wait for a price, use set_alert: it wakes you.",
        ORDER,
        orders.place,
        optional=("tp", "share"),
    ),
    "close_position": Tool(
        "act",
        "Close an open position.",
        {"ticket": TICKET, "reason": REASON},
        lambda app, given: app.trading.change({**given, "action": "close"}),
    ),
    "change_stop": Tool(
        "act",
        "Move the stop loss closer to the price, or the target, of an open position.",
        {"ticket": TICKET, "sl": NUMBER, "tp": NUMBER, "reason": REASON},
        _change_stop,
    ),
    "cancel_order": Tool(
        "act",
        "Cancel an order that is still waiting for its price.",
        {"ticket": TICKET, "reason": REASON},
        lambda app, given: app.trading.change({**given, "action": "cancel"}),
    ),
    "set_bot_market": Tool(
        "act",
        "Propose that the bot starts or stops trading a market.",
        {"symbol": SYMBOL, "active": {"type": "boolean"}, "reason": REASON},
        _set_market,
    ),
    "control_bot": Tool(
        "act",
        "Start or stop the trading bot, let it learn from the latest prices, or call the team of "
        "agents to `decide` right now whether to open or close something.",
        {
            "action": {"type": "string", "enum": ["start", "stop", "learn", "decide"]},
            "reason": REASON,
        },
        lambda app, given: app.control(given)["status"]["bot"],
    ),
    "halt_trading": Tool(
        "act",
        "Pull the emergency brake: the bot closes its positions and opens nothing until the owner "
        "releases it.",
        {"reason": REASON},
        lambda app, _: app.control({"action": "halt"})["status"]["halted"],
    ),
    "run_test": Tool(
        "act",
        "Start a test: `doctor` checks the setup, `backtest` replays the past with the settings of "
        "now, `trial` sends one tiny order to a demo account. Read the result with get_tests.",
        {
            "name": {"type": "string", "enum": ["doctor", "backtest", "trial"]},
            "balance": {"type": "number", "description": "Starting money of a backtest"},
            "reason": REASON,
        },
        lambda app, given: app.start_job(given),
        optional=("balance",),
    ),
    "change_setting": Tool(
        "act",
        "Change one setting, by its path in get_settings, such as risk.max_open_positions or "
        "brain.news.minutes_before.",
        {
            "path": {"type": "string"},
            "value": {
                "type": "string",
                "description": 'The new value as JSON, such as 3, true, "allow" or ["a", "b"]',
            },
            "reason": REASON,
        },
        _change_setting,
        always_ask=True,
    ),
    "write_rule": Tool(
        "act",
        "Write or replace a file of rules that you follow from then on, when the owner asks for it "
        "or when experience clearly supports it. Give the complete Markdown text.",
        {"name": TEXT, "text": TEXT, "reason": REASON},
        _write_rule,
        always_ask=True,
    ),
}
