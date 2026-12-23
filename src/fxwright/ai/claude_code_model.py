"""Claude Code, Anthropic's own program, with the account the owner is signed in to there.

The sign-in happens in Claude Code and stays there. FXWright starts the program unchanged, asks
whether somebody is signed in, and never sees, takes or passes on a code or a token: Anthropic does
not allow other programs to offer that sign-in themselves.
"""

from __future__ import annotations

import json
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from typing import Any

from fxwright.ai.model import Problem
from fxwright.ai.program import NO_WINDOW, ProgramModel, as_object, clean_env
from fxwright.domain import FatalError

MISSING = "Install Claude Code and sign in there first, or save an API key."
_HELLO = {"type": "control_request", "request_id": "1", "request": {"subtype": "initialize"}}
_known: tuple[float, bool] = (0.0, False)  # until when this is believed, and whether signed in


def program() -> str | None:
    # Only the real program: a .cmd from npm would run our arguments through the Windows shell.
    return shutil.which("claude.exe" if sys.platform == "win32" else "claude")


def is_signed_in() -> bool:
    """Asked from the program itself, which takes most of a second, so the answer is kept."""
    global _known
    until, found = _known
    if time.monotonic() < until:
        return found
    found = _ask_status()
    _known = (time.monotonic() + (300 if found else 3), found)
    return found


def _ask_status() -> bool:
    claude = program()
    if claude is None:
        return False
    try:
        done = subprocess.run(  # noqa: S603 - fixed arguments
            [claude, "auth", "status", "--json"],
            stdin=subprocess.DEVNULL,
            capture_output=True,
            env=clean_env(),
            timeout=20,
            creationflags=NO_WINDOW,
        )
    except (OSError, subprocess.TimeoutExpired):
        return False
    return bool((as_object(done.stdout) or {}).get("loggedIn"))


def models() -> list[dict[str, Any]]:
    """What the account may use, as Claude Code tells when it starts. Nothing is asked of a model.

    The names are short, such as `opus`, and always stand for the newest model of their kind.
    """
    claude = program()
    if claude is None:
        raise FatalError(MISSING)
    command = [claude, "--print", "--verbose", "--safe-mode", "--tools", "", "--strict-mcp-config"]
    command += ["--no-session-persistence", "--input-format", "stream-json"]
    command += ["--output-format", "stream-json"]
    try:
        done = subprocess.run(  # noqa: S603 - fixed arguments
            command,
            input=json.dumps(_HELLO).encode() + b"\n",
            capture_output=True,
            cwd=tempfile.gettempdir(),
            env=clean_env(),
            timeout=60,
            creationflags=NO_WINDOW,
        )
        said = [as_object(line) or {} for line in done.stdout.splitlines()]
        hello = next(one for one in said if one.get("type") == "control_response")
        found = hello["response"]["response"]["models"]
        return [_named(one) for one in found if one["value"] != "default"]  # one of the others
    except subprocess.TimeoutExpired as exc:
        raise Problem("Claude Code did not answer in time.") from exc
    except (OSError, StopIteration, KeyError, TypeError) as exc:
        raise Problem(f"Claude Code did not answer ({type(exc).__name__}).") from exc


def _named(one: dict[str, Any]) -> dict[str, Any]:
    """The description starts with the version: "Opus 5.6 · For complex work"."""
    name = str(one.get("displayName") or one["value"])
    first = str(one.get("description", "")).split(" · ")[0]
    return {"id": one["value"], "name": f"Claude {first if first.startswith(name) else name}"}


class ClaudeCodeModel(ProgramModel):
    _name = "Claude Code"

    def __init__(self, id: str, model: str, timeout: float, run: Any = subprocess.run) -> None:
        super().__init__(id, model, timeout, run)

    def check(self) -> str:
        if not is_signed_in():
            raise FatalError(MISSING)
        return f"{self._model} is ready"

    def _ask(self, system: str, text: str, shape: dict[str, Any]) -> dict[str, Any] | None:
        claude = program()
        if claude is None:
            raise FatalError(MISSING)
        with tempfile.TemporaryDirectory(prefix="fxwright-claude-") as folder:
            told = Path(folder) / "system.txt"  # too long for a command line
            told.write_text(system, encoding="utf-8")
            command = [claude, "--print", "--safe-mode", "--tools", "", "--strict-mcp-config"]
            command += ["--no-session-persistence", "--model", self._model, "--effort", "low"]
            command += ["--system-prompt-file", str(told), "--output-format", "json"]
            command += ["--json-schema", json.dumps(shape)]
            try:
                done = self._run(
                    command,
                    input=text.encode(),
                    capture_output=True,
                    cwd=folder,
                    env=clean_env(),
                    timeout=self._timeout,
                    creationflags=NO_WINDOW,
                )
            except subprocess.TimeoutExpired as exc:
                raise Problem("Claude Code did not answer in time.") from exc
        said = as_object(done.stdout) or {}
        if said.get("stop_reason") == "refusal":
            return None
        answer = said.get("structured_output")
        if done.returncode or said.get("is_error") or not isinstance(answer, dict):
            raise _problem(said, done.stderr.decode("utf-8", "replace"))
        return answer


def _problem(said: dict[str, Any], errors: str) -> Problem:
    global _known
    status = said.get("api_error_status")
    if status == 429:
        return Problem("The limit of Claude Code is used up.", "limit")
    if status in (401, 403) or said.get("api_error") == "no_credential":
        _known = (0.0, False)
        return Problem("Sign in to Claude Code again.", "access")
    lines = (str(said.get("result") or "") or errors).strip().splitlines()
    text = f"Claude Code failed. {lines[-1][:300] if lines else ''}".strip()
    return Problem(text, "request" if status in (400, 404) else "down")
