"""Every result can be repeated, every attempt counts, and luck is shown beside skill."""

from __future__ import annotations

from collections.abc import Callable
from datetime import date
from pathlib import Path
from typing import Any

import numpy as np
import pytest

from fxwright.brain import attempts
from fxwright.brain.experience import Bet
from fxwright.brain.final import final_look
from fxwright.brain.hypothesis import Hypothesis, Notebook, examine
from fxwright.brain.learning import learn_all
from fxwright.brain.replay import replay
from fxwright.brain.statistics import against_random
from fxwright.brain.strategies import Setup, Strategy, get_strategy
from fxwright.config import Config, MarketConfig
from fxwright.data.context import empty_table
from fxwright.domain import Bars, FatalError
from fxwright.service import count_attempts
from fxwright.store import Store
from fxwright.synthetic import synthetic_market
from fxwright.team import KEPT, early_closes
from tests.test_hypothesis import IDEA, prices

MONTH = 30 * 86_400
CTX = empty_table()


# --- the same command gives the same result ---
def test_a_result_can_be_repeated_and_names_what_it_came_from(
    make_config: Callable[..., Config],
) -> None:
    def learn(config: Config, seed: int) -> Any:
        return learn_all(config, {"EURUSD": synthetic_market(3_000, seed=seed)}, CTX, 0.0)[0]

    config = make_config()
    first, again, other = learn(config, 1), learn(config, 1), learn(config, 2)
    dearer = learn(make_config(costs={"min_spread_ticks": 9}), 1)
    assert first == again
    assert first.identity
    assert len({first.identity, other.identity, dearer.identity}) == 3


# --- how many attempts luck has had ---
def test_every_combination_ever_tried_counts(make_config: Callable[..., Config]) -> None:
    config = make_config(["trend_breakout", "mean_reversion"])
    tried = attempts.add(config, {}, 0.0)
    assert attempts.count(config, tried, 0.0) == 4  # with and without the meta filter
    assert attempts.count(config, tried, 3 * MONTH) == 16  # new prices, tried again
    # Moving on to other markets or settings until one passes is what makes luck look like skill.
    markets = [{"symbol": "GBPUSD", "strategies": ["trend_breakout"]}]
    moved = Config.model_validate({"markets": markets})
    tried = attempts.add(moved, tried, MONTH)
    assert attempts.count(moved, tried, MONTH) == 6
    assert attempts.count(moved, tried, MONTH, researched=5) == 11
    assert attempts.add(config, tried, 9 * MONTH) == tried  # the first time stays


def test_the_bot_and_the_command_keep_the_same_count(
    make_config: Callable[..., Config], tmp_path: Path
) -> None:
    config, store = make_config().model_copy(update={"data_dir": tmp_path}), Store(":memory:")
    assert count_attempts(config, store, 0.0) == 2
    assert count_attempts(config, store, MONTH) == 4
    Notebook(tmp_path / "research.jsonl").add({"rule": "x"})
    assert count_attempts(config, store, MONTH) == 5


# --- beside a random direction ---
class AlwaysBuy(Strategy):
    name = "always_buy"
    regimes = frozenset({"trend", "range"})
    max_hold_bars = 12
    grid: dict[str, tuple[float, ...]] = {}  # noqa: RUF012

    def setup(self, bars: Bars) -> Setup | None:
        return Setup(1, 0.003, 0.003)


def test_the_opposite_direction_is_played_at_the_same_moment(
    make_config: Callable[..., Config],
) -> None:
    config, market = make_config(), MarketConfig(symbol="EURUSD", strategies=["trend_breakout"])
    trades = replay(AlwaysBuy({}), market, synthetic_market(3_000), config)
    assert len(trades.r) > 100
    assert (trades.side == 1).all()
    clear = (np.abs(trades.r) > 0.9) & (np.abs(trades.other) > 0.9)
    assert clear.sum() > 30
    # Stop and target are equally far away: where one wins, the other loses, and both pay costs.
    assert (trades.r[clear] * trades.other[clear] < 0).mean() > 0.95
    assert (trades.r + trades.other).mean() < 0


