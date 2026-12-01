// Module 04 — Backtesting. Two engines and the costs that decide whether either matters.
export default [
  {
    slug: "event-engine",
    title: "An event-driven backtester from scratch",
    subtitle:
      "A clock, a queue, a portfolio and a fill model. Once you have written one, you can never again be impressed by a backtest you did not write.",
    minutes: 20,
    tags: ["backtesting", "event loop", "portfolio", "fill model"],
    idea: [
      `A backtester is a **discrete-event simulation**. There is a clock, a priority queue of events, and a set of stateful objects that react to them. The clock advances to the next event, every object gets a chance to observe it, and the simulation ends when the queue is empty.`,
      `The event types are few: MARKET, BAR, ORDER, FILL, TIMER. The discipline is that **nothing looks at the future**. A strategy sees a bar at time T and may only act at T+1 or later; the fill model decides what price that action gets.`,
      `The fill model is where honesty lives. A market order should cross the spread and walk the book; a limit order should queue and fill only when the price trades through it. If your engine fills market orders at the close of the same bar that generated the signal, you have built a look-ahead machine with a nice API.`,
      `The payoff for the extra complexity is **control**: you can log every decision, replay a day, and attach a different cost model without touching the strategy. That is what makes a backtest debuggable, and debuggable is the only kind worth having.`
    ],
    scene: {
      nodes: [
        { id: "clock", x: -2, z: 0, color: "blue", glyph: "clock", label: "Clock", info: { title: "Clock", body: ["Advances to the next event timestamp. Never to 'now'."] } },
        { id: "queue", x: -1, z: 0, color: "teal", glyph: "layers", label: "Event queue", hidden: true, info: { title: "Event queue", body: ["A priority queue ordered by (timestamp, priority). Ties are broken deterministically so runs are reproducible."] } },
        { id: "data", x: 0, z: 0, color: "green", glyph: "db", label: "Data handler", info: { title: "Data handler", body: ["Streams bars or ticks. Knows the difference between the bar that just closed and the bar that is forming."] } },
        { id: "strategy", x: 1, z: 0, color: "violet", glyph: "cpu", label: "Strategy", hidden: true, info: { title: "Strategy", body: ["Emits target positions or orders. Must not be able to see the next bar — enforce this by only passing the current snapshot."] } },
        { id: "portfolio", x: 2, z: 0, color: "orange", glyph: "wallet", label: "Portfolio", info: { title: "Portfolio", body: ["Tracks cash, positions, and unrealised P&L. Marked to the last traded price at each event."] } },
        { id: "fills", x: 1, z: 2, color: "rose", glyph: "exchange", label: "Fill model", hidden: true, info: { title: "Fill model", body: ["Turns orders into trades: spread crossing, queueing, partial fills, commissions. The single most important source of realism."] } },
        { id: "log", x: 0, z: -2, color: "sand", glyph: "terminal", label: "Audit log", hidden: true, info: { title: "Audit log", body: ["Every event, order and fill with a timestamp. Without it, a result is an assertion rather than evidence."] } }
      ],
      links: [
        { from: "clock", to: "queue" },
        { from: "queue", to: "data" },
        { from: "data", to: "strategy" },
        { from: "strategy", to: "fills" },
        { from: "fills", to: "portfolio" },
        { from: "portfolio", to: "log" }
      ]
    },
    steps: [
      { title: "A clock", caption: "Time is the only thing that moves the simulation forward. Every event carries an explicit timestamp.", focus: ["clock"] },
      { title: "A queue", caption: "Events are ordered by (time, priority). Deterministic tie-breaking is what makes a backtest reproducible.", focus: ["queue"], reveal: ["queue"] },
      { title: "Data arrives", caption: "The data handler emits a bar only when it is complete. The forming bar is never visible to the strategy.", focus: ["data"] },
      { title: "Strategy acts", caption: "The strategy sees a snapshot and emits orders. It has no reference to the future, by construction.", focus: ["strategy"], reveal: ["strategy"] },
      { title: "Fills happen", caption: "The fill model decides the price: cross the spread, walk the book, queue. This is where optimism goes to die.", focus: ["fills"], reveal: ["fills"] },
      { title: "Portfolio marks", caption: "Cash, positions and P&L are updated and marked to the last trade. The audit log records all of it.", focus: ["portfolio", "log"], reveal: ["log"] }
    ],
    scratch: {
      lang: "python",
      file: "engine.py",
      code: `import heapq
from dataclasses import dataclass, field

@dataclass(order=True)
class Event:
    ts: int
    priority: int = 0
    kind: str = field(compare=False)
    payload: object = field(compare=False)

class Portfolio:
    def __init__(self, cash=100_000.0):
        self.cash = cash
        self.pos = {}
        self.last = {}

    def mark(self, symbol, price):
        self.last[symbol] = price

    def equity(self):
        return self.cash + sum(q * self.last.get(s, 0.0) for s, q in self.pos.items())

    def trade(self, symbol, qty, price):
        self.cash -= qty * price
        self.pos[symbol] = self.pos.get(symbol, 0) + qty

class Backtester:
    """Minimal but honest: next-bar open fills, no look-ahead."""
    def __init__(self, bars, strategy, fee_bps=1.0):
        self.bars = bars                 # list of (ts, open, close)
        self.strategy = strategy
        self.pq = []
        self.portfolio = Portfolio()
        self.fee = fee_bps / 10_000
        self.i = 0
        self.pending = []

    def run(self):
        while self.i < len(self.bars):
            ts, o, c = self.bars[self.i]
            heapq.heappush(self.pq, Event(ts, 0, "BAR", (o, c)))
            heapq.heappush(self.pq, Event(ts, 1, "TIMER", None))
            self._drain(ts)
            self.i += 1
        return self.portfolio

    def _drain(self, ts):
        while self.pq and self.pq[0].ts <= ts:
            ev = heapq.heappop(self.pq)
            if ev.kind == "BAR":
                o, c = ev.payload
                for sym, qty in self.pending:          # filled at THIS bar's open
                    self.portfolio.trade(sym, qty, o)
                    self.portfolio.cash -= abs(qty) * o * self.fee
                self.pending = []
                self.portfolio.mark("EQ", c)
                target = self.strategy.on_bar(o, c)    # sees only the closed bar
                self.pending = [(sym, target - self.portfolio.pos.get(sym, 0))
                                for sym, target in target.items()]
            elif ev.kind == "TIMER":
                self.strategy.on_timer()`,
      notes: [
        "The `pending` list is the entire look-ahead defence: orders are queued during bar T and filled at the open of bar T+1.",
        "The priority queue uses `(ts, priority)` so bars are processed before timers at the same timestamp. Change that and results change — which is exactly why it must be explicit.",
        "This engine is ~70 lines and already more honest than most vectorised backtests, because the fill price is a decision you can point at."
      ]
    },
    field: {
      repo: "Zipline / Backtrader / NautilusTrader",
      url: "https://github.com/quantopian/zipline",
      title: "Three generations of event engines",
      code: `# Zipline: a pipeline + algorithm API over an event loop.
# Backtrader: a callback-based framework (next(), notify_order()).
# NautilusTrader: a Rust core with a Python API, nanosecond timestamps.

# The common contract, in pseudocode:
on_bar(bar):
    if signal(bar):
        place_order(target=...)
on_order(order):
    if order.filled: update_portfolio(order)`,
      notes: [
        "Zipline established the pipeline/algorithm split; Backtrader made callbacks popular; NautilusTrader pushed the event loop into Rust for latency.",
        "All three share the same skeleton: a clock, a queue, callbacks, and an explicit fill model. Learn the skeleton once and the APIs become trivial."
      ]
    },
    pitfalls: [
      "**Same-bar fills.** The most common and most expensive look-ahead in retail backtesting.",
      "**Ignoring fees and spread.** A strategy with 2 Sharpe before costs is often 0.2 after.",
      "**Non-deterministic ordering.** If two events share a timestamp and the order is random, your backtest is not reproducible."
    ],
    exercise: {
      title: "Try it",
      items: [
        "Add limit orders: rest in the book, fill only when a later bar trades through your price.",
        "Log every event to a CSV and write a test that replays the log into the same equity curve.",
        "Add a `ProgressBar` and run the engine on 10 years of 1-minute bars; profile where the time goes."
      ]
    },
    deeper: [
      { title: "Zipline", author: "Quantopian", url: "https://github.com/quantopian/zipline", note: "pipeline + event loop" },
      { title: "NautilusTrader", author: "nautilus", url: "https://github.com/nautechsystems/nautilus_trader", note: "Rust core, Python API" },
      { title: "Backtrader", author: "mementum", url: "https://github.com/mementum/backtrader", note: "callback-based framework" }
    ]
  },

  {
    slug: "vector-backtest",
    title: "Vectorised backtests, and when they are fine",
    subtitle:
      "Ten thousand times faster, and wrong in a way that is hard to see. Know the assumptions you are buying.",
    minutes: 13,
    tags: ["vectorisation", "numpy", "signal", "assumptions"],
    idea: [
      `A vectorised backtest computes positions for every timestamp at once, then takes a dot product with returns. It is a matrix operation, it runs in milliseconds, and it is the right tool for **signal research** — where you are asking "does this ranking predict returns?" rather than "what would my P&L have been?".`,
      `The assumptions are strong: fills at a known price, no queue, no market impact, no path dependence, and a position that can be changed instantly at the close. Each assumption is a simplification, and the size of the error is proportional to your turnover.`,
      `The correct discipline is to use the fast engine for **screening** and the event engine for **confirmation**. If a signal only works in the vector engine, it is a signal about the data, not about the market.`,
      `There is one more trap: overlapping windows. A 20-day momentum signal computed daily produces 20 overlapping observations per day, so your effective sample size is 1/20th of what it looks like and your t-statistics are inflated by roughly sqrt(20).`
    ],
    scene: {
      nodes: [
        { id: "signals", x: -2, z: 0, color: "blue", glyph: "cpu", label: "Signal matrix", info: { title: "Signal matrix", body: ["Dates × symbols. One row per rebalance, one column per instrument."] } },
        { id: "weights", x: -1, z: 0, color: "green", glyph: "scale", label: "Weights", hidden: true, info: { title: "Weights", body: ["Signal normalised to a target exposure. Long/short, dollar-neutral, or long-only."] } },
        { id: "rets", x: 0, z: 0, color: "violet", glyph: "chart", label: "Return matrix", info: { title: "Return matrix", body: ["Forward returns aligned to the weight row. Misalignment by one row is the classic off-by-one."] } },
        { id: "dot", x: 1, z: 0, color: "orange", glyph: "grid", label: "Dot product", hidden: true, info: { title: "Dot product", body: ["Sum of weight × return per period. The entire backtest, in one line."] } },
        { id: "equity", x: 2, z: 0, color: "teal", glyph: "pulse", label: "Equity curve", info: { title: "Equity curve", body: ["Cumulative product of (1 + portfolio return). The output you will be tempted to over-interpret."] } },
        { id: "overlap", x: 0, z: 2, color: "rose", glyph: "alert", label: "Overlapping labels", hidden: true, info: { title: "Overlapping labels", body: ["Daily rebalancing of a 20-day signal creates 20× correlated observations. Inflate the standard error by sqrt(20)."] } }
      ],
      links: [
        { from: "signals", to: "weights" },
        { from: "weights", to: "dot" },
        { from: "rets", to: "dot" },
        { from: "dot", to: "equity" },
        { from: "overlap", to: "equity" }
      ]
    },
    steps: [
      { title: "Signals", caption: "A matrix of predictions: dates by symbols. This is the input to everything that follows.", focus: ["signals"] },
      { title: "Weights", caption: "Normalise to target exposure. The choice of normalisation is a risk decision disguised as a coding detail.", focus: ["weights"], reveal: ["weights"] },
      { title: "Returns", caption: "Forward returns, aligned so that row T of weights meets the return from T to T+1. One row off and the result is fiction.", focus: ["rets"] },
      { title: "Dot product", caption: "The whole backtest: sum of weight times return, per period. Fast, transparent, and assumption-heavy.", focus: ["dot"], reveal: ["dot"] },
      { title: "Equity", caption: "Compound the period returns. Now you have a curve — and a curve is not evidence until you have costs and a t-stat.", focus: ["equity"] },
      { title: "Overlap", caption: "Overlapping labels make your effective sample much smaller. Adjust the standard error or you will believe a ghost.", focus: ["overlap"], reveal: ["overlap"] }
    ],
    scratch: {
      lang: "python",
      file: "vectorbt.py",
      code: `import numpy as np
import pandas as pd

def vector_backtest(signal: pd.DataFrame, fwd_ret: pd.DataFrame,
                    cost_bps: float = 1.0, long_only: bool = False):
    """signal / fwd_ret: index=date, columns=symbol, already aligned."""
    w = signal.div(signal.abs().sum(axis=1).replace(0, np.nan), axis=0)
    if long_only:
        w = w.clip(lower=0)
        w = w.div(w.sum(axis=1).replace(0, np.nan), axis=0)
    w = w.fillna(0.0)

    gross = (w * fwd_ret).sum(axis=1)
    turnover = w.diff().abs().sum(axis=1).fillna(w.abs().sum(axis=1))
    net = gross - turnover * (cost_bps / 10_000)
    equity = (1 + net).cumprod()
    return {"gross": gross, "net": net, "turnover": turnover, "equity": equity}

def sharpe(r, periods=252):
    return np.sqrt(periods) * r.mean() / r.std(ddof=1)

def effective_sample(r, overlap=1):
    """Shrink the t-stat for overlapping labels."""
    n = len(r)
    return n / overlap`,
      notes: [
        "The alignment `w * fwd_ret` is the whole trick and the whole danger. Always assert that `fwd_ret` is the *next* period's return.",
        "Turnover is the bridge between the vector world and the real one: it tells you how much the cost assumption will matter.",
        "Use this for screening hundreds of variants, then confirm the survivors in the event engine. That division of labour is the point."
      ]
    },
    field: {
      repo: "vectorbt",
      url: "https://github.com/polakowo/vectorbt",
      title: "Vectorised research at scale",
      code: `# vectorbt: parameter grids, fast, with a Numba backend.
import vectorbt as vbt
pf = vbt.Portfolio.from_signals(close, entries, exits,
                                fees=0.0005, slippage=0.0005)
pf.stats()
# from_signals is vectorised; the fill model is explicit and simple.`,
      notes: [
        "vectorbt is the reference for fast parameter sweeps: it vectorises the portfolio simulation and reports turnover, fees and drawdown.",
        "Its fill model is deliberately simple — which is exactly why it is a screening tool, not a confirmation tool."
      ]
    },
    pitfalls: [
      "**Off-by-one alignment.** The single most common bug in vectorised research.",
      "**No costs.** Turnover is the multiplier on every cost assumption.",
      "**Overlapping labels.** Inflates t-stats by roughly the square root of the overlap."
    ],
    exercise: {
      title: "Try it",
      items: [
        "Deliberately shift `fwd_ret` by one row and measure how much the Sharpe changes. Write an assertion that catches it.",
        "Sweep cost from 0 to 20 bps and plot the Sharpe decay.",
        "Re-run the same signal in the event engine and report the difference."
      ]
    },
    deeper: [
      { title: "vectorbt", author: "polakowo", url: "https://github.com/polakowo/vectorbt", note: "vectorised portfolio simulation" },
      { title: "NumPy for quants", author: "various", url: "https://numpy.org/doc/stable/user/absolute_beginners.html", note: "the array model" },
      { title: "Zipline", author: "Quantopian", url: "https://github.com/quantopian/zipline", note: "the event-based counterpart" }
    ]
  },

  {
    slug: "costs",
    title: "Costs, slippage and market impact",
    subtitle:
      "Alpha is what is left after the market charges you for the privilege of trading. Model the charge or you are modelling a fantasy.",
    minutes: 15,
    tags: ["transaction costs", "impact", "slippage", "Almgren-Chriss"],
    idea: [
      `There are three costs, and they behave differently. **Commissions** are fixed and known. **Spread** is paid when you cross. **Impact** is the part you cause: your own order moves the price against you, and it grows with size and urgency.`,
      `A minimal model is cost = commission + spread/2 + k * (size / ADV)^alpha. The square-root law (alpha ≈ 0.5) is the standard empirical shape for temporary impact; permanent impact is usually modelled as linear in participation.`,
      `The **Almgren–Chriss** framework separates the problem into a trade-off between impact (which grows with speed) and timing risk (which grows with slowness). The optimal trajectory is a smooth curve, not a single block.`,
      `The practical consequence is brutal: a strategy with a Sharpe of 1.5 at 1× turnover can be a Sharpe of 0.2 at 20× turnover. Cost is not a detail you add at the end; it is a design constraint that should shape the signal itself.`
    ],
    scene: {
      nodes: [
        { id: "alpha", x: -2, z: 0, color: "blue", glyph: "target", label: "Alpha", info: { title: "Alpha", body: ["Gross expected return per unit of risk. The thing you are trying to harvest."] } },
        { id: "size", x: -1, z: 0, color: "green", glyph: "box", label: "Order size", hidden: true, info: { title: "Order size", body: ["Size relative to average daily volume is the single best predictor of impact."] } },
        { id: "spread", x: 0, z: 0, color: "violet", glyph: "exchange", label: "Spread", info: { title: "Spread", body: ["Paid on crossing. For a market order it is a certain cost; for a limit order it is a risk."] } },
        { id: "impact", x: 1, z: 0, color: "orange", glyph: "pulse", label: "Impact", hidden: true, info: { title: "Impact", body: ["Temporary (reverts) and permanent (does not). Square-root in participation for the temporary part."] } },
        { id: "child", x: 2, z: 0, color: "teal", glyph: "split", label: "Child orders", info: { title: "Child orders", body: ["Slicing the parent order reduces impact but increases timing risk. The schedule is the decision."] } },
        { id: "net", x: 0, z: 2, color: "rose", glyph: "scale", label: "Net alpha", hidden: true, info: { title: "Net alpha", body: ["Gross alpha minus all costs. The only number that matters, and the one most often omitted."] } },
        { id: "urgency", x: 0, z: -2, color: "sand", glyph: "clock", label: "Urgency", hidden: true, info: { title: "Urgency", body: ["How fast you must finish. Urgency is a cost multiplier: double the speed, roughly 1.4× the impact."] } }
      ],
      links: [
        { from: "alpha", to: "size" },
        { from: "size", to: "impact" },
        { from: "spread", to: "net" },
        { from: "impact", to: "net" },
        { from: "child", to: "impact" },
        { from: "urgency", to: "child" }
      ]
    },
    steps: [
      { title: "Gross alpha", caption: "The expected return before costs. It is the numerator of every decision, and the easiest number to overstate.", focus: ["alpha"] },
      { title: "Size matters", caption: "Impact scales with participation in volume. A signal that works in 1,000 shares may not work in 100,000.", focus: ["size"], reveal: ["size"] },
      { title: "Cross the spread", caption: "Market orders pay the spread with certainty. Limit orders save it and take queue risk instead.", focus: ["spread"] },
      { title: "Your own impact", caption: "Temporary impact reverts; permanent impact does not. The square-root law is the standard first model.", focus: ["impact"], reveal: ["impact"] },
      { title: "Slice the order", caption: "Child orders trade impact against timing risk. The schedule is a risk decision, not an implementation detail.", focus: ["child"] },
      { title: "Net alpha", caption: "Subtract everything. If the number is negative, the strategy is a way of paying the market for the privilege of trading.", focus: ["net"], reveal: ["net"] },
      { title: "Urgency", caption: "Double the speed and you pay roughly 1.4× the impact. Urgency is a multiplier on every cost you model.", focus: ["urgency"], reveal: ["urgency"] }
    ],
    scratch: {
      lang: "python",
      file: "costs.py",
      code: `import numpy as np

def impact(participation: float, adv: float, k: float = 0.5,
           alpha: float = 0.5) -> float:
    """Square-root temporary impact, in return units.

    participation = order_size / adv
    """
    if adv <= 0:
        return 0.0
    return k * (participation ** alpha)

def total_cost_bps(participation, spread_bps=1.0, commission_bps=0.5,
                   k=0.5, alpha=0.5, permanent=0.05):
    temp = impact(participation, 1.0, k, alpha) * 10_000
    perm = permanent * participation * 10_000
    return commission_bps + spread_bps / 2 + temp + perm

def almgren_chriss(horizon, size, adv, k=0.5, lam=1e-6):
    """Optimal execution trajectory: trade early, but not all at once."""
    t = np.linspace(0, 1, horizon)
    # exponential decay solution of the AC trade-off
    kappa = np.sqrt(lam / max(k, 1e-12))
    remaining = size * (np.sinh(kappa * (1 - t)) / np.sinh(kappa))
    return np.diff(np.concatenate([[size], remaining])) * -1

def net_sharpe(gross_returns, turnover, **kw):
    cost = np.array([total_cost_bps(p, **kw) for p in turnover]) / 10_000
    net = gross_returns - cost
    return net.mean() / net.std(ddof=1) * np.sqrt(252)`,
      notes: [
        "The square-root law is an empirical regularity, not a law of nature. Fit `k` and `alpha` on your own fills.",
        "Almgren–Chriss gives a *shape*: the optimal schedule is a smooth exponential, not a block and not a naive TWAP.",
        "The last function is the whole lesson: compute the Sharpe *after* costs, and watch it collapse as participation rises."
      ]
    },
    field: {
      repo: "Almgren–Chriss (2000) / hftbacktest",
      url: "https://github.com/nkaz001/hftbacktest",
      title: "Impact in a queue-aware simulator",
      code: `# hftbacktest models the book, so impact is emergent:
# your own orders consume depth and shift the mid.
# The reduced-form alternative is the AC trajectory:
#   x(t) = size * sinh(kappa*(1-t)) / sinh(kappa)
# where kappa = sqrt(lambda / k) trades impact vs timing risk.`,
      notes: [
        "Queue-aware simulators produce impact endogenously; reduced-form models like Almgren–Chriss impose a shape. Both are useful, and they should agree in the small.",
        "The practical test: run your strategy at 1×, 5× and 20× ADV and plot net Sharpe. If it does not decay, your cost model is wrong."
      ]
    },
    pitfalls: [
      "**Filling at mid.** Assumes you are never the aggressor and never move the price.",
      "**Constant costs.** Impact is a function of participation, not a constant.",
      "**Ignoring timing risk.** Trading slowly reduces impact and increases exposure to price moves."
    ],
    exercise: {
      title: "Try it",
      items: [
        "Fit `k` and `alpha` to a set of your own simulated fills and compare to the textbook 0.5.",
        "Plot net Sharpe against participation from 0.1% to 50% of ADV.",
        "Implement a TWAP schedule and compare its cost to the Almgren–Chriss trajectory."
      ]
    },
    deeper: [
      { title: "Almgren & Chriss (2000)", author: "Quantitative Finance", url: "https://www.tandfonline.com/doi/abs/10.1080/14697680008757559", note: "optimal execution" },
      { title: "hftbacktest", author: "nkaz001", url: "https://github.com/nkaz001/hftbacktest", note: "emergent impact" },
      { title: "Market impact", author: "Wikipedia", url: "https://en.wikipedia.org/wiki/Market_impact", note: "the square-root law" }
    ]
  }
];