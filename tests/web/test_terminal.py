"""MetaTrader 5 from inside the interface: its screen on a server, its window on this computer."""

from __future__ import annotations

from typing import Any

import pytest

from fxwright.brokers.mt5.discover import Terminal
from fxwright.domain import FatalError
from fxwright.web import screen
from fxwright.web.screen import Screen
from tests.web.conftest import Client


def terminal(path: str, running: bool = False) -> Terminal:
    return Terminal(path, "MT5", running, None, None)


@pytest.fixture
def started(monkeypatch: pytest.MonkeyPatch) -> list[Any]:
    calls: list[Any] = []
    monkeypatch.setattr(screen.subprocess, "Popen", lambda command, **_: calls.append(command))
    monkeypatch.setattr(screen, "is_supported", lambda: True)
    return calls


def test_the_terminal_of_the_settings_comes_to_the_front(
    monkeypatch: pytest.MonkeyPatch, started: list[Any]
) -> None:
    found = [terminal("C:/a/terminal64.exe", True), terminal("C:/b/terminal64.exe")]
    monkeypatch.setattr(screen, "find_terminals", lambda: found)
    Screen().show_window("c:\\B\\terminal64.exe")
    Screen().show_window(None)
    # One that is running already only shows its window when it is started again.
    assert started == [["C:/b/terminal64.exe"], ["C:/a/terminal64.exe"]]


def test_only_a_terminal_that_was_found_is_ever_started(
    monkeypatch: pytest.MonkeyPatch, started: list[Any]
) -> None:
    monkeypatch.setattr(screen, "find_terminals", lambda: [terminal("C:/a/terminal64.exe")])
    Screen().show_window("C:/evil.exe")
    assert started == [["C:/a/terminal64.exe"]]
    monkeypatch.setattr(screen, "find_terminals", list)
    with pytest.raises(FatalError, match="not installed"):
        Screen().show_window(None)


def test_the_page_asks_for_the_window_and_never_for_the_mouse(
    practice: Client, monkeypatch: pytest.MonkeyPatch, started: list[Any]
) -> None:
    monkeypatch.setattr(screen, "find_terminals", lambda: [terminal("C:/a/terminal64.exe")])
    assert practice.post("/api/terminal")[0] == 200
    assert len(started) == 1
    assert practice.post("/api/screen", {"kind": "down", "x": 0.5, "y": 0.5})[0] == 409


def test_the_keys_a_browser_keeps_for_itself_are_known() -> None:
    sent: list[int] = []

    class User:
        def SendInput(self, count: int, one: Any, size: int) -> None:
            sent.append(one._obj.key.vk)

    Screen()._key(User(), {"key": "F9"})
    Screen()._key(User(), {"key": "t", "ctrl": True})
    assert sent == [0x78, 0x78, 0x11, 0x54, 0x54, 0x11]


def test_two_presses_stay_two_presses_however_slow_the_line_is(
    monkeypatch: pytest.MonkeyPatch, started: list[Any]
) -> None:
    """More of them could mean more orders. So the terminal waits longer for the second one."""
    done: list[Any] = []

    class User:
        def SetDoubleClickTime(self, milliseconds: int) -> None:
            done.append(milliseconds)

        def GetSystemMetrics(self, _: int) -> int:
            return 100

        def SetCursorPos(self, *_: int) -> None: ...

        def mouse_event(self, flags: int, *_: int) -> None:
            done.append(flags)

    monkeypatch.setattr(Screen, "_need", lambda _: User())
    monkeypatch.setattr(screen, "find_terminals", lambda: [terminal("C:/a", True)])
    here = Screen()
    here.act({"kind": "open"})
    for kind in ("down", "up", "down", "up"):
        here.act({"kind": kind, "x": 0.5, "y": 0.5})
    assert done[0] >= 1000
    assert done[1:] == [0x2, 0x4, 0x2, 0x4]
