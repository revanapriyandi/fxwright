"""MetaTrader 5 from inside the interface.

On a server its screen is shown in the browser, and can be used from there. That works only on a
machine without a screen of its own (deploy/docker), where nothing but the terminal runs. On the
computer of the owner a web page must never be able to use the mouse, so there it can do no more
than bring the window of the terminal to the front.
"""

from __future__ import annotations

import ctypes
import io
import subprocess
import sys
import threading
import time
from typing import Any

from fxwright.ai.elsewhere import is_needed
from fxwright.brokers.mt5.discover import find_terminals, is_supported
from fxwright.domain import FatalError
from fxwright.web.inputs import number, problem

_MOST_TEXT = 200
_KEYS = {
    "Backspace": 0x08,
    "Tab": 0x09,
    "Enter": 0x0D,
    "Escape": 0x1B,
    " ": 0x20,
    "PageUp": 0x21,
    "PageDown": 0x22,
    "End": 0x23,
    "Home": 0x24,
    "ArrowLeft": 0x25,
    "ArrowUp": 0x26,
    "ArrowRight": 0x27,
    "ArrowDown": 0x28,
    "Delete": 0x2E,
    **{f"F{n}": 0x6F + n for n in range(1, 13)},
}
_HELD = {"shift": 0x10, "ctrl": 0x11}
_KEY_UP, _UNICODE = 0x2, 0x4
_MOUSE = {("left", True): 0x2, ("left", False): 0x4, ("right", True): 0x8, ("right", False): 0x10}
_WHEEL = 0x800
_DOUBLE_CLICK = 1500  # milliseconds; two presses over a slow line come further apart than usual


class _Key(ctypes.Structure):
    _fields_ = (
        ("vk", ctypes.c_ushort),
        ("scan", ctypes.c_ushort),
        ("flags", ctypes.c_ulong),
        ("time", ctypes.c_ulong),
        ("extra", ctypes.c_size_t),
    )


class _Input(ctypes.Structure):
    # The union of Windows is as large as its mouse part, which is 8 bytes longer.
    _fields_ = (("type", ctypes.c_ulong), ("key", _Key), ("rest", ctypes.c_byte * 8))


class Screen:
    def __init__(self) -> None:
        self._guard = threading.Lock()

    @property
    def is_there(self) -> bool:
        return sys.platform == "win32" and is_needed()

    def _need(self) -> Any:
        if not self.is_there:
            raise FatalError("This works only when FXWright runs on a server.")
        return ctypes.WinDLL("user32")  # type: ignore[attr-defined,unused-ignore]

    def show_window(self, preferred: str | None) -> None:
        """Bring MetaTrader 5 to the front, on the computer that runs FXWright.

        Only a terminal that was found here is started. One that runs already opens no second time,
        it shows its window.
        """
        if not is_supported():
            raise FatalError("MetaTrader 5 can only be reached from Windows.")
        found = find_terminals()
        if not found:
            raise FatalError("MetaTrader 5 is not installed here.")
        wanted = (preferred or "").replace("/", "\\").lower()
        path = next(
            (t.path for t in found if t.path.replace("/", "\\").lower() == wanted), found[0].path
        )
        subprocess.Popen([path])  # noqa: S603 - a terminal that was found here

    def picture(self) -> bytes:
        self._need()
        from PIL import ImageGrab

        file = io.BytesIO()
        with self._guard:
            ImageGrab.grab().convert("RGB").save(file, "JPEG", quality=75)
        return file.getvalue()

    def act(self, body: dict[str, Any]) -> dict[str, bool]:
        """What the owner types is passed on and kept nowhere."""
        user = self._need()
        kind = body.get("kind")
        with self._guard:
            if kind == "open":
                user.SetDoubleClickTime(_DOUBLE_CLICK)
                self._open()
            elif kind == "text":
                self._text(user, str(body.get("text", ""))[:_MOST_TEXT])
            elif kind == "key":
                self._key(user, body)
            elif kind in ("down", "up", "move", "wheel"):
                self._mouse(user, str(kind), body)
            else:
                raise problem("kind", "unknown action")
        return {"ok": True}

    @staticmethod
    def _open() -> None:
        found = find_terminals()
        if not found:
            raise FatalError("MetaTrader 5 is not installed here.")
        if not any(one.running for one in found):
            subprocess.Popen([found[0].path])  # noqa: S603 - a terminal that was found here

    @staticmethod
    def _mouse(user: Any, kind: str, body: dict[str, Any]) -> None:
        width, height = user.GetSystemMetrics(0), user.GetSystemMetrics(1)
        x = min(max(number(body, "x"), 0), 1) * (width - 1)
        y = min(max(number(body, "y"), 0), 1) * (height - 1)
        user.SetCursorPos(round(x), round(y))
        if kind == "wheel":
            steps = max(-5, min(5, int(number(body, "steps", 0))))
            user.mouse_event(_WHEEL, 0, 0, ctypes.c_long(-120 * steps), 0)
        elif kind != "move":
            button = "right" if body.get("button") == "right" else "left"
            user.mouse_event(_MOUSE[button, kind == "down"], 0, 0, 0, 0)

    @staticmethod
    def _send(user: Any, vk: int, scan: int, flags: int) -> None:
        one = _Input(1, _Key(vk, scan, flags, 0, 0))
        user.SendInput(1, ctypes.byref(one), ctypes.sizeof(one))

    def _text(self, user: Any, text: str) -> None:
        for letter in text:
            for flags in (_UNICODE, _UNICODE | _KEY_UP):
                self._send(user, 0, ord(letter) & 0xFFFF, flags)
            time.sleep(0.005)  # some fields of the terminal lose letters that come all at once

    def _key(self, user: Any, body: dict[str, Any]) -> None:
        name = str(body.get("key", ""))
        code = _KEYS.get(name) or (ord(name.upper()) if len(name) == 1 and name.isalnum() else 0)
        if not code or code > 0xFF:
            raise problem("key", "unknown key")
        held = [vk for held, vk in _HELD.items() if body.get(held)]
        for vk in (*held, code):
            self._send(user, vk, 0, 0)
        for vk in (code, *reversed(held)):
            self._send(user, vk, 0, _KEY_UP)
