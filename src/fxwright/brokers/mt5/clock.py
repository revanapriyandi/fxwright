"""MT5 "epochs" are really the wall clock of the server. This converts them to UTC."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from zoneinfo import ZoneInfo

import numpy as np

from fxwright.domain import IntArray


class ServerClock:
    def __init__(self, timezone: str, offset_hours: float) -> None:
        self._zone, self._offset = ZoneInfo(timezone), timedelta(hours=offset_hours)

    def _offset_at(self, epoch_utc: float) -> float:
        local = datetime.fromtimestamp(epoch_utc, self._zone).utcoffset() or timedelta()
        return (local + self._offset).total_seconds()

    def to_utc(self, server_epoch: float) -> float:
        # DST changes while the market is closed, so a single approximation is enough.
        guess = server_epoch - self._offset_at(server_epoch)
        return server_epoch - self._offset_at(guess)

    def bars_to_utc(self, server: IntArray) -> IntArray:
        # The offset only changes with DST, so compute it once per server day.
        days, inverse = np.unique(server // 86_400, return_inverse=True)
        offsets = np.array(
            [
                int(day * 86_400 + 43_200 - self.to_utc(float(day * 86_400 + 43_200)))
                for day in days
            ],
            dtype=np.int64,
        )
        return np.asarray(server - offsets[inverse], dtype=np.int64)

    def server_date(self, epoch_utc: float) -> datetime:
        return datetime.fromtimestamp(epoch_utc + self._offset_at(epoch_utc), UTC)
