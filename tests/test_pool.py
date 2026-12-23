"""The markets that the model learns from although nobody trades them."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import replace

from fxwright.brokers.sim import Market, SimBroker
from fxwright.config import Config
from fxwright.data.history import History
from fxwright.domain import Bars, BrokerError
from fxwright.service.pool import fetch_pool
from fxwright.synthetic import synthetic_market


class Offer(SimBroker):
    """A broker that adds a suffix to its names, and has no history for one of them."""

    def bars(self, symbol: str, timeframe: str, count: int) -> Bars:
        if symbol.startswith("USDCHF"):
            raise BrokerError("no history")
        return super().bars(symbol, timeframe, count)


def broker(config: Config, *names: str) -> Offer:
    market = synthetic_market(2_000)
    markets = {n: Market(market.bars, replace(market.spec, name=n)) for n in names}
    made = Offer(markets, config.costs, 1_000)
    made.set_time(made.timeline()[-1])
    return made


def test_it_finds_the_names_of_this_broker(make_config: Callable[..., Config]) -> None:
    config = make_config(["ai_forecast"])
    config = config.model_copy(
        update={"markets": [config.markets[0].model_copy(update={"symbol": "EURUSD.m"})]}
    )
    offer = broker(config, "EURUSD.m", "GBPUSD.m", "GBPUSD.mini", "USDCHF.m", "XAUUSD.m")
    beats: list[int] = []
    pool = fetch_pool(config, offer, History(":memory:", "x"), lambda: beats.append(1))
    # Not the market that is traded, not the one without prices, not one that was never asked for.
    assert list(pool["H1"]) == ["GBPUSD.m"]
    assert len(pool["H1"]["GBPUSD.m"].bars) > 1_000
    assert len(beats) == 2


def test_nothing_is_fetched_without_a_model_to_teach(make_config: Callable[..., Config]) -> None:
    history = History(":memory:", "x")
    rules = make_config(["trend_breakout"])
    assert fetch_pool(rules, broker(rules, "EURUSD", "GBPUSD"), history) == {}
    alone = make_config(["ai_forecast"], brain={"learning": {"learn_from": []}})
    assert fetch_pool(alone, broker(alone, "EURUSD", "GBPUSD"), history) == {}
