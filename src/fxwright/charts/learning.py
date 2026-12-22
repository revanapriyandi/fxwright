"""What the strategies did on unseen data, and what the AI relies on."""

from __future__ import annotations

from datetime import UTC, datetime
from pathlib import Path

import numpy as np

from fxwright.brain.core import StrategyModel
from fxwright.brain.forecast import Forecaster
from fxwright.charts.style import INK, MUTED, SERIES, UP, new_figure, save_figure


def learning_chart(path: Path, symbol: str, models: list[StrategyModel]) -> Path:
    """Cumulative result on unseen data, plus what the forecaster pays attention to."""
    artifact = next((m.artifact for m in models if m.artifact), None)
    forecaster = Forecaster.load(artifact) if artifact else None
    passed = [m.strategy for m in models if m.qualified]
    figure, axes = new_figure(
        [3, 1.6] if forecaster else [1],
        f"{symbol}: results on data the bot had not seen",
        f"Profit in multiples of risk (R), after costs · qualified: {', '.join(passed) or 'none'}",
    )
    curve = axes[0]
    for index, model in enumerate(models):
        if not model.oos:
            continue
        times = [datetime.fromtimestamp(t, UTC) for t, _ in model.oos]
        total = np.cumsum([r for _, r in model.oos])
        curve.plot(
            times,  # type: ignore[arg-type]
            total,
            color=SERIES[index % len(SERIES)],
            linewidth=2,
            label=f"{model.strategy} ({total[-1]:+.0f}R, {len(total)} trades)",
        )
    curve.axhline(0, color="#999999", linewidth=1)
    if curve.lines[:-1]:
        curve.legend(frameon=False, loc="upper left", fontsize=9, labelcolor=INK)
    if forecaster:
        top = sorted(forecaster.importance().items(), key=lambda item: item[1])[-8:]
        panel = axes[1]
        panel.barh(
            [k.replace("_", " ") for k, _ in top], [v * 100 for _, v in top], color=UP, height=0.6
        )
        for row, (_, value) in enumerate(top):
            panel.annotate(f" {value:.0%}", (value * 100, row), va="center", fontsize=9, color=INK)
        panel.grid(visible=False)
        panel.set_xticks([])
        panel.set_title(
            "What the AI model relies on, share of total gain",
            loc="left",
            fontsize=10,
            color=MUTED,
        )
    return save_figure(figure, path)
