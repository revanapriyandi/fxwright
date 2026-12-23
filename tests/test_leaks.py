"""Nothing may know the future. A value that changes when later bars are cut off was a leak.

Many published results come from exactly this mistake, such as an H4 bar read before it ends.
"""

from __future__ import annotations

from collections.abc import Callable

import numpy as np
import pytest

from fxwright.brain.forecast_data import features
from fxwright.brokers.sim import SimBroker, merge
from fxwright.config import CostConfig
from fxwright.data.context import build_table
from fxwright.domain import Bars, FloatArray
from fxwright.synthetic import synthetic_market

HOUR = 3600
CUTS = (350, 477, 601, 742, 899)  # different hours of the day and parts of an H4 bar


def leaks(compute: Callable[[Bars], FloatArray], bars: Bars) -> list[int]:
    """The cuts at which the last row was different while the future was still unknown."""
    full = compute(bars)
    return [
        cut
        for cut in CUTS
        if not np.allclose(full[cut - 1], compute(bars[:cut])[-1], rtol=1e-9, equal_nan=True)
    ]


def last_finished(bars: Bars) -> FloatArray:
    """Close of the latest H4 bar that has ended by the time an H1 bar closes."""
    big = merge(bars, 4 * HOUR)
    done = np.searchsorted(big.time + 4 * HOUR, bars.time + HOUR, side="right") - 1
    return np.where(done >= 0, big.close[done], np.nan)[:, None]


def still_running(bars: Bars) -> FloatArray:
    """The mistake: the H4 bar that is open now, with the close it will only have later."""
    big = merge(bars, 4 * HOUR)
    return big.close[np.searchsorted(big.time, bars.time, side="right") - 1][:, None]


def test_the_check_catches_a_leak() -> None:
    bars = synthetic_market(1_000).bars
    assert leaks(still_running, bars)
    assert leaks(last_finished, bars) == []


@pytest.mark.parametrize("table", [0, 1])
def test_the_model_never_sees_the_future(table: int) -> None:
    days = {f"2020-{month:02}-{day:02}": month + day / 10 for month in (1, 2, 3) for day in (1, 15)}
    context = build_table({"vix": days, "us2y": days})
    bars = synthetic_market(1_000).bars
    assert leaks(lambda known: features(known, HOUR, context)[table], bars) == []


def test_the_simulator_hides_the_running_bar_of_every_length() -> None:
    market = synthetic_market(1_000)
    broker = SimBroker({"EURUSD": market}, CostConfig(), 1_000)
    for cut in CUTS:
        broker.set_time(int(market.bars.time[cut]))
        for timeframe, seconds in (("H1", HOUR), ("H4", 4 * HOUR), ("D1", 24 * HOUR)):
            seen = broker.bars("EURUSD", timeframe, 10)
            assert int(seen.time[-1]) + seconds <= broker.now()
