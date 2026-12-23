"""One-off jobs next to the bot, such as a connection test or a backtest."""

from __future__ import annotations

import json
import os
import subprocess
import tempfile
import threading
import time
from pathlib import Path
from typing import Any, NamedTuple

import yaml

from fxwright.domain import FatalError
from fxwright.web.process import HIDDEN, command


class Kind(NamedTuple):
    arguments: tuple[str, ...]
    is_json: bool  # the last line of output is the result
    time_limit: float


_KINDS = {
    "probe": Kind((), True, 120),
    "doctor": Kind(("--json",), True, 120),
    "trial": Kind((), True, 120),
    "verify": Kind(("--json",), True, 600),
    "add": Kind((), False, 600),
    "ai": Kind((), False, 900),
    "learn": Kind((), False, 3600),
    "research": Kind(("--json",), True, 900),
    "backtest": Kind(("--json",), True, 3600),
    "practice": Kind((), False, 3600),
}


class Jobs:
    """At most one run per job. The latest result stays available until the next one."""

    def __init__(self, config_path: Path) -> None:
        self._path = config_path
        self._guard = threading.Lock()
        self.state: dict[str, dict[str, Any]] = {}

    def start(self, name: str, *extra: str) -> None:
        self._launch(name, extra, None, {})

    def start_draft(
        self, name: str, draft: dict[str, Any], env: dict[str, str], *extra: str
    ) -> None:
        """Run a job on settings that have not been saved yet."""
        self._launch(name, extra, draft, env)

    def _launch(
        self, name: str, extra: tuple[str, ...], draft: dict[str, Any] | None, env: dict[str, str]
    ) -> None:
        with self._guard:
            if self.state.get(name, {}).get("running"):
                raise FatalError("This is already running.")
            self.state[name] = {"running": True, "started": time.time()}
        threading.Thread(target=self._run, args=(name, extra, draft, env), daemon=True).start()

    def _run(
        self, name: str, extra: tuple[str, ...], draft: dict[str, Any] | None, env: dict[str, str]
    ) -> None:
        try:
            with tempfile.TemporaryDirectory(prefix="fxwright-") as folder:
                path = self._path
                if draft is not None:
                    path = Path(folder) / "config.yaml"
                    path.write_text(yaml.safe_dump({"data_dir": folder, **draft}), encoding="utf-8")
                does = "doctor" if name == "verify" else name
                outcome = _execute(name, command(path, does, *_KINDS[name].arguments, *extra), env)
        except subprocess.TimeoutExpired:
            outcome = {"ok": False, "error": "No answer in time."}
        except Exception as exc:
            outcome = {"ok": False, "error": f"{type(exc).__name__}: {exc}"}
        with self._guard:
            started = self.state[name]["started"]
            ended = {"running": False, "started": started, "ended": time.time()}
            self.state[name] = {**ended, **outcome}


def _execute(name: str, arguments: list[str], env: dict[str, str]) -> dict[str, Any]:
    kind = _KINDS[name]
    done = subprocess.run(  # noqa: S603 - fixed command, no shell
        arguments,
        stdin=subprocess.DEVNULL,
        capture_output=True,
        env={**os.environ, **env, "PYTHONIOENCODING": "utf-8"},
        creationflags=HIDDEN,
        timeout=kind.time_limit,
    )
    output = done.stdout.decode("utf-8", "replace").strip()
    if done.returncode == 0:
        result = json.loads(output.splitlines()[-1]) if kind.is_json else output
        return {"ok": True, "result": result}
    problem = done.stderr.decode("utf-8", "replace").strip()
    return {"ok": False, "error": problem.splitlines()[-1] if problem else output[-600:]}
