"""Core types. Must not import any other fxwright module or a broker library."""

from __future__ import annotations

from dataclasses import dataclass, field
from enum import StrEnum
from typing import Any

import numpy as np
from numpy.typing import NDArray

FloatArray = NDArray[np.float64]
IntArray = NDArray[np.int64]

TIMEFRAMES: dict[str, int] = {
    "M5": 300,
    "M15": 900,
    "M30": 1800,
    "H1": 3600,
    "H4": 14400,
    "D1": 86400,
}
# Charts may also show bars too short or too long for the strategies.
CHART_TIMEFRAMES: dict[str, int] = {"M1": 60, **TIMEFRAMES, "W1": 604_800}


class BrokerError(RuntimeError):
    """Recoverable broker failure; the service reconnects."""


class FatalError(RuntimeError):
    """Misconfiguration; retrying will not help."""


@dataclass(frozen=True, slots=True)
class Bars:
    """CLOSED bars only. `time` is the bar open (epoch seconds, UTC). Prices are bid."""

    time: IntArray
    open: FloatArray
    high: FloatArray
    low: FloatArray
    close: FloatArray
    spread: FloatArray  # in price units, not points
    volume: FloatArray | None = None  # number of price changes, where the source counts them

    def __len__(self) -> int:
        return len(self.time)

    def __getitem__(self, s: slice) -> Bars:
        return Bars(
            self.time[s],
            self.open[s],
            self.high[s],
            self.low[s],
            self.close[s],
            self.spread[s],
            None if self.volume is None else self.volume[s],
        )


@dataclass(frozen=True, slots=True)
class SymbolSpec:
    """Contract rules. Always read from the broker, never hard-coded."""

    name: str
    tick_size: float
    tick_value: float  # account currency per tick per 1 lot
    volume_min: float
    volume_step: float
    volume_max: float
    min_stop_distance: float = 0.0  # price units
    # Interest per lot and night in the account's currency. Below zero, the position pays.
    swap_long: float = 0.0
    swap_short: float = 0.0

    def nightly_charge(self, side: int) -> float:
        """What a lot pays per night. Interest received today says little about the past, so it
        never counts as income in a test."""
        return max(-(self.swap_long if side > 0 else self.swap_short), 0.0)

    def money(self, distance: float, volume: float) -> float:
        return distance / self.tick_size * self.tick_value * volume

    def round_price(self, price: float) -> float:
        return round(round(price / self.tick_size) * self.tick_size, 10)


@dataclass(frozen=True, slots=True)
class Account:
    balance: float
    equity: float
    margin_free: float
    currency: str
    is_demo: bool
    can_trade: bool = True  # False while the terminal or the broker blocks robots
    server: str = ""
    login: str = ""  # masked
    ping_ms: float | None = None  # time for the broker to answer, when it is known


@dataclass(frozen=True, slots=True)
class Instrument:
    """One line of the broker's price list."""

    name: str
    description: str
    group: str  # such as Forex, Metals or Indices
    digits: int
    bid: float  # 0 while the broker sends no quotes for it
    ask: float
    change: float  # percent since the previous day
    high: float  # of the day
    low: float
    tradable: bool


@dataclass(frozen=True, slots=True)
class Tick:
    time: float
    bid: float
    ask: float

    @property
    def spread(self) -> float:
        return self.ask - self.bid


@dataclass(frozen=True, slots=True)
class Signal:
    """A directional proposal. Has no volume on purpose: sizing belongs to the risk module."""

    strategy: str
    symbol: str
    side: int  # +1 buy, -1 sell
    stop_distance: float
    target_distance: float
    max_hold_bars: int


@dataclass(frozen=True, slots=True)
class Order:
    tag: str  # idempotency key, also sent to the broker
    symbol: str
    side: int
    volume: float
    sl: float
    tp: float


class SendStatus(StrEnum):
    FILLED = "filled"
    REJECTED = "rejected"  # certainly not executed
    RETRY = "retry"  # certainly not executed, may be retried at a new price
    UNKNOWN = "unknown"  # may have executed; MUST be reconciled, never resent


@dataclass(frozen=True, slots=True)
class SendResult:
    status: SendStatus
    ticket: int = 0
    price: float = 0.0
    message: str = ""


@dataclass(frozen=True, slots=True)
class Position:
    ticket: int
    symbol: str
    side: int
    volume: float
    open_price: float
    open_time: float
    sl: float
    tp: float
    tag: str
    profit: float = 0.0


@dataclass(frozen=True, slots=True)
class ClosedTrade:
    ticket: int
    pnl: float  # net of commission and swap
    close_time: float
    price: float = 0.0


@dataclass(frozen=True, slots=True)
class Decision:
    """The brain's final verdict for one bar, with its audit trail."""

    signal: Signal | None
    multiplier: float = 1.0  # 0..1, can only shrink the size
    reasons: list[str] = field(default_factory=list)
    considered: Signal | None = None  # what the advisors were asked about
    opinions: list[Any] = field(default_factory=list)  # of brain.experience.Opinion
