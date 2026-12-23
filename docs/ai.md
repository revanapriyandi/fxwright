# The AI in FXWright

One language model takes every decision, and everything else in the program is its evidence, its hands
or its brakes. Around it works a [team of agents](agents.md): a researcher, second opinions of your
own, and two members made of code.

| Part | What it is | Its job |
|---|---|---|
| **Mind** | A language model from any provider below | weighs the evidence and decides: buy, sell, wait or close |
| **Own model** | Gradient boosting, trained on your broker's prices | evidence: the chance that a buy or a sell wins |
| **Strategies** | Tested rules | evidence: what each one proposes, and how it did on unseen prices |
| **World** | Calendar, headlines, VIX | evidence |
| **Experience** | Its own record and lessons | evidence |
| **Jev** (optional) | A decision model that answers in under a second | checks a trade before it opens, and can shrink or cancel it |
| **Risk rules** | Plain code | set the size, and have the last word |

## One decision

1. A bar closes, or something else calls the team ([when](agents.md#it-works-all-the-time)). If a
   limit is reached, nothing happens.
2. The program gathers the evidence and asks the mind. Trading continues meanwhile.
3. The mind names a direction, a stop, a target and how much of the usual risk to use, with its
   reason, and prices at which it wants to be asked again. A later answer than half a bar is dropped.
   It also names the chance that the target comes before the stop.
4. Second opinions and code check it: worth more than its costs ([below](#is-it-worth-it)), stop on the
   right side, spread below 15% of the stop and at most
   1.5 times the usual one, news plan, jumps, VIX, Jev.
5. The risk rules set the size, and ask every limit again in the same moment as the order is sent.
6. The prices that follow judge every agent, also when nothing was traded.

The same AI talks with you beside every page, works on its *mission*, and can use the whole
interface: prices, 39 indicators, news and articles, tests, alerts and the chart on your screen. It
places a trade only when you tell it to, on the same path and within the same limits; working by
itself it calls the team instead. While the program is switched off, it does not trade or wake up.

Without an AI, or when you choose *Fixed rules decide*, the strategies trade by themselves as
described in [brain.md](brain.md). No answer means no new trade; open positions keep their stop loss.

## Is it worth it?

Language models are too sure of themselves, so the chance they name is not taken at its word. A market
nobody can predict reaches a target twice as far as the stop one time in three. Only what the mind
names beyond that is a claim, and its record decides how much of a claim counts:

    expected result = chance x target - (1 - chance) x stop - costs

At zero or below, nothing opens. Every view is written down and judged by the prices that follow, also
when nothing was traded, so the mind earns trust without risking money. The same idea named again
while the first one is still open counts once. The mind sees how its chances held up.

| | Before there is a record | What the record has to show |
|---|---|---|
| Demo | half of a claim counts | the best estimate |
| Real money | nothing counts, so nothing opens | the same with 95% confidence |

In a simulation of 300 ideas, a mind without any skill traded 76 times in demo and twice with real
money. One that is right by half of what it claims traded 280 and 153 times. The record starts afresh
when you change the model or the instructions of the decision maker. An order that you ask for in the
chat, or place by hand, does not pass this gate: that decision is yours.

`fxwright decisions` replays the recorded views with other pauses, with and without the gate, and shows
the latest 30% apart. It asks no AI, so it says nothing about other prompts or models. For positions that
the AI closed early it shows what keeping them would have made, and apart from that the ones closed
within two bars and half a usual bar from the entry. A rule against such closes waits for that number.

## Does it know anything?

A mind that waits leaves no trades to judge. So every agent also says at each look where it thinks the
price goes first, one usual bar range up or down, and how sure it is. Nothing is ever traded on this,
and it does not count for the gate above. Both ways are equally far, so guessing is right half of the
time, and the answer is known within hours or days instead of weeks. Per agent and market, the next one starts when
the last is decided.

*Agents* shows it on every card: how often it was right, how sure it was, and whether that differs from
guessing. Below 30 judged answers it says nothing. An agent that is right 60% of the time takes about
150 answers to tell apart from luck, one that is right 55% of the time about 600.

## How far it may go

| Permission | Demo | Real money |
|---|---|---|
| Act directly | trades by itself | trades by itself, after you typed REAL MONEY once |
| Suggest | waits for your click | waits for your click |
| Only look | never trades | never trades |

With real money it goes back to asking when its last trades lost clearly (at least 20 trades, t below
-1.5). It may move a stop only closer to the price. It sees the positions you opened by hand and
counts them as risk already taken, but never touches one without asking. Changing settings or its
own rules always takes your click. Real money, the broker connection, plugins, passwords and its own
permission belong to you.

## Your rules

The folder `playbook/` holds Markdown files with your rules, strategies and wishes. Edit them under
*Settings > AI > Playbook* or with any editor. The mind reads them at every decision, so a change
counts at once. They are guidance for a language model, not a lock: what must never happen belongs
under *Settings > Risk*, which is enforced by code.

## The setup

The setup connects the AI first, reads your account, asks what only you know, and lets the AI propose
markets, bar length, strategies, mission and rules. It sees only what was measured on your account.
The most you can lose comes from your answer, not from the AI, and a market whose smallest lot is too
large for that is never offered.

## Providers

| Provider | Access |
|---|---|
| Codex | the ChatGPT plan you are signed in to with the [Codex CLI](https://developers.openai.com/codex/cli) |
| Claude | [Claude Code](https://code.claude.com/docs/en/setup) with the account you are signed in to there, or a key |
| OpenRouter | one click in the browser, or a key |
| OpenAI, Gemini, DeepSeek, xAI, Mistral, Groq | a key |
| Ollama | free, on your own computer |
| Your own | any server in the format of OpenAI |

Connect several, also several accounts of one provider if its terms allow that. They are used in your
order. When one reaches its limit or does not answer, the next one takes over, even in the middle of a
conversation, and the first returns when its limit is over. Decisions about trades come first,
conversations second, summaries last; a connection marked *light* takes the small work first.

Model lists come from the provider itself, so they do not go stale. Adding a provider that speaks
OpenAI's format takes one entry in `ai/providers.py`. Codex and Claude Code are coding agents, so
their tools, plugins and memories are switched off, they start in an empty folder, and they never see
our keys.

**What is left** stands in *Tools > AI limits* and beside each connection. Codex and Claude Code tell the
used part of their five hours and their week, OpenRouter and DeepSeek the money. No model is asked for
that. The other providers do not tell it to a program, and the page says so.

A used up AI rests exactly until its provider says it is back. Until then:

- the reserve is asked for what matters: a closed bar, a price the AI named, a jump, news, or you. The
  routine looks in between wait, so that the reserve is not used up as well
- it keeps a record of its own. What it guesses right or wrong says nothing about the first one, and its
  chances are corrected by its own past
- the change is written down under *Agents > Unexpected*, and so is the return

**Several accounts behind one address.** *Your own server* takes any address in the format of OpenAI, such
as `https://ai.example.com/v1` with a key. One that shares accounts and tells at `/usage` what they have
left, such as codex-lb, shows it here like the others. The same model through another account keeps its
record, because it is the same mind.

With one connection nobody takes over, and nothing opens until it is back. The page offers another account
that is signed in on this computer already.

For Claude, a saved key wins over Claude Code. Claude Code uses up the limit of your own plan, and you
sign in to it yourself with `claude auth login`: FXWright starts the program unchanged and never takes
or passes on that sign-in, because
[Anthropic does not allow that](https://code.claude.com/docs/en/legal-and-compliance). A key is billed
by use in the Claude Console.

## Does it learn?

- The **own model** is trained again every week, and has to beat the one before. *Experience* shows its result on unseen prices
  after every round, so you can see whether more data helps.
- When code finds a fault in how a decision was made, the AI writes a **lesson** without being told how
  the trade ended, and gets the fitting ones before the next decision.
- Its **record** in multiples of the risk is part of every decision.
- Opinions of advisors are written down before the outcome is known. One whose doubts would have cost
  money loses its say.

The language model itself is not trained here. It gets better evidence, not a better brain.

## Is it any good at trading?

**Nobody has shown that a language model beats the market reliably, and we have not either.**

| Finding | Source |
|---|---|
| In 32,527 forecasts made without look-ahead, language models chased the trend and were as accurate as chance | [arXiv 2612.04972](https://arxiv.org/abs/2612.04972) |
| Under an honest evaluation, no strategy found by a language model survived | [arXiv 2608.27734](https://arxiv.org/abs/2608.27734) |
| Two LLM trading agents lost to buy-and-hold over long periods | [FINSABER](https://arxiv.org/abs/2505.07078) |
| Jev's guesses about direction were [worse than a coin flip](https://github.com/r4topunk/jev-trading-study), its check of a reason against data was good | |

The design follows from that. Waiting is the normal answer, the prompt warns of chasing the last
move, a trained model and tested strategies stand beside the language model, and code limits every
loss. The pattern of memory and reflection comes from
[FinMem](https://arxiv.org/abs/2311.13743), [FinAgent](https://arxiv.org/abs/2402.18485),
[FinCon](https://arxiv.org/abs/2407.06567) and [Reflexion](https://arxiv.org/abs/2303.11366).

The decisions of the AI cannot be backtested, because it may remember what happened. *Replay* and the
evidence page therefore show the strategies only. Judge the AI by its record in a demo account.

## Cost and privacy

One decision is one question per agent. Two markets, looked at every ten minutes, make about 290
questions a day, and news and your own agents add to that. `team.guess_elsewhere` adds about 30.
Raise `team.look_minutes` when your plan runs out. Every question sends prices,
positions, results and settings to the provider you chose, but never passwords or keys. Articles and
headlines are text by strangers. The prompt says so, but the limits in code are what protects you.
