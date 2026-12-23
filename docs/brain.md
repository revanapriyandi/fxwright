# The brain

The brain answers one question for every closed bar: *is there a trade here worth its cost, and can
that be proven?* Usually the answer is no.

With an AI in the lead, [the mind](ai.md) takes the decision and everything on this page is its
evidence. The path below is how the strategies decide when no AI is connected or you choose fixed
rules, and how every test on the past works.

## The path of a decision

| Step | Question | Outcome when it fails |
|---|---|---|
| 1. Evidence | Has this strategy earned money on data it had not seen? | only written down, in demo too |
| 2. Pattern | Does the strategy see its setup? | no trade |
| 3. Regime | Trend, range or chaos: does it suit the strategy? | no trade |
| 4. Cost | Is the spread below 15% of the stop distance? | no trade |
| 5. Meta filter | Do past trades in similar conditions beat break-even? | no trade |
| 6. Agreement | Do strategies point the same way? | no trade |
| 7. Advisors | News due? VIX extreme? Objection of an AI? | cancelled or half size |
| 8. Risk | What volume keeps the loss within limits? | no trade |

A strategy without evidence does not trade, not even in a demo account. What it would have done is
written down at every bar and judged by the prices that follow, so it gathers a record for free.
`fxwright decisions` shows these records.

No step can enlarge a trade. Every decision and its reasons are stored; `fxwright status` shows them.

## Who does what

- **Rules propose.** `trend_breakout`, `session_breakout` and `mean_reversion` are simple and
  explainable.
- **The AI forecaster also proposes.** `ai_forecast` is gradient boosting (LightGBM) trained on
  years of bars. It estimates the chance that a trade reaches its target before its stop. It gets no
  privileges: same gate, same costs, same limits.
- **The meta filter vetoes** rule-based trades taken in conditions that lost before.
- **Advisors know what prices do not:** scheduled news, the VIX and, optionally, [Jev and a language model](ai.md) reading
  headlines. They can only cancel or shrink.
- **Risk decides** size, alone.

## What the AI learns from

One model learns from fourteen currency pairs and from every market you trade, on the same bar length.
`brain.learning.learn_from` holds the list; those markets are only read, never traded. The model is the
average of five that differ by chance alone. With an empty list, or a broker that offers none of them,
it learns from your one market as before.

| Group | Inputs |
|---|---|
| Price | returns over 1 to 96 bars, distance from averages, position in the recent range |
| Conditions | trend efficiency, volatility, spread, hour and weekday |
| Fear | VIX level and 5-day change |
| Turmoil | daily US Economic Policy Uncertainty index, built from newspaper coverage |
| Interest rates | 20-day change in the US 2-year yield, slope of the US curve |

The last three groups are used only when the model learns from a single market. What lifts the dollar
lifts USDJPY and lowers EURUSD, so a shared model cannot learn from them.

