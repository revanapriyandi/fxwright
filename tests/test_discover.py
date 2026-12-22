"""Finding MetaTrader 5 on a computer that is made of temporary folders."""

from __future__ import annotations

from pathlib import Path

import pytest

from fxwright.brokers.mt5 import discover


def write(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-16")


@pytest.fixture
def computer(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    monkeypatch.setenv("APPDATA", str(tmp_path / "roaming"))
    monkeypatch.setattr(discover, "is_supported", lambda: True)
    monkeypatch.setattr(discover, "_installed", lambda: iter(()))
    monkeypatch.setattr(discover, "_running", list)
    return tmp_path


def install(computer: Path, name: str, settings: str) -> Path:
    program = computer / name / discover.PROGRAM
    program.parent.mkdir(parents=True)
    program.touch()
    data = computer / "roaming" / "MetaQuotes" / "Terminal" / f"ID{name}"
    write(data / "origin.txt", str(program.parent))
    write(data / "config" / "common.ini", settings)
    return program


ACCOUNT = "\r\n[Common]\r\nLogin=12345678\r\nServer=Broker-Demo\r\nPath=100%\r\n"


def test_a_terminal_is_found_with_its_last_account(computer: Path) -> None:
    program = install(computer, "Broker MT5", ACCOUNT)
    found = discover.find_terminals()
    assert found == [discover.Terminal(str(program), "Broker MT5", False, "Broker-Demo", "••5678")]


def test_the_open_terminal_comes_first_and_nothing_is_listed_twice(
    computer: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    install(computer, "A", ACCOUNT)
    program = install(computer, "B", "[Common]\r\nLogin=0\r\n")
    monkeypatch.setattr(discover, "_running", lambda: [program])
    monkeypatch.setattr(discover, "_installed", lambda: iter([program]))
    found = discover.find_terminals()
    assert [(t.name, t.running, t.login) for t in found] == [
        ("B", True, None),
        ("A", False, "••5678"),
    ]


def test_a_removed_or_damaged_terminal_does_no_harm(computer: Path) -> None:
    install(computer, "Gone", ACCOUNT).unlink()
    install(computer, "Odd", "this is not an ini file")
    assert [(t.name, t.server) for t in discover.find_terminals()] == [("Odd", None)]
