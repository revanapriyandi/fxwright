"""Access to Claude: an API key for Anthropic's API, or else Claude Code on this computer."""

from __future__ import annotations

from typing import Any

from fxwright.domain import FatalError


def client(key: str, timeout: float = 180) -> Any:
    """Ready to use, or an error that tells the owner what is missing."""
    try:
        import anthropic
    except ImportError as exc:
        raise FatalError("One more package is needed to ask Claude.") from exc
    return anthropic.Anthropic(api_key=key, timeout=timeout)


def models(key: str) -> list[dict[str, Any]]:
    """What the account may use, newest first."""
    try:
        found = client(key, 20).models.list(limit=100)
        return [{"id": one.id, "name": one.display_name} for one in found.data]
    except FatalError:
        raise
    except Exception as exc:  # network or access
        raise FatalError(f"Claude did not answer ({type(exc).__name__}).") from exc
