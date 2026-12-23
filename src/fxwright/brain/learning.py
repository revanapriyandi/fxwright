"""Learn, then prove it. A strategy qualifies only by making money on data it has not seen.

Rule-based: replay every parameter set -> purged walk-forward -> meta filter -> evidence gate.
AI forecast: one model of many markets, retrained from scratch before every test period -> the same
evidence gate.
"""

from __future__ import annotations

import math
from collections.abc import Iterable, Mapping
from dataclasses import replace
from itertools import pairwise

import numpy as np

from fxwright.brain import attempts
from fxwright.brain import meta as meta_filter
from fxwright.brain.core import StrategyModel
from fxwright.brain.evidence import block_matrix, judge
from fxwright.brain.forecast import AIForecast, Dataset, Forecaster, fit
from fxwright.brain.identity import of_code, of_prices, of_settings
from fxwright.brain.market_state import CONTEXT_BARS
from fxwright.brain.replay import Trades, join_trades, replay
from fxwright.brain.strategies import Strategy, get_strategy
from fxwright.brokers.sim import Market
from fxwright.config import Config, MarketConfig
from fxwright.data.context import ContextTable, empty_table
from fxwright.domain import TIMEFRAMES, FloatArray

_MIN_TRAIN = 20


def _score(r: FloatArray) -> float:
    """t-statistic; -inf when the sample is too small to compare."""
    if len(r) < _MIN_TRAIN or r.std() < 1e-12:
        return -math.inf
    return float(r.mean() / r.std(ddof=1) * math.sqrt(len(r)))


def _best(runs: list[Trades], before: float) -> int | None:
    """The parameters that did best before this moment, or None when none of them made money."""
    # Purging: trades still open when the test period starts must not train the model.
    scores = [_score(run.r[run.exit < before]) for run in runs]
    best = int(np.argmax(scores))
    return best if scores[best] > 0 else None


def _test_periods(markets: Iterable[Market], folds: int) -> list[tuple[float, float]]:
    """The first 40% only trains; the rest is tested in sequence."""
    spans = [(float(m.bars.time[0]), float(m.bars.time[-1]) + 1) for m in markets]
    start, end = min(first for first, _ in spans), max(last for _, last in spans)
    return list(pairwise(np.linspace(start + 0.4 * (end - start), end, folds + 1).tolist()))


def learn_rules(
    cls: type[Strategy], market: MarketConfig, data: Market, config: Config, trials: int, now: float
) -> StrategyModel:
    combos = cls.combinations()
    runs = [replay(cls(params), market, data, config) for params in combos]
    plain: list[Trades] = []
    filtered: list[Trades] = []
    for left, right in _test_periods([data], config.brain.learning.folds):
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
    judged = judge(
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
    if final is not None:
        return judged
    is_too_slow = TIMEFRAMES[market.timeframe] > cls.longest_bar
    why = (
        f"cannot work on {market.timeframe} bars"
        if is_too_slow
        else "no choice of parameters made money in the past"
    )
    return replace(judged, qualified=False, reasons=[*judged.reasons, why])


def _known(forecaster: Forecaster, dataset: Dataset, rows: slice) -> dict[int, tuple[float, float]]:
    chances = forecaster.chances(dataset.directional[rows], dataset.levels[rows])
    times = dataset.bars.time[rows]
    return {int(t): (float(b), float(s)) for t, (b, s) in zip(times, chances, strict=True)}


def learn_forecast(
    traded: list[MarketConfig],
    pool: Mapping[str, Market],
    config: Config,
    context: ContextTable,
    trials: int,
    now: float,
) -> list[StrategyModel]:
    """One model of every market in `pool`, judged for each market that is traded."""
    timeframe, is_shared = traded[0].timeframe, len(pool) > 1
    # What lifts the dollar lifts USDJPY and lowers EURUSD, so a shared model cannot learn from it.
    known = empty_table() if is_shared else context
    asks = config.brain.learning.use_indicators
    seconds = TIMEFRAMES[timeframe]
    sets = {
        symbol: Dataset(market.bars, seconds, market.spec, config.costs, known, asks)
        for symbol, market in pool.items()
    }
    parts: dict[str, list[Trades]] = {symbol: [] for symbol in pool}
    periods = _test_periods(pool.values(), config.brain.learning.folds)
    for left, right in periods:
        forecaster = fit(list(sets.values()), left)
        if forecaster is None:
            continue
        for symbol, data in sets.items():
            first, last = data.index(left), data.index(right)
            if last - first < 2:
                continue  # this market has no prices from these days
            chances = _known(forecaster, data, slice(first, last))
            window = Market(data.bars[max(first - CONTEXT_BARS, 0) : last], pool[symbol].spec)
            market = MarketConfig(symbol=symbol, timeframe=timeframe, strategies=[AIForecast.name])
            tester = AIForecast({}, forecaster, known=chances)
            parts[symbol].append(replay(tester, market, window, config))
    own = {symbol: join_trades(trades) for symbol, trades in parts.items()}
    every = join_trades(list(own.values()))
    every = every[np.argsort(every.exit, kind="stable")]
    final = fit(list(sets.values()), periods[-1][1])
    artifact = final.dump() if final else None
    matrix = block_matrix([every], periods[0][0], periods[-1][1])
    return [
        judge(
            AIForecast.name,
            market,
            config,
            every,
            matrix,
            trials,
            now,
            {},
            artifact=artifact,
            own=own[market.symbol] if is_shared else None,
        )
        for market in traded
    ]


def _identity(config: Config, data: Mapping[str, Market], strategy: str, timeframe: str) -> str:
    brain, flat = config.brain, config.risk.close_before_weekend
    rules = (config.costs.model_dump(), brain.learning.model_dump(), brain.max_spread_to_stop, flat)
    return of_settings(of_prices(data), of_code(), strategy, timeframe, rules)


def learn_all(
    config: Config,
    data: dict[str, Market],
    context: ContextTable,
    now: float,
    trials: int | None = None,
    pool: Mapping[str, Mapping[str, Market]] | None = None,
) -> list[StrategyModel]:
    """`data` holds the traded markets, `pool` more markets to learn from, by timeframe."""
    trials = trials or attempts.count(config, {}, now)
    forecasts: dict[str, StrategyModel] = {}
    with_forecast = [m for m in config.markets if AIForecast.name in m.strategies]
    for timeframe in dict.fromkeys(m.timeframe for m in with_forecast):
        traded = [m for m in with_forecast if m.timeframe == timeframe]
        together = {**(pool or {}).get(timeframe, {}), **{m.symbol: data[m.symbol] for m in traded}}
        learned = learn_forecast(traded, together, config, context, trials, now)
        name = _identity(config, together, AIForecast.name, timeframe)
        forecasts |= {model.symbol: replace(model, identity=name) for model in learned}
    models = []
    for market in config.markets:
        for name in market.strategies:
            cls = get_strategy(name)
            if cls is AIForecast:
                models.append(forecasts[market.symbol])
            else:
                mine = data[market.symbol]
                model = learn_rules(cls, market, mine, config, trials, now)
                named = _identity(config, {market.symbol: mine}, name, market.timeframe)
                models.append(replace(model, identity=named))
    return models
