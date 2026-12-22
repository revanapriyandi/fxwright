"""Tools that change what the owner sees, and nothing else."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from fxwright.web.agent.tool import FRAME, LINK, NUMBER, STUDIES, SYMBOL, TEXT, Tool

if TYPE_CHECKING:
    from fxwright.web.app import App

_PAGES = (
    "overview",
    "market",
    "performance",
    "strategies",
    "activity",
    "tools",
    *(
        f"settings/{part}"
        for part in (
            "account",
            "markets",
            "risk",
            "ai",
            "ai/playbook",
            "world",
            "messages",
            "access",
            "advanced",
            "data",
        )
    ),
)


def _on_screen(_: App, given: dict[str, Any]) -> Any:
    return {"shown": True, **given}  # the interface reads the call itself


def _article(app: App, given: dict[str, Any]) -> Any:
    return {"shown": True, "title": app.reader.open(given["link"])["title"]}


SHOW: dict[str, Tool] = {
    "show_chart": Tool(
        "show",
        "Open a market in the owner's chart, with indicators. Use it whenever you talk about a "
        "market, so that the owner sees what you see.",
        {
            "symbol": SYMBOL,
            "timeframe": FRAME,
            "indicators": STUDIES,
        },
        _on_screen,
        optional=("indicators",),
    ),
    "draw": Tool(
        "show",
        "Draw on the chart of a market: a horizontal line at a price, or a trend line between two "
        "points. Times are UTC epoch seconds of a bar.",
        {
            "symbol": SYMBOL,
            "shape": {"type": "string", "enum": ["horizontal", "trend"]},
            "price": NUMBER,
            "time": NUMBER,
            "price2": NUMBER,
            "time2": NUMBER,
            "text": TEXT,
        },
        _on_screen,
        optional=("time", "price2", "time2"),
    ),
    "set_alert": Tool(
        "show",
        "Tell the owner when a market reaches a price.",
        {"symbol": SYMBOL, "price": NUMBER, "note": TEXT},
        lambda app, given: {"alerts": len(app.alerts.add(given))},
    ),
    "remove_alert": Tool(
        "show",
        "Remove a price alert.",
        {"id": TEXT},
        lambda app, given: {"alerts": len(app.alerts.remove(given))},
    ),
    "show_article": Tool(
        "show", "Open an article in a window on the owner's screen.", {"link": LINK}, _article
    ),
    "open_page": Tool(
        "show",
        "Open a page of the interface, for example the settings the owner has to change by hand.",
        {"page": {"type": "string", "enum": list(_PAGES)}},
        _on_screen,
    ),
    "tell_owner": Tool(
        "show",
        "Send a message to the owner's phone, when Telegram is set up. Only for what cannot wait.",
        {"text": TEXT},
        lambda app, given: {"sent": app.tell(str(given["text"])[:1000])},
    ),
}
