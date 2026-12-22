import pytest

from fxwright.config import RiskConfig
from fxwright.domain import Account
from fxwright.risk import RiskGuard, size_position, weekend_near
from fxwright.store import Store
from fxwright.synthetic import EURUSD

DAY = 86_400
NOON = 1_767_700_800.0  # Tuesday 2026-01-06 12:00 UTC


def account(equity: float) -> Account:
    return Account(equity, equity, equity, "USD", is_demo=True)


@pytest.mark.parametrize("equity", [150, 1_000, 25_000])
@pytest.mark.parametrize("stop", [0.0008, 0.0031, 0.0200])
def test_risk_never_exceeds_the_cap(equity: float, stop: float) -> None:
    config = RiskConfig(risk_per_trade_pct=1, max_risk_per_trade_pct=2)
    size = size_position(EURUSD, equity, stop, 1.0, config, cost_per_lot=7)
    assert size.risk_money <= equity * 0.02 + 1e-9
    assert size.volume == pytest.approx(round(size.volume / 0.01) * 0.01)


def test_small_account_skips_when_the_minimum_lot_is_too_big() -> None:
    size = size_position(EURUSD, 50, 0.0050, 1.0, RiskConfig())  # 0.01 lot would risk 10%
    assert size.volume == 0
    assert "minimum lot" in size.reason


def test_a_multiplier_can_shrink_but_never_enlarge() -> None:
    config = RiskConfig(risk_per_trade_pct=1, max_risk_per_trade_pct=1)
    full = size_position(EURUSD, 10_000, 0.002, 1.0, config).volume
    assert size_position(EURUSD, 10_000, 0.002, 5.0, config).volume == full
    assert size_position(EURUSD, 10_000, 0.002, 0.5, config).volume == pytest.approx(full / 2)


def test_daily_loss_blocks_until_the_next_day() -> None:
    guard = RiskGuard(RiskConfig(max_daily_loss_pct=3), Store(":memory:"))
    guard.update(account(1000), NOON, 0)
    guard.update(account(969), NOON + 60, 0)
    assert guard.daily_loss_hit(account(969))
    assert guard.blocks(account(969), [], NOON + 60)
    guard.update(account(969), NOON + DAY, 0)
    assert not guard.blocks(account(969), [], NOON + DAY)


def test_drawdown_halt_survives_a_restart_until_resumed() -> None:
    store, config = Store(":memory:"), RiskConfig(max_drawdown_pct=10)
    RiskGuard(config, store).update(account(1000), NOON, 0)
    RiskGuard(config, store).update(account(899), NOON + 60, 0)
    restarted = RiskGuard(config, store)
    restarted.update(account(1000), NOON + 120, 0)
    assert restarted.halted
    restarted.resume()
    restarted.update(account(900), NOON + 180, 0)
    assert restarted.halted is None


def test_withdrawals_are_not_losses_and_deposits_do_not_hide_them() -> None:
    guard = RiskGuard(RiskConfig(max_daily_loss_pct=3), Store(":memory:"))
    guard.update(account(1000), NOON, 0)
    guard.update(account(500), NOON + 60, -500)
    assert guard.halted is None
    assert not guard.daily_loss_hit(account(500))
    guard.update(account(980), NOON + 120, 500)  # deposited 500 after losing 20
    assert not guard.daily_loss_hit(account(980))
    assert guard.daily_loss_hit(account(969))


def test_weekend_window() -> None:
    friday_2130_utc = NOON + 3 * DAY + 9.5 * 3600  # 16:30 in New York
    assert weekend_near(friday_2130_utc)
    assert weekend_near(friday_2130_utc + DAY)
    assert not weekend_near(NOON)
    assert not weekend_near(NOON + 5 * DAY + 11 * 3600)  # Sunday 18:00 in New York
