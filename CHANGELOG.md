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
- A setup led by the AI, a playbook of Markdown rules, and deleting stored data part by part.
