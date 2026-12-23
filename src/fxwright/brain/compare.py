"""Is one way of deciding better than another? Only decisions at the same bar are compared.

A paired block bootstrap: neighbouring results hang together, so whole blocks are drawn again. With
few differing decisions the honest answer is "not enough evidence", whatever the average says.
See docs/research.md, rules R31 to R33.
"""

from __future__ import annotations

from typing import NamedTuple

import numpy as np

ENOUGH = 143  # differing decisions that show an advantage of 0.25R in four of five cases
_DRAWS, _BLOCK = 2000, 10


class Paired(NamedTuple):
    decisions: int
    differing: int
    mean: float  # of the difference per decision, in R
    low: float  # 95% interval
    high: float
    verdict: str  # better, worse, unclear or too few


def paired(new: list[float], old: list[float]) -> Paired:
    """Both lists hold the results in R at the same bars, 0 where nothing was traded."""
    d = np.array(new, dtype=float) - np.array(old, dtype=float)
    differing = int(np.count_nonzero(d))
    if not len(d):
        return Paired(0, 0, 0.0, 0.0, 0.0, "too few")
    block = min(_BLOCK, len(d))
    rng = np.random.default_rng(7)  # the same data always gives the same answer
    starts = rng.integers(0, len(d), size=(_DRAWS, -(-len(d) // block)))
    index = (starts[:, :, None] + np.arange(block)) % len(d)
    means = d[index.reshape(_DRAWS, -1)[:, : len(d)]].mean(axis=1)
    low, high = (float(x) for x in np.percentile(means, [2.5, 97.5]))
    verdict = "better" if low > 0 else "worse" if high < 0 else "unclear"
    if differing < ENOUGH:
        verdict = "too few"
    return Paired(len(d), differing, float(d.mean()), low, high, verdict)
