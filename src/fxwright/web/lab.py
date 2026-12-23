"""Ideas that were tested, and the decisions of the AI under other rules."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from fxwright.brain.again import compare
from fxwright.brain.chance import CAUTION
from fxwright.brain.hypothesis import NOTEBOOK, Notebook, load
from fxwright.brain.mind import key_of
from fxwright.config import Config
from fxwright.domain import FatalError
from fxwright.store import Store
from fxwright.team import KEPT, LEAN, early_closes
from fxwright.web.inputs import problem

IDEAS = "ideas"
_SHOWN = ("time", "name", "rule", "passed", "reasons", "attempt")
ENOUGH = 30  # decisions that named a chance


def _files(config: Config) -> dict[str, Path]:
    """The written ideas by their rule. A file that was damaged since is left out."""
    found = {}
    for file in sorted((config.data_dir / IDEAS).glob("*.yaml")):
        try:
            found[load(file).rule] = file
        except FatalError:
            continue
    return found


def file_of(config: Config, rule: str) -> Path:
    """The screen names a rule, never a path."""
    file = _files(config).get(rule)
    if file is None:
        raise problem("rule", "this idea is not known here")
    return file


def research(config: Config) -> dict[str, Any]:
    """Every test, the newest first."""
    rows = Notebook(config.data_dir / NOTEBOOK).rows()
    looked = {row["rule"] for row in rows if row.get("is_final")}
    files = _files(config) if any(row["passed"] for row in rows) else {}
    return {"ideas": [_idea(row, files, looked) for row in reversed(rows)]}


def _idea(row: dict[str, Any], files: dict[str, Path], looked: set[str]) -> dict[str, Any]:
    stats, is_final = row["stats"], bool(row.get("is_final"))
    can_look = row["passed"] and not is_final and row["rule"] not in looked and row["rule"] in files
    return {
        **{name: row.get(name) for name in _SHOWN},
        "why": row.get("why", ""),
        "what": row.get("what"),
        "is_final": is_final,
        "trades": stats["trades"],
        "before_costs": stats["mean_r"] + stats["mean_cost_r"],
        "after_costs": stats["mean_r"],
        "confidence": stats["confidence"],
        "coin_as_good": stats.get("random_as_good"),
        "can_look_again": can_look,
    }


def _sum_up(r: list[float]) -> dict[str, Any]:
    return {"trades": len(r), "mean_r": sum(r) / len(r) if r else None}


def what_if(config: Config, store: Store) -> dict[str, Any]:
    """What was decided stays; only what is done with it changes. No AI is asked again."""
    lead = next((m for m in config.team.members if m.role == "decide" and m.enabled), None)
    claims = store.claims(key_of(lead)) if lead else []
    outcomes = compare(claims, CAUTION[config.mode]) if len(claims) >= ENOUGH else []
    records = []
    for who in store.voters():
        if who.startswith(LEAN) or who == KEPT:
            continue
        r = [v["r"] for v in store.views(who) if v["r"] is not None and v["action"] != "wait"]
        if r:
            records.append({"who": who, **_sum_up(r)})
    closed = early_closes(store)
    return {
        "named": len(claims),
        "needed": ENOUGH,
        "rules": [
            {
                "pause_hours": one.rules.pause_hours,
                "has_gate": one.rules.has_gate,
                "earlier": _sum_up(one.earlier),
                "later": _sum_up(one.later),
            }
            for one in outcomes
        ],
        "records": records,
        "closed_early": {"all": _sum_up(closed.all), "noise": _sum_up(closed.noise)},
    }
