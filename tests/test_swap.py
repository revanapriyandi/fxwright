"""Interest for the night: how many nights, how much money, and that every test pays it."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import replace
from datetime import UTC, datetime
from types import SimpleNamespace as NS

import numpy as np
import pytest

from fxwright.brain.forecast import AIForecast
from fxwright.brain.forecast_data import outcomes
from fxwright.brain.replay import replay
from fxwright.brokers.mt5.swaps import nightly
from fxwright.brokers.sim import Market
from fxwright.config import Config
from fxwright.domain import Bars
from fxwright.swap import nights
from fxwright.synthetic import EURUSD, synthetic_market


def at(day: int, hour: int) -> int:
    return int(datetime(2026, 12, day, hour, tzinfo=UTC).timestamp())  # 7 December is a Monday


@pytest.mark.parametrize(
    ("opened", "closed", "expected"),
    [
        (at(7, 10), at(7, 20), 0),
        (at(7, 10), at(8, 10), 1),
        (at(9, 10), at(10, 10), 3),  # Wednesday pays for the weekend too
        (at(11, 21), at(14, 10), 1),
        (at(7, 10), at(14, 10), 7),
    ],
)
def test_nights(opened: int, closed: int, expected: int) -> None:
    assert nights(opened, closed) == expected
    assert nights(np.array([opened]), np.array([closed])).tolist() == [expected]


def test_brokers_quote_swaps_in_several_units() -> None:
    def quote(mode: int, long: float) -> float:
        info = NS(
            swap_mode=mode,
            swap_long=long,
            swap_short=0.0,
            point=0.00001,
            bid=1.2,
            trade_contract_size=100_000,
        )
        return nightly(info, 0.00001, 1.0)[0]

    assert quote(0, -7) == 0
    assert quote(1, -7) == pytest.approx(-7)  # points
    assert quote(2, -5) == pytest.approx(-6)  # five euros
    assert quote(4, -7) == pytest.approx(-7)  # the currency of the account
    assert quote(5, -3) == pytest.approx(-120_000 * 0.03 / 360)  # percent a year


def test_every_test_on_the_past_pays_the_swap(make_config: Callable[..., Config]) -> None:
    config = make_config(["ai_forecast"], risk={"close_before_weekend": False})
    market = synthetic_market(3_000, seed=5)
    charged = Market(market.bars, replace(EURUSD, swap_long=-20.0, swap_short=30.0))

    class AlwaysBuy(AIForecast):
        def chances(self, bars: Bars) -> tuple[float, float]:
            return (1.0, 0.0)

    strategy = AlwaysBuy({}, NS(threshold=0.5))  # type: ignore[arg-type]
    free = replay(strategy, config.markets[0], market, config)
    paid = replay(strategy, config.markets[0], charged, config)
    assert paid.r.mean() < free.r.mean()
    np.testing.assert_allclose(paid.r + paid.cost, free.r + free.cost)  # same trades before costs

    labels, _ = outcomes(market.bars, charged.spec, config.costs, 1)
    index = np.searchsorted(market.bars.time, paid.entry) - 1
    assert np.nanmedian(np.abs(labels[index] - paid.r)) < 1e-6
    # Interest that the broker pays out never makes a test look better.
    np.testing.assert_array_equal(
        outcomes(market.bars, charged.spec, config.costs, -1)[0],
        outcomes(market.bars, EURUSD, config.costs, -1)[0],
    )
