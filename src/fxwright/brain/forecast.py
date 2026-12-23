"""The AI forecaster: gradient boosting that estimates the chance a trade reaches its target.

It is one more strategy, not a boss: it faces the same evidence gate, costs and risk limits as
the rule-based ones. Each bar teaches it twice, once as a buy and once as a sell, with every
directional input mirrored, so it cannot simply memorise that a market went up.

It learns from many markets at once and is the average of several models that differ by chance only.
One market holds too little to learn from, and one seed moved results by 0.05R a trade.
"""

from __future__ import annotations

import json
import math
from collections.abc import Sequence
from typing import Any, ClassVar

import lightgbm as lgb
import numpy as np

from fxwright.brain import picture
from fxwright.brain.forecast_data import (
    DIRECTIONAL,
    HOLD_BARS,
    LEVELS,
    NAMES,
    REWARD,
    STOP_ATR,
    WARMUP,
    features,
    model_rows,
    outcomes,
)
from fxwright.brain.market_state import RANGE, TREND, atr
from fxwright.brain.strategies import Setup, Strategy, strategy
from fxwright.config import CostConfig
from fxwright.data.context import (
    ContextTable,
    empty_table,
)
from fxwright.domain import Bars, FloatArray, SymbolSpec

_PARAMS: dict[str, Any] = {
    # Deliberately weak: financial data is mostly noise and rewards simple models.
    "objective": "binary",
    "num_leaves": 8,
    "learning_rate": 0.03,
    "min_data_in_leaf": 200,
    "feature_fraction": 0.7,
    "bagging_fraction": 0.5,
    "bagging_freq": 1,
    "lambda_l2": 10.0,
    "num_threads": 1,  # just as fast here, and leaves the machine free for trading
    "deterministic": True,
    "force_row_wise": True,
    "verbosity": -1,
}


_ROUNDS = 150
_SEEDS = (1, 2, 3, 4, 5)


_MARGINS = (0.02, 0.05, 0.08, 0.12)


_MIN_ROWS = 2_000


class Dataset:
    """Features and labels for the whole history, computed once per learning run."""

    def __init__(
        self,
        bars: Bars,
        bar_seconds: int,
        spec: SymbolSpec,
        costs: CostConfig,
        ctx: ContextTable,
        use_indicators: bool = False,
    ) -> None:
        self.bars = bars
        self.directional, self.levels = features(bars, bar_seconds, ctx)
        if not use_indicators:  # a model that never saw a value never asks for it either
            for table, names in ((self.directional, DIRECTIONAL), (self.levels, LEVELS)):
                extra = picture.DIRECTIONAL if names is DIRECTIONAL else picture.LEVELS
                table[:, len(names) : len(names) + len(extra)] = np.nan
        self._labels = {side: outcomes(bars, spec, costs, side) for side in (1, -1)}

    def select(self, start: int, stop: int) -> tuple[FloatArray, FloatArray]:
        """Rows for bars [start, stop) whose outcome was fully known before bar `stop`."""
        xs, rs = [], []
        for side, (r, ends) in self._labels.items():
            index = np.arange(max(start, WARMUP), stop)
            index = index[np.isfinite(r[index]) & (ends[index] < stop)]
            rows = model_rows(self.directional[index], self.levels[index], side)
            xs.append(rows.astype(np.float32))  # half the memory, which many markets need
            rs.append(r[index])
        return np.concatenate(xs), np.concatenate(rs)

    def index(self, moment: float) -> int:
        """The first bar that opens at or after this moment."""
        return int(np.searchsorted(self.bars.time, moment))


def _rows(markets: Sequence[Dataset], start: float, stop: float) -> tuple[FloatArray, FloatArray]:
    """What was known of every market between two moments. The clock is the same for all of them,
    so nothing that one market shows later can teach the model about another one earlier."""
    parts = [m.select(m.index(start), m.index(stop)) for m in markets]
    return np.concatenate([x for x, _ in parts]), np.concatenate([r for _, r in parts])


