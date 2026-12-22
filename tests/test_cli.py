from __future__ import annotations

import os
from pathlib import Path

import pytest

from fxwright.cli import main
from fxwright.config import load_config


def run(folder: Path, *command: str) -> int:
    return main(["--config", str(folder / "config.yaml"), *command])


def test_setup_writes_a_working_demo_config_and_keeps_secrets_apart(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setattr(os, "environ", dict(os.environ))  # loading .env must not leak out
    answers = iter(["EURUSD.m, GBPUSD.m", "M7", "M15", "", "Asia/Jakarta", "Broker-Demo", "123"])
    hidden = iter(["s3cret", ""])
    monkeypatch.setattr("builtins.input", lambda _: next(answers))
    monkeypatch.setattr("getpass.getpass", lambda _: next(hidden))
    assert run(tmp_path, "init") == 0
    assert "s3cret" in (tmp_path / ".env").read_text()
    assert "s3cret" not in (tmp_path / "config.yaml").read_text()
    config = load_config(tmp_path / "config.yaml")
    assert [m.symbol for m in config.markets] == ["EURUSD.m", "GBPUSD.m"]
    assert (config.mode, config.markets[0].timeframe) == ("demo", "M15")
    assert run(tmp_path, "init") == 2  # never overwrites


def test_control_commands(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    (tmp_path / "config.yaml").write_text(
        "markets: [{symbol: EURUSD, strategies: [trend_breakout]}]"
    )
    assert run(tmp_path, "status") == 0
    assert "Never ran yet" in capsys.readouterr().out
    run(tmp_path, "halt")
    run(tmp_path, "status")
    assert "HALTED: stopped by the owner" in capsys.readouterr().out
    run(tmp_path, "resume")
    run(tmp_path, "status")
    assert "HALTED" not in capsys.readouterr().out


def test_a_missing_config_explains_itself(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    assert run(tmp_path, "run") == 2
    assert "fxwright init" in capsys.readouterr().err
