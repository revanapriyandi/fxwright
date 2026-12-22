"""Learn, then prove it. A strategy qualifies only by making money on data it has not seen.

Rule-based: replay every parameter set -> purged walk-forward -> meta filter -> evidence gate.
AI forecast: retrain from scratch before every test period -> the same evidence gate.
"""

from __future__ import annotations

import math
from itertools import pairwise

import numpy as np

from fxwright.brain import meta as meta_filter
from fxwright.brain.core import StrategyModel
from fxwright.brain.evidence import block_matrix, judge
from fxwright.brain.forecast import AIForecast, Dataset, Forecaster
from fxwright.brain.market_state import CONTEXT_BARS
from fxwright.brain.replay import Trades, join_trades, replay
from fxwright.brain.strategies import Strategy, get_strategy
from fxwright.brokers.sim import Market
from fxwright.config import Config, MarketConfig
from fxwright.data.context import ContextTable
from fxwright.domain import TIMEFRAMES, FloatArray

_MIN_TRAIN = 20


_MONTH = 30 * 86_400


def _score(r: FloatArray) -> float:
    """t-statistic; -inf when the sample is too small to compare."""
    if len(r) < _MIN_TRAIN or r.std() < 1e-12:
        return -math.inf
    return float(r.mean() / r.std(ddof=1) * math.sqrt(len(r)))


def _best(runs: list[Trades], before: float) -> int | None:
    # Purging: trades still open when the test period starts must not train the model.
    scores = [_score(run.r[run.exit < before]) for run in runs]
    best = int(np.argmax(scores))
    return best if scores[best] > -math.inf else None


def _test_periods(data: Market, folds: int) -> list[tuple[float, float]]:
    """The first 40% only trains; the rest is tested in sequence."""
    start, end = float(data.bars.time[0]), float(data.bars.time[-1]) + 1
    return list(pairwise(np.linspace(start + 0.4 * (end - start), end, folds + 1).tolist()))


def learn_rules(
    cls: type[Strategy], market: MarketConfig, data: Market, config: Config, trials: int, now: float
) -> StrategyModel:
    combos = cls.combinations()
    runs = [replay(cls(params), market, data, config) for params in combos]
    plain: list[Trades] = []
    filtered: list[Trades] = []
    for left, right in _test_periods(data, config.brain.learning.folds):
        chosen = _best(runs, left)
        if chosen is None:
            continue
        run = runs[chosen]
        test = run[(run.entry >= left) & (run.entry < right)]
        past = run[run.exit < left]
        model = meta_filter.train(past.x, past.r)
        keep = np.array([model is None or model.accepts(row.tolist()) for row in test.x], bool)
        plain.append(test)
        filtered.append(test[keep])

    oos, oos_meta = join_trades(plain), join_trades(filtered)
    use_meta = _score(oos_meta.r) > _score(oos.r)
    final = _best(runs, math.inf)
    fitted = None
    if use_meta and final is not None:
        fitted = meta_filter.train(runs[final].x, runs[final].r)
    matrix = block_matrix(runs, float(data.bars.time[0]), float(data.bars.time[-1]) + 1)
    return judge(
        cls.name,
        market,
        config,
        oos_meta if use_meta else oos,
        matrix,
        trials,
        now,
        combos[final or 0],
        meta=fitted,
    )


def _known(forecaster: Forecaster, dataset: Dataset, rows: slice) -> dict[int, tuple[float, float]]:
    chances = forecaster.chances(dataset.directional[rows], dataset.levels[rows])
    times = dataset.bars.time[rows]
    return {int(t): (float(b), float(s)) for t, (b, s) in zip(times, chances, strict=True)}


def learn_forecast(
    market: MarketConfig,
    data: Market,
    config: Config,
    context: ContextTable,
    trials: int,
    now: float,
) -> StrategyModel:
    bars = data.bars
    seconds, asks = TIMEFRAMES[market.timeframe], config.brain.learning.use_indicators
    dataset = Dataset(bars, seconds, data.spec, config.costs, context, asks)
    parts: list[Trades] = []
    periods = _test_periods(data, config.brain.learning.folds)
    for left, right in periods:
        first, last = np.searchsorted(bars.time, [left, right]).tolist()
        forecaster = dataset.fit(first)
        if forecaster is None:
            continue
        tester = AIForecast({}, forecaster, known=_known(forecaster, dataset, slice(first, last)))
        window = Market(bars[max(first - CONTEXT_BARS, 0) : last], data.spec)
        parts.append(replay(tester, market, window, config))
    oos = join_trades(parts)
    final = dataset.fit(len(bars))
    model = judge(
        AIForecast.name,
        market,
        config,
        oos,
        block_matrix([oos], periods[0][0], periods[-1][1]),
        trials,
        now,
        {},
        artifact=final.dump() if final else None,
    )
    return model


def count_trials(config: Config, now: float, first_learned: float) -> int:
    """How many attempts luck has had.

    Every strategy on every market counts, with and without its meta filter. Retraining tries
    again on mostly the same data, so each month of new data counts as one more full round.
    """
    # ponytail: a round per month is a judgement call; estimate the correlation if it matters.
    candidates = 2 * sum(len(m.strategies) for m in config.markets)
    return candidates * (1 + int(max(now - first_learned, 0) / _MONTH))


def learn_all(
    config: Config,
    data: dict[str, Market],
    context: ContextTable,
    now: float,
    first_learned: float | None = None,
) -> list[StrategyModel]:
    trials = count_trials(config, now, now if first_learned is None else first_learned)
    models = []
    for market in config.markets:
        for name in market.strategies:
            cls, prices = get_strategy(name), data[market.symbol]
            if cls is AIForecast:
                models.append(learn_forecast(market, prices, config, context, trials, now))
            else:
                models.append(learn_rules(cls, market, prices, config, trials, now))
    return models
