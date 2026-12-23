"""The journal as rows for a spreadsheet. The interface turns them into a file, and disarms texts
that a spreadsheet would run as a formula."""

from __future__ import annotations

import json
from datetime import UTC, datetime
from typing import Any

from fxwright.config import Config
from fxwright.store import Store
from fxwright.team import LEAN
from fxwright.web.inputs import problem

_ALL = 1_000_000


def _when(seconds: float | None) -> str:
    return datetime.fromtimestamp(seconds, UTC).strftime("%Y-%m-%d %H:%M:%S") if seconds else ""


def _trades(store: Store) -> tuple[list[str], list[list[Any]]]:
    columns = (
        "opened_utc closed_utc market strategy side lots entry exit stop target "
        "risk result result_in_r ticket"
    )
    rows = [
        [
            *(_when(t["created"]), _when(t["closed"]), t["symbol"], t["strategy"]),
            *("buy" if t["side"] > 0 else "sell", t["volume"], t["price"], t["exit_price"]),
            *(t["sl"], t["tp"], t["risk_money"], t["pnl"]),
            *(t["pnl"] / t["risk_money"] if t["risk_money"] else None, t["ticket"]),
        ]
        for t in store.closed_since(0)
    ]
    return columns.split(), rows


def _decisions(store: Store) -> tuple[list[str], list[list[Any]]]:
    rows = [
        [_when(d["time"]), d["symbol"], d["outcome"], "; ".join(json.loads(d["reasons"]))]
        for d in store.decisions(_ALL)
    ]
    return ["time_utc", "market", "result", "reasons"], rows


def _guesses(store: Store) -> tuple[list[str], list[list[Any]]]:
    columns = "time_utc market who direction chance price right_at wrong_at right judged_utc"
    rows = [
        [
            *(_when(v["time"]), v["symbol"], v["agent"].removeprefix(LEAN), v["action"]),
            *(v["chance"], v["price"], v["target"], v["stop"]),
            *("" if v["r"] is None else "yes" if v["r"] > 0 else "no", _when(v["settled"])),
        ]
        for v in store.views()
        if v["agent"].startswith(LEAN)
    ]
    return columns.split(), rows


_KINDS = {"trades": _trades, "decisions": _decisions, "guesses": _guesses}


def export(_: Config, store: Store, what: str) -> dict[str, Any]:
    if what not in _KINDS:
        raise problem("what", "unknown list")
    columns, rows = _KINDS[what](store)
    return {"columns": columns, "rows": rows}
