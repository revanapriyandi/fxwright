"""The AI writes ideas down. Code decides what they are worth."""

from __future__ import annotations

from collections.abc import Callable
from datetime import date
from pathlib import Path
from typing import Any

import numpy as np
import pytest

from fxwright.brain.hypothesis import Notebook, examine, load
from fxwright.brain.ideas import Proposal, suggest
from fxwright.brain.strategies import STRATEGIES, get_strategy
from fxwright.brokers.practice import PracticeBroker
from fxwright.cli.main import main
from fxwright.cli.research import _offered
from fxwright.config import Config
from fxwright.data.history import History
from fxwright.domain import Bars, FatalError
from tests.test_hypothesis import prices

HOUR = 3600
MONDAY = 1_578_268_800  # 6 January 2020
FIGURES = {"bars": 3, "move": 1.0, "direction": 1, "hour": -1, "weekday": -1}
REST = {"stop_atr": 2.0, "reward": 1.5, "hold": 12}


def rising(count: int, step: float = 0.001) -> Bars:
    """Ends `count` hours after Monday began, and has risen by one usual bar range an hour."""
    close = 1.1 + step * np.arange(400)
    times = MONDAY + (np.arange(400) - 400 + count) * HOUR
    first = close - step
    high, low = np.maximum(first, close), np.minimum(first, close)
    return Bars(times, first, high, low, close, np.full(400, 0.0001))


def side(bars: Bars, **changes: float) -> int:
    found = get_strategy("timed_move")({**FIGURES, **REST, **changes}).setup(bars)
    return found.side if found else 0


def test_a_move_is_followed_or_faded() -> None:
    assert side(rising(9)) == 1
    assert side(rising(9), direction=-1) == -1
    assert side(rising(9, -0.001)) == -1
    assert side(rising(9), move=4) == 0  # three bars moved three ranges
    assert side(rising(9, -0.001), move=9, direction=2) == 1  # always a buy, whatever happened
    assert side(rising(9), move=9, direction=-2) == -1


def test_the_hour_and_the_day_are_those_of_the_entry() -> None:
    assert side(rising(9), hour=9) == 1  # the last bar opened at 8 and closed at 9
    assert side(rising(9), hour=8) == 0
    assert side(rising(9), weekday=0) == 1
    assert side(rising(9), weekday=1) == 0


def test_it_holds_as_long_as_the_idea_says_and_is_offered_to_nobody_else() -> None:
    assert get_strategy("timed_move")({**FIGURES, **REST, "hold": 5}).max_hold_bars == 5
    assert "timed_move" not in STRATEGIES


# --- the AI ---
IDEA = {
    "name": "Momentum: goes ON / for days",
    "why": "Large funds need days to build a position, and push the price on.",
    "symbols": ["EURUSD", "GBPUSD"],
    "timeframe": "H1",
    **FIGURES,
    **REST,
}


class Thinker:
    def __init__(self, **changes: Any) -> None:
        self.answer, self.told = Proposal.model_validate({**IDEA, **changes}), ""

    def fill(self, system: str, text: str, shape: type) -> Any:
        self.told = text
        return self.answer


def propose(ai: Thinker, folder: Path, notebook: Notebook) -> Path:
    offered = {"H1": ["EURUSD", "GBPUSD", "USDJPY"], "H4": ["USDJPY"]}
    return suggest(ai, folder, offered, notebook, date(2022, 1, 1))  # type: ignore[arg-type]


def test_an_idea_is_a_file_before_it_is_a_result(
    make_config: Callable[..., Config], tmp_path: Path
) -> None:
    ai, notebook = Thinker(), Notebook(tmp_path / "research.jsonl")
    file = propose(ai, tmp_path / "ideas", notebook)
    assert file.name == "2022-01-01-momentum-goes-on-for-days.yaml"
    idea = load(file)
    assert idea.strategy == "timed_move"
    assert (date(2022, 1, 1) - idea.until).days > 150  # left for the final look
    assert idea.tried_before == 0  # the notebook counts the others
    row = examine(idea, prices(0.0), make_config(), notebook, 1.0)
    assert not row["passed"]
    # The next one knows what has failed, and never replaces an earlier file.
    second = propose(ai, tmp_path / "ideas", notebook)
    assert second != file
    assert "Momentum" in ai.told
    assert "confidence" in ai.told


@pytest.mark.parametrize(
    "wrong",
    [
        {"symbols": ["DOGE"]},
        {"timeframe": "H3"},
        {"timeframe": "H4"},  # these markets are not offered there
        {"hour": 31},
        {"direction": 0},
        {"why": "It works"},
        {"stop_atr": 0},
    ],
)
def test_nonsense_is_refused(tmp_path: Path, wrong: dict[str, Any]) -> None:
    with pytest.raises(FatalError, match="cannot be tested"):
        propose(Thinker(**wrong), tmp_path, Notebook(tmp_path / "r.jsonl"))
    assert not list(tmp_path.glob("*.yaml"))


def test_without_a_file_the_ai_writes_one_and_it_is_tested_at_once(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    config = tmp_path / "config.yaml"
    config.write_text(
        "broker: {type: practice}\nmarkets: [{symbol: EURUSD, strategies: [trend_breakout]}]\n",
        encoding="utf-8",
    )
    ai = Thinker(symbols=["EURUSD"])
    monkeypatch.setattr("fxwright.cli.research.route", lambda *_: ai)
    assert main(["-c", str(config), "research"]) == 0
    said = capsys.readouterr().out
    assert "The AI wrote down" in said
    assert "attempt 1" in said
    assert len(list((tmp_path / "data" / "ideas").glob("*.yaml"))) == 1
    assert main(["-c", str(config), "research", "--final"]) != 0
    assert "Name the file" in "".join(capsys.readouterr())


def test_made_up_prices_exist_only_for_the_chosen_markets(
    make_config: Callable[..., Config], tmp_path: Path
) -> None:
    config = make_config(broker={"type": "practice"}).model_copy(update={"data_dir": tmp_path})
    broker, history = PracticeBroker(config), History(tmp_path / "h.db", "x")
    assert _offered(config, broker, history) == {"H1": ["EURUSD"]}
