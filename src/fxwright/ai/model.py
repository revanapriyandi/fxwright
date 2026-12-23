"""What the rest of the program expects from a language model.

A conversation is kept in our own words, so that another provider can take over in the middle of it.
What a provider needs back unchanged travels along in `raw` and is only shown to that provider.
"""

from __future__ import annotations

from typing import Any, Literal, NamedTuple, Protocol, TypeVar

from pydantic import BaseModel

from fxwright.domain import FatalError

T = TypeVar("T", bound=BaseModel)

# From the most to the least important. The router keeps the best AI free for the first ones.
Task = Literal["trade", "agent", "light"]


class Call(NamedTuple):
    """The model wants to use a tool."""

    id: str
    name: str
    input: dict[str, Any] | None  # None: it wrote something that is not valid JSON


class User(NamedTuple):
    text: str


class Said(NamedTuple):
    """One answer of a model."""

    texts: list[str]
    calls: list[Call]
    raw: Any = None  # in the format of the provider
    by: str = ""  # which connection said it
    refused: bool = False


class Result(NamedTuple):
    id: str
    content: str
    failed: bool


class Results(NamedTuple):
    """What the tools answered."""

    items: list[Result]


Turn = User | Said | Results


class Window(NamedTuple):
    """A limit that fills up and starts again."""

    minutes: int  # its length: 300 for five hours, 10080 for a week
    used: float  # percent
    resets: float = 0  # when it starts again; 0: nobody tells


class Quota(NamedTuple):
    plan: str = ""
    windows: tuple[Window, ...] = ()
    left: float | None = None  # money or credits
    currency: str = ""
    is_used_up: bool = False
    back: float = 0  # when it can answer again; 0: nobody tells


def until_back(windows: tuple[Window, ...]) -> float:
    """When every full window has started again."""
    return max((w.resets for w in windows if w.used >= 100), default=0)


class Problem(FatalError):
    """The AI did not answer. `kind` tells the router how long to leave it alone."""

    def __init__(
        self,
        text: str,
        kind: Literal["limit", "access", "down", "request"] = "down",
        wait: float | None = None,
    ) -> None:
        super().__init__(text)
        self.kind, self.wait = kind, wait  # seconds, when the provider said so


class Model(Protocol):
    def turn(self, system: str, tools: list[dict[str, Any]], history: list[Turn]) -> Said:
        """One step of a conversation. Tools have the keys name, description and input_schema."""

    def fill(self, system: str, text: str, shape: type[T]) -> T | None:
        """An answer in a fixed shape. None when the model declines."""

    def check(self) -> str:
        """Try the access without paying for an answer."""
