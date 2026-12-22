"""What a tool of the agent is, and the shapes they share."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from typing import TYPE_CHECKING, Any, Literal

from fxwright.domain import CHART_TIMEFRAMES
from fxwright.indicators import INDICATORS

if TYPE_CHECKING:
    from fxwright.web.app import App

Kind = Literal["look", "show", "act"]
Run = Callable[["App", dict[str, Any]], Any]

TEXT = {"type": "string"}
NUMBER = {"type": "number"}
SYMBOL = {"type": "string", "description": "Exact name of the market at the broker, e.g. EURUSD"}
FRAME = {"type": "string", "enum": list(CHART_TIMEFRAMES)}
STUDIES = {"type": "array", "items": {"type": "string", "enum": list(INDICATORS)}}
REASON = {"type": "string", "description": "Why, in one sentence for the owner"}
TICKET = {"type": "integer"}
LINK = {"type": "string", "description": "The link of a headline or article from a list you read"}


@dataclass(frozen=True, slots=True)
class Tool:
    """`look` only reads, `show` changes what is on the screen, `act` touches the account, the bot
    or the settings. An action waits for the owner's click, unless the owner allowed otherwise.
    Some actions always wait."""

    kind: Kind
    description: str
    properties: dict[str, Any]
    run: Run
    optional: tuple[str, ...] = ()
    always_ask: bool = False

    def schema(self, name: str) -> dict[str, Any]:
        needed = [key for key in self.properties if key not in self.optional]
        shape = {
            "type": "object",
            "properties": self.properties,
            "required": needed,
            "additionalProperties": False,
        }
        return {"name": name, "description": self.description, "input_schema": shape}
