from __future__ import annotations

import numpy as np
import pytest

from fxwright.indicators import INDICATORS, compute
from fxwright.synthetic import synthetic_market

BARS = synthetic_market(600).bars
LOOKS_AHEAD = {"fractals"}  # a fractal is known two bars later, as in MetaTrader 5


@pytest.mark.parametrize("name", INDICATORS)
def test_every_indicator_fits_the_chart_and_never_repaints(name: str) -> None:
    lines = compute(name, BARS)
    assert len(lines) == len(INDICATORS[name].lines)
    assert all(len(line) == len(BARS) for line in lines)
    if name in LOOKS_AHEAD:
        return
    earlier = compute(name, BARS[:500])
    for whole, part in zip(lines, earlier, strict=True):
        np.testing.assert_allclose(whole[:500], part, rtol=1e-9, atol=1e-12)


def test_known_values() -> None:
    sma = compute("ma", BARS, {"period": 5})[0]
    assert sma[-1] == pytest.approx(BARS.close[-5:].mean())
    rsi = compute("rsi", BARS)[0]
    assert np.nanmin(rsi) >= 0
    assert np.nanmax(rsi) <= 100
