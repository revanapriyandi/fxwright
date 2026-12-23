"""Every provider that speaks the chat format of OpenAI, which is nearly all of them."""

from __future__ import annotations

import json
import time
import urllib.error
from collections.abc import Callable
from typing import Any, TypeVar

from pydantic import BaseModel, ValidationError

from fxwright.ai.model import Call, Problem, Results, Said, Turn, User
from fxwright.data.web import fetch_json, post_json

T = TypeVar("T", bound=BaseModel)
# A limit is not worth waiting for: the router asks somebody else.
_BUSY, _TRIES, _FIRST_PAUSE = frozenset({500, 502, 503, 529}), 3, 1.0
# Some providers need their notes back to go on after a tool call.
_KEPT = ("content", "tool_calls", "reasoning", "reasoning_content", "reasoning_details")


class OpenModel:
    def __init__(
        self,
        id: str,
        name: str,
        url: str,
        key: str,
        model: str,
        timeout: float,
        send: Callable[[str, Any, str, float], Any] = post_json,
        extra: dict[str, Any] | None = None,
    ) -> None:
        self._extra = extra or {}  # sent along with every question
        self._id, self._name, self._url, self._key = id, name, url.rstrip("/"), key
        self._model, self._timeout, self._send = model, timeout, send

    def turn(self, system: str, tools: list[dict[str, Any]], history: list[Turn]) -> Said:
        shown = [
            {
                "type": "function",
                "function": {
                    "name": tool["name"],
                    "description": tool["description"],
                    "parameters": _portable(tool["input_schema"]),
                },
            }
            for tool in tools
        ]
        told: list[Any] = [{"role": "system", "content": system}]
        for turn in history:
            told += self._native(turn)
        choice = self._ask({"messages": told, "tools": shown})
        raw = choice["message"]
        message = {"role": "assistant", **{k: raw[k] for k in _KEPT if raw.get(k)}}
        message.setdefault("content", "")
        calls = [
            Call(c["id"], c["function"]["name"], _object(c["function"].get("arguments")))
            for c in raw.get("tool_calls") or []
        ]
        text = raw.get("content") or ""
        return Said([text] if text.strip() else [], calls, message, self._id, _is_refused(choice))

    def _native(self, turn: Turn) -> list[dict[str, Any]]:
        if isinstance(turn, User):
            return [{"role": "user", "content": turn.text}]
        if isinstance(turn, Results):
            return [
                {
                    "role": "tool",
                    "tool_call_id": one.id,
                    "content": f"Error: {one.content}" if one.failed else one.content,
                }
                for one in turn.items
            ]
        if turn.by == self._id:
            return [turn.raw]
        said: dict[str, Any] = {"role": "assistant", "content": "\n\n".join(turn.texts)}
        if turn.calls:
            said["tool_calls"] = [
                {
                    "id": one.id,
                    "type": "function",
                    "function": {"name": one.name, "arguments": json.dumps(one.input or {})},
                }
                for one in turn.calls
            ]
        return [said]

    def fill(self, system: str, text: str, shape: type[T]) -> T | None:
        """Not every provider can enforce a schema, so it is asked for and then checked."""
        schema = json.dumps(shape.model_json_schema())
        rule = f"{system}\n\nAnswer with one JSON object that fits this schema, and nothing else:\n"
        told = [
            {"role": "system", "content": rule + schema},
            {"role": "user", "content": text},
        ]
        choice = self._ask({"messages": told, "response_format": {"type": "json_object"}})
        if _is_refused(choice):
            return None
        content = choice["message"].get("content") or ""
        start, end = content.find("{"), content.rfind("}")
        try:
            return shape.model_validate_json(content[start : end + 1])
        except ValidationError as exc:
            raise Problem(f"{self._name} gave an answer that cannot be used.") from exc

    def check(self) -> str:
        known = {row["id"] for row in list_models(self._name, self._url, self._key)}
        # Gemini lists its models with a folder in front.
        if self._model not in known and f"models/{self._model}" not in known:
            raise Problem(f"{self._name} does not offer the model {self._model}.", "request")
        return f"{self._model} is ready"

    def _ask(self, body: dict[str, Any]) -> Any:
        pause = _FIRST_PAUSE
        for left in reversed(range(_TRIES)):
            try:
                answer = self._send(
                    f"{self._url}/chat/completions",
                    {"model": self._model, **self._extra, **body},
                    self._key,
                    self._timeout,
                )
                return answer["choices"][0]
            except urllib.error.HTTPError as exc:
                if exc.code not in _BUSY or not left:
                    raise explain(self._name, exc) from exc
            except (OSError, ValueError, KeyError, IndexError, TypeError) as exc:
                raise Problem(f"{self._name} did not answer ({type(exc).__name__}).") from exc
            time.sleep(pause)
            pause *= 2
        raise AssertionError  # the last try returns or raises


def list_models(name: str, url: str, key: str) -> list[dict[str, Any]]:
    try:
        rows = fetch_json(f"{url.rstrip('/')}/models", key, 20)["data"]
        return [row for row in rows if isinstance(row, dict) and isinstance(row.get("id"), str)]
    except urllib.error.HTTPError as exc:
        raise explain(name, exc) from exc
    except (OSError, ValueError, KeyError, TypeError) as exc:
        raise Problem(f"{name} did not answer ({type(exc).__name__}).") from exc


def explain(name: str, error: urllib.error.HTTPError) -> Problem:
    inner: Any = None
    try:
        body = json.loads(error.read(20_000))
        inner = (body[0] if isinstance(body, list) else body)["error"]
        text = str(inner["message"] if isinstance(inner, dict) else inner)
    except (OSError, ValueError, KeyError, IndexError, TypeError):
        text = ""
    if error.code in (402, 429) or "quota" in text.lower():
        return Problem(f"The limit of {name} is used up.", "limit", _wait(error, inner))
    if error.code in (401, 403):
        return Problem(f"{name} refused the key.", "access")
    kind: Any = "request" if error.code in (400, 404, 422) else "down"
    shown = f"{name} refused the request (HTTP {error.code}). {text[:300]}".strip()
    return Problem(shown, kind)


def _wait(error: urllib.error.HTTPError, told: Any) -> float | None:
    """How long the limit lasts, as far as the answer tells."""
    told = told if isinstance(told, dict) else {}
    for value, start in (
        (told.get("resets_in_seconds"), 0.0),
        (told.get("resets_at"), time.time()),
        (error.headers["Retry-After"] if error.headers else None, 0.0),
    ):
        try:
            return max(float(value or "") - start, 0.0)
        except (TypeError, ValueError):
            continue
    return None


def _is_refused(choice: Any) -> bool:
    return choice.get("finish_reason") == "content_filter" or bool(choice["message"].get("refusal"))


def _object(text: Any) -> dict[str, Any] | None:
    try:
        found = json.loads(text or "{}") if isinstance(text, str | None) else text
    except (TypeError, ValueError):
        return None
    return found if isinstance(found, dict) else None


def _portable(schema: Any) -> Any:
    """The part of JSON Schema that all providers accept."""
    if isinstance(schema, list):
        return [_portable(part) for part in schema]
    if not isinstance(schema, dict):
        return schema
    is_text = schema.get("type") == "string"
    return {
        key: {name: _portable(part) for name, part in value.items()}
        if key == "properties"
        else _portable(value)
        for key, value in schema.items()
        if key != "additionalProperties" and (key != "enum" or is_text)
    }
