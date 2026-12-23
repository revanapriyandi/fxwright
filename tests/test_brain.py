from __future__ import annotations

import math
from collections.abc import Callable

import numpy as np
import pytest

from fxwright.brain import meta
from fxwright.brain.core import Advice, Brain, StrategyModel
from fxwright.brain.evidence import judge
from fxwright.brain.forecast import AIForecast, Dataset, fit
from fxwright.brain.forecast_data import features, outcomes
from fxwright.brain.learning import _best, _known, count_trials, learn_all
from fxwright.brain.replay import Trades, replay
from fxwright.brain.statistics import cross_validate_choice, deflated_sharpe, weekly
from fxwright.config import Config, CostConfig
from fxwright.data.context import build_table, empty_table
from fxwright.domain import Bars, Decision, Signal, Tick
from fxwright.service.models import choose
from fxwright.synthetic import EURUSD, synthetic_market

EVERY = ["ai_forecast", "trend_breakout", "session_breakout", "mean_reversion"]
CTX = empty_table()


def test_noise_never_qualifies_and_a_real_trend_does(make_config: Callable[..., Config]) -> None:
    config = make_config(EVERY)
    for seed in (1, 2):
        noise = learn_all(config, {"EURUSD": synthetic_market(seed=seed)}, CTX, 0.0)
        assert [m.strategy for m in noise if m.qualified] == []
    trend = learn_all(config, {"EURUSD": synthetic_market(trend=0.2, seed=2)}, CTX, 0.0)
    assert {"ai_forecast", "trend_breakout"} <= {m.strategy for m in trend if m.qualified}


def test_more_attempts_demand_stronger_evidence() -> None:
    r = np.random.default_rng(0).normal(0.15, 1.0, 300)
    scores = [deflated_sharpe(r, trials) for trials in (1, 10, 100)]
    assert scores == sorted(scores, reverse=True)
    assert deflated_sharpe(np.ones(50), 1) == 0.0  # no variance means no evidence


def test_retraining_counts_as_extra_attempts(make_config: Callable[..., Config]) -> None:
    config = make_config(EVERY)
    assert count_trials(config, 0, 0) == 8
    assert count_trials(config, 90 * 86_400, 0) == 32


def test_cross_validation_separates_noise_from_a_real_winner() -> None:
    noise = np.random.default_rng(3).normal(-0.1, 1, (10, 8))
    assert cross_validate_choice(noise)[1] > 0.3
    noise[:, 4] += 5
    assert cross_validate_choice(noise) == (0.0, 0.0)


def test_meta_filter_learns_a_real_pattern_and_needs_data() -> None:
    rng = np.random.default_rng(0)
    x = rng.normal(size=(400, 3))
    r = np.where(x[:, 0] + rng.normal(0, 0.5, 400) > 0, 1.5, -1.0)
    model = meta.train(x, r)
    assert model is not None
    assert model.accepts([2, 0, 0])
    assert not model.accepts([-2, 0, 0])
    assert meta.train(x[:50], r[:50]) is None


# --- no peeking at the future, no gap between backtest and live ---
def test_features_do_not_change_when_the_future_does() -> None:
    bars = synthetic_market(1_000).bars
    full = features(bars, 3600, CTX)
    live = features(bars[401:701], 3600, CTX)
    for a, b in zip(full, live, strict=True):
        np.testing.assert_allclose(a[700], b[-1], rtol=1e-6)  # smoothing forgets its start slowly


def test_training_never_uses_an_outcome_from_the_test_period() -> None:
    market = synthetic_market(3_000)
    data = Dataset(market.bars, 3600, EURUSD, CostConfig(), CTX)
    cut = 2_000
    before = data.select(0, cut)
    changed = market.bars.close.copy()
    changed[cut:] *= 1.5  # rewrite the future entirely
    b = market.bars
    future = Bars(b.time, b.open, np.maximum(b.high, changed), b.low, changed, b.spread)
    after = Dataset(future, 3600, EURUSD, CostConfig(), CTX).select(0, cut)
    np.testing.assert_array_equal(before[0], after[0])
    np.testing.assert_array_equal(before[1], after[1])


