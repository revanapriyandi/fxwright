"""Risk: the only place that decides volume and permission to open a position."""

from __future__ import annotations

import math
from dataclasses import dataclass
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from fxwright.config import RiskConfig
from fxwright.domain import Account, Position, SymbolSpec
from fxwright.store import Store

_NEW_YORK = ZoneInfo("America/New_York")


@dataclass(frozen=True, slots=True)
class Size:
    volume: float
    risk_money: float
    reason: str = ""  # set when volume is 0


def size_position(
    spec: SymbolSpec,
    equity: float,
    stop_distance: float,
    multiplier: float,
    config: RiskConfig,
    cost_per_lot: float = 0.0,
) -> Size:
    """Volume from the stop distance, always rounded down.

    When the risk target cannot afford the minimum lot, the minimum lot is used only if its risk
    stays within max_risk_per_trade_pct. Otherwise there is no trade.
    """
    if equity <= 0 or stop_distance <= 0 or multiplier <= 0:
        return Size(0, 0, "invalid equity, stop distance or multiplier")
    loss_per_lot = spec.money(stop_distance, 1.0) + cost_per_lot
    if not math.isfinite(loss_per_lot) or loss_per_lot <= 0:
        return Size(0, 0, "invalid tick value from broker")

    target = equity * config.risk_per_trade_pct / 100 * min(multiplier, 1.0)
    steps = math.floor(target / loss_per_lot / spec.volume_step + 1e-9)
    volume = min(round(steps * spec.volume_step, 8), spec.volume_max)
    if volume < spec.volume_min:
        volume = spec.volume_min
        risk_pct = volume * loss_per_lot / equity * 100
        if risk_pct > config.max_risk_per_trade_pct * min(multiplier, 1.0):
            return Size(
                0,
                0,
                f"minimum lot {volume:g} risks {risk_pct:.1f}% of equity, "
                f"above the {config.max_risk_per_trade_pct:g}% cap",
            )
    return Size(volume, volume * loss_per_lot)


def weekend_near(now: float) -> bool:
    """From one hour before the market closes (Friday 17:00 New York) until it reopens."""
    ny = datetime.fromtimestamp(now, _NEW_YORK)
    return (
        ny.weekday() == 5
        or (ny.weekday() == 4 and ny.hour >= 16)
        or (ny.weekday() == 6 and ny.hour < 17)
    )


class RiskGuard:
    """Account-level guards. State lives in the Store, so a restart does not reset it."""

    def __init__(self, config: RiskConfig, store: Store) -> None:
        self.config = config
        self._store = store
        self._zone = ZoneInfo(config.day_timezone)

    def _midnight(self, now: float) -> datetime:
        moment = datetime.fromtimestamp(now, self._zone)
        return moment.replace(hour=0, minute=0, second=0, microsecond=0)

    def update(self, account: Account, now: float, cash_flow: float) -> None:
        """Refresh daily and peak baselines. Deposits are not profit; withdrawals are not loss."""
        day = self._midnight(now).date().isoformat()

        state = self._store.get("risk") or {"day": "", "day_equity": 0.0, "peak": account.equity}
        before = dict(state)
        state["day_equity"] += cash_flow
        state["peak"] += cash_flow
        if state["day"] != day:
            state["day"], state["day_equity"] = day, account.equity
        state["peak"] = max(state["peak"], account.equity)
        if state != before:
            self._store.set("risk", state)

        drawdown = 1 - account.equity / state["peak"] if state["peak"] > 0 else 1.0
        if drawdown * 100 >= self.config.max_drawdown_pct:
            self.halt(
                f"drawdown {drawdown:.1%} reached the {self.config.max_drawdown_pct:g}% limit"
            )
        if account.equity <= self.config.min_equity:
            self.halt(f"equity {account.equity:.2f} at or below floor {self.config.min_equity:.2f}")

    # --- kill switch: survives restarts until the owner runs `fxwright resume` ---
    @property
    def halted(self) -> str | None:
        value = self._store.get("halt")
        return None if value is None else str(value)

    def halt(self, reason: str) -> None:
        if self.halted is None:
            self._store.set("halt", reason)

    def resume(self) -> None:
        self._store.delete("halt")
        state = self._store.get("risk")
        if state:
            state["peak"] = 0.0  # the next update rebases on current equity
            self._store.set("risk", state)

    def result_today(self, account: Account) -> float | None:
        """Change of the equity since midnight, in percent."""
        state = self._store.get("risk")
        if not state or state["day_equity"] <= 0:
            return None
        return round((account.equity / float(state["day_equity"]) - 1) * 100, 2)

    def daily_loss_hit(self, account: Account) -> bool:
        state = self._store.get("risk")
        if not state or state["day_equity"] <= 0:
            return True
        loss_pct = (1 - account.equity / state["day_equity"]) * 100
        return bool(loss_pct >= self.config.max_daily_loss_pct)

    def blocks(self, account: Account, positions: list[Position], now: float) -> list[str]:
        """Every reason NOT to open a position. An empty list means go."""
        out: list[str] = []
        today = self._midnight(now).timestamp()
        if self.halted:
            out.append(f"halted: {self.halted}")
        if self.daily_loss_hit(account):
            out.append(f"daily loss limit of {self.config.max_daily_loss_pct:g}% reached")
        if len(positions) >= self.config.max_open_positions:
            out.append(f"{len(positions)} positions already open")
        if self._store.opened_since(today) >= self.config.max_trades_per_day:
            out.append("daily trade limit reached")
        losses = sum(1 for row in self._store.closed_since(today) if row["pnl"] < 0)
        if losses >= self.config.max_losses_per_day:
            out.append(f"{losses} losing trades today")
        used = max(account.equity - account.margin_free, 0.0)
        if account.equity > 0 and used / account.equity * 100 >= self.config.max_margin_use_pct:
            out.append("margin use limit reached")
        if self.config.close_before_weekend and weekend_near(now + 4 * 3600):
            out.append("too close to the weekend")
        return out

    def day_key(self, now: float, shift_hours: int = 0) -> str:
        moment = datetime.fromtimestamp(now, self._zone) - timedelta(hours=shift_hours)
        return moment.date().isoformat()
