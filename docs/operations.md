# Running it

## First time

```shell
git clone https://github.com/revanapriyandi/fxwright && cd fxwright
pip install -e ".[mt5]"
fxwright web       # finds MetaTrader 5 and sets everything up, or use `fxwright init`
fxwright doctor    # checks account, server clock, and whether the account can afford a trade
fxwright run
```

In MetaTrader 5, enable *Tools > Options > Expert Advisors > Allow algorithmic trading*, and raise
*Charts > Max bars in chart* so several years of history are available.

`doctor` must be clean before `run`. The usual problems:

| Message | Fix |
|---|---|
| last quote is +N h from the local clock | adjust `broker.server_offset_hours` by N |
| minimum lot risks N% of equity | shorter timeframe, a cheaper symbol, a cent account, or more capital |
| account is REAL, mode is demo | log in to the demo account, or change `mode` deliberately |

## Around the clock

- **Windows or a Windows VPS:** run `deploy/windows/install-task.ps1`, and enable automatic logon.
- **Linux:** `deploy/linux/fxwright.service` runs Windows Python under Wine.

The forex market closes from Friday to Sunday evening (New York). The bot stays up and keeps
learning, but does not trade.

What it handles alone: lost connections (retries with growing pauses), crashes (restart, then
reconcile), hangs (the watchdog exits so the supervisor restarts it), stale prices (no trade),
daily retraining, and suspending a strategy whose live results turn bad.

What needs you: a drawdown halt, a changed password, and an expired account.

## Keeping an eye on it

- `fxwright web`: the trading terminal, on http://127.0.0.1:8787
- `fxwright status`: the same in the terminal, including why it is *not* trading
- Telegram, when configured: trades with a chart, a daily summary, and trouble

`fxwright halt` closes the bot's positions and stops it. `fxwright resume` starts it again.

## From demo to live

1. Let it run on demo for weeks, not days.
2. With the AI in the lead, look at its record under *Experience*: at least 50 trades, and a mean
   above zero. With fixed rules, `fxwright status` must show qualified strategies, because unproven
   ones never trade.
3. Compare demo results with the learning chart. If demo is clearly worse, raise the values under
   `costs` to what you actually pay and learn again.
4. Use a separate folder for the live bot, set `mode: live` and `accept_live_risk: true`, and start
   with money you can lose entirely. In a new folder the AI starts without a record, so it only
   writes down its views until they [prove themselves](ai.md#is-it-worth-it). That can take months.

## Longer history

The archive starts with whatever the broker provides and grows from there. To add older data:

```shell
fxwright import EURUSD H1 eurusd.csv    # header: time,open,high,low,close,spread (UTC)
```

## Tools

| Panel | Answers |
|---|---|
| Ideas | What was tested, why it should work, and what became of it. The AI can propose the next one |
| What luck can do | How often a series of trades reaches your loss limit, by luck alone |
| Other rules | What the decisions of the AI would have made with other pauses, and what every proposal became |
| Replay | The bot on old prices. Looks better than reality |
| Costs | Spread, slippage, commission and nights, as a part of the risk, for each market |
| Hours | When a market moves, and when the spread eats the move, in your own time |
| Currencies | Which currencies rise and fall, and which of your markets are the same bet |
| AI limits | What each AI has left, who answers now, and who steps in |
| Position size, Check, Test order | By the same code as real orders |
| Export | Trades, decisions and guesses as CSV |
| Add prices | Older bars from a file |
