"""Access to Claude: signing in through the browser, or an API key.

Signing in uses Anthropic's own `ant` tool. The Python package finds that sign-in by itself.
"""

from __future__ import annotations

import hashlib
import io
import os
import platform
import shutil
import subprocess
import sys
import zipfile
from collections.abc import Mapping
from pathlib import Path
from typing import Any, Literal

from fxwright.ai.elsewhere import SECONDS, Elsewhere, is_needed
from fxwright.data.web import fetch
from fxwright.domain import FatalError

KEY = "ANTHROPIC_API_KEY"
Access = Literal["key", "login"]

# Pinned, so that nothing but this exact file is ever run.
_RELEASE = "https://github.com/anthropics/anthropic-cli/releases/download/v2.23.0/"
_FILES = {
    "AMD64": (
        "ant_2.23.0_windows_amd64.zip",
        "f7939f540bcba336a404c1655629ace58bc4e4ac555174d5bbc7435ff815f014",
    ),
    "ARM64": (
        "ant_2.23.0_windows_arm64.zip",
        "bdb76572858cf66efb47d57882d85a60a2df74529703a8e404dd19996df53659",
    ),
}
_LOGIN_SECONDS = 300


def access(env: Mapping[str, str]) -> Access | None:
    """How Claude can be asked right now. A key wins over a sign-in, as in the package itself."""
    if env.get(KEY):
        return "key"
    return "login" if any((_folder() / "credentials").glob("*.json")) else None


def _folder() -> Path:
    """Where `ant` keeps its sign-in. Only the names of the files matter here, never the content."""
    if custom := os.environ.get("ANTHROPIC_CONFIG_DIR"):
        return Path(custom)
    if sys.platform == "win32":
        base = os.environ.get("APPDATA")
        return (Path(base) if base else Path.home() / "AppData" / "Roaming") / "Anthropic"
    return Path.home() / ".config" / "anthropic"


def sign_in(tools: Path, elsewhere: Elsewhere) -> None:
    """Open the sign-in page of the Claude Console and wait until it is done."""
    program = _find(tools) or _download(tools)
    env = {k: v for k, v in os.environ.items() if k != KEY}
    if is_needed():
        _sign_in_elsewhere(program, env, elsewhere)
        return
    try:
        done = subprocess.run(  # noqa: S603 - our own pinned program, fixed arguments
            [str(program), "auth", "login"],
            stdin=subprocess.DEVNULL,
            capture_output=True,
            text=True,
            env=env,
            timeout=_LOGIN_SECONDS,
        )
    except subprocess.TimeoutExpired:
        raise FatalError("Nobody signed in within five minutes.") from None
    if done.returncode or access({}) is None:
        raise FatalError("The sign-in was not completed.")


def _sign_in_elsewhere(program: Path, env: dict[str, str], elsewhere: Elsewhere) -> None:
    """`ant` prints an address. The page behind it ends with a code, which `ant` reads from us."""
    process = subprocess.Popen(  # noqa: S603 - our own pinned program, fixed arguments
        [str(program), "auth", "login", "--no-browser", "--timeout", f"{SECONDS:.0f}s"],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        env=env,
    )
    elsewhere.end(process)
    assert process.stdout is not None  # noqa: S101 - asked for above
    assert process.stdin is not None  # noqa: S101
    for raw in process.stdout:
        line = raw.decode("utf-8", "replace").strip()
        if not line.startswith("https://"):
            continue
        elsewhere.show(line, wants_code=True)
        answer = elsewhere.wait()
        if answer is None:
            process.kill()
            break
        process.stdin.write(answer.get("code", "").strip().encode() + b"\n")
        process.stdin.flush()
    process.wait()
    if process.returncode or access({}) is None:
        raise FatalError("The sign-in was not completed.")


def _find(tools: Path) -> Path | None:
    own = tools / "ant.exe"
    if own.exists():
        return own
    # Another program called `ant` builds Java software. Anthropic's one knows `auth`.
    found = shutil.which("ant")
    if found is None or sys.platform == "win32":
        return None
    answer = subprocess.run([found, "auth", "--help"], capture_output=True)  # noqa: S603
    return Path(found) if answer.returncode == 0 else None


def _download(tools: Path) -> Path:
    file = _FILES.get(platform.machine().upper()) if sys.platform == "win32" else None
    if file is None:
        raise FatalError("Install Anthropic's `ant` tool first: platform.claude.com/docs, CLI.")
    name, expected = file
    content = fetch(_RELEASE + name, timeout=120, limit=60_000_000)
    if hashlib.sha256(content).hexdigest() != expected:
        raise FatalError("The sign-in tool did not arrive intact. Try again.")
    tools.mkdir(parents=True, exist_ok=True)
    program = tools / "ant.exe"
    with zipfile.ZipFile(io.BytesIO(content)) as archive:
        program.write_bytes(archive.read("ant.exe"))
    return program


def client(key: str | None, timeout: float = 180) -> Any:
    """Ready to use, or an error that tells the owner what is missing."""
    try:
        import anthropic
    except ImportError as exc:
        raise FatalError("One more package is needed to ask Claude.") from exc
    if access({KEY: key or ""}) is None:
        raise FatalError("Sign in to Claude first, or save an API key.")
    return (
        anthropic.Anthropic(api_key=key, timeout=timeout)
        if key
        else anthropic.Anthropic(timeout=timeout)
    )


def models(key: str | None) -> list[dict[str, Any]]:
    """What the account may use, newest first."""
    try:
        found = client(key, 20).models.list(limit=100)
        return [{"id": one.id, "name": one.display_name} for one in found.data]
    except FatalError:
        raise
    except Exception as exc:  # network or access
        raise FatalError(f"Claude did not answer ({type(exc).__name__}).") from exc
