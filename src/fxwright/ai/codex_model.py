"""Codex, OpenAI's own program, with the ChatGPT account the owner is signed in to.

It is a coding agent, so everything it could do on this computer is switched off: it only gets to
read a text and answer in a fixed shape. Tools are offered in that shape and run by us.
"""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import uuid
from pathlib import Path
from typing import Any, TypeVar

from pydantic import BaseModel, ValidationError

from fxwright.ai.elsewhere import Elsewhere, is_needed
from fxwright.ai.model import Call, Problem, Results, Said, Turn, User
from fxwright.domain import FatalError

T = TypeVar("T", bound=BaseModel)
_SIGN_IN = 300.0
_ANSI = re.compile(r"\x1b\[[0-9;]*m")
_CODE = re.compile(r"[A-Z0-9]{4}-[A-Z0-9]{4,6}")
_OFF = ("shell_tool", "apps", "plugins", "memories", "shell_snapshot", "skill_search", "sleep_tool")
_TOOL_RULE = """You are one step of a loop. The program that reads your answer runs the tools \
listed under `tools` for you; they all work, although you cannot call them yourself. To use some, \
name them in `calls`, each `input` being a JSON object that fits its input_schema, written as a \
string. Their results arrive in the conversation as messages of the role "tool", and you are asked \
again. Leave `calls` empty only when the task is done, and then answer in `text`.

Below is the state of the loop. Write the next message of the assistant."""
_ANSWER = {
    "type": "object",
    "properties": {
        "text": {"type": "string", "description": "What the owner reads. Empty if nothing to say"},
        "calls": {
            "type": "array",
            "description": "Tools to use now. Empty when the task is done",
            "items": {
                "type": "object",
                "properties": {
                    "name": {"type": "string"},
                    "input": {"type": "string", "description": "The input as a JSON object"},
                },
                "required": ["name", "input"],
                "additionalProperties": False,
            },
        },
    },
    "required": ["text", "calls"],
    "additionalProperties": False,
}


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
            [found, "login"], capture_output=True, env=_clean_env(home), timeout=_SIGN_IN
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
        env=_clean_env(home),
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


def _catalog(home: Path | None) -> Any:
    """What Codex remembers, or before its first use what it knows by itself."""
    kept = _home(home) / "models_cache.json"
    if kept.exists():
        return json.loads(kept.read_text(encoding="utf-8"))["models"]
    found = program()
    if found is None:
        return []
    done = subprocess.run(  # noqa: S603 - fixed arguments
        [found, "debug", "models"], capture_output=True, env=_clean_env(home), timeout=30
    )
    return json.loads(done.stdout)["models"]


def models(home: Path | None = None) -> list[dict[str, Any]]:
    """The models the account may use."""
    try:
        found = _catalog(home)
        return [
            {"id": one["slug"], "name": one.get("display_name") or one["slug"]}
            for one in found
            if one.get("visibility") == "list"
        ]
    except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError):
        return []


class CodexModel:
    def __init__(
        self,
        id: str,
        model: str,
        timeout: float,
        home: Path | None = None,
        run: Any = subprocess.run,
    ) -> None:
        self._id, self._model, self._timeout = id, model, timeout
        self._home, self._run = home, run

    def turn(self, system: str, tools: list[dict[str, Any]], history: list[Turn]) -> Said:
        state = {"tools": tools, "conversation": [_plain(turn) for turn in history]}
        told = json.dumps(state, ensure_ascii=False)
        found = self._ask(f"{system}\n\n{_TOOL_RULE}\n\n{told}", _ANSWER)
        calls = [
            Call(uuid.uuid4().hex[:8], str(one["name"]), _object(one["input"]))
            for one in found.get("calls", [])
        ]
        text = str(found.get("text", ""))
        return Said([text] if text.strip() else [], calls, None, self._id)

    def fill(self, system: str, text: str, shape: type[T]) -> T | None:
        found = self._ask(f"{system}\n\n{text}", _strict(shape.model_json_schema()))
        try:
            return shape.model_validate(found)
        except ValidationError as exc:
            raise Problem("Codex gave an answer that cannot be used.") from exc

    def check(self) -> str:
        if not is_signed_in(self._home):
            raise FatalError("Install Codex and sign in to it first.")
        return f"{self._model} is ready"

    def _ask(self, prompt: str, shape: dict[str, Any]) -> dict[str, Any]:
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
                    input=prompt.encode(),
                    capture_output=True,
                    env=_clean_env(self._home),
                    timeout=self._timeout,
                    creationflags=0x08000000 if sys.platform == "win32" else 0,  # no window
                )
            except subprocess.TimeoutExpired as exc:
                raise Problem("Codex did not answer in time.") from exc
            if done.returncode or not answer.exists():
                raise _problem(done.stderr.decode("utf-8", "replace"))
            return _object(answer.read_text(encoding="utf-8")) or {}


def _plain(turn: Turn) -> dict[str, Any]:
    if isinstance(turn, User):
        return {"role": "user", "content": turn.text}
    if isinstance(turn, Results):
        return {"role": "tool", "results": [one._asdict() for one in turn.items]}
    calls = [one._asdict() for one in turn.calls]
    return {"role": "assistant", "content": "\n\n".join(turn.texts), "calls": calls}


def _problem(errors: str) -> Problem:
    """Codex explains itself in words only."""
    lines = errors.strip().splitlines()
    text = lines[-1][:300] if lines else ""
    if any(word in errors.lower() for word in ("usage limit", "rate limit", "quota", "429")):
        return Problem("The limit of Codex is used up.", "limit")
    if any(word in errors.lower() for word in ("401", "unauthorized", "log in", "login")):
        return Problem("Sign in to Codex again.", "access")
    return Problem(f"Codex failed. {text}".strip())


def _clean_env(home: Path | None = None) -> dict[str, str]:
    """Our own keys and passwords stay with us."""
    secret = ("FXWRIGHT_", "ANTHROPIC_", "TYPESAFE_", "AI_GATEWAY_")
    env = {
        name: value
        for name, value in os.environ.items()
        if not name.startswith(secret) and "_API_KEY" not in name
    }
    return {**env, "CODEX_HOME": str(home)} if home else env


def _object(text: Any) -> dict[str, Any] | None:
    try:
        found = json.loads(text or "{}")
    except (TypeError, ValueError):
        return None
    return found if isinstance(found, dict) else None


def _strict(schema: Any) -> Any:
    """OpenAI wants every key required and no others allowed."""
    if isinstance(schema, list):
        return [_strict(part) for part in schema]
    if not isinstance(schema, dict):
        return schema
    out = {key: _strict(value) for key, value in schema.items() if key != "default"}
    if out.get("type") == "object" and "properties" in out:
        out |= {"required": list(out["properties"]), "additionalProperties": False}
    return out
