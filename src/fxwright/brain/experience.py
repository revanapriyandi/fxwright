"""What the bot learns from its own life: whether the AI voices deserve to be heard.

An opinion of a language model cannot be backtested honestly, because the model may remember what
happened. So every opinion is written down before the outcome is known, and judged afterwards, also
for trades that were cancelled. A voice whose doubts were wrong loses its say.
"""

from __future__ import annotations

import math
from typing import NamedTuple

import numpy as np

from fxwright.domain import Bars, Tick

_FAILING_AFTER, _FAILING_T = 20, -1.5
ENOUGH = 30  # doubted trades before a voice can lose its say
_SURE = 1.0  # standard errors
_EARLY = 0.1  # of a bar: a bet this soon after its start is judged by the whole bar


def is_failing(r: list[float]) -> bool:
    """Whether real results, in multiples of the risk, are clearly negative."""
    if len(r) < _FAILING_AFTER:
        return False
    values = np.array(r)
    std = float(values.std(ddof=1))
    return std > 0 and float(values.mean()) / std * math.sqrt(len(r)) < _FAILING_T


class Opinion(NamedTuple):
    """What one voice said about one possible trade."""

    voice: str
    multiplier: float  # below 1: it doubted
    reason: str


class Bet(NamedTuple):
    """The trade the opinion was about, whether it was opened or not."""

    side: int
    price: float  # of the entry, spread included
    stop: float
    target: float
    opened: float
    expires: float


def outcome(bet: Bet, bars: Bars, bar_seconds: int) -> float | None:
    """The result in multiples of the risk, or None while it is open. Loss before win in a bar."""
    distance = abs(bet.price - bet.stop)
    if distance <= 0:
        return 0.0
    reward = abs(bet.target - bet.price) / distance
    first = int(np.searchsorted(bars.time, bet.opened - bar_seconds + 1))
    if first < len(bars) and bet.opened - float(bars.time[first]) > bar_seconds * _EARLY:
        first += 1  # most of this bar happened before the bet; `touched` watches the rest of it
    for i in range(first, len(bars)):
        # Bars hold bid prices; a sell leaves at the ask.
        shift = 0.0 if bet.side > 0 else float(bars.spread[i])
        low, high = float(bars.low[i]) + shift, float(bars.high[i]) + shift
        worst, best = (low, high) if bet.side > 0 else (high, low)
        if bet.side * (worst - bet.stop) <= 0:
            return -1.0
        if bet.side * (best - bet.target) >= 0:
            return reward
        if bars.time[i] + bar_seconds >= bet.expires:
            return bet.side * (float(bars.close[i]) + shift - bet.price) / distance
    return None


def touched(bet: Bet, tick: Tick) -> float | None:
    """The result as soon as the price itself reaches the stop or the target."""
    distance = abs(bet.price - bet.stop)
    price = tick.bid if bet.side > 0 else tick.ask
    if distance <= 0:
        return 0.0
    if bet.side * (price - bet.stop) <= 0:
        return -1.0
    if bet.side * (price - bet.target) >= 0:
        return abs(bet.target - bet.price) / distance
    return None


class Record(NamedTuple):
    """How the trades went that a voice doubted, and the ones it let pass."""

    voice: str
    doubted: int
    doubted_r: float
    passed: int
    passed_r: float
    muted: bool
    earned: bool = False  # enough of its doubts were clearly right


def judge(voice: str, results: list[tuple[float, float]]) -> Record:
    """`results` holds (multiplier, result in R) of every opinion that is settled."""
    doubted = np.array([r for multiplier, r in results if multiplier < 1])
    passed = np.array([r for multiplier, r in results if multiplier >= 1])
    mean = float(doubted.mean()) if len(doubted) else 0.0
    muted = earned = False
    if len(doubted) >= ENOUGH:
        error = float(doubted.std(ddof=1)) / math.sqrt(len(doubted))
        muted = mean > _SURE * error  # the trades it warned about made money
        earned = mean < -_SURE * error
    return Record(
        voice,
        len(doubted),
        mean,
        len(passed),
        float(passed.mean()) if len(passed) else 0.0,
        muted,
        earned,
    )
