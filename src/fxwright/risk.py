"""Risk: the only place that decides volume and permission to open a position."""

from __future__ import annotations

import math
from collections.abc import Callable, Iterable
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import NamedTuple
from zoneinfo import ZoneInfo

from fxwright.config import RiskConfig
from fxwright.domain import Account, Position, SymbolSpec
from fxwright.store import Store

_NEW_YORK = ZoneInfo("America/New_York")
_UNPROTECTED = 0.03  # of the price: what a position without a stop is assumed to risk
_LEAST_SCALE = 0.25
_CURRENCIES = (
    *("USD", "EUR", "GBP", "JPY", "CHF", "AUD", "NZD", "CAD", "SEK", "NOK", "DKK", "SGD"),
    *("HKD", "CNH", "PLN", "HUF", "CZK", "TRY", "ZAR", "MXN", "XAU", "XAG", "XPT", "XPD"),
)


@dataclass(frozen=True, slots=True)
class Size:
    volume: float
    risk_money: float
    reason: str = ""  # set when volume is 0


class Exposure(NamedTuple):
    """What everything that is open on the account could lose, and what it is worth."""

    risk: float
    notional: float


def exposure(positions: Iterable[Position], spec: Callable[[str], SymbolSpec]) -> Exposure:
    """Simply added up. EURUSD and GBPUSD mostly fall together, so neither offsets the other."""
    risk = notional = 0.0
    for p in positions:
        rules = spec(p.symbol)
        risk += _risk(p, rules)
        notional += rules.money(p.open_price, p.volume)
    return Exposure(risk, notional)


def _risk(p: Position, rules: SymbolSpec) -> float:
    distance = p.side * (p.open_price - p.sl) if p.sl else p.open_price * _UNPROTECTED
    return rules.money(max(distance, 0.0), p.volume)


def _legs(symbol: str) -> tuple[str, str] | None:
    """What is bought and sold: EURUSD.m is euros against dollars."""
    pair = symbol[:3].upper(), symbol[3:6].upper()
    return pair if set(pair) <= set(_CURRENCIES) else None


def currency_room(
    symbol: str,
    side: int,
    positions: Iterable[Position],
    spec: Callable[[str], SymbolSpec],
    most: float,
) -> float:
    """How much more may be risked before one currency carries more than `most`.

    Buying EURUSD and GBPUSD is one bet against the dollar in two parts. A position the other way
    round makes room.
    """
    legs = _legs(symbol)
    if legs is None:
        return math.inf
    net = dict.fromkeys(legs, 0.0)  # above zero: bought
    for p in positions:
        for currency, sign in zip(_legs(p.symbol) or (), (1, -1), strict=False):
            if currency in net:
                net[currency] += sign * p.side * _risk(p, spec(p.symbol))
    bought, sold = legs if side > 0 else legs[::-1]
    return max(min(most - net[bought], most + net[sold]), 0.0)


def size_position(
    spec: SymbolSpec,
    equity: float,
    stop_distance: float,
    multiplier: float,
    config: RiskConfig,
    cost_per_lot: float = 0.0,
    scale: float = 1.0,
    room: float = math.inf,
    most: float = math.inf,
) -> Size:
    """Volume from the stop distance, always rounded down.

    When the risk target cannot afford the minimum lot, the minimum lot is used only if its risk
    stays within max_risk_per_trade_pct. Otherwise there is no trade.

    `scale` shrinks the target after losses. The minimum lot stays allowed then, because a small
    account could otherwise never trade its way back. `room` is the money still free for risk, and
    `most` the volume the leverage limit leaves.
    """
    if equity <= 0 or stop_distance <= 0 or multiplier <= 0:
        return Size(0, 0, "invalid equity, stop distance or multiplier")
    loss_per_lot = spec.money(stop_distance, 1.0) + cost_per_lot
    if not math.isfinite(loss_per_lot) or loss_per_lot <= 0:
        return Size(0, 0, "invalid tick value from broker")

    target = equity * config.risk_per_trade_pct / 100 * min(multiplier, 1.0)
    target = min(target * min(scale, 1.0), room)
    steps = math.floor(target / loss_per_lot / spec.volume_step + 1e-9)
    volume = min(round(steps * spec.volume_step, 8), spec.volume_max)
    if volume > most:
        volume = round(math.floor(most / spec.volume_step + 1e-9) * spec.volume_step, 8)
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
        if volume * loss_per_lot > room:
            return Size(0, 0, "the open positions leave no room for more risk")
        if volume > most:
            return Size(0, 0, f"above the leverage limit of {config.max_leverage:g}")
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
        if cash_flow:  # money that moves in or out leaves the loss in percent as it was
            earlier = account.equity - cash_flow
            factor = account.equity / earlier if earlier > 0 and account.equity > 0 else 0.0
            state["day_equity"] *= factor
            state["peak"] *= factor
        if state["day"] != day:
            state["day"], state["day_equity"] = day, account.equity
        state["peak"] = max(state["peak"], account.equity)
        if state != before:
            self._store.set("risk", state)

        drawdown = 1 - account.equity / state["peak"] if state["peak"] > 0 else 1.0
        self._remember_worst(drawdown)
        if drawdown * 100 >= self.config.max_drawdown_pct:
            self.halt(
                f"drawdown {drawdown:.1%} reached the {self.config.max_drawdown_pct:g}% limit"
            )
        if account.equity <= self.config.min_equity:
            self.halt(f"equity {account.equity:.2f} at or below floor {self.config.min_equity:.2f}")

    # --- smaller after losses, back to normal step by step ---
    def _remember_worst(self, drawdown: float) -> None:
        worst = self._store.get("worst_drawdown", 0.0)
        # Half of the loss has to come back before the size grows again.
        new = max(worst, drawdown) if drawdown > worst / 2 else drawdown
        if new != worst:
            self._store.set("worst_drawdown", new)

    @property
    def scale(self) -> float:
        """Full size until half of the drawdown limit is used, then down to a quarter of it."""
        used = self._store.get("worst_drawdown", 0.0) * 100 / self.config.max_drawdown_pct
        return round(min(max(1 - (used - 0.5) / 0.4 * (1 - _LEAST_SCALE), _LEAST_SCALE), 1.0), 3)

    @property
    def most_open_risk_pct(self) -> float:
        """Of all open positions together, those of the owner included."""
        return self.config.max_open_positions * self.config.max_risk_per_trade_pct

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
            self._store.delete("worst_drawdown")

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

    def blocks_market(self, symbol: str, now: float) -> list[str]:
        """Reasons not to open a position in this one market again."""
        out: list[str] = []
        today, pause = self._midnight(now).timestamp(), self.config.market_pause_minutes * 60
        closed = [
            r for r in self._store.closed_since(min(today, now - pause)) if r["symbol"] == symbol
        ]
        left = max((row["closed"] + pause - now for row in closed), default=0.0)
        if left > 0:
            out.append(
                f"{symbol} rests for {math.ceil(left / 60)} more minutes after its last trade"
            )
        losses = sum(row["pnl"] < 0 and row["closed"] >= today for row in closed)
        if losses >= self.config.max_losses_per_market:
            out.append(f"{losses} losing trades in {symbol} today, it pauses until tomorrow")
        return out

    def day_key(self, now: float, shift_hours: int = 0) -> str:
        moment = datetime.fromtimestamp(now, self._zone) - timedelta(hours=shift_hours)
        return moment.date().isoformat()
