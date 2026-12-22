"""Claude, through Anthropic's own package."""

from __future__ import annotations

from typing import Any, TypeVar

from pydantic import BaseModel

from fxwright.ai.model import Call, Problem, Results, Said, Turn, User

T = TypeVar("T", bound=BaseModel)
_MOST_TOKENS = 8000


class ClaudeModel:
    def __init__(self, id: str, model: str, client: Any) -> None:
        self._id, self._model, self._client = id, model, client

    def turn(self, system: str, tools: list[dict[str, Any]], history: list[Turn]) -> Said:
        answer = _try(
            lambda: self._client.messages.create(
                model=self._model,
                max_tokens=_MOST_TOKENS,
                system=[{"type": "text", "text": system, "cache_control": {"type": "ephemeral"}}],
                tools=tools,
                messages=[self._native(turn) for turn in history],
            )
        )
        blocks = answer.content
        return Said(
            texts=[b.text for b in blocks if b.type == "text" and b.text.strip()],
            calls=[
                Call(b.id, b.name, b.input if isinstance(b.input, dict) else None)
                for b in blocks
                if b.type == "tool_use" and answer.stop_reason == "tool_use"
            ],
            raw=blocks,
            by=self._id,
            refused=answer.stop_reason == "refusal",
        )

    def _native(self, turn: Turn) -> dict[str, Any]:
        if isinstance(turn, User):
            return {"role": "user", "content": turn.text}
        if isinstance(turn, Results):
            blocks = [
                {
                    "type": "tool_result",
                    "tool_use_id": one.id,
                    "content": one.content,
                    "is_error": one.failed,
                }
                for one in turn.items
            ]
            return {"role": "user", "content": blocks}
        if turn.by == self._id:
            return {"role": "assistant", "content": turn.raw}
        said: list[dict[str, Any]] = [{"type": "text", "text": text} for text in turn.texts]
        used = [
            {"type": "tool_use", "id": c.id, "name": c.name, "input": c.input or {}}
            for c in turn.calls
        ]
        return {"role": "assistant", "content": said + used or [{"type": "text", "text": "…"}]}

    def fill(self, system: str, text: str, shape: type[T]) -> T | None:
        answer = _try(
            lambda: self._client.messages.parse(
                model=self._model,
                max_tokens=_MOST_TOKENS,
                system=system,
                messages=[{"role": "user", "content": text}],
                output_format=shape,
                output_config={"effort": "low"},
            )
        )
        found: T | None = answer.parsed_output
        return None if answer.stop_reason == "refusal" else found

    def check(self) -> str:
        _try(lambda: self._client.models.retrieve(self._model))
        return f"{self._model} is ready"


def _try(ask: Any) -> Any:
    try:
        return ask()
    except Problem:
        raise
    except Exception as exc:  # network, access, quota or an unknown model
        status = getattr(exc, "status_code", None)
        text = f"Claude did not answer ({type(exc).__name__})."
        if status == 429 or "credit balance" in str(exc).lower():
            raise Problem("The limit of Claude is used up.", "limit", _wait(exc)) from exc
        if status in (401, 403):
            raise Problem("Claude refused the key.", "access") from exc
        raise Problem(text, "request" if status in (400, 404, 422) else "down") from exc


def _wait(exc: Exception) -> float | None:
    headers = getattr(getattr(exc, "response", None), "headers", None) or {}
    try:
        return float(headers["retry-after"])
    except (KeyError, TypeError, ValueError):
        return None
