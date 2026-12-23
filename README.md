<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/logo-dark.svg">
    <img alt="FXWright" src="docs/images/logo-light.svg" height="64">
  </picture>
</p>

<p align="center">
  <b>Open-source AI trading for MetaTrader 5 that shows its evidence and limits its losses in code.</b>
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: Apache 2.0" src="https://img.shields.io/badge/license-Apache--2.0-1f5be0"></a>
  <img alt="Python 3.11 or newer" src="https://img.shields.io/badge/python-3.11%2B-1f5be0">
  <img alt="Status: alpha" src="https://img.shields.io/badge/status-alpha-8d5a00">
</p>

<p align="center">
  <a href="#why-it-exists">Why</a> ·
  <a href="#try-it-in-five-minutes">Try it</a> ·
  <a href="#how-it-decides">How it decides</a> ·
  <a href="#does-it-make-money">Does it make money?</a> ·
  <a href="README.id.md">Bahasa Indonesia</a>
</p>

![The trading terminal: chart with the AI's trades, its chance of a buy and a sell, signals and position size](docs/images/terminal.jpg)

<sub>Practice account with generated prices. The result says nothing about real markets.</sub>

> [!WARNING]
> **You can lose all the money you trade with.** Between 74% and 89% of retail CFD accounts lose
> money, according to [ESMA](https://esma.europa.eu/press-news/esma-news/esma-agrees-prohibit-binary-options-and-restrict-CFDS-protect-retail-investors).
> This is software, not financial advice. Use a demo account.

## Why it exists

It began with a day spent watching a forex bot that did nothing, and could not say why. The bots we
found had the same few problems:

| The problem | What FXWright does |
|---|---|
| **Rule-based robots cannot think.** They follow a pattern into a rate decision, because nobody told them about it. | A language model weighs the chart, the news, the calendar and its own record at every closed bar. |
| **AI bots guess.** A model that only reads prices sounds sure and is right about as often as a coin. | It gets evidence: a model trained on *your* broker's prices, and strategies tested on data they never saw. |
| **Sold on a beautiful backtest.** Nobody says how many versions were tried before. | Tests count costs and correct for luck. A strategy that fails is shown as failed. |
| **One bad day empties the account.** | Position size, stop loss, daily loss and drawdown are plain code. The AI cannot lift them. |
| **A black box.** It trades, or it does not, and you never learn why. | Every decision is kept with its reason and figures, also the decision to wait. |
| **Hard to set up, and tied to one AI company.** | A setup in the browser finds MetaTrader 5 by itself. Eleven kinds of AI access, with automatic failover. |

## Try it in five minutes

**Without an account**, on generated prices. Needs Python 3.11+ on Windows or Linux:

```shell
git clone https://github.com/revanapriyandi/fxwright && cd fxwright
pip install -e .
fxwright web
```

Your browser opens the setup. Choose *Practise with generated prices*.

**With MetaTrader 5** on Windows and a **demo** account:

```shell
pip install -e ".[mt5]"
fxwright web
```

The setup finds the terminal, asks what only you know (your goal, what you can bear to lose, your
hours), and proposes markets, strategies and rules. For running around the clock, see
[Running it](docs/operations.md).

## How it decides

```mermaid
flowchart LR
  P[Your broker's prices] --> M[Trained model]
  P --> S[Tested strategies]
  P --> C[Chart and indicators]
  N[News, calendar] --> Q{{Researcher}}
  Q --> AI
  L[Its record and lessons] --> AI
  R[Your rules, and what you say] --> AI
  M --> AI{{Decision maker<br/>buy, sell, wait or close}}
  S --> AI
  C --> AI
  AI --> O{{Your own agents<br/>may shrink or cancel}}
  O --> K[Risk guard in code] --> X[Executor in code] --> B[MetaTrader 5]
  B --> L
```

A **team of agents** runs around the clock and sends its own orders. You watch it at work in a 3D
meeting room, speak up at the table, and add agents of your own: [the team](docs/agents.md).

- **Waiting is the normal answer.** A trade needs independent evidence that agrees.
- **It answers fast.** A named price, a jump, news that matters or your own trade calls the team at
  once. In our test an answer took 7 to 9 seconds.
- **News is a plan, not a blackout.** But a release alone never opens a trade.
- **It retrains its own model** every week. A new one has to beat the old one first.
- **It knows what you do by hand.** Your own positions use up its limits, and it looks again at once.
- **It steps back.** An AI that clearly loses stops trading by itself until its views are good again.
- **It survives trouble.** Orders are never sent twice, stops live at the broker, and it reconnects
  and reconciles by itself.

More: [the team](docs/agents.md) · [what the design rests on](docs/research.md) · [the AI](docs/ai.md) · [strategies and testing](docs/brain.md) ·
[architecture](docs/architecture.md)

## What you get

- A **trading terminal in the browser**: live prices, 39 indicators, drawings, orders by hand,
  alerts, news and articles, panels you can drag, in English and Indonesian, on a phone too.
- An **AI you can talk to** on every page. It opens charts, explains figures and works on a mission.
- **Your choice of AI**: Codex (your ChatGPT plan), Claude, OpenRouter, OpenAI, Gemini, DeepSeek,
  Grok, Mistral, Groq, Ollama on your own computer, or your own server. When one reaches its limit,
  the next takes over.
- **Your data stays with you.** Everything runs on your computer. Only the AI you choose receives
  questions, never your passwords.

## Does it make money?

**We have no evidence that it does, and nobody has shown that a language model beats the market
reliably.** On real prices from two sources, none of the built-in strategies has passed our own test
so far. The papers and our figures are in [docs/ai.md](docs/ai.md#is-it-any-good-at-trading).

That is the point of the project: to find out in the open, with limited losses, instead of promising.
If you run it in a demo account, your results, good or bad, are welcome in an issue.

## Good to know

| | |
|---|---|
| **For** | People who want to study, test or build AI trading, and who read before they risk money |
| **Not for** | Anybody looking for a money machine |
| **Status** | Alpha. The MetaTrader 5 part has opened, changed and closed trades in one demo account with one broker. It has not run for weeks yet. Every push is tested on Linux |
| **Rules** | Check them where you live. Indonesia, for example, requires brokers to accept only robots of approved advisors ([details](README.id.md#aturan-di-indonesia)) |

## Build on it

```
src/fxwright/
  ai/           language models of many providers behind one interface
  brain/        the mind, strategies, forecaster, learning, statistics, advisors
  brokers/      contract, MetaTrader 5, simulator
  data/         price archive, global context, news, articles
  engine.py     one trading step, identical in backtest and live
  risk.py       position size and account limits
  service/      the 24/7 loop, background learning, pictures
  web/          local API, setup planner, conversation, the built interface
frontend/       source of the interface: React, TypeScript, shadcn/ui, Motion
```

A strategy is one class, a broker is one file. [CONTRIBUTING.md](CONTRIBUTING.md) shows both, and
good first steps are a new strategy, a broker adapter or another language.

<details>
<summary>All commands</summary>

| Command | Purpose |
|---|---|
| `web` | Set up, watch and control everything in the browser |
| `init` | The same setup as questions in the terminal |
| `doctor` | Check the account, server clock and trade affordability |
| `run` | Trade and learn until stopped |
| `status` | Health, positions, strategies, and why it did or did not trade |
| `halt` / `resume` | Kill switch: close everything and stop / start again |
| `learn` | Test all strategies now and print the evidence |
| `ai` | Sign in to an AI provider, or check the chosen model |
| `backtest` | Replay history through the full engine |
| `import` | Add older price data from a CSV |

</details>

## License

[Apache-2.0](LICENSE). Data sources have their own terms: your broker, FRED, Forex Factory and the
RSS publishers. Names and logos of AI providers belong to their owners, who are not connected with
this project.
