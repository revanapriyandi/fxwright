"""Settings that follow from the account itself, so nobody has to look them up."""

from __future__ import annotations

from typing import Any

import numpy as np

from fxwright.brain.market_state import atr
from fxwright.brokers.base import Broker
from fxwright.config import RISK_PROFILES, Config
from fxwright.domain import Bars, BrokerError, FatalError, Tick
from fxwright.indicators import compute
from fxwright.risk import size_position, weekend_near

MAJORS = ("EURUSD", "GBPUSD", "AUDUSD", "USDJPY", "USDCAD")
_OTHERS = (
    *("USDCHF", "NZDUSD", "EURJPY", "GBPJPY", "AUDJPY", "EURGBP"),
    *("XAUUSD", "XAGUSD", "US500", "US30", "NAS100", "BTCUSD"),
)
FRAMES = ("M15", "H1", "H4", "D1")
_FIRST_MARKETS = 2  # enough to begin with; every market is studied separately
_BARS = 200


def clock_gap(broker: Broker, symbol: str) -> float | None:
    """Hours between the latest quote and the local clock, or None while the market is closed."""
    now = broker.now()
    tick: Tick | None = broker.tick(symbol)
    return None if tick is None or weekend_near(now) else (tick.time - now) / 3600


def broker_name(symbols: list[str], usual: str) -> str | None:
    """EURUSD may be called EURUSD.m or EURUSDpro here. The shortest name is the plain one."""
    names = [name for name in symbols if name.upper().startswith(usual)]
    return min(names, key=len, default=None)


def propose(config: Config, broker: Broker) -> dict[str, Any]:
    """Markets, server clock and risk level that fit the connected account."""
    symbols = broker.symbols()
    names = [name for usual in (*MAJORS, *_OTHERS) if (name := broker_name(symbols, usual))]
    offset = None
    # A real time zone error is a multiple of half an hour; anything else is an old quote.
    gap = clock_gap(broker, names[0]) if names else None
    if gap is not None and abs(gap * 2 - round(gap * 2)) < 0.1:
        offset = config.broker.server_offset_hours + round(gap * 2) / 2
    choices = rate(config, broker, names)
    profile, markets = _gentlest(choices)
    return {
        "server_offset_hours": offset,
        "markets": markets,
        "profile": profile,
        "choices": choices,
    }


def rate(
    config: Config, broker: Broker, names: list[str], frames: tuple[str, ...] = FRAMES
) -> list[dict[str, Any]]:
    """What each market would cost and demand of this account, per bar length."""
    equity, out = broker.account().equity, []
    for name in names:
        rated = {}
        for frame in frames:
            try:
                bars = broker.bars(name, frame, _BARS)
                if len(bars) == _BARS:
                    rated[frame] = _rate(config, broker, name, bars, equity)
            except (BrokerError, FatalError):
                continue  # listed, but not tradable on this account
        if rated:
            out.append({"symbol": name, "frames": rated})
    return out


def _rate(config: Config, broker: Broker, name: str, bars: Bars, equity: float) -> dict[str, Any]:
    spec, usual = broker.spec(name), atr(bars, 14)
    stop = 2 * usual
    spread = max(
        float(np.median(bars.spread[-50:])), config.costs.min_spread_ticks * spec.tick_size
    )
    needs = None
    for profile, limits in RISK_PROFILES.items():  # from the gentlest to the boldest
        risk = config.risk.model_copy(update=limits)
        if size_position(spec, equity, stop, 1.0, risk).volume:
            needs = profile
            break
    least = spec.money(stop, spec.volume_min) / equity * 100 if equity > 0 else 100.0
    return {
        "spread_pct_of_stop": round(spread / stop * 100, 1) if stop > 0 else None,
        "smallest_risk_pct": round(least, 2),
        "needs_profile": needs,
        "usual_bar_range_pct": round(usual / float(bars.close[-1]) * 100, 3),
        "change_pct_over_200_bars": round((float(bars.close[-1] / bars.close[0]) - 1) * 100, 2),
        "trend_strength_adx": round(float(compute("adxw", bars)[0][-1]), 0),
    }


def _gentlest(choices: list[dict[str, Any]]) -> tuple[str | None, list[str]]:
    """The gentlest risk level at which the smallest lot is still allowed, and its markets."""
    levels = list(RISK_PROFILES)
    for i, profile in enumerate(levels):
        markets = [
            one["symbol"]
            for one in choices
            if one["symbol"].upper().startswith(MAJORS)
            and one["frames"].get("H1", {}).get("needs_profile") in levels[: i + 1]
        ]
        if markets:
            return profile, markets[:_FIRST_MARKETS]
    return None, []
