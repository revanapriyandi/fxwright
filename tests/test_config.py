from pathlib import Path

import pytest

from fxwright.config import load_config
from fxwright.domain import FatalError

BASE = "markets: [{symbol: EURUSD, strategies: [trend_breakout]}]\n"


@pytest.mark.parametrize(
    "extra",
    [
        "mode: live",
        "risk: {risk_per_trade_pct: 50}",
        "risk: {max_daily_loss: 3}",
        "risk: {risk_per_trade_pct: 2, max_risk_per_trade_pct: 1}",
        "risk: {day_timezone: Mars/Olympus}",
    ],
)
def test_dangerous_or_misspelled_settings_are_refused(tmp_path: Path, extra: str) -> None:
    path = tmp_path / "config.yaml"
    path.write_text(BASE + extra)
    with pytest.raises(FatalError):
        load_config(path)


@pytest.mark.parametrize("example", sorted(Path("configs").glob("*.yaml")), ids=lambda p: p.stem)
def test_shipped_examples_are_valid(example: Path) -> None:
    assert load_config(example).mode == "demo"
