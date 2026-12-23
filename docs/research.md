# What the design rests on

Every rule below names the study behind it, or says **unproven** when we found none and made a
judgement call. A cited study supports the reason for a rule. It does not show that FXWright earns
money with it: no study tested this combination in forex.

The three-part split into a researcher, a decision maker and an executor is itself **unproven**. We
found no study that compares it with a single agent on currencies.

## Team and permissions

| Rule | In FXWright | Basis |
|---|---|---|
| R1 | A researcher that only reads, one AI that decides, a risk guard and an executor made of code | unproven as a whole |
| R2 | The AI answers buy, sell, wait or close. Code works out the volume and checks stop and target | [Lee 2026](https://arxiv.org/abs/2509.22818), [Barton 2026](https://arxiv.org/pdf/2609.05663) |
| R3 | No debate. Second opinions answer apart from each other and can only shrink or cancel | [Choi 2025](https://arxiv.org/pdf/2508.17536) against debate; the veto itself is unproven |
| R4 | In a conflict: limits first, then "do not open", then the decision maker | [TradingTeam 2026](https://arxiv.org/pdf/2612.23566); the order is unproven |
| R5 | An agent of your own starts on trial. Changing its role, model or instructions starts it again | unproven |
| R6 | No agent can raise the risk, move a stop away or change a limit | [Heimer 2025](https://www.nber.org/system/files/working_papers/w30910/w30910.pdf), [Fischbacher 2017](https://kops.uni-konstanz.de/bitstreams/d61979ab-9e37-426b-9f54-21d6a1b431fa/download) |
| R7 | The AI is asked for a reason: a closed bar, a price it named, news that matters, a jump, your own trade | weak: [TradeLens 2026](https://aclanthology.org/2026.findings-emnlp.971.pdf) |

R7 speaks for asking *less* often. FXWright also looks every ten minutes, because owners want a team
that never sleeps. More looks are more chances to overtrade, so a market rests for an hour after
each trade and for the day after two losses. Those two numbers are unproven. Set
`team.look_minutes` to 0 to follow the study more closely.

## News

| Rule | In FXWright | Basis |
|---|---|---|
| R8 | No blackout. After a release: the first bar has closed, the spread is at most 1.5 times the usual one of that hour, and the size is smaller | [Andersen 2003](https://econ.duke.edu/~boller/Published_Papers/aer_03.pdf), [Dostum Amigo 2026](https://impact.dostumamigo.com/spreads-at-news-time.html); 1.5 is unproven |
| R9 | A plan per release, up and down. A release alone never opens a trade: the model or a strategy has to agree | [Chaboud 2004](https://www.federalreserve.gov/pubs/ifdp/2004/823/ifdp823.pdf), [Kruger 2026](https://kruegeralgorithms.com/en/research/macro-events-fomc-nfp-cpi-intraday) |
| R10 | "Already in the price" is a label, not a trigger | unproven |
| R11 | Open positions are judged before a release, by the AI and not yet by a rule in code | unproven, partly built |
| R12 | Unconfirmed news may shrink a trade, never start one | [Wang and Saxena 2026](https://arxiv.org/html/2610.26438) |

## The unexpected

| Rule | In FXWright | Basis |
|---|---|---|
| R13 | Positions, orders and equity are read from the broker before every step | [TradeTrap 2025](https://arxiv.org/html/2512.02261), [SEC on Knight 2013](https://www.sec.gov/newsroom/press-releases/2013-222) |
| R14 | An order without a reply is looked up, never sent again | MQL5 documentation |
| R15 | Positions you open by hand use up the limits. Without a stop they count as a 3% move | unproven, no literature found |
| R16 | Closing early is compared with holding on, so it can be judged later. The third comparison, with a random exit, is not built | unproven |
| R17 | No adding to losers, no wider stop, no larger size after a loss | [Heimer 2025](https://www.nber.org/system/files/working_papers/w30910/w30910.pdf), [Cheevirot 2026](https://www.mdpi.com/1999-4893/19/6/442) |
| R18 | When one AI fails, the next takes over. When all fail nothing opens; stops and limits go on | [Chu 2025](https://arxiv.org/html/2501.12469) |
| R19 | Deposits and withdrawals are neither profit nor loss | [GIPS standards](https://gipsstandards.org/wp-content/uploads/2021/03/calculation_methodology_gs_2011.pdf) |

## Size, recovery and learning

| Rule | In FXWright | Basis |
|---|---|---|
| R20 | The risk per trade is small and fixed. The AI can only use less of it, and the chance it names is corrected by its own record. How fast is our own choice, tested by simulation | [KalshiBench 2025](https://arxiv.org/pdf/2512.16030) |
| R21 | A cap on the worth of everything open, ten times the equity. One currency never carries more than a single trade may risk, so buying EURUSD and GBPUSD counts as one bet against the dollar | [Heimer and Simsek 2019](https://www.nber.org/papers/w24176); ten is unproven |
| R22 | The size shrinks from half of the drawdown limit on, and recovers once half of the loss is back | [Van Hemert 2020](https://people.duke.edu/~charvey/Research/Published_Papers/P147_Drawdowns.pdf), as protection; it also lowers the average return |
| R23 | An AI or a strategy that clearly loses thinks along without trading, and returns when its views are good again | [Qu 2026](https://arxiv.org/html/2609.27051v1) |
| R24 | A retrained model replaces a proven one only when it did at least as well on unseen prices, or after 90 days | weak: [Vlok 2024](https://scholar.sun.ac.za/bitstreams/ed40609d-a018-4424-834a-e94a6b64a820/download) |
| R25 | A lesson is written only when code finds a fault in how a decision was made, and without telling the AI how the trade ended | [Nakayashiki 2026](https://arxiv.org/html/2610.33029), [Xiong 2026](https://aclanthology.org/2026.acl-long.27) |

## The decision map

| Rule | In FXWright | Basis |
|---|---|---|
| R26 | Everything a decision was made of is stored, and replayed without asking an AI again | [AlphaForgeBench 2026](https://arxiv.org/abs/2602.18481) |
| R27 | A bubble's size is measured influence: evidence is hidden, and the AI is asked again. Unmeasured, all are the same size | [Sarfati 2026](https://arxiv.org/html/2607.08046) |
| R28 | The list holds the same as the map, and agreement has words and signs besides colours | [Sharif 2021](https://faculty.washington.edu/wobbrock/pubs/assets-21.01.pdf), [Heer and Bostock 2010](https://homes.cs.washington.edu/~jheer/files/2010-MTurk-CHI.pdf) |
| R29 | Figures in the AI's reason that are not in the evidence are marked | the benefit is unproven |
| R30 | A replay hides the result first | [Aiyer 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC12372742/) |

## Comparing

| Rule | In FXWright | Basis |
|---|---|---|
| R31 | Two systems get the same prices, costs and limits, and are compared in pairs | [Ledoit and Wolf 2008](https://www.econ.uzh.ch/dam/jcr:ffffffff-935a-b0d6-0000-00007214c2bc/jef_2008pdf.pdf) |
| R32 | A language model is not judged on a past it may have read about, only from now on | [Lopez-Lira 2025](https://arxiv.org/abs/2504.14765) |
| R33 | Below 143 differing decisions the answer is "too early to tell" | our own calculation |

## Ideas from other projects

Only ideas were taken, no code: naming a price at which the AI wants to be asked again
([ALTA](https://github.com/kyky2347/ALTA)), a rest per market after a trade
([freqtrade](https://github.com/freqtrade/freqtrade) protections), and a result curve per agent
([QuantDinger](https://github.com/OpenByteInc/QuantDinger)).

## Old against new

The engine before the team (commit `0949af9`) and the one after it replayed the same five years:
hourly EURUSD and GBPUSD prices from a broker, December 2021 to December 2026, with the same costs,
strategies and limits. No language model took part (R32), so this tests the limits, not the agents.
The strategies had not passed the evidence gate, and were allowed to trade only for this test.

| | Before | After |
|---|---|---|
| Result after five years | -49.0% | -34.3% |
| Largest drawdown | 50.0%, stopped by the limit | 39.3% |
| Trades | 1,996 | 2,192 |
| Profit factor | 0.89 | 0.93 |

**Both lose money, and the difference is not proved.** Per day it is +0.016 percentage points, with a
95% interval from -0.013 to +0.044 over 1,561 days. A second run with other parameters looked alike:
-49.7% against -36.3%, interval -0.005 to +0.036. The smaller drawdown is what smaller sizes after
losses are for; it is no sign of better predictions.

**The agents are not judged yet.** That takes 143 differing decisions from now on, and *Agents >
Comparison* counts them.
