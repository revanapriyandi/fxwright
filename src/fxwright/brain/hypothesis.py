"""An idea, written down before it is tested, and the record of every test.

The rule, the markets and the days are fixed in a file. Every test counts as an attempt, the failed
ones too, and the more attempts there were, the stronger the evidence has to be.
"""

from __future__ import annotations

import inspect
import json
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Any

import numpy as np
import yaml
from pydantic import BaseModel, ConfigDict, Field, ValidationError, model_validator

from fxwright import __version__
from fxwright.brain.core import StrategyModel
from fxwright.brain.evidence import block_matrix, judge
from fxwright.brain.identity import digest, of_prices
from fxwright.brain.replay import Trades, join_trades, replay
from fxwright.brain.strategies import get_strategy
from fxwright.brain.timed_move import TimedMove as TimedMove  # known by its name from here on
from fxwright.brokers.sim import Market
from fxwright.config import Config, MarketConfig
from fxwright.domain import TIMEFRAMES, FatalError

NOTEBOOK = "research.jsonl"  # inside the data folder


class Hypothesis(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    name: str = Field(min_length=1, max_length=80)
    why: str = Field(min_length=20)  # who pays for this profit, and why they go on paying
    strategy: str
    params: dict[str, float] = {}
    symbols: list[str] = Field(min_length=1, max_length=40)
    timeframe: str = "H1"
    since: date
    until: date  # that day itself is not part of the test
    tried_before: int = Field(default=0, ge=0)  # ideas tried elsewhere until this one came up

    @model_validator(mode="after")
    def _makes_sense(self) -> Hypothesis:
        if self.timeframe not in TIMEFRAMES:
            raise ValueError(f"timeframe must be one of {', '.join(TIMEFRAMES)}")
        if self.since >= self.until:
            raise ValueError("since must be before until")
        return self

    @property
    def rule(self) -> str:
        """Changes with everything that could change the result, and with nothing else."""
        body = self.model_dump(mode="json", exclude={"name", "why", "tried_before"})
        return digest(json.dumps(body, sort_keys=True).encode())


def load(path: Path) -> Hypothesis:
    try:
        return Hypothesis.model_validate(yaml.safe_load(path.read_text(encoding="utf-8")))
    except (OSError, yaml.YAMLError, ValidationError) as exc:
        raise FatalError(f"cannot use {path}: {exc}") from exc


def _seconds(day: date) -> float:
    return datetime(day.year, day.month, day.day, tzinfo=UTC).timestamp()


def start(idea: Hypothesis) -> float:
    return _seconds(idea.since)


def years_since(first: float, now: float) -> float:
    """A day more than needed. Asking for the exact moment loses the first bar now and then to
    rounding, and then the same test counts as another one."""
    return (now - first + 86_400) / (365.25 * 86_400)


def cut(idea: Hypothesis, data: dict[str, Market]) -> dict[str, Market]:
    """Only the days that the file names."""
    found = {}
    for symbol, market in data.items():
        times = market.bars.time
        first, last = np.searchsorted(times, [_seconds(idea.since), _seconds(idea.until)]).tolist()
        found[symbol] = Market(market.bars[first:last], market.spec)
        if last - first < 2:
            raise FatalError(f"there are no prices of {symbol} from these days")
    return found


class Notebook:
    """One line per test, only ever added to."""

    def __init__(self, path: Path) -> None:
        self._path = path

    def rows(self) -> list[dict[str, Any]]:
        if not self._path.exists():
            return []
        lines = self._path.read_text(encoding="utf-8").splitlines()
        return [json.loads(line) for line in lines if line.strip()]

    def add(self, row: dict[str, Any]) -> None:
        self._path.parent.mkdir(parents=True, exist_ok=True)
        with self._path.open("a", encoding="utf-8") as file:
            file.write(json.dumps(row, ensure_ascii=False) + "\n")


def examine(
    idea: Hypothesis, data: dict[str, Market], config: Config, notebook: Notebook, now: float
) -> dict[str, Any]:
    """The verdict of the evidence gate. The same rule on the same prices is not tested again."""
    data = cut(idea, data)
    key = {
        "rule": idea.rule,
        "data": of_prices(data),
        "costs": digest(config.costs.model_dump_json().encode()),
        # The rule itself is code, often in a plugin, so a change there makes it another rule.
        "code": digest(inspect.getsource(get_strategy(idea.strategy)).encode()),
        "version": __version__,
    }
    earlier = [row for row in notebook.rows() if not row.get("is_final")]
    for row in earlier:
        if all(row.get(name) == value for name, value in key.items()):
            return {**row, "is_known": True}
    model = _judge(idea, data, config, 1 + idea.tried_before + len(earlier), now)
    row = {
        "time": now,
        "name": idea.name,
        "why": idea.why,
        "what": {"strategy": idea.strategy, **idea.params, "symbols": idea.symbols},
        **key,
        "attempt": len(earlier) + 1,
        "passed": model.qualified,
        "stats": model.stats,
        "reasons": model.reasons,
    }
    notebook.add(row)
    return {**row, "is_known": False}


def trades_of(idea: Hypothesis, data: dict[str, Market], config: Config) -> Trades:
    """What the rule did in all its markets, in the order in which the trades ended."""
    cls = get_strategy(idea.strategy)
    parts = []
    for symbol, market in data.items():
        place = MarketConfig(symbol=symbol, timeframe=idea.timeframe, strategies=[idea.strategy])
        parts.append(replay(cls(idea.params), place, market, config))
    every = join_trades(parts)
    return every[np.argsort(every.exit, kind="stable")]


def _judge(
    idea: Hypothesis, data: dict[str, Market], config: Config, trials: int, now: float
) -> StrategyModel:
    every = trades_of(idea, data, config)
    whole = MarketConfig(
        symbol="+".join(data), timeframe=idea.timeframe, strategies=[idea.strategy]
    )
    # A broker may know less than the file asks for. Empty years would look like losing ones.
    first = min(float(market.bars.time[0]) for market in data.values())
    matrix = block_matrix([every], first, _seconds(idea.until))
    # `own`: several markets on the same days are judged week by week, not trade by trade.
    return judge(idea.strategy, whole, config, every, matrix, trials, now, idea.params, own=every)