def test_skill_beats_a_random_direction_and_a_lucky_habit_does_not(
    make_config: Callable[..., Config],
) -> None:
    config, market = make_config(), MarketConfig(symbol="EURUSD", strategies=["trend_breakout"])
    cls = get_strategy("trend_breakout")
    params = {"lookback": 24, "stop_atr": 1.5, "reward": 1.5}
    skill = replay(cls(params), market, synthetic_market(trend=0.3, seed=2), config)
    mean, as_good = against_random(skill.r, skill.other, skill.side)
    assert mean < skill.r.mean()
    assert as_good < 0.01
    noise = replay(cls(params), market, synthetic_market(seed=1), config)
    assert against_random(noise.r, noise.other, noise.side)[1] > 0.05
    # Always buying in a rising market earns money and knows nothing.
    r, side = np.full(100, 0.5), np.ones(100)
    assert against_random(r, -r, side)[1] == 1.0
    assert against_random(np.empty(0), np.empty(0), np.empty(0)) == (0.0, 1.0)


# --- the final look ---
def test_a_final_look_is_for_ideas_that_passed_and_happens_once(
    make_config: Callable[..., Config], tmp_path: Path
) -> None:
    config, notebook = make_config(), Notebook(tmp_path / "research.jsonl")
    idea, data = Hypothesis.model_validate(IDEA), prices(0.3)
    end = date(2021, 12, 1)
    with pytest.raises(FatalError, match="passed"):
        final_look(idea, data, config, notebook, end, 1.0)
    assert examine(idea, data, config, notebook, 1.0)["passed"]
    with pytest.raises(FatalError, match="nothing was looked at"):
        final_look(idea, data, config, notebook, date(2021, 6, 8), 2.0)
    assert len(notebook.rows()) == 1
    found = final_look(idea, data, config, notebook, end, 3.0)
    assert found["passed"]
    assert not found["is_known"]
    later = final_look(idea, data, config, notebook, date(2021, 12, 20), 4.0)
    assert later["is_known"]
    assert later["stats"] == found["stats"]
    # It is no new attempt, because nothing was chosen.
    other = Hypothesis.model_validate({**IDEA, "params": {**IDEA["params"], "reward": 3.0}})  # type: ignore[dict-item]
    assert examine(other, data, config, notebook, 5.0)["attempt"] == 2


def test_a_final_look_can_fail(make_config: Callable[..., Config], tmp_path: Path) -> None:
    config, notebook = make_config(), Notebook(tmp_path / "research.jsonl")
    idea = Hypothesis.model_validate(IDEA)
    assert examine(idea, prices(0.3), config, notebook, 1.0)["passed"]
    assert not final_look(idea, prices(0.0), config, notebook, date(2021, 12, 1), 2.0)["passed"]


# --- closing too early ---
def test_closing_within_the_noise_is_counted_apart() -> None:
    store = Store(":memory:")

    def close(hours: float, price: float, r: float | None) -> None:
        known = {
            "bar_length": "H4",
            "usual_bar_range": 0.01,
            "open_position": {"side": "buy", "entry": 1.10, "opened_hours_ago": hours},
        }
        id = store.log_thought(hours, "EURUSD", "close", "closed", {"known": known, "said": []})
        store.log_view(id, KEPT, "EURUSD", "buy", Bet(1, price, 1.08, 1.14, hours, 1e9))
        if r is not None:
            store.settle_view(store.open_views("EURUSD")[-1][0], r, 1e9)

    close(3, 1.102, 1.5)  # after one bar, a fifth of a usual bar away
    close(7, 1.097, -1.0)
    close(3, 1.12, 0.5)  # early, but the price had moved
    close(40, 1.101, 0.25)  # late
    close(2, 1.101, None)  # nobody knows yet
    found = early_closes(store)
    assert sorted(found.all) == [-1.0, 0.25, 0.5, 1.5]
    assert sorted(found.noise) == [-1.0, 1.5]
