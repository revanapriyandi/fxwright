"""One look for every picture."""

from __future__ import annotations

from collections.abc import Sequence
from pathlib import Path

from matplotlib.axes import Axes
from matplotlib.backends.backend_agg import FigureCanvasAgg
from matplotlib.figure import Figure

from fxwright.files import swap

# Colour-blind-safe categorical order; a strategy keeps its colour in every chart.
SERIES = ("#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647")


UP, DOWN, INK, MUTED, GRID = "#257de0", "#dc3c3d", "#191919", "#666666", "#ebebeb"


def new_figure(heights: Sequence[float], title: str, subtitle: str) -> tuple[Figure, list[Axes]]:
    figure = Figure(figsize=(11, 6.6), dpi=110, facecolor="white", layout="constrained")
    FigureCanvasAgg(figure)
    axes = figure.subplots(len(heights), 1, height_ratios=heights, squeeze=False)[:, 0]
    axes[0].set_title(f"{title}\n", loc="left", fontsize=13, color=INK, fontweight="bold")
    axes[0].text(0, 1.02, subtitle, transform=axes[0].transAxes, fontsize=9.5, color=MUTED)
    for axis in axes:
        axis.spines[["top", "right", "left"]].set_visible(False)
        axis.spines["bottom"].set_color("#cccccc")
        axis.grid(axis="y", color=GRID, linewidth=0.8)
        axis.set_axisbelow(True)
        axis.tick_params(colors=MUTED, labelsize=9, length=0)
    return figure, list(axes)


def save_figure(figure: Figure, path: Path) -> Path:
    """Write then rename, so a viewer never sees half a picture."""
    path.parent.mkdir(parents=True, exist_ok=True)
    partial = path.with_suffix(".tmp")
    figure.savefig(partial, format="png")
    swap(partial, path)
    return path
