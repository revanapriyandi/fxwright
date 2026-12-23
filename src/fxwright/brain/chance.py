"""Whether a trade is worth taking: the chance the AI names, corrected by its own record.

Without any skill, a price reaches a target twice as far away as the stop one time in three. What
the AI names beyond that is its claim. The record tells how much of such claims came true, and only
that part counts.
"""

from __future__ import annotations

import math
from collections.abc import Iterable
from typing import NamedTuple

from fxwright.config import CostConfig
from fxwright.domain import Signal, SymbolSpec

_WEIGHT = 0.3  # of the start; thirteen trades with claims of 15 points weigh as much
_SPREAD = 0.47  # how far a single result lies from its chance, roughly


class Caution(NamedTuple):
    start: float  # the part of a claim that counts before there is a record
    errors: float  # standard errors taken off, so that luck does not count as skill


# Trying costs nothing real in a demo account. With real money, the record has to prove at 95%
# confidence that the claims mean something. Of 300 simulated trades, an AI without skill made 76
# with the first rule and 2 with the second. One that is right by half of what it claims made 280
# and 153.
CAUTION = {"demo": Caution(0.5, 0.0), "live": Caution(0.0, 1.64)}


class Claim(NamedTuple):
    """One view of the past that named a chance, and how it ended."""

    symbol: str
    opened: float
    settled: float
    chance: float
    reward: float  # distance of the target, in distances of the stop
    r: float


def unaided(reward: float) -> float:
    """The chance to reach the target first when nobody knows anything."""
    return 1 / (1 + reward)


def separate(claims: Iterable[Claim]) -> list[Claim]:
    """One at a time per market. The same idea named every ten minutes is one piece of evidence."""
    free: dict[str, float] = {}
    found = []
    for one in sorted(claims, key=lambda claim: claim.opened):
        if one.opened >= free.get(one.symbol, 0.0):
            found.append(one)
            free[one.symbol] = one.settled
    return found


def trust(claims: Iterable[Claim], caution: Caution) -> float:
    """The part of a claim that came true so far, between 0 and 1."""
    came_true, claimed = _WEIGHT * caution.start, _WEIGHT
    for one in separate(claims):
        usual = unaided(one.reward)
        claim = one.chance - usual
        came_true += claim * ((one.r + 1) / (1 + one.reward) - usual)
        claimed += claim**2
    doubt = caution.errors * _SPREAD / math.sqrt(claimed)
    return min(max(came_true / claimed - doubt, 0.0), 1.0)


def corrected(chance: float, reward: float, trust: float) -> float:
    usual = unaided(reward)
    return usual + (chance - usual) * trust


def expected(chance: float, reward: float, cost: float) -> float:
    """What such a trade earns on average, in multiples of its risk."""
    return chance * reward - (1 - chance) - cost


def running_cost(signal: Signal, spec: SymbolSpec, costs: CostConfig) -> float:
    """What a trade pays besides the spread, in multiples of its risk.

    Stop and target are measured from the price that is paid, so the spread is in them already. One
    night of swap is assumed, because nobody knows how long the trade will last.
    """
    money = costs.commission_per_lot + costs.swap_per_lot_night + spec.nightly_charge(signal.side)
    distance = 2 * costs.slippage_ticks * spec.tick_size + money / spec.tick_value * spec.tick_size
    return distance / signal.stop_distance
