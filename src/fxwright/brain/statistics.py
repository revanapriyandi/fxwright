"""Statistical tests that separate a real edge from luck.

References: Bailey & Lopez de Prado (2014) "The Deflated Sharpe Ratio"; Bailey et al. (2017)
"The Probability of Backtest Overfitting".
"""

from __future__ import annotations

import math
from itertools import combinations
from statistics import NormalDist

import numpy as np

from fxwright.domain import FloatArray

_NORMAL = NormalDist()
_EULER = 0.5772156649


def deflated_sharpe(r: FloatArray, trials: int) -> float:
    """Probability that the true Sharpe beats what `trials` attempts would yield by luck alone.

    The variance across trials is the sampling variance under the null, 1/(n-1), because there
    are too few candidates here to estimate it empirically.
    """
    n = len(r)
    std = float(r.std(ddof=1)) if n > 2 else 0.0
    if std < 1e-12:
        return 0.0
    sharpe = float(r.mean()) / std
    centered = (r - r.mean()) / std
    skew, kurtosis = float((centered**3).mean()), float((centered**4).mean())
    benchmark = 0.0
    if trials > 1:
        benchmark = math.sqrt(1 / (n - 1)) * (
            (1 - _EULER) * _NORMAL.inv_cdf(1 - 1 / trials)
            + _EULER * _NORMAL.inv_cdf(1 - 1 / (trials * math.e))
        )
    variance = 1 - skew * sharpe + (kurtosis - 1) / 4 * sharpe**2
    if variance <= 0:
        return 0.0
    return _NORMAL.cdf((sharpe - benchmark) * math.sqrt(n - 1) / math.sqrt(variance))


def weekly(times: FloatArray, r: FloatArray) -> FloatArray:
    """Results added up per week. Markets move together, so trades of the same days in several of
    them are not independent evidence."""
    _, week = np.unique(times // (7 * 86_400), return_inverse=True)
    return np.bincount(week, weights=r).astype(float)


def against_random(
    r: FloatArray, other: FloatArray, side: FloatArray, tries: int = 1_000
) -> tuple[float, float]:
    """What a coin would have earned at the same moments, and how often it did at least as well.

    `other` holds the results of the opposite direction. The coin buys as often as the strategy did,
    so a habit of buying in a rising market does not look like skill.
    """
    # ponytail: one coin per trade; markets that move together need one per day to be exact.
    if not len(r):
        return 0.0, 1.0
    buys = float((side > 0).mean())
    same = np.where(side > 0, buys, 1 - buys)
    rng = np.random.default_rng(0)
    means = [float(np.where(rng.random(len(r)) < same, r, other).mean()) for _ in range(tries)]
    as_good = np.array(means) >= float(r.mean()) - 1e-12
    return float((same * r + (1 - same) * other).mean()), float(as_good.mean())


def cross_validate_choice(matrix: FloatArray) -> tuple[float, float]:
    """Combinatorially symmetric cross-validation (CSCV) of "pick the best parameters".

    `matrix`: rows are time blocks (even count), columns are parameter sets. Returns
    (PBO, probability of loss): how often the winner on half the data lands in the bottom half
    elsewhere (0 for a single set), and how often it loses money elsewhere. PBO alone misleads
    when every parameter set is good, because their ranking is then pure noise; the
    qualification gate therefore uses the probability of loss.
    """
    blocks, configs = matrix.shape
    if configs < 1 or blocks < 4 or blocks % 2:
        raise ValueError("needs an even number of blocks, at least 4")
    overfit = lost = 0
    splits = list(combinations(range(blocks), blocks // 2))
    for chosen in splits:
        mask = np.zeros(blocks, dtype=bool)
        mask[list(chosen)] = True
        best = int(np.argmax(matrix[mask].mean(axis=0)))
        outside = matrix[~mask].mean(axis=0)
        if configs > 1:
            others = np.delete(outside, best)
            # Count ties as half so column order does not matter.
            rank = float((others < outside[best]).mean() + 0.5 * (others == outside[best]).mean())
            overfit += rank <= 0.5
        lost += bool(outside[best] <= 0)
    return overfit / len(splits), lost / len(splits)


def profit_factor(r: FloatArray) -> float:
    loss = float(-r[r < 0].sum())
    gain = float(r[r > 0].sum())
    return gain / loss if loss > 0 else (99.0 if gain > 0 else 0.0)


def max_drawdown(r: FloatArray) -> float:
    curve = np.concatenate([[0.0], np.cumsum(r)])
    return float((np.maximum.accumulate(curve) - curve).max())
