"""The real thing: separate processes, started, killed and stopped through the interface."""

from __future__ import annotations

import contextlib
import os
import signal
import sqlite3
import subprocess
import sys
import time
from collections.abc import Callable
from typing import Any

import pytest

from .conftest import Client


def wait_for(client: Client, wanted: Callable[[dict[str, Any]], bool], seconds: float = 90) -> None:
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        # Windows needs a moment to release the files of a killed process.
        with contextlib.suppress(sqlite3.OperationalError):
            client.server.app.bot.supervise()
        status, state = client.get("/api/state")
        if status == 200 and wanted(state):
            return
        time.sleep(0.3)
    log = client.folder / "data/practice/logs/bot-output.txt"
    pytest.fail(f"{state}\n{log.read_text() if log.exists() else ''}")


def test_start_crash_restart_and_stop(practice: Client, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("fxwright.web.bot._RESTART_AFTER", 0)
    bot = practice.server.app.bot
    try:
        assert practice.post("/api/bot", {"action": "start"})[0] == 200
        assert practice.post("/api/bot", {"action": "start"})[0] == 409
        wait_for(practice, lambda s: s["status"]["bot"]["running"])
        first = bot._child
        assert first is not None

        # Another kind of account under a running bot would mix two accounts.
        config = practice.get("/api/settings")[1]["values"]
        body = {"config": {**config, "broker": {"type": "mt5"}}}
        assert practice.post("/api/settings", body)[0] == 409

        _kill_tree(first.pid)
        wait_for(practice, lambda s: s["status"]["bot"]["running"] and bot._child is not first)
    finally:
        practice.post("/api/bot", {"action": "stop"})
    wait_for(practice, lambda s: not s["status"]["bot"]["running"] and not bot.is_starting)
    bot.supervise()
    assert not bot.is_starting  # stopped on purpose, so it stays off


def test_a_job_reports_its_result_or_its_error(practice: Client) -> None:
    def run(body: dict[str, Any]) -> dict[str, Any]:
        assert practice.post("/api/jobs", body)[0] == 200
        wait_for(practice, lambda s: not s["jobs"][body["name"]]["running"])
        job: dict[str, Any] = practice.get("/api/state")[1]["jobs"][body["name"]]
        return job

    found = run({"name": "probe", "broker": {"type": "practice"}})
    assert found["ok"]
    assert "EURUSD" in found["result"]["symbols"]
    failed = run({"name": "probe", "broker": {"type": "nonsense"}})
    assert not failed["ok"]
    assert "Unknown broker" in failed["error"]


def _kill_tree(pid: int) -> None:
    """On Windows the virtual environment's python.exe is only a launcher for the real one."""
    if sys.platform == "win32":
        command = ["taskkill", "/F", "/T", "/PID", str(pid)]
        subprocess.run(command, check=True, capture_output=True)
    else:
        os.kill(pid, signal.SIGKILL)
