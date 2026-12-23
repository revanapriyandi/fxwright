# Changelog

This project follows [Semantic Versioning](https://semver.org) and
[Keep a Changelog](https://keepachangelog.com).

## [0.1.0] - Unreleased

First version: MetaTrader 5 adapter, simulated broker, three rule-based strategies, an AI
forecaster, the evidence gate, global context, charts and unattended operation.

- Web interface with arrangeable panels, live prices, drawings, 39 indicators, orders by hand,
  alerts, keyboard shortcuts, and the news and articles readable inside it.
- MetaTrader 5 is found and set up automatically, with a test order for demo accounts.
- One mind: a language model weighs the trained model, the strategies, the chart, the news and its
  lessons at every closed bar, and trades by itself in demo and, after an explicit yes, real accounts.
- AI of many providers with several accounts and automatic failover, also for conversation, summaries,
  explanations on every screen and fast checks before a trade (Jev).
- The start shows its steps, work in the background has a sign in the corner, and panels load one by
  one. The figures of the account open to show where the money came from.
- The AI knows the positions you open by hand and counts them as risk.
- A team of agents: a researcher, one decision maker, second opinions you can create yourself, and a risk
  guard and an executor made of code. It works around the clock and is called at once by a named price,
  a jump, news that matters or a trade by hand.
- A 3D meeting room shows the team at work with faces and gestures. You can sit down and take part.
- A decision map with measured influence and replays, a fair comparison of agents, and a list of
  everything unexpected with what was done about it.
- News becomes a plan instead of a blackout. Positions by hand use up the limits. The size shrinks after
  losses, a losing AI benches itself, and a retrained model has to beat the old one.
- A Docker image for Linux servers, with sign-in and MetaTrader 5 on screen from your own computer.
- The AI forecaster learns from fourteen currency pairs at once and is the average of five models. They
  are judged together, week by week, and a market that clearly contradicts the others does not qualify.
- Tests on the past pay the swap that the broker charges, and show results before and after costs.
- The AI names a chance for every trade. The program corrects it by what became of earlier ones, and
  opens only what is worth more than its costs. With real money the record has to prove it first.
- Strategies without evidence no longer trade in demo accounts. Their proposals are written down and
  judged instead. `fxwright decisions` shows all records, and the AI's under other rules.
- Every agent says at each look where it thinks the price goes first, also while it waits. Nothing is
  traded on it, and its card shows whether that is better than guessing.
- With `team.guess_elsewhere` it also says so in the markets that the model learns from, without trading
  them. That shows three to four times sooner whether it knows anything.
- Fixed: guesses of the same day counted as separate proof, although markets move together.
- Fixed: a view from the middle of a bar was judged by the whole bar, prices before it included.
- `fxwright research` tests an idea that was written down in a file, once, with the evidence gate. Every
  attempt is kept, and makes the next proof harder.
- Without a file, `fxwright research` lets the AI write an idea down, and code tests it once. `--final`
  looks at the days after a test that passed, and works only once.
- Results carry a name made of prices, settings and code, and a random direction at the same moments stands
  beside them. Everything that was ever tried counts as an attempt, not only the current settings.
- The calendar is kept week by week, with every forecast as it was before the release.
- `fxwright decisions` shows what became of positions that the AI closed early.
- Fixed: the first bar of a test was lost now and then to rounding, and the test counted twice.
- Every AI shows what it has left, as far as its provider tells. When the first one is used up, the next
  one steps in until exactly the moment it is back, is asked for what matters only, and keeps a record of
  its own.
- A server of your own, such as one that shares several accounts, shows what they have left, and the same
  model through it keeps its record.
- Fixed: Codex without credits was asked again every two minutes instead of when its limit starts again.
- Tools: tested ideas, costs, busy hours, currencies, what luck can do, other rules, AI limits, export.
- MetaTrader 5 in the menu: the terminal of a server, live in the browser, or the window on this computer.
- One currency never carries more risk than a single trade may take.
- A rule whose every setting lost money stays out, and `session_breakout` says that it cannot work on
  H4 bars or longer, where it never traded.
- Fixed: money taken out during a loss could halt the bot without a reason.
- A setup led by the AI, a playbook of Markdown rules, and deleting stored data part by part.