def fit(markets: Sequence[Dataset], stop: float) -> Forecaster | None:
    """Train on everything before the moment `stop`; None when there is not enough of it."""
    start = min(float(m.bars.time[0]) for m in markets)
    split = start + 0.8 * (stop - start)
    x, r = _rows(markets, start, split)
    # Validation labels start after `split`, so no training outcome overlaps them.
    x_val, r_val = _rows(markets, split, stop)
    if len(r) < _MIN_ROWS or len(r_val) < 200 or not 0 < (r > 0).mean() < 1:
        return None
    chance = _average(_train(x, r), x_val)
    gain, loss = r[r > 0].mean(), -r[r <= 0].mean()
    breakeven = float(loss / (gain + loss))
    best, threshold = -math.inf, breakeven + _MARGINS[-1]
    for margin in _MARGINS:
        taken = r_val[chance >= breakeven + margin]
        if len(taken) >= 30 and taken.std() > 0:
            score = taken.mean() / taken.std() * math.sqrt(len(taken))
            if score > best:
                best, threshold = score, breakeven + margin
    return Forecaster(_train(*_rows(markets, start, stop)), threshold)


def _train(x: FloatArray, r: FloatArray) -> list[lgb.Booster]:
    data = lgb.Dataset(x, label=(r > 0).astype(float), feature_name=list(NAMES))
    return [
        lgb.train(
            _PARAMS | {"bagging_seed": seed, "feature_fraction_seed": seed},
            data,
            num_boost_round=_ROUNDS,
        )
        for seed in _SEEDS
    ]


def _average(boosters: list[lgb.Booster], x: FloatArray) -> FloatArray:
    return np.asarray(np.mean([b.predict(x, num_threads=1) for b in boosters], axis=0))


class Forecaster:
    def __init__(self, boosters: list[lgb.Booster], threshold: float) -> None:
        self._boosters, self.threshold = boosters, threshold

    def chances(self, directional: FloatArray, levels: FloatArray) -> FloatArray:
        """Columns: chance that a buy wins, chance that a sell wins."""
        return np.column_stack(
            [_average(self._boosters, model_rows(directional, levels, side)) for side in (1, -1)]
        )

    def importance(self) -> dict[str, float]:
        gain = np.sum([b.feature_importance("gain") for b in self._boosters], axis=0)
        total = float(gain.sum()) or 1.0
        return {name: float(g) / total for name, g in zip(NAMES, gain, strict=True)}

    def dump(self) -> str:
        """LightGBM's text format: numbers only, so loading a model cannot run code."""
        texts = [booster.model_to_string() for booster in self._boosters]
        return json.dumps({"names": NAMES, "threshold": self.threshold, "boosters": texts})

    @classmethod
    def load(cls, text: str) -> Forecaster | None:
        raw = json.loads(text)
        if tuple(raw["names"]) != NAMES or "boosters" not in raw:
            return None  # trained by another version of this model
        return cls([lgb.Booster(model_str=text) for text in raw["boosters"]], raw["threshold"])


@strategy
class AIForecast(Strategy):
    """Trade when the forecaster sees a clear advantage on one side."""

    name = "ai_forecast"
    regimes = frozenset({TREND, RANGE})
    max_hold_bars = HOLD_BARS
    grid: ClassVar = {}

    def __init__(
        self,
        params: dict[str, float],
        forecaster: Forecaster | None = None,
        context: ContextTable | None = None,
        known: dict[int, tuple[float, float]] | None = None,
    ) -> None:
        super().__init__(params)
        self.forecaster = forecaster
        self._context = context or empty_table()
        self._known = known  # chances computed in bulk by a replay, keyed by bar time

    def chances(self, bars: Bars) -> tuple[float, float] | None:
        if self._known is not None:
            return self._known.get(int(bars.time[-1]))
        if self.forecaster is None:
            return None
        seconds = int(np.diff(bars.time[-50:]).min())
        directional, levels = features(bars, seconds, self._context)
        buy, sell = self.forecaster.chances(directional[-1:], levels[-1:])[0]
        return float(buy), float(sell)

    def setup(self, bars: Bars) -> Setup | None:
        chances = self.chances(bars)
        if chances is None or self.forecaster is None:
            return None
        buy, sell = chances
        if max(buy, sell) < self.forecaster.threshold:
            return None
        stop = STOP_ATR * atr(bars, 14)
        return Setup(1 if buy >= sell else -1, stop, REWARD * stop)
