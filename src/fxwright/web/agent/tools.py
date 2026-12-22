"""Everything the agent can do. The tools live in three modules, by what they touch."""

from __future__ import annotations

from fxwright.web.agent.act import ACT
from fxwright.web.agent.look import LOOK
from fxwright.web.agent.show import SHOW
from fxwright.web.agent.tool import Tool

TOOLS: dict[str, Tool] = {**LOOK, **SHOW, **ACT}
SCHEMAS = [tool.schema(name) for name, tool in TOOLS.items()]
