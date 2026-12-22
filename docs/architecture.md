# Architecture

```mermaid
flowchart LR
  subgraph Data
    H[(Price archive)] ; C[Global context] ; N[Calendar and headlines]
  end
  subgraph Evidence
    L[Learning<br/>separate process] --> G{Evidence gate} --> M[(Models)]
    S[Strategies and forecast]
    J2[Record and lessons]
  end
  H --> L ; C --> L
  M --> S
  S --> B1[Briefing] ; N --> B1 ; J2 --> B1
  B1 --> AI[Mind<br/>language model] --> A[Filters and advisors]
  A --> R[Risk] --> X[Execution] --> B[Broker adapter]
  B -- bars, account, positions --> S
  B --> H
  X <--> J[(Journal)] --> J2
```

| Module | Responsibility | Knows nothing about |
|---|---|---|
| `domain.py` | Shared types | everything else |
| `brokers/` | Talk to MT5, or simulate a broker | strategies, risk |
| `data/` | Price archive, FRED context, calendar, headlines | trading |
| `brain/` | Learn, prove, brief the mind, decide, advise | order volume, the broker |
| `intent.py` | What the AI wants, turned into a trade that makes sense, and how far it may go | the web, the provider |
| `risk.py` | Position size and account limits | why a trade was proposed |
| `execution.py` | Send once, reconcile | strategies |
| `ai/` | Language models of many providers behind one interface | trading, the web |
| `web/` | The interface: live prices, orders by hand, alerts, the agent | how the bot decides |
| `engine.py` | One trading step | whether it is a backtest or live |
| `service.py` | Run forever: reconnect, learn, watch, draw | trading rules |

## Decisions worth knowing

**One engine for backtest and live.** `engine.py` runs unchanged on `SimBroker` and `MT5Broker`, and
learning calls the same `propose()` as live trading. A difference between the two is a bug.

**Orders are sent at most once.** The intent is on disk before the order leaves, under a tag derived
from symbol, strategy and bar. If the reply is lost the order becomes `unknown`, nothing new opens,
and the bot asks the broker what happened. It never resends blindly.

**The broker is right.** Each step matches the journal with the broker's positions. Unknown
positions carrying the bot's magic number are adopted; one without a stop loss is closed.

**Protection lives at the broker.** Every order carries SL and TP, so a crash or power cut leaves
positions protected.

**Trades by hand are not the bot's.** Orders from the interface carry the next magic number, so the
bot never adopts, changes or closes them.

**The interface has its own connection.** Prices stream to the browser from a second connection to
the terminal, so a busy screen cannot delay the bot.

**One path for every trade of the program.** Whether the AI decides at a bar, during a conversation,
or a strategy decides: the order goes through `execution.blocks()`, `size_position()` and the same
journal. The limits are asked again inside the database transaction that claims the order, so two
processes can never pass a limit together.

**The AI is limited by code.** What it may do is decided in `intent.py`, `risk.py` and
`web/agent/act.py`, not in its prompt.

**The mind never blocks trading.** It thinks in a thread; the engine picks up the answer in a later
step, with a fresh price.

**Guards cannot be switched off, only tuned** within the bounds in `config.py`.

**Learning runs in its own process.** A slow or crashed training run cannot delay trading.

**SQLite and plain files.** One bot, one machine: a server would add failure modes, not value.

## Known limits

- One position per symbol, market orders only.
- On a *netting* account, manual trades on the same symbol merge with the bot's. Use a hedging
  account, or one the bot has to itself.
- Decisions of the AI and news are not backtested: a language model may remember what happened.
  Every test on the past shows the strategies alone.
- FRED revises some series. The archive holds today's version, not the one first published.
