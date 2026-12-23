"""What MT5 calls swap, in the currency of the account. Brokers quote it in several units."""

from __future__ import annotations

from typing import Any

(
    _DISABLED,
    _POINTS,
    _SYMBOL,
    _MARGIN,
    _DEPOSIT,
    _INTEREST,
    _INTEREST_OPEN,
    _REOPEN,
    _REOPEN_BID,
) = range(9)


def nightly(info: Any, tick_size: float, tick_value: float) -> tuple[float, float]:
    """Money per lot and night for a buy and for a sell. Below zero, the position pays."""
    mode = getattr(info, "swap_mode", _DISABLED)
    per_price = tick_value / tick_size  # money of one lot when the price moves by 1.0
    price = getattr(info, "bid", 0.0)
    points = info.point * per_price
    unit = {
        _POINTS: points,
        _REOPEN: points,  # closed and opened again at a price that is so many points worse
        _REOPEN_BID: points,
        _DEPOSIT: 1.0,
        _INTEREST: price * per_price / 100 / 360,  # percent a year
        _INTEREST_OPEN: price * per_price / 100 / 360,
    }.get(mode, 0.0)
    if mode in (_SYMBOL, _MARGIN):  # an amount of the currency that is traded
        unit = price * per_price / (getattr(info, "trade_contract_size", 0.0) or 1.0)
    return (
        getattr(info, "swap_long", 0.0) * unit,
        getattr(info, "swap_short", 0.0) * unit,
    )
