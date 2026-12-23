# The team of agents

The team decides whether a position opens or closes, and sends the order itself. There are two ways
into the market: the team, and you by hand. The assistant in the chat opens nothing by itself.

| Member | Made of | Work |
|---|---|---|
| **Researcher** | AI | Reads headlines and events, and reports facts with their source. Cannot trade |
| **Decision maker** | AI, exactly one | Weighs all evidence: buy, sell, wait or close |
| **Your own agents** | AI, up to six more | A second opinion that can shrink or cancel a trade |
| **Risk guard** | code | Limits, size, spread, leverage. Nobody can talk it round |
| **Executor** | code | Sends each order once, and compares it with the broker |

Why it is built like this, and what is unproven about it: [research.md](research.md).

## It works all the time

The bot looks at prices, risk and its positions every two seconds. That is code: free, and faster
than any AI. The AI is asked as soon as there is a reason:

- the bot has just started, or you press *Decide now*
- a bar has closed
- the price reached a level the decision maker named, or jumped
- the researcher found news that matters
- you opened, changed or closed a position by hand
- nothing of this happened for ten minutes (`team.look_minutes`)

The researcher reads beside the others, so nobody waits for it. In our test on a server an answer
took 7 to 9 seconds with Codex. "Wait" is an answer too, and the usual one.

At the weekend the market is closed. A market rests for an hour after each trade, and until the next
day after two losses. When a limit is reached, nothing opens.

## The meeting room

*Agents > Meeting room* shows the team around a table in 3D. Nothing in it is staged: whoever thinks
is being asked at that moment, a sheet that flies across is a real result, and the faces show what
the agents report about themselves.

- On the table lies the decision, with entry, stop, target and how many agreed. The chart above it
  shows the same prices.
- **Take part.** *Enter the room* and speak. Everybody with something to add answers. What you say
  counts in the decisions of the next twelve hours, and the decision maker may call a new one at
  once. Your word alone never opens a trade and lifts no limit.
- **Add an agent** on the free chair: name, look, model, instructions, what it sees, which markets.
- Zoom with the wheel, two fingers or the buttons. A click on a name goes to that agent.

*Conversation* beside it says the same in words, for phones, screen readers and browsers without 3D.

## An agent of your own

It starts on trial. Its answers are written down and judged by the prices that follow, also when
nothing was traded. Once its doubts have proved right it counts by itself. *At once* skips the trial,
*Only watch* never lets it count. Changing its role, model or instructions starts a new trial,
because it is another agent then. *Try it now* shows its answer before you save.

## Does it know where the price goes?

Waiting is the usual answer, so the trades alone say little about an AI. At every look it therefore
also names a direction: does the price move by one usual bar up or down first? Guessing is right half
of the time. Nothing is traded on it, and the card of the agent shows the count.

Three markets on H4 decide about 135 such answers a month. With *Also guess in markets nobody trades*
(*Settings > AI > Decision*, `team.guess_elsewhere`) the decision maker is asked about the markets of
`brain.learning.learn_from` as well, whenever its last guess there is decided. In simulations on 14
currency pairs, 2019 to 2026, that made about 630 answers a month. An AI that is right in 57 of 100
cases was recognised within a month in 90% of the runs, instead of 48%.

These markets move together, so the answers of one day count as one group. Counted one by one, an AI
without any skill looked better than guessing in up to 15% of the runs. Now it is 4 to 8%.

## The decision map

*Decision map* takes any earlier decision apart. Support is on the left, doubt on the right. All
bubbles are the same size until you press *Measure influence*: the AI is then asked about ten times
while one part of the evidence is hidden. What an AI says about its own reasons is not a measurement.

A replay asks for your own opinion first and shows the result after that. *Something is wrong with
it* lists missing or old evidence, and figures in the reason that do not exist.

## When things do not go to plan

| What happens | What the team does |
|---|---|
| You trade by hand | Counts it in all limits and looks again at once. *Look after them too* adds a missing stop |
| The AI clearly loses | It thinks along without trading, the models learn again, and it returns with half the size once its views are good |
| Losses add up | The size shrinks from half of the drawdown limit on, and recovers step by step |
| The price jumps | Open positions are judged at once, new ones wait for the bar to close |
| No reply to an order | Looks it up at the broker. Never sends it twice |
| An order is rejected or filled in part | Written down; the limits follow what is really open |
| No AI answers | The next one takes over. Without any, nothing opens and the stops stay |
| Little margin left, money moved in or out | Nothing new opens; losses in percent stay as they were |

All of it is listed under *Unexpected*, with what was done.

After the daily loss limit the team goes on the next day. After the total loss limit it closes its
positions and waits for you.
