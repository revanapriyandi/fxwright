"""Start, stop and look after the bot.

The bot does not depend on this process. It is recognised by the lock on its data folder, so the
interface can restart, or be opened later, and still find a running bot.
"""

from __future__ import annotations

import os
import subprocess
import threading
import time
from pathlib import Path

from fxwright.config import Config, read_config
from fxwright.domain import FatalError
from fxwright.store import Store
from fxwright.web.process import HIDDEN, command, is_locked, open_store

_RESTART_AFTER = 15
_CHECK_EVERY = 3
_CANNOT_CONTINUE = 2  # exit code for a problem that a restart will not solve


class Bot:
    def __init__(self, config_path: Path) -> None:
        self._path = config_path
        self._child: subprocess.Popen[bytes] | None = None
        self._spawned = 0.0
        self._guard = threading.Lock()
        self.error: str | None = None  # why it could not even start

    @property
    def is_starting(self) -> bool:
        return self._child is not None and self._child.poll() is None

    def start(self) -> None:
        config = read_config(self._path)
        with self._guard:
            if self.is_starting or is_locked(config):
                raise FatalError("The bot is already running.")
            store = open_store(config)
            store.set("wanted", True)
            store.close()
            self._spawn(config)

    def stop(self) -> None:
        """Ask through the database. The bot looks there every second."""
        store = open_store(read_config(self._path))
        store.set("wanted", False)
        store.set("stop", time.time())
        store.close()

    def _spawn(self, config: Config) -> None:
        self.error, self._spawned = None, time.time()
        output = self._output(config)
        output.parent.mkdir(parents=True, exist_ok=True)
        with output.open("wb") as file:
            self._child = subprocess.Popen(  # noqa: S603 - fixed command, no shell
                command(self._path, "run"),
                stdin=subprocess.DEVNULL,
                stdout=file,
                stderr=subprocess.STDOUT,
                env={**os.environ, "FXWRIGHT_REQUESTED_AT": str(self._spawned)},
                creationflags=HIDDEN,
            )

    @staticmethod
    def _output(config: Config) -> Path:
        return config.data_dir / "logs" / "bot-output.txt"

    def supervise(self) -> None:
        """Restart a bot that crashed, never one that was stopped or cannot continue."""
        try:
            config = read_config(self._path)
        except FatalError:
            return
        if not (config.data_dir / "fxwright.db").exists():
            return
        store = open_store(config)
        try:
            with self._guard:
                if store.get("wanted") and not self.is_starting and not is_locked(config):
                    self._bring_back(config, store)
        finally:
            store.close()

    def _bring_back(self, config: Config, store: Store) -> None:
        process = store.get("process") or {}
        has_reported = process.get("started", 0) >= self._spawned
        if has_reported and process.get("ended"):
            store.set("wanted", False)
        elif not has_reported and self._child and self._child.returncode == _CANNOT_CONTINUE:
            store.set("wanted", False)
            text = self._output(config).read_text(encoding="utf-8", errors="replace")
            self.error = text.strip()[-600:] or "The bot could not start."
        elif time.time() - self._spawned >= _RESTART_AFTER:
            self._spawn(config)

    def watch(self) -> None:
        while True:
            try:
                self.supervise()
            except Exception as exc:  # e.g. a busy database; the next round tries again
                self.error = f"{type(exc).__name__}: {exc}"
            time.sleep(_CHECK_EVERY)
