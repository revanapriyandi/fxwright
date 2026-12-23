"""Optional packages, installed on request so that nobody needs a command line."""

from __future__ import annotations

import importlib.util
import subprocess
import sys
from typing import NamedTuple

from fxwright.domain import FatalError


class Package(NamedTuple):
    module: str
    requirement: str  # same as the extras in pyproject.toml
    windows_only: bool = False


PACKAGES = {
    "mt5": Package("MetaTrader5", "MetaTrader5>=5.0.45", windows_only=True),
    "claude": Package("anthropic", "anthropic>=1.0"),
}


def installed() -> dict[str, bool]:
    """Looks without importing, because MetaTrader5 is slow to load."""
    return {name: importlib.util.find_spec(p.module) is not None for name, p in PACKAGES.items()}


def install(name: str) -> None:
    package = PACKAGES[name]
    if package.windows_only and sys.platform != "win32":
        raise FatalError("MetaTrader 5 can only be reached from Windows.")
    if installed()[name]:
        return
    if importlib.util.find_spec("pip") is None:
        _python("ensurepip", "--default-pip")
    _python("pip", "install", "--disable-pip-version-check", package.requirement)


def _python(module: str, *arguments: str) -> None:
    done = subprocess.run(  # noqa: S603 - fixed command, no shell
        [sys.executable, "-m", module, *arguments], capture_output=True, text=True
    )
    if done.returncode:
        lines = done.stderr.strip().splitlines() or ["no reason given"]
        # pip ends with hints; the reason itself is the line that starts with "error".
        reason = next((one for one in lines if one.lower().startswith("error")), lines[-1])
        raise FatalError(f"The package could not be installed: {reason}")
