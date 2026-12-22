# Contributing

```shell
python -m venv .venv
.venv/Scripts/activate        # Linux: source .venv/bin/activate
pip install -e ".[dev]"
ruff format . && ruff check . && mypy && pytest
```

No broker is needed: the tests use a simulated one. `scripts/check.sh` runs all of this and the
checks of the [web interface](frontend/README.md) in one go. It needs [uv](https://docs.astral.sh/uv/)
and Node.js 22 or newer.

## Automatic checks

Cloudflare Workers Builds runs `scripts/check.sh` on Linux for every push and shows the result
beside the commit. In a fork of your own, connect the repository under *Workers & Pages > Create >
Import a repository* with these settings:

| Setting | Value |
|---|---|
| Build command | `bash scripts/check.sh` |
| Deploy command | `npx wrangler deploy` |
| Preview command | `echo checked` |
| Build variable | `SKIP_DEPENDENCY_INSTALL` = `1` |

The tests on Windows run by hand: *Actions > Windows > Run workflow*.

## Ground rules

1. **Money paths need a failing test first.** That covers `risk.py`, `execution.py` and `brokers/`.
2. **Nothing may bypass `risk.py`.** Strategies propose, advisors shrink, only risk decides volume.
3. **No peeking.** A strategy sees closed bars only. New data sources need the time each value
   became public, applied in training and in live trading alike.
4. **Never resend an order whose outcome is unknown.** Reconcile it.
5. **Do not lower the evidence gate to make a strategy pass.** Show unseen-data results instead,
   and say how many variants you tried.

## Add a strategy

One class, in your own module listed under `plugins:` or in `brain/strategies.py`:

```python
from fxwright.brain.strategies import Setup, Strategy, strategy


@strategy
class MyIdea(Strategy):
    name = "my_idea"
    regimes = frozenset({"trend"})
    max_hold_bars = 24
    grid = {
        "lookback": (20, 40)
    }  # keep it small: every combination is another chance to fool yourself

    def setup(self, bars):
        ...
        return Setup(side=1, stop_distance=..., target_distance=...)  # or None
```

Then run `fxwright learn`. It passes or it does not.

## Add a broker

Implement the `Broker` protocol in `brokers/base.py` and register it with `@register_broker("name")`.
The two parts that deserve the most care: UTC conversion, and returning `UNKNOWN` whenever an order
might have arrived.
