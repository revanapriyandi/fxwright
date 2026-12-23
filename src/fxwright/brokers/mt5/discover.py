"""Find the MetaTrader 5 terminals on this computer. Only reads; it opens and changes nothing."""

from __future__ import annotations

import configparser
import ctypes
import os
import sys
from collections.abc import Iterator
from dataclasses import dataclass
from pathlib import Path

PROGRAM = "terminal64.exe"
_UNINSTALL = r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall"
_QUERY_LIMITED = 0x1000  # PROCESS_QUERY_LIMITED_INFORMATION


@dataclass(frozen=True, slots=True)
class Terminal:
    path: str
    name: str
    running: bool
    server: str | None  # of the account used last
    login: str | None  # masked


def is_supported() -> bool:
    return sys.platform == "win32"


def find_terminals() -> list[Terminal]:
    """Every installed or running terminal, the most likely one first."""
    if not is_supported():
        return []
    running = {_key(path) for path in _running()}
    folders = _data_folders()
    programs = {_key(p): p for p in (*_running(), *_installed(), *_origins(folders))}
    found = []
    for key, program in programs.items():
        if not program.is_file():
            continue
        # A portable terminal keeps its settings next to the program, also when a data folder is
        # left over from another start. The file written last tells which one is in use.
        homes = [h for h in (folders.get(_key(program.parent)), program.parent) if h]
        server, login = last_account(max(homes, key=_settings_age))
        name = program.parent.name
        found.append(Terminal(str(program), name, key in running, server, login))
    return sorted(found, key=lambda t: (not t.running, t.login is None, t.name))


def last_account(home: Path) -> tuple[str | None, str | None]:
    """Server and masked login from the settings of a terminal."""
    text = _read_utf16(home / "config" / "common.ini")
    parser = configparser.ConfigParser(interpolation=None, strict=False)
    try:
        parser.read_string(text)
    except configparser.Error:
        return None, None
    server = parser.get("Common", "Server", fallback="")
    login = parser.get("Common", "Login", fallback="")
    known = login.isdigit() and int(login) > 0
    return server or None, mask(login) if known else None


def _settings_age(home: Path) -> float:
    try:
        return (home / "config" / "common.ini").stat().st_mtime
    except OSError:
        return 0.0


def mask(login: str | int) -> str:
    """Enough to recognise an account, too little to use it."""
    return f"••{str(login)[-4:]}"


def _key(path: Path) -> str:
    return os.path.normcase(os.path.normpath(path))


def _read_utf16(path: Path) -> str:
    try:
        return path.read_text(encoding="utf-16")
    except (OSError, UnicodeError):
        return ""


# --- where to look ---
def _data_folders() -> dict[str, Path]:
    """Data folder by program folder. Each one names its program in origin.txt."""
    root = Path(os.environ.get("APPDATA", "")) / "MetaQuotes" / "Terminal"
    origins = {file.parent: _read_utf16(file).strip() for file in root.glob("*/origin.txt")}
    return {_key(Path(origin)): folder for folder, origin in origins.items() if origin}


def _origins(folders: dict[str, Path]) -> Iterator[Path]:
    for folder in folders.values():
        yield Path(_read_utf16(folder / "origin.txt").strip()) / PROGRAM


def _installed() -> Iterator[Path]:
    if sys.platform != "win32":
        return
    import winreg

    views = (winreg.KEY_WOW64_64KEY, winreg.KEY_WOW64_32KEY)
    for root in (winreg.HKEY_LOCAL_MACHINE, winreg.HKEY_CURRENT_USER):
        for view in views:
            try:
                key = winreg.OpenKey(root, _UNINSTALL, 0, winreg.KEY_READ | view)
            except OSError:
                continue
            with key:
                for i in range(winreg.QueryInfoKey(key)[0]):
                    try:
                        with winreg.OpenKey(key, winreg.EnumKey(key, i)) as entry:
                            place = winreg.QueryValueEx(entry, "InstallLocation")[0]
                    except OSError:
                        continue
                    if place and (program := Path(place) / PROGRAM).is_file():
                        yield program


def _running() -> list[Path]:
    if sys.platform != "win32":
        return []
    kernel, ids = ctypes.WinDLL("kernel32"), (ctypes.c_uint32 * 4096)()
    kernel.OpenProcess.restype = ctypes.c_void_p
    size = ctypes.c_uint32()
    kernel.K32EnumProcesses(ids, ctypes.sizeof(ids), ctypes.byref(size))
    found = []
    for process in ids[: size.value // ctypes.sizeof(ctypes.c_uint32)]:
        handle = ctypes.c_void_p(kernel.OpenProcess(_QUERY_LIMITED, False, process))
        if not handle:
            continue
        name, length = ctypes.create_unicode_buffer(1024), ctypes.c_uint32(1024)
        if kernel.QueryFullProcessImageNameW(handle, 0, name, ctypes.byref(length)):
            path = Path(name.value)
            if path.name.lower() == PROGRAM:
                found.append(path)
        kernel.CloseHandle(handle)
    return found