def test_labels_agree_with_the_simulated_broker(make_config: Callable[..., Config]) -> None:
    config = make_config(["ai_forecast"], risk={"close_before_weekend": False})
    market = synthetic_market(3_000, seed=5)

    class AlwaysBuy(AIForecast):
        def chances(self, bars: Bars) -> tuple[float, float]:
            return (1.0, 0.0)

    class Threshold:
        threshold = 0.5

    trades = replay(AlwaysBuy({}, Threshold()), config.markets[0], market, config)  # type: ignore[arg-type]
    labels, _ = outcomes(market.bars, EURUSD, config.costs, 1)
    index = np.searchsorted(market.bars.time, trades.entry) - 1
    gaps = np.abs(labels[index] - trades.r)
    assert len(trades.r) > 50
    # Weekend gaps and time exits may differ slightly; the bulk must match exactly.
    assert np.nanmedian(gaps) < 1e-6
    assert np.nanmean(gaps < 0.05) > 0.85


def test_bulk_and_live_forecasts_agree() -> None:
    market = synthetic_market(6_000, trend=0.2)
    data = Dataset(market.bars, 3600, EURUSD, CostConfig(), CTX)
    forecaster = fit([data], float(market.bars.time[5_000]))
    assert forecaster is not None
    copy = type(forecaster).load(forecaster.dump())
    known = _known(forecaster, data, slice(5_500, 5_501))
    live = AIForecast({}, copy).chances(market.bars[5_201:5_501])
    assert live == pytest.approx(known[int(market.bars.time[5_500])])


def test_one_model_learns_from_many_markets(make_config: Callable[..., Config]) -> None:
    config = make_config(["ai_forecast"])
    market = synthetic_market(6_000, trend=0.2, seed=2)
    others = {f"M{seed}": synthetic_market(6_000, trend=0.2, seed=seed) for seed in (3, 4)}
    alone = learn_all(config, {"EURUSD": market}, CTX, 0.0)[0]
    shared = learn_all(config, {"EURUSD": market}, CTX, 0.0, pool={"H1": others})[0]
    assert shared.symbol == "EURUSD"
    assert shared.qualified, shared.reasons
    assert shared.stats["trades"] > 2 * alone.stats["trades"]
    assert 0 < shared.stats["own_trades"] < shared.stats["trades"]
    assert "own_trades" not in alone.stats
    times = [moment for moment, _ in shared.oos]
    assert times == sorted(times)


def test_a_market_that_contradicts_the_others_does_not_qualify(
    make_config: Callable[..., Config],
) -> None:
    rng = np.random.default_rng(1)

    def trades(mean: float, count: int) -> Trades:
        entry = np.sort(rng.uniform(0, 4 * 365 * 86_400, count))
        zero = np.zeros(count)
        r = rng.normal(mean, 1.0, count)
        return Trades(entry, entry + 3600, r, zero, np.zeros((count, 7)))

    config = make_config(["ai_forecast"])
    every, good, bad = trades(0.3, 2_000), trades(0.3, 60), trades(-0.6, 60)
    matrix = np.ones((10, 1))
    args = ("ai_forecast", config.markets[0], config, every, matrix, 8, 0.0, {})
    assert judge(*args, own=good).qualified
    refused = judge(*args, own=bad)
    assert not refused.qualified
    assert "clearly loses in EURUSD" in refused.reasons[0]


def test_the_same_trade_in_ten_markets_is_one_piece_of_evidence() -> None:
    entry = np.repeat(np.arange(100) * 7 * 86_400.0, 10)
    r = np.repeat(np.random.default_rng(0).normal(0.1, 1.0, 100), 10)
    assert len(weekly(entry, r)) == 100
    assert deflated_sharpe(weekly(entry, r), 1) < deflated_sharpe(r, 1)


