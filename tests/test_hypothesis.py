"""Ideas are written down first, tested once, and every attempt counts."""

from __future__ import annotations

import json
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import pytest

from fxwright.brain.hypothesis import Hypothesis, Notebook, examine, load, start, years_since
from fxwright.brokers.sim import Market
from fxwright.cli.main import main
from fxwright.config import Config
from fxwright.domain import FatalError
from fxwright.synthetic import synthetic_market

IDEA = {
    "name": "Follow the trend",
    "why": "Trends go on because large funds need days to build a position.",
    "strategy": "trend_breakout",
    "params": {"lookback": 24, "stop_atr": 1.5, "reward": 1.5},
    "symbols": ["EURUSD", "GBPUSD"],
    "since": "2020-01-01",
    "until": "2021-06-01",
}


def prices(trend: float) -> dict[str, Market]:
    return {
        "EURUSD": synthetic_market(trend=trend, seed=2),
        "GBPUSD": synthetic_market(trend=trend, seed=3),
    }


def idea(**changes: Any) -> Hypothesis:
    return Hypothesis.model_validate({**IDEA, **changes})


def test_a_real_effect_passes_and_noise_does_not(
    make_config: Callable[..., Config], tmp_path: Path
) -> None:
    config, notebook = make_config(), Notebook(tmp_path / "research.jsonl")
    good = examine(idea(), prices(0.3), config, notebook, 1.0)
    bad = examine(idea(), prices(0.0), config, notebook, 2.0)
    assert good["passed"], good["reasons"]
    assert not bad["passed"]
    assert good["data"] != bad["data"]
    assert [row["attempt"] for row in notebook.rows()] == [1, 2]  # the failure is kept


def test_the_same_test_is_not_an_attempt_twice(
    make_config: Callable[..., Config], tmp_path: Path
) -> None:
    config, notebook, data = make_config(), Notebook(tmp_path / "r.jsonl"), prices(0.0)
    first = examine(idea(), data, config, notebook, 1.0)
    again = examine(idea(name="Another name"), data, config, notebook, 2.0)
    assert again["is_known"]
    assert again["stats"] == first["stats"]
    assert len(notebook.rows()) == 1
    changed = examine(
        idea(params={**IDEA["params"], "reward": 3.0}),  # type: ignore[dict-item]
        data,
        config,
        notebook,
        3.0,
    )
    assert not changed["is_known"]
    assert changed["attempt"] == 2


def test_more_ideas_before_it_ask_for_more_evidence(
    make_config: Callable[..., Config], tmp_path: Path
) -> None:
    def confidence(tried: int) -> float:
        notebook = Notebook(tmp_path / f"{tried}.jsonl")
        row = examine(idea(tried_before=tried), prices(0.1), make_config(), notebook, 1.0)
        return float(row["stats"]["confidence"])

    assert confidence(0) > confidence(10) > confidence(500)


def test_prices_after_the_last_day_are_never_seen(
    make_config: Callable[..., Config], tmp_path: Path
) -> None:
    data = prices(0.1)
    short = {
        symbol: Market(market.bars[: int((market.bars.time < 1_622_505_600).sum())], market.spec)
        for symbol, market in data.items()
    }
    rows = [
        examine(idea(), some, make_config(), Notebook(tmp_path / f"{i}.jsonl"), 1.0)
        for i, some in enumerate((data, short))
    ]
    assert rows[0]["data"] == rows[1]["data"]
    assert rows[0]["stats"] == rows[1]["stats"]


def test_a_file_without_a_reason_is_refused(tmp_path: Path) -> None:
    file = tmp_path / "idea.yaml"
    file.write_text(json.dumps(IDEA), encoding="utf-8")  # JSON is YAML
    assert load(file).strategy == "trend_breakout"
    for wrong in ({"why": "It works"}, {"until": "2019-01-01"}, {"timeframe": "H3"}):
        file.write_text(json.dumps({**IDEA, **wrong}), encoding="utf-8")
        with pytest.raises(FatalError, match="cannot use"):
            load(file)


def test_the_example_is_valid() -> None:
    example = load(Path(__file__).parents[1] / "configs" / "ideas" / "london-breakout.yaml")
    assert example.symbols


def test_the_command_tests_once_and_remembers(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    config, file = tmp_path / "config.yaml", tmp_path / "idea.yaml"
    config.write_text(
        "broker: {type: practice}\nmarkets: [{symbol: EURUSD, strategies: [trend_breakout]}]\n",
        encoding="utf-8",
    )
    today = datetime.now(UTC).date()
    days = {"since": str(today - timedelta(300)), "until": str(today - timedelta(30))}
    file.write_text(json.dumps({**IDEA, **days, "symbols": ["EURUSD"]}), encoding="utf-8")
    for _ in range(2):
        assert main(["-c", str(config), "research", str(file)]) == 0
    first, second = capsys.readouterr().out.split("Follow the trend")[1:]
    assert "before costs" in first
    assert "a random direction at the same moments" in first
    assert "was tested on these prices before" not in first
    assert "was tested on these prices before" in second
    assert len((tmp_path / "data" / "research.jsonl").read_text().splitlines()) == 1
    assert main(["-c", str(config), "research", str(file), "--final"]) != 0  # it did not pass
    assert "Only an idea that passed" in "".join(capsys.readouterr())


def test_the_first_day_is_never_lost_to_rounding() -> None:
    first = start(idea())
    for now in range(1_798_000_000, 1_798_002_000):
        assert now + 0.123 - years_since(first, now + 0.123) * 365.25 * 86_400 < first - 3600
