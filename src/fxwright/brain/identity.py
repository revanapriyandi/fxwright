"""Names for what a result came from. Same prices, settings and code: same name, same result."""

from __future__ import annotations

import hashlib
import json
from collections.abc import Mapping
from functools import cache
from pathlib import Path
from typing import Any

import numpy as np

from fxwright.brokers.sim import Market

_PACKAGE = Path(__file__).parents[1]
_CODE = ("brain/*.py", "indicators/*.py", "brokers/sim.py", "data/context.py", "risk.py")


def digest(raw: bytes) -> str:
    return hashlib.sha256(raw).hexdigest()[:16]


def of_prices(data: Mapping[str, Market]) -> str:
    raw = hashlib.sha256()
    for symbol in sorted(data):
        bars = data[symbol].bars
        raw.update(symbol.encode())
        for column in (bars.time, bars.open, bars.high, bars.low, bars.close, bars.spread):
            raw.update(np.ascontiguousarray(column).tobytes())
    return raw.hexdigest()[:16]


@cache
def of_code() -> str:
    """Everything that takes part in a test on the past. A different line end is no other code."""
    files = sorted(path for pattern in _CODE for path in _PACKAGE.glob(pattern))
    return digest(b"".join(path.read_bytes().replace(b"\r\n", b"\n") for path in files))


def of_settings(*parts: Any) -> str:
    return digest(json.dumps(parts, sort_keys=True, default=str).encode())