def test_staying_out_is_a_choice() -> None:
    def run(mean: float) -> Trades:
        r = np.random.default_rng(0).normal(mean, 1.0, 200)
        zero = np.zeros(200)
        return Trades(zero, zero, r, zero, np.zeros((200, 7)))

    assert _best([run(-0.3), run(-0.5)], 1.0) is None
    assert _best([run(-0.3), run(0.5)], 1.0) == 1


def test_a_strategy_says_when_the_bars_are_too_long_for_it(
    make_config: Callable[..., Config],
) -> None:
    config = make_config(["session_breakout"])
    slow = config.markets[0].model_copy(update={"timeframe": "H4"})
    config = config.model_copy(update={"markets": [slow]})
    model = learn_all(config, {"EURUSD": synthetic_market(2_000, "H4")}, CTX, 0.0)[0]
    assert not model.qualified
    assert model.reasons[-1] == "cannot work on H4 bars"


def test_context_is_only_usable_after_publication() -> None:
    table = build_table({"vix": {"2026-01-05": 20.0, "2026-01-06": 50.0}})  # Monday, Tuesday
    tuesday_noon, thursday = 1_767_700_800.0, 1_767_830_400.0
    assert table.vix_at(tuesday_noon) is None
    assert table.vix_at(thursday - 1) == 20.0
    assert table.vix_at(thursday) == 50.0
    assert table.vix_at(thursday + 30 * 86_400) is None  # stale data is no data
    assert math.isnan(table.at(np.array([int(tuesday_noon)]))[0, 2])


# --- decisions ---
class Fixed:
    voice, is_ai = "fixed", True

    def __init__(self, multiplier: float) -> None:
        self.multiplier = multiplier

    def review(self, signal: Signal, now: float, bars: Bars) -> Advice:
        return Advice(self.multiplier, "advisor")


def decide(config: Config, models: list[StrategyModel], *advice: float) -> Decision:
    """Walk a strongly trending market until the pattern appears, or to the end."""
    market = synthetic_market(3_000, trend=0.3, seed=2)
    brain = Brain(config, [Fixed(a) for a in advice])
    brain.load(models)
    decision = Decision(None)
    for i in range(400, 3_000):
        bars = market.bars[i - 300 : i]
        now, price = float(bars.time[-1] + 3600), float(bars.close[-1])
        tick = Tick(now, price, price + 0.00005)
        decision = brain.decide(config.markets[0], bars, tick, EURUSD, now)
        if decision.signal or "advisor" in decision.reasons:
            break
    return decision


def test_strategies_without_proof_never_trade(
    make_config: Callable[..., Config], model: Callable[..., StrategyModel]
) -> None:
    for config in (make_config(mode="live", accept_live_risk=True), make_config()):
        assert decide(config, []).signal is None
        assert decide(config, [model(qualified=False)]).signal is None
        assert decide(config, [model()]).signal is not None


def test_advisors_can_veto_and_shrink_but_never_enlarge(
    make_config: Callable[..., Config], model: Callable[..., StrategyModel]
) -> None:
    assert decide(make_config(), [model()], 3.0).multiplier == 1.0
    assert decide(make_config(), [model()], 0.5, 0.5).multiplier == 0.25
    vetoed = decide(make_config(), [model()], 0.0)
    assert vetoed.signal is None
    assert "advisor" in vetoed.reasons


def test_a_new_model_has_to_beat_the_old_one(model: Callable[..., StrategyModel]) -> None:
    def one(factor: float, created: float = 0.0, qualified: bool = True) -> StrategyModel:
        return model(qualified, created=created, stats={"profit_factor": factor})

    old, week = one(1.3), 7 * 86_400.0
    assert choose([], [old]) == [old]
    better, worse = one(1.4, week), one(1.2, week)
    assert choose([old], [better]) == [better]
    assert choose([old], [worse]) == [old]
    failed = one(1.0, week, qualified=False)
    assert choose([old], [failed]) == [failed]  # outdated proof is no proof
    late = one(1.2, 100 * 86_400.0)
    assert choose([old], [late]) == [late]
