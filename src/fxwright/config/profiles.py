"""Ready-made risk levels for the setup."""

from __future__ import annotations

RISK_PROFILES: dict[str, dict[str, float]] = {
    "conservative": {
        "risk_per_trade_pct": 0.5,
        "max_risk_per_trade_pct": 1.0,
        "max_daily_loss_pct": 2.0,
        "max_drawdown_pct": 10.0,
    },
    "standard": {
        "risk_per_trade_pct": 1.0,
        "max_risk_per_trade_pct": 1.5,
        "max_daily_loss_pct": 3.0,
        "max_drawdown_pct": 15.0,
    },
    # The minimum lot leaves tiny accounts no finer choice than this.
    "small-account": {
        "risk_per_trade_pct": 2.0,
        "max_risk_per_trade_pct": 4.0,
        "max_daily_loss_pct": 6.0,
        "max_drawdown_pct": 25.0,
    },
}
