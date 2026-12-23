"""An AI that is a program on this computer: Codex and Claude Code.

Both are coding agents, so everything they could do here is switched off. They only read a text and
answer in a fixed shape. Tools are offered in that shape and run by us.
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
import threading
import uuid
from abc import ABC, abstractmethod
from collections.abc import Callable
from typing import Any, TypeVar

from pydantic import BaseModel, ValidationError

from fxwright.ai.model import Call, Problem, Results, Said, Turn, User

T = TypeVar("T", bound=BaseModel)
NO_WINDOW = 0x08000000 if sys.platform == "win32" else 0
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


def converse(
    command: list[str],
    messages: list[dict[str, Any]],
    is_answer: Callable[[dict[str, Any]], bool],
    env: dict[str, str],
    timeout: float,
) -> dict[str, Any] | None:
    """Talk to a program in lines of JSON until the answer is there. None when it never comes."""
    with subprocess.Popen(  # noqa: S603 - fixed arguments
        command,
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.DEVNULL,
        env=env or None,
        creationflags=NO_WINDOW,
    ) as process:
        assert process.stdin is not None  # noqa: S101 - asked for above
        assert process.stdout is not None  # noqa: S101
        limit = threading.Timer(timeout, process.kill)
        limit.start()
        try:
            process.stdin.write(b"".join(json.dumps(one).encode() + b"\n" for one in messages))
            process.stdin.flush()
            for line in process.stdout:
                found = as_object(line)
                if found and is_answer(found):
                    return found
        except OSError:
            return None  # it has ended already
        finally:
            limit.cancel()
            process.kill()
    return None


class ProgramModel(ABC):
    _name: str

    def __init__(self, id: str, model: str, timeout: float, run: Any) -> None:
        self._id, self._model, self._timeout, self._run = id, model, timeout, run

    @abstractmethod
    def _ask(self, system: str, text: str, shape: dict[str, Any]) -> dict[str, Any] | None:
        """One answer in this shape. None when the model declines."""

    def turn(self, system: str, tools: list[dict[str, Any]], history: list[Turn]) -> Said:
        state = {"tools": tools, "conversation": [_plain(turn) for turn in history]}
        told = json.dumps(state, ensure_ascii=False)
        found = self._ask(f"{system}\n\n{_TOOL_RULE}", told, _ANSWER)
        if found is None:
            return Said([], [], by=self._id, refused=True)
        calls = [
            Call(uuid.uuid4().hex[:8], str(one["name"]), as_object(one["input"]))
            for one in found.get("calls", [])
        ]
        text = str(found.get("text", ""))
        return Said([text] if text.strip() else [], calls, None, self._id)

    def fill(self, system: str, text: str, shape: type[T]) -> T | None:
        found = self._ask(system, text, _strict(shape.model_json_schema()))
        if found is None:
            return None
        try:
            return shape.model_validate(found)
        except ValidationError as exc:
            raise Problem(f"{self._name} gave an answer that cannot be used.") from exc


def _plain(turn: Turn) -> dict[str, Any]:
    if isinstance(turn, User):
        return {"role": "user", "content": turn.text}
    if isinstance(turn, Results):
        return {"role": "tool", "results": [one._asdict() for one in turn.items]}
    calls = [one._asdict() for one in turn.calls]
    return {"role": "assistant", "content": "\n\n".join(turn.texts), "calls": calls}


def clean_env(**extra: str) -> dict[str, str]:
    """Our own keys and passwords stay with us."""
    secret = ("FXWRIGHT_", "ANTHROPIC_", "TYPESAFE_", "AI_GATEWAY_")
    env = {
        name: value
        for name, value in os.environ.items()
        if not name.startswith(secret) and "_API_KEY" not in name
    }
    return {**env, **extra}


def as_object(text: Any) -> dict[str, Any] | None:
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
