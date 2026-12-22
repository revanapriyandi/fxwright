from __future__ import annotations

from collections.abc import Callable
from typing import Any

import pytest

from fxwright.brain.core import StrategyModel
from fxwright.config import Config


@pytest.fixture
def make_config() -> Callable[..., Config]:
    def make(strategies: list[str] | None = None, **sections: Any) -> Config:
        market = {"symbol": "EURUSD", "strategies": strategies or ["trend_breakout"]}
        return Config.model_validate(
            {"markets": [market], "costs": {"min_spread_ticks": 5}, **sections}
        )

    return make


@pytest.fixture
def model() -> Callable[..., StrategyModel]:
    def make(qualified: bool = True, **changes: Any) -> StrategyModel:
        fields: dict[str, Any] = {
            "symbol": "EURUSD",
            "strategy": "trend_breakout",
            "timeframe": "H1",
            "params": {"lookback": 24, "stop_atr": 1.5, "reward": 1.5},
            "qualified": qualified,
            "created": 0.0,
        }
        return StrategyModel(**{**fields, **changes})

    return make
