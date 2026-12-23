"""Interest for holding a position overnight. Easy to forget, and enough to turn a profit around."""

from __future__ import annotations

from typing import Any

import numpy as np

DAY = 86_400
ROLLOVER = 22 * 3600  # the broker's change of day, roughly 17:00 New York

# Nights charged by the end of Monday, Tuesday and so on. Wednesday counts three, because it also
# pays for the weekend.
# ponytail: some metals and indices pay on Friday instead; ask the broker if you trade them.
_CHARGED = np.array([1, 2, 5, 6, 7, 7, 7])


def _until(moment: Any) -> Any:
    day = (moment - ROLLOVER) // DAY + 3  # day 0 of the epoch was a Thursday
    return day // 7 * 7 + _CHARGED[day % 7]


def nights(opened: Any, closed: Any) -> Any:
    """How many nights are charged between two moments: whole seconds, or arrays of them."""
    return _until(closed) - _until(opened)
