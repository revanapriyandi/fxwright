"""A rule made of figures only, so that an idea can be tested without writing code."""

from __future__ import annotations

from typing import ClassVar

import numpy as np

from fxwright.brain.market_state import RANGE, TREND, atr
from fxwright.brain.strategies import Setup, Strategy, idea
from fxwright.domain import Bars

ANY = -1
FOLLOW, FADE, BUY, SELL = 1, -1, 2, -2


@idea
class TimedMove(Strategy):
    """After a move of `move` usual bar ranges within `bars` bars, follow it or fade it, or always
    take the same side. At one hour or weekday of the entry (UTC), or at any."""

    name = "timed_move"
    regimes = frozenset({TREND, RANGE})
    max_hold_bars = 24
    grid: ClassVar = {
        "bars": (5,),
        "move": (1.0,),
        "direction": (FOLLOW,),
        "hour": (ANY,),
        "weekday": (ANY,),
        "stop_atr": (2.0,),
        "reward": (1.5,),
        "hold": (24,),
    }

    def __init__(self, params: dict[str, float]) -> None:
        super().__init__(params)
        self.max_hold_bars = int(params["hold"])

    def setup(self, bars: Bars) -> Setup | None:
        p, usual = self.params, atr(bars, 14)
        entry = int(bars.time[-1]) + int(np.diff(bars.time[-10:]).min())  # when this bar closed
        if p["hour"] != ANY and entry % 86_400 // 3600 != p["hour"]:
            return None
        if p["weekday"] != ANY and (entry // 86_400 + 3) % 7 != p["weekday"]:  # 0: Monday
            return None
        if usual <= 0:
            return None
        stop = p["stop_atr"] * usual
        if p["direction"] in (BUY, SELL):
            return Setup(1 if p["direction"] == BUY else -1, stop, p["reward"] * stop)
        moved = float(bars.close[-1] - bars.close[-1 - int(p["bars"])]) / usual
        if moved == 0 or abs(moved) < p["move"]:
            return None
        side = 1 if moved * p["direction"] > 0 else -1
        return Setup(side, stop, p["reward"] * stop)
