"""One bot per data folder, and a way out when it hangs."""

from __future__ import annotations

import logging
import os
import sys
import threading
import time
from collections.abc import Callable
from pathlib import Path
from typing import IO

from fxwright.domain import FatalError

log = logging.getLogger(__name__)


class SingleInstance:
    """Two bots on one account would double the risk, so the data directory is locked."""

    def __init__(self, path: Path, attempts: int = 3) -> None:
        # The web interface probes this lock for an instant, so one refusal proves nothing.
        for attempt in range(1, attempts + 1):
            try:
                self._acquire(path)
                return
            except FatalError:
                if attempt == attempts:
                    raise
                time.sleep(0.2)

    def _acquire(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        self._file: IO[str] = path.open("a+")
        try:
            if sys.platform == "win32":
                import msvcrt

                self._file.seek(0)
                msvcrt.locking(self._file.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl

                fcntl.flock(self._file, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError as exc:
            self._file.close()
            raise FatalError(f"another FXWright instance is already using {path.parent}") from exc

    def release(self) -> None:
        self._file.close()


class Watchdog:
    """Kills the process when the main loop hangs, so the OS supervisor can restart it.

    A broker call stuck inside a native library cannot be interrupted from Python. Open
    positions stay protected by the SL/TP stored at the broker.
    """

    def __init__(self, seconds: float, die: Callable[[], None] = lambda: os._exit(70)) -> None:
        self._seconds, self._die, self._last = seconds, die, time.monotonic()

    def beat(self) -> None:
        self._last = time.monotonic()

    def start(self) -> None:
        threading.Thread(target=self._watch, daemon=True, name="watchdog").start()

    def _watch(self) -> None:
        while time.monotonic() - self._last < self._seconds:
            time.sleep(min(self._seconds / 4, 10))
        log.critical("Main loop hung for %.0f s, exiting for a restart", self._seconds)
        logging.shutdown()
        self._die()
