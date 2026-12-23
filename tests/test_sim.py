import numpy as np
import pytest

from fxwright.brokers.sim import Market, SimBroker
from fxwright.config import CostConfig
from fxwright.domain import Bars, FatalError, Order
from fxwright.synthetic import EURUSD, synthetic_market


def broker(second_bar: tuple[float, float, float, float]) -> SimBroker:
    rows = np.array([(1.1, 1.1, 1.1, 1.1), second_bar, (1.1, 1.1, 1.1, 1.1)]).T
    bars = Bars(np.array([0, 3600, 7200]), *rows, spread=np.full(3, 0.0001))
    free = CostConfig(slippage_ticks=0, min_spread_ticks=0)
    return SimBroker({"EURUSD": Market(bars, EURUSD)}, free, 1_000)


def play(sim: SimBroker, side: int) -> float:
    sim.set_time(0)
    sim.send(Order("t", "EURUSD", side, 1.0, sl=1.1 - side * 0.01, tp=1.1 + side * 0.01))
    sim.settle()
    sim.set_time(3600)
    sim.settle()
    trade = sim.closed_trade(1)
    assert trade is not None
    return trade.pnl


def test_stop_wins_when_both_levels_are_touched() -> None:
    assert play(broker((1.1, 1.2, 1.0, 1.1)), 1) == pytest.approx(-1010)
    assert play(broker((1.1, 1.2, 1.0, 1.1)), -1) == pytest.approx(-1000)


def test_a_gap_fills_at_the_open_not_at_the_stop() -> None:
    assert play(broker((1.05, 1.06, 1.04, 1.05)), 1) == pytest.approx(-5010)


def test_shorts_pay_the_spread_on_exit() -> None:
    # The bid touches the target but the ask does not, so the short stays open.
    sim = broker((1.1, 1.1, 1.09, 1.095))
    sim.set_time(0)
    sim.send(Order("t", "EURUSD", -1, 1.0, sl=1.2, tp=1.09))
    sim.settle()
    sim.set_time(3600)
    sim.settle()
    assert sim.positions()


def test_only_closed_bars_are_visible() -> None:
    sim = broker((1.1, 1.2, 1.0, 1.1))
    sim.set_time(3600)
    assert sim.bars("EURUSD", "H1", 10).time.tolist() == [0]


def test_longer_bars_are_put_together_from_closed_ones() -> None:
    broker = SimBroker({"EURUSD": synthetic_market(500)}, CostConfig(), 1_000)
    broker.set_time(broker.timeline()[400])
    short, long = broker.bars("EURUSD", "H1", 100), broker.bars("EURUSD", "H4", 10)
    assert len(long) == 10
    assert int(long.time[-1]) + 4 * 3600 <= broker.now()
    inside = (short.time >= long.time[-1]) & (short.time < long.time[-1] + 4 * 3600)
    assert float(long.high[-1]) == float(short.high[inside].max())
    for symbol, frame in (("EURUSD", "M15"), ("NOPE", "H1")):
        with pytest.raises(FatalError):
            broker.bars(symbol, frame, 10)


def test_a_trade_without_a_target_ends_at_its_stop_only() -> None:
    broker = SimBroker({"EURUSD": synthetic_market(3_000)}, CostConfig(), 1_000)
    times = iter(broker.timeline()[100:])
    broker.set_time(next(times))
    tick = broker.tick("EURUSD")
    assert tick is not None
    broker.send(Order("a", "EURUSD", 1, 0.01, sl=tick.bid - 0.002, tp=0.0))
    broker.settle()
    while broker.positions():
        broker.set_time(next(times))
        broker.settle()
    trade = broker.closed_trade(1)
    assert trade is not None
    assert trade.pnl < 0


def test_a_market_without_prices_is_named() -> None:
    sim = broker((1.1, 1.1, 1.1, 1.1))
    for ask in (sim.tick, lambda symbol: sim.bars(symbol, "H1", 5)):
        with pytest.raises(FatalError, match="no prices for GBPUSD"):
            ask("GBPUSD")
