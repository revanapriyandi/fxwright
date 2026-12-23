"""Codex, OpenAI's own program, with the ChatGPT account the owner is signed in to.

How it is asked, and what it may not do, is in program.py.
"""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path
from typing import Any

from fxwright.ai.elsewhere import Elsewhere, is_needed
from fxwright.ai.model import Problem
from fxwright.ai.program import NO_WINDOW, ProgramModel, as_object, clean_env
from fxwright.domain import FatalError

_SIGN_IN = 300.0
_ANSI = re.compile(r"\x1b\[[0-9;]*m")
_CODE = re.compile(r"[A-Z0-9]{4}-[A-Z0-9]{4,6}")
_OFF = ("shell_tool", "apps", "plugins", "memories", "shell_snapshot", "skill_search", "sleep_tool")


def program() -> str | None:
    return shutil.which("codex")


def _home(own: Path | None) -> Path:
    return own or Path(os.environ.get("CODEX_HOME") or Path.home() / ".codex")


def is_signed_in(home: Path | None = None) -> bool:
    """Only whether the file is there. What is in it is nobody's business."""
    return program() is not None and (_home(home) / "auth.json").exists()


def sign_in(home: Path | None, elsewhere: Elsewhere) -> None:
    """Codex opens the browser itself, and keeps the sign-in in the folder of this account.

    On a server there is no browser, so the owner enters a code on another device.
    """
    found = program()
    if found is None:
        raise FatalError("Install Codex and sign in to it first.")
    if home:
        home.mkdir(parents=True, exist_ok=True)
    if is_needed():
        _sign_in_elsewhere(found, home, elsewhere)
        return
    try:
        done = subprocess.run(  # noqa: S603 - fixed arguments
            [found, "login"], capture_output=True, env=_env(home), timeout=_SIGN_IN
        )
    except subprocess.TimeoutExpired:
        raise FatalError("Nobody signed in within five minutes.") from None
    if done.returncode or not is_signed_in(home):
        raise FatalError("The sign-in was not completed.")


def _sign_in_elsewhere(found: str, home: Path | None, elsewhere: Elsewhere) -> None:
    process = subprocess.Popen(  # noqa: S603 - fixed arguments
        [found, "login", "--device-auth"],
        stdin=subprocess.DEVNULL,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        env=_env(home),
    )
    elsewhere.end(process)
    url = ""
    assert process.stdout is not None  # noqa: S101 - asked for above
    for raw in process.stdout:
        line = _ANSI.sub("", raw.decode("utf-8", "replace")).strip()
        if line.startswith("https://"):
            url = line
        elif url and _CODE.fullmatch(line):
            elsewhere.show(url, line)
    process.wait()
    if process.returncode or not is_signed_in(home):
        raise FatalError("The sign-in was not completed.")


def _catalog(home: Path | None, refresh: bool) -> Any:
    """What Codex remembers, which can be days old. Codex itself asks OpenAI, in about 2 seconds."""
    kept, found = _home(home) / "models_cache.json", program()
    if kept.exists() and (found is None or not refresh):
        return json.loads(kept.read_text(encoding="utf-8"))["models"]
    if found is None:
        return []
    done = subprocess.run(  # noqa: S603 - fixed arguments
        [found, "debug", "models"], capture_output=True, env=_env(home), timeout=30
    )
    return json.loads(done.stdout)["models"]


def models(home: Path | None = None, refresh: bool = False) -> list[dict[str, Any]]:
    """The models the account may use."""
    try:
        found = _catalog(home, refresh)
        return [
            {"id": one["slug"], "name": one.get("display_name") or one["slug"]}
            for one in found
            if one.get("visibility") == "list"
        ]
    except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError):
        return models(home) if refresh else []


class CodexModel(ProgramModel):
    _name = "Codex"

    def __init__(
        self,
        id: str,
        model: str,
        timeout: float,
        home: Path | None = None,
        run: Any = subprocess.run,
    ) -> None:
        super().__init__(id, model, timeout, run)
        self._home = home

    def check(self) -> str:
        if not is_signed_in(self._home):
            raise FatalError("Install Codex and sign in to it first.")
        return f"{self._model} is ready"

    def _ask(self, system: str, text: str, shape: dict[str, Any]) -> dict[str, Any] | None:
        found = program()
        if found is None:
            raise FatalError("Install Codex and sign in to it first.")
        with tempfile.TemporaryDirectory(prefix="fxwright-codex-") as folder:
            schema, answer = Path(folder) / "shape.json", Path(folder) / "answer.json"
            schema.write_text(json.dumps(shape), encoding="utf-8")
            command = [found, "exec", "--ephemeral", "--ignore-user-config", "--ignore-rules"]
            command += ["--skip-git-repo-check", "--sandbox", "read-only", "--color", "never"]
            command += [part for name in _OFF for part in ("--disable", name)]
            command += ["-c", 'model_reasoning_effort="low"', "-m", self._model, "-C", folder]
            command += ["--output-schema", str(schema), "-o", str(answer), "-"]
            try:
                done = self._run(
                    command,
                    input=f"{system}\n\n{text}".encode(),
                    capture_output=True,
                    env=_env(self._home),
                    timeout=self._timeout,
                    creationflags=NO_WINDOW,
                )
            except subprocess.TimeoutExpired as exc:
                raise Problem("Codex did not answer in time.") from exc
            if done.returncode or not answer.exists():
                raise _problem(done.stderr.decode("utf-8", "replace"))
            return as_object(answer.read_text(encoding="utf-8")) or {}


def _problem(errors: str) -> Problem:
    """Codex explains itself in words only."""
    lines = errors.strip().splitlines()
    text = lines[-1][:300] if lines else ""
    if any(word in errors.lower() for word in ("usage limit", "rate limit", "quota", "429")):
        return Problem("The limit of Codex is used up.", "limit")
    if any(word in errors.lower() for word in ("401", "unauthorized", "log in", "login")):
        return Problem("Sign in to Codex again.", "access")
    return Problem(f"Codex failed. {text}".strip())


def _env(home: Path | None) -> dict[str, str]:
    return clean_env(CODEX_HOME=str(home)) if home else clean_env()
