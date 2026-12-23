"""The AI writes down an idea for `fxwright research`. It cannot test one, and it cannot trade one.

It gets to know what has failed before. What it fills in are a reason and figures; everything that
decides about the result is code, and the file exists before any price is looked at.
"""

from __future__ import annotations

import json
import re
from datetime import date, timedelta
from pathlib import Path
from typing import Literal

import yaml
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from fxwright.ai import Model
from fxwright.brain.hypothesis import Hypothesis, Notebook
from fxwright.domain import FatalError
from fxwright.files import write

_YEARS, _FINAL_DAYS = 8, 180  # the latest days stay unseen, for one final look
_FIGURES = ("bars", "move", "direction", "hour", "weekday", "stop_atr", "reward", "hold")

_SYSTEM = """You propose one idea for a rule that trades currencies, to be tested once on years of \
prices with real costs. Most ideas fail, and every test makes the proof harder for the next one. \
Propose only what has a reason outside the chart: somebody who has to trade at a certain time or \
in a certain way, whatever the price is, and who goes on doing so although it costs money.

The rule is made of figures only. A trade opens when a bar closes, if
- `hour` (0 to 23, UTC) and `weekday` (0 Monday to 4 Friday) fit; -1 means any. UTC knows no \
summer time: what happens at 16:00 in London is at 15 UTC in summer and at 16 in winter, and Tokyo \
does not shift
- `direction` is 1 to follow or -1 to fade a move of at least `move` usual bar ranges within the \
last `bars` bars, or 2 to always buy and -2 to always sell, whatever the price did
Its stop is `stop_atr` usual bar ranges away, its target `reward` times as far, and it ends after \
`hold` bars at the latest.

What is known from earlier tests on such prices:
- Trend following, breakouts, mean reversion, indicators and a trained model earned almost nothing \
before costs, between -0.06 and +0.06 of the risk, and costs take 0.02 to 0.09.
- Selling yen pairs after the Tokyo fixing on payment days, momentum over months, carry, and the \
change of 2-year yields failed as well.
- A spread is 1 to 2.5 pips and a usual hour moves 8 to 20, so an idea needs a move worth many \
times its spread.
- A rule needs at least 100 trades in eight years, over all its markets together.
`tested` lists what was tried here already. Do not vary one of them.

`why` tells in one or two sentences who pays for the profit, and why they go on paying."""


class Proposal(BaseModel):
    name: str = Field(description="At most ten words")
    why: str
    timeframe: str = Field(description="One of the bar lengths in `markets`")
    symbols: list[str] = Field(
        description="From the `markets` of this bar length, only those the reason applies to"
    )
    bars: int
    move: float
    direction: int
    hour: int
    weekday: int
    stop_atr: float
    reward: float
    hold: int


class _Limits(BaseModel):
    """What can be tested at all. The AI is told, and not trusted."""

    model_config = ConfigDict(extra="ignore")

    bars: int = Field(ge=1, le=200)
    move: float = Field(ge=0, le=20)
    direction: Literal[1, -1, 2, -2]
    hour: int = Field(ge=-1, le=23)
    weekday: int = Field(ge=-1, le=4)
    stop_atr: float = Field(ge=0.5, le=10)
    reward: float = Field(ge=0.5, le=5)
    hold: int = Field(ge=1, le=500)


def _tested(notebook: Notebook) -> list[dict[str, object]]:
    kept = ("trades", "mean_r", "mean_cost_r", "confidence")
    return [
        {
            "name": row["name"],
            **{k: round(row["stats"][k], 3) for k in kept},
            "what": row.get("what"),
        }
        for row in notebook.rows()[-40:]
    ]


def suggest(
    model: Model,
    folder: Path,
    offered: dict[str, list[str]],
    notebook: Notebook,
    today: date,
    language: str = "English",
) -> Path:
    """Returns the file with the idea. `offered` holds the markets by bar length."""
    told = {"markets": offered, "tested": _tested(notebook)}
    system = f"{_SYSTEM} Write `name` and `why` in {language}."
    found = model.fill(system, json.dumps(told, ensure_ascii=False), Proposal)
    if found is None:
        raise FatalError("The AI declined to propose an idea.")
    until = today - timedelta(_FINAL_DAYS)
    try:
        limits = _Limits.model_validate(found.model_dump())
        if unknown := set(found.symbols) - set(offered.get(found.timeframe, ())):
            names = ", ".join(sorted(unknown))
            raise ValueError(f"there are no {found.timeframe} prices of {names}")
        idea = Hypothesis(
            name=found.name[:80],
            why=found.why,
            strategy="timed_move",
            params={name: float(getattr(limits, name)) for name in _FIGURES},
            symbols=list(dict.fromkeys(found.symbols)),
            timeframe=found.timeframe,
            since=until - timedelta(round(_YEARS * 365.25)),
            until=until,
        )
    except (ValidationError, ValueError) as exc:
        raise FatalError(f"The idea of the AI cannot be tested: {exc}") from exc
    slug = re.sub(r"[^a-z0-9]+", "-", idea.name.lower()).strip("-")[:60] or "idea"
    file, n = folder / f"{today}-{slug}.yaml", 2
    while file.exists():
        file, n = folder / f"{today}-{slug}-{n}.yaml", n + 1
    folder.mkdir(parents=True, exist_ok=True)
    body = yaml.safe_dump(idea.model_dump(mode="json"), sort_keys=False, allow_unicode=True)
    write(file, f"# Written by the AI on {today}, before the test.\n{body}")
    return file
