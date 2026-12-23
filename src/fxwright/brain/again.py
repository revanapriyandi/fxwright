"""The decisions of the AI once more, under other rules and without asking it again.

What the AI said cannot change here, only what is done with it. So this can compare pauses and
gates, and never a different prompt or model.
"""

from __future__ import annotations

from collections.abc import Sequence
from typing import NamedTuple

import numpy as np

from fxwright.brain.chance import Caution, Claim, corrected, expected, trust

_HELD_BACK = 0.3  # the latest part, shown apart: a rule chosen on the rest has to work here too


class Rules(NamedTuple):
    pause_hours: float
    has_gate: bool  # only trades that are worth more than they cost, judged by the record so far


class Outcome(NamedTuple):
    rules: Rules
    earlier: list[float]
    later: list[float]


def rerun(claims: Sequence[Claim], rules: Rules, caution: Caution) -> Outcome:
    """One position per market at a time, in the order in which things happened."""
    ordered = sorted(claims, key=lambda claim: claim.opened)
    taken: list[Claim] = []
    free: dict[str, float] = {}
    for one in ordered:
        if one.opened < free.get(one.symbol, 0.0):
            continue
        if rules.has_gate:
            known = [c for c in ordered if c.settled <= one.opened]
            chance = corrected(one.chance, one.reward, trust(known, caution))
            if expected(chance, one.reward, 0.0) <= 0:
                continue
        taken.append(one)
        free[one.symbol] = one.settled + rules.pause_hours * 3600
    cut = float(np.quantile([c.opened for c in ordered], 1 - _HELD_BACK)) if ordered else 0.0
    return Outcome(
        rules,
        [c.r for c in taken if c.opened < cut],
        [c.r for c in taken if c.opened >= cut],
    )


def compare(claims: Sequence[Claim], caution: Caution) -> list[Outcome]:
    grid = [Rules(pause, gate) for pause in (1, 4) for gate in (False, True)]
    return [rerun(claims, rules, caution) for rules in grid]
