"""Meta-labeling filter: the strategy picks the direction, this model judges whether to take it.

L2-regularised logistic regression, stored as plain numbers (JSON) rather than a pickle, so a
model file can never execute code.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from fxwright.domain import FloatArray

MIN_SAMPLES = 80


@dataclass(frozen=True, slots=True)
class MetaFilter:
    mean: list[float]
    scale: list[float]
    weights: list[float]  # first element is the intercept
    threshold: float  # minimum win probability: training break-even

    def probability(self, x: list[float]) -> float:
        z = (np.asarray(x) - self.mean) / self.scale
        # Clip extremes so unseen conditions cannot produce wild scores.
        score = self.weights[0] + float(np.clip(z, -4, 4) @ np.asarray(self.weights[1:]))
        return float(1 / (1 + np.exp(-score)))

    def accepts(self, x: list[float]) -> bool:
        return self.probability(x) >= self.threshold


# ponytail: linear model; move to gradient boosting once a strategy has thousands of samples.
def train(x: FloatArray, r: FloatArray, penalty: float = 5.0) -> MetaFilter | None:
    """Fit on features and outcomes (in R). None when there is too little data to trust."""
    wins = r > 0
    if len(r) < MIN_SAMPLES or min(wins.sum(), (~wins).sum()) < 15:
        return None
    mean, scale = x.mean(axis=0), x.std(axis=0)
    scale[scale < 1e-9] = 1.0
    design = np.column_stack([np.ones(len(r)), np.clip((x - mean) / scale, -4, 4)])
    ridge = np.diag([0.0] + [penalty] * x.shape[1])
    w = np.zeros(design.shape[1])
    for _ in range(25):  # Newton-Raphson
        p = 1 / (1 + np.exp(-design @ w))
        gradient = design.T @ (wins - p) - ridge @ w
        hessian = (design * (p * (1 - p))[:, None]).T @ design + ridge
        step = np.linalg.solve(hessian, gradient)
        w += step
        if np.abs(step).max() < 1e-8:
            break
    gain, loss = float(r[wins].mean()), float(-r[~wins].mean())
    breakeven = loss / (gain + loss) if gain + loss > 0 else 0.5
    return MetaFilter(mean.tolist(), scale.tolist(), w.tolist(), breakeven)