Global series come from [FRED](https://fred.stlouisfed.org) without an API key. Each value becomes
usable only after its publication day has passed, in training and live alike.

## Learning in the background

On first start the bot downloads up to five years of bars into its own archive. The archive only
grows, so training data outlives what the broker keeps. Every week a separate process retrains
everything and trading continues meanwhile.

1. The first 40% of history only trains.
2. The rest is split into six periods. Before each, models are fitted on the past alone, dropping
   trades that had not closed yet. The periods are the same moments for every market. A rule whose
   every setting lost money so far stays out of the next period.
3. All results on unseen periods, costs included, go to the gate.

Costs are the spread of the bar, slippage, commission and the swap your broker charges for each night,
three nights on Wednesdays. Today's swap is used for the past as well, and interest the broker would
pay you is not counted. `fxwright learn` shows results before and after costs.

A test cuts prices off at several moments and demands that no input changes. An H4 bar that is read
before it ends is enough to make a losing rule look excellent, and that is a common mistake.

## The evidence gate

A strategy qualifies for live trading only if, on unseen data, it has:

- at least 100 trades
- a profit factor of at least 1.1
- a profit even if costs rise by 50%
- 95% confidence by the Deflated Sharpe Ratio, which demands more the more variants were tried.
  Every strategy, market, bar length and cost setting that was ever tried counts as an attempt, also
  after you moved on to another one, and so do each month of retraining and each idea you tested
- at most a 20% chance of losing money in cross-validated halves of the history

The AI forecaster is judged on all its markets together, because one market has too few trades to prove
a small edge. Its trades of one week count as one observation then, since currencies move together. A
market in which it clearly loses does not qualify, whatever the others show.

Beside each result stands a coin: the same moments, stops and targets, as many buys as before, and a
random direction, a thousand times over. It is shown and demands nothing, because a pattern can be right
about when to trade and not about where to.

Every result of `fxwright learn` carries a name made of its prices, settings and code. The same name
means the same result, down to the last trade.

Afterwards, live results are watched. Twenty or more trades that clearly contradict the evidence
suspend the strategy until it qualifies again.

## Does the gate work?

Measured on synthetic markets of 15,000 hourly bars, where the truth is known. The table counts how
many markets each strategy qualified on:

| Market | Markets | `ai_forecast` | `trend_breakout` | `session_breakout` | `mean_reversion` |
|---|---|---|---|---|---|
| Pure noise, no costs | 50 | 0 | 0 | 0 | 0 |
| Pure noise, with costs | 50 | 0 | 0 | 0 | 0 |
| Weak trends | 20 | 1 | 4 | 1 | 0 |
| Strong trends | 20 | 20 | 20 | 20 | 0 |

Luck does not get through, and a strong edge does. The price of that caution is visible in the
third row: a weak but real edge is usually rejected until more history has accumulated.

## Is there an edge in real prices?

**Not with the built-in strategies, in the one check made so far.** On hourly Yahoo Finance prices
from March 2024 to December 2026, with a 1.0 pip spread and 0.2 pip slippage per side, none of the
four strategies qualified on EURUSD, GBPUSD or AUDUSD: 0 of 12.

**The shared model does not qualify either.** On two years of hourly Yahoo prices of fourteen pairs it
made 742 trades on unseen data: +0.078R a trade before costs, +0.015R after them, confidence 26%. That
is within reach of luck. On eleven sets of fourteen random markets that move together it made between
-0.075R and +0.036R after costs, and qualified on none. Ten years of hourly prices of one broker,
July 2016 to December 2026, then settled it: 1,590 trades on unseen data, +0.004R after costs, 95%
interval from -0.062R to +0.075R. On four-hour bars it lost 0.037R a trade.

That matches the research below. The built-in strategies are a sound starting point, not a money
machine. With fixed rules and real money the bot sits still until something qualifies, by design.

Before costs the three rules earn next to nothing: between -0.04R and +0.06R a trade on five years of
broker prices, and costs take 0.05R to 0.07R.

Two more checks on the prices of one broker: feeding RSI, MACD, ADX and others to the forecaster did
not help (profit factor 0.82 to 0.84 on EURUSD, 0.82 to 0.69 on GBPUSD, so
`brain.learning.use_indicators` is off), and the result of similar earlier trades predicted nothing
(3,632 trades, correlation 0.002), so it was not built in.

## Test an idea of your own

Write it down before you test it: the reason why anybody would pay you this profit, the rule, the
markets and the days. [configs/ideas/london-breakout.yaml](../configs/ideas/london-breakout.yaml) is an example. A rule that is not
built in is a [plugin](../CONTRIBUTING.md).

    fxwright research configs/ideas/london-breakout.yaml

It runs through the same simulator, costs and gate as everything else. Every test is one line in
`data/research.jsonl`, the failed ones too, and counts as an attempt: the more there were, the
stronger the next evidence has to be. The same rule on the same prices is answered from that file and
not tested again. An idea that passes still does not trade. First comes one last look at the days after
its test, `until` in the file:

    fxwright research configs/ideas/london-breakout.yaml --final

It needs 30 trades in those days, and works once: whoever looks at the same days twice chooses with them.
Then add the strategy to a market. It gathers a record there until learning finds the same.

**Without a file, the AI writes an idea down itself.** It has to say who pays for the profit, knows what
failed before, and can only fill in the figures of a simple rule. The file in `data/ideas` exists before
any price is looked at, and the latest 180 days stay unseen for the last look. Expect little: the first
one, fading large moves after the London fixing, made 1,035 trades, -0.017R before costs and -0.059R
after them, and a coin was as good in 81% of the tries.

Look at old prices before you trust them. At one broker, the clock of two pairs was an hour off for
fifteen months in 2015 and 2016, which would have ruined any rule that depends on the hour.

**An example of why this matters.** Yen pairs seemed to fall after the Tokyo fixing at 00:55 UTC on
days when importers pay their bills: +3.95 pips on 109 days of 2025 and 2026, and none on other days. The
rule was frozen and tested on 472 earlier days of another source, 2016 to 2024: +0.96 pips before
costs, **-1.35 after them**. It is not part of FXWright.

**Interest rates did not help either.** Money should move to the currency whose rates rise. The rule was
frozen before the data was fetched: buy or sell for a week by the change of the 2-year yield difference
over 20 days, EURUSD, USDJPY, USDCAD and AUDUSD, July 2016 to December 2026. It made +2.7 basis points a
week before costs and **-1.25 after them**. The same signal shifted by half a year made just as much, so
there was nothing in it.

## Why it is built this way

| Finding | Source | Consequence here |
|---|---|---|
| Intraday currency rules looked profitable before costs and not after | [Neely & Weller 1999](https://fraser.stlouisfed.org/files/docs/publications/frbsl_wp/1999-016.pdf) (1996 data) | costs in every simulation, cost gate, cost stress test |
| Boosting and LSTM reached 50 to 51% accuracy on 5-minute Nasdaq futures; the LSTM added nothing | [arXiv 2605.17724](https://arxiv.org/abs/2605.17724) (preprint) | small boosted trees instead of deep learning |
| Event-based triple-barrier labels beat next-bar labels, in crypto | [Financial Innovation 2025](https://link.springer.com/article/10.1186/s40854-025-00866-w) | the forecaster predicts target-before-stop |
| Reinforcement learning on currency futures was weak and very sensitive to costs | [arXiv 2406.08013](https://arxiv.org/abs/2406.08013) | no reinforcement learning |
| Two LLM trading agents lost to buy-and-hold over long periods, on US stocks | [FINSABER](https://arxiv.org/abs/2505.07078) | the AI decides with tested evidence beside it, and code limits every loss |
| The best of many random strategies always looks good | [Deflated Sharpe Ratio](https://papers.ssrn.com/abstract=2460551), [PBO](https://papers.ssrn.com/abstract=2326253) | the evidence gate |

Most of this evidence comes from other markets. None of it shows a method that reliably earns money
in retail intraday forex.
