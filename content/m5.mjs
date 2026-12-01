// Module 05 — Execution. The machinery that turns an intention into a fill.
export default [
  {
    slug: "matching-engine",
    title: "Build a matching engine",
    subtitle:
      "Price–time priority, a few order types, and a loop that never stops. This is the heart of every exchange and every serious simulator.",
    minutes: 19,
    tags: ["matching engine", "order types", "price-time priority", "HFT"],
    idea: [
      `A matching engine is a **single-writer state machine**. Orders arrive in sequence, mutate the book, and emit trades. There is no concurrency inside the critical section: one thread, one book, one sequence number. That is not a limitation, it is the design.`,
      `The core data structure is a price level with a FIFO queue. In production this is usually a flat array of levels plus intrusive linked lists for O(1) add/remove; in Python a dict of deque is close enough to learn the semantics and 100× slower.`,
      `Order types are a small language: **limit** (rest at a price), **market** (take whatever is available), **IOC** (immediate-or-cancel), **FOK** (fill-or-kill), **post-only** (reject if you would cross), **iceberg** (show a slice). Each one is a different answer to "what do you want if you cannot trade immediately?".`,
      `The two things that separate a toy from a real engine are **integer prices** and **deterministic ordering**. Floats make equality tests treacherous; unordered iteration makes results unreproducible. Fix both before you optimise anything.`
    ],
    scene: {
      nodes: [
        { id: "gw", x: -2, z: 0, color: "blue", glyph: "terminal", label: "Gateway", info: { title: "Gateway", body: ["Validates and sequences inbound orders. Rejects malformed messages before they touch the book."] } },
        { id: "book", x: -1, z: 0, color: "violet", glyph: "layers", label: "Order book", hidden: true, info: { title: "Order book", body: ["Price levels with FIFO queues. The only mutable state in the system."] } },
        { id: "match", x: 0, z: 0, color: "orange", glyph: "exchange", label: "Matcher", info: { title: "Matcher", body: ["Walks the opposite side, emits fills, decrements sizes, removes empty levels."] } },
        { id: "trade", x: 1, z: 0, color: "green", glyph: "pulse", label: "Trade bus", hidden: true, info: { title: "Trade bus", body: ["Every fill is published with a sequence number. Downstream consumers must be idempotent."] } },
        { id: "risk", x: 2, z: 0, color: "rose", glyph: "shield", label: "Risk checks", info: { title: "Risk checks", body: ["Max order size, max position, fat-finger limits, self-trade prevention. Cheaper than an outage."] } },
        { id: "seq", x: 0, z: -2, color: "sand", glyph: "grid", label: "Sequence", hidden: true, info: { title: "Sequence number", body: ["A total order over every event. The only way to make a distributed system behave like a single book."] } },
        { id: "cancel", x: 0, z: 2, color: "teal", glyph: "filter", label: "Cancel / replace", hidden: true, info: { title: "Cancel / replace", body: ["Remove from the queue, or move to the back of the new price level. Replace is cancel + add, and it loses priority."] } }
      ],
      links: [
        { from: "gw", to: "book" },
        { from: "book", to: "match" },
        { from: "match", to: "trade" },
        { from: "risk", to: "match" },
        { from: "seq", to: "match" },
        { from: "cancel", to: "book" }
      ]
    },
    steps: [
      { title: "Inbound", caption: "Orders arrive at the gateway, are validated, and are assigned a sequence number.", focus: ["gw"] },
      { title: "The book", caption: "A price level is a FIFO queue. Add appends, cancel removes, and the inside is the min/max key.", focus: ["book"], reveal: ["book"] },
      { title: "Match", caption: "A marketable order walks the opposite side, emitting a fill per price level until it is done or the book is empty.", focus: ["match"] },
      { title: "Publish", caption: "Every fill goes to the trade bus with a sequence number. Consumers must handle duplicates and gaps.", focus: ["trade"], reveal: ["trade"] },
      { title: "Risk", caption: "Pre-trade checks run before the book is touched. A fat-finger limit is cheaper than a bad print.", focus: ["risk"] },
      { title: "Total order", caption: "The sequence number turns a concurrent world into a single, replayable history.", focus: ["seq"], reveal: ["seq"] },
      { title: "Cancel & replace", caption: "Replace is cancel plus add: you go to the back of the queue. That single fact drives most execution behaviour.", focus: ["cancel"], reveal: ["cancel"] }
    ],
    scratch: {
      lang: "python",
      file: "matching.py",
      code: `from collections import deque
from dataclasses import dataclass

@dataclass
class Order:
    oid: int
    side: str          # "B" or "A"
    price: int         # integer ticks
    qty: int
    kind: str = "LIMIT"  # LIMIT | MARKET | IOC | FOK

class MatchingEngine:
    def __init__(self):
        self.bids = {}   # price -> deque[Order]
        self.asks = {}
        self.seq = 0
        self.trades = []

    def _book(self, side):
        return self.bids if side == "B" else self.asks

    def _best(self, side):
        book = self._book(side)
        return max(book) if (side == "B" and book) else min(book) if book else None

    def _available(self, side):
        """Total size resting on the opposite side."""
        return sum(q.qty for level in self._book(side).values() for q in level)

    def on_order(self, o: Order):
        self.seq += 1
        opp = "A" if o.side == "B" else "B"
        remaining = o.qty
        fills = []

        # FOK must fill in full or not at all: check before mutating.
        if o.kind == "FOK" and self._available(opp) < o.qty:
            return []

        while remaining > 0:
            best = self._best(opp)
            if best is None:
                break
            if o.kind != "MARKET" and not self._crosses(o, best):
                break
            level = self._book(opp)[best]
            while level and remaining > 0:
                resting = level[0]
                take = min(remaining, resting.qty)
                remaining -= take
                resting.qty -= take
                self.seq += 1
                self.trades.append((self.seq, resting.oid, o.oid, best, take))
                fills.append((best, take))
                if resting.qty == 0:
                    level.popleft()
            if not level:
                del self._book(opp)[best]

        if remaining > 0 and o.kind in ("LIMIT", "FOK"):
            self._book(o.side).setdefault(o.price, deque()).append(
                Order(o.oid, o.side, o.price, remaining))
        return fills

    def _crosses(self, o, best):
        return o.price >= best if o.side == "B" else o.price <= best

    def cancel(self, oid):
        for book in (self.bids, self.asks):
            for price, level in list(book.items()):
                for i, o in enumerate(level):
                    if o.oid == oid:
                        del level[i]
                        if not level:
                            del book[price]
                        return True
        return False`,
      notes: [
        "The `while remaining > 0` loop is the matcher. Everything else is validation, sequencing and bookkeeping.",
        "`_crosses` is the only price comparison in the engine. With integer ticks it is exact; with floats it is a coin flip.",
        "Cancel is O(n) in this toy. Production uses intrusive linked lists and a hash map from order id to node for O(1)."
      ]
    },
    field: {
      repo: "NautilusTrader",
      url: "https://github.com/nautechsystems/nautilus_trader",
      title: "A production matching engine",
      code: `# NautilusTrader's simulated venue (paraphrased contract):
# - one book per instrument
# - price-time priority
# - order types: LIMIT, MARKET, STOP, MARKET_IF_TOUCHED
# - self-trade prevention, IOC/FOK, partial fills
# The Python API is a thin layer over a Rust core for speed.`,
      notes: [
        "NautilusTrader is the best open reference for a production-grade engine: Rust core, deterministic event log, full order-type coverage.",
        "The design lesson is the separation: a fast core with a narrow API, and a Python layer for strategy code."
      ]
    },
    pitfalls: [
      "**Float prices.** Use integer ticks. Always.",
      "**Non-deterministic iteration.** Sort or use insertion-ordered structures; never rely on dict order for matching semantics.",
      "**Losing priority on replace.** A replace is a cancel plus an add; if you keep the old queue position you are not modelling the venue."
    ],
    exercise: {
      title: "Try it",
      items: [
        "Add post-only: reject the order if it would cross the opposite best.",
        "Add iceberg: expose `display` size, refill the visible slice on a fill.",
        "Write a random-order simulator and assert that the book is always crossing-free after every event."
      ]
    },
    deeper: [
      { title: "NautilusTrader", author: "nautilus", url: "https://github.com/nautechsystems/nautilus_trader", note: "production engine" },
      { title: "hftbacktest", author: "nkaz001", url: "https://github.com/nkaz001/hftbacktest", note: "fast queue simulation" },
      { title: "Limit order book", author: "Wikipedia", url: "https://en.wikipedia.org/wiki/Limit_order_book", note: "the standard model" }
    ]
  },

  {
    slug: "market-making",
    title: "Market making and inventory risk",
    subtitle:
      "You earn the spread for providing immediacy, and you pay for it in adverse selection. The job is to stay in business long enough for the spread to add up.",
    minutes: 18,
    tags: ["market making", "Avellaneda-Stoikov", "inventory", "adverse selection"],
    idea: [
      `A market maker posts a bid and an ask and earns the spread when both fill. The risk is **adverse selection**: the other side knows something you do not, and fills you exactly when the price is about to move against you.`,
      `The classic model is **Avellaneda–Stoikov**. You have an inventory q, a risk aversion gamma, a volatility sigma and a time horizon T. The **reservation price** shifts away from your inventory: if you are long, you quote lower to encourage selling. The optimal spread widens with volatility and shrinks with time.`,
      `The two quotes are r ± (gamma * sigma^2 * (T - t) + (2/gamma) * log(1 + gamma/k)). The first term is compensation for risk; the second is the spread you need to overcome order flow.`,
      `In practice the model is a starting point, not an answer. Real market making adds queue position, latency, toxicity detection, and hard inventory limits. The limits are not optional: they are what turns a negative-expectancy day into a survivable one.`
    ],
    scene: {
      nodes: [
        { id: "mid", x: -2, z: 0, color: "blue", glyph: "chart", label: "Mid price", info: { title: "Mid price", body: ["The reference. Your quotes are centred on it, then skewed by inventory."] } },
        { id: "quotes", x: -1, z: 0, color: "green", glyph: "exchange", label: "Two-sided quote", hidden: true, info: { title: "Two-sided quote", body: ["Bid and ask around the reservation price. The distance between them is your compensation."] } },
        { id: "fills", x: 0, z: 0, color: "violet", glyph: "check", label: "Fills", info: { title: "Fills", body: ["Each fill changes inventory. The distribution of fills is not symmetric: toxic flow arrives in bursts."] } },
        { id: "inv", x: 1, z: 0, color: "orange", glyph: "box", label: "Inventory", hidden: true, info: { title: "Inventory", body: ["The position you are carrying. Risk grows with its absolute value; the quote must respond."] } },
        { id: "skew", x: 2, z: 0, color: "teal", glyph: "scale", label: "Skew", info: { title: "Skew", body: ["Long inventory: lower both quotes. Short inventory: raise them. The skew is the control loop."] } },
        { id: "tox", x: 0, z: 2, color: "rose", glyph: "alert", label: "Toxic flow", hidden: true, info: { title: "Toxic flow", body: ["Informed traders who fill you and immediately move the price. Detect it by short-horizon markout."] } },
        { id: "limits", x: 0, z: -2, color: "sand", glyph: "shield", label: "Risk limits", hidden: true, info: { title: "Risk limits", body: ["Hard inventory caps and auto-unwind. The difference between a bad week and a fund that no longer exists."] } }
      ],
      links: [
        { from: "mid", to: "quotes" },
        { from: "quotes", to: "fills" },
        { from: "fills", to: "inv" },
        { from: "inv", to: "skew" },
        { from: "skew", to: "quotes" },
        { from: "tox", to: "fills" },
        { from: "limits", to: "inv" }
      ]
    },
    steps: [
      { title: "Reference", caption: "Every quote is anchored to a mid. Get the anchor wrong and the spread is just a donation.", focus: ["mid"] },
      { title: "Quote both sides", caption: "Two prices, one spread. You are selling immediacy and buying inventory risk.", focus: ["quotes"], reveal: ["quotes"] },
      { title: "Get filled", caption: "Fills are the revenue and the risk. They arrive asymmetrically, and the asymmetry is information.", focus: ["fills"] },
      { title: "Carry inventory", caption: "Inventory is the state variable. Its sign and size determine your next quote.", focus: ["inv"], reveal: ["inv"] },
      { title: "Skew the quote", caption: "Long: quote lower. Short: quote higher. The reservation price is the control law.", focus: ["skew"] },
      { title: "Toxic flow", caption: "Some counterparties know more than you. Markout your fills over 1s/10s/60s and you will see who they are.", focus: ["tox"], reveal: ["tox"] },
      { title: "Hard limits", caption: "Inventory caps and auto-unwind are not risk management theatre. They are the reason you are still trading next month.", focus: ["limits"], reveal: ["limits"] }
    ],
    scratch: {
      lang: "python",
      file: "mm.py",
      code: `import numpy as np

def avellaneda_stoikov(mid, sigma, T, t, q, gamma=0.1, k=1.5):
    """Reservation price and optimal spread (Avellaneda & Stoikov 2008)."""
    tau = max(T - t, 1e-9)
    r = mid - q * gamma * sigma ** 2 * tau
    spread = gamma * sigma ** 2 * tau + (2 / gamma) * np.log(1 + gamma / k)
    return r - spread / 2, r + spread / 2

def simulate(sigma=0.01, dt=1 / 252, T=1.0, q=0, gamma=0.1, k=1.5,
             n=2000, seed=0):
    rng = np.random.default_rng(seed)
    mid = 100.0
    cash, inventory, pnl = 0.0, 0, []
    for i in range(n):
        t = i * dt
        bid, ask = avellaneda_stoikov(mid, sigma, T, t, inventory, gamma, k)
        mid *= np.exp(rng.normal(-0.5 * sigma ** 2 * dt, sigma * np.sqrt(dt)))
        # naive fill model: price crosses the quote
        if rng.random() < 0.5 and mid <= bid:
            inventory += 1; cash -= bid
        elif rng.random() < 0.5 and mid >= ask:
            inventory -= 1; cash += ask
        pnl.append(cash + inventory * mid)
    return np.array(pnl)

if __name__ == "__main__":
    pnl = simulate()
    print("final pnl", round(pnl[-1], 2), "max dd", round(pnl.max() - pnl.min(), 2))`,
      notes: [
        "The reservation price `r = mid - q * gamma * sigma^2 * tau` is the whole idea: inventory is a cost, and the quote compensates for it.",
        "The fill model here is deliberately naive (price crosses the quote). Real fill probability depends on queue position — see the microstructure lesson.",
        "Run it with `gamma` too low and the inventory explodes; too high and the spread is so wide you never trade. That trade-off is the job."
      ]
    },
    field: {
      repo: "hftbacktest market-making examples",
      url: "https://github.com/nkaz001/hftbacktest",
      title: "Queue-aware market making",
      code: `# In a queue-aware simulator the MM must model:
# - queue position at each price
# - cancellation/replacement latency
# - markout P&L per fill (1s, 10s, 60s)
# The Avellaneda-Stoikov quotes are the starting point;
# the queue model decides whether they actually fill.`,
      notes: [
        "hftbacktest ships market-making examples that model the book, so the fill probability is emergent rather than assumed.",
        "Markout P&L is the standard diagnostic: if your fills are profitable at 1s but negative at 60s, you are being run over."
      ]
    },
    pitfalls: [
      "**Assuming symmetric fills.** They are not; informed flow is one-sided.",
      "**No inventory limit.** One trending day can end the strategy.",
      "**Ignoring latency.** A quote that is 5 ms stale is a free option for someone else."
    ],
    exercise: {
      title: "Try it",
      items: [
        "Sweep `gamma` from 0.01 to 1.0 and plot final P&L and max inventory.",
        "Add a markout table (1s, 10s, 60s) per fill and identify the toxic counterparties.",
        "Add a hard inventory cap of ±50 and an auto-unwind that crosses the spread."
      ]
    },
    deeper: [
      { title: "Avellaneda & Stoikov (2008)", author: "Quantitative Finance", url: "https://www.tandfonline.com/doi/abs/10.1080/14697680802404928", note: "the original model" },
      { title: "hftbacktest", author: "nkaz001", url: "https://github.com/nkaz001/hftbacktest", note: "queue-aware MM" },
      { title: "Trading and Exchanges", author: "Larry Harris", url: "https://www.goodreads.com/book/show/1000353.Trading_and_Exchanges", note: "who you are trading against" }
    ]
  },

  {
    slug: "execution-algos",
    title: "TWAP, VWAP and Almgren–Chriss",
    subtitle:
      "A parent order is a schedule, not a market order. How you slice it determines both your impact and your exposure.",
    minutes: 15,
    tags: ["execution", "TWAP", "VWAP", "implementation shortfall"],
    idea: [
      `When you need to trade size, you face a trade-off. Trade fast and you pay impact. Trade slow and you carry **timing risk**: the price drifts while you work. **Implementation shortfall** is the sum of both, measured against the decision price.`,
      `**TWAP** slices the order evenly over time. It is simple, predictable, and easy to game: a recognisable schedule lets others trade ahead of you. **VWAP** slices in proportion to expected volume, which is usually a better fit to the market's rhythm.`,
      `**Almgren–Chriss** formalises the trade-off. With temporary impact and a risk penalty, the optimal trajectory is a smooth exponential decay: trade more at the start, taper to the end. The shape depends on your risk aversion and the impact coefficient.`,
      `The benchmark matters as much as the schedule. **Arrival price** is the decision price; **VWAP** is the volume-weighted average over the window. A schedule that beats arrival but loses to VWAP is not obviously good.`
    ],
    scene: {
      nodes: [
        { id: "parent", x: -2, z: 0, color: "blue", glyph: "box", label: "Parent order", info: { title: "Parent order", body: ["The full size you want to trade, with a deadline and a benchmark."] } },
        { id: "schedule", x: -1, z: 0, color: "green", glyph: "clock", label: "Schedule", hidden: true, info: { title: "Schedule", body: ["The slice plan: TWAP (uniform), VWAP (volume-shaped), or AC (exponential)."] } },
        { id: "children", x: 0, z: 0, color: "violet", glyph: "split", label: "Child orders", info: { title: "Child orders", body: ["Sent to the venue through the EMS. Each child has its own type and limit."] } },
        { id: "fills", x: 1, z: 0, color: "orange", glyph: "check", label: "Fills", hidden: true, info: { title: "Fills", body: ["Actual executions. The gap between the schedule and the fills is your execution quality."] } },
        { id: "bench", x: 2, z: 0, color: "teal", glyph: "target", label: "Benchmark", info: { title: "Benchmark", body: ["Arrival price or interval VWAP. Without a benchmark, 'good execution' is an opinion."] } },
        { id: "impact", x: 0, z: 2, color: "rose", glyph: "pulse", label: "Impact", hidden: true, info: { title: "Impact", body: ["Your own footprint. Slower trading reduces it; the schedule is the control."] } },
        { id: "risk", x: 0, z: -2, color: "sand", glyph: "risk", label: "Timing risk", hidden: true, info: { title: "Timing risk", body: ["The variance of the price while you work. Faster trading reduces it."] } }
      ],
      links: [
        { from: "parent", to: "schedule" },
        { from: "schedule", to: "children" },
        { from: "children", to: "fills" },
        { from: "fills", to: "bench" },
        { from: "impact", to: "schedule" },
        { from: "risk", to: "schedule" }
      ]
    },
    steps: [
      { title: "Parent", caption: "The full order, the deadline, the benchmark. Everything else is implementation.", focus: ["parent"] },
      { title: "Schedule", caption: "TWAP is uniform; VWAP follows expected volume; Almgren–Chriss decays exponentially. The schedule is the strategy.", focus: ["schedule"], reveal: ["schedule"] },
      { title: "Children", caption: "Slices go to the venue through the EMS. Each child is a real order with real queue risk.", focus: ["children"] },
      { title: "Fills", caption: "Actual executions versus planned slices. The difference is where execution quality is measured.", focus: ["fills"], reveal: ["fills"] },
      { title: "Benchmark", caption: "Arrival price or interval VWAP. Pick one before you trade, not after.", focus: ["bench"] },
      { title: "Impact", caption: "Your footprint pushes the price. Slower is cheaper, up to the point where timing risk dominates.", focus: ["impact"], reveal: ["impact"] },
      { title: "Timing risk", caption: "The other side of the trade-off: the longer you work, the more the market can move without you.", focus: ["risk"], reveal: ["risk"] }
    ],
    scratch: {
      lang: "python",
      file: "algos.py",
      code: `import numpy as np

def twap_slices(size, n):
    """Uniform slices; the remainder goes on the last slice."""
    base = size // n
    slices = [base] * n
    slices[-1] += size - base * n
    return slices

def vwap_slices(size, expected_volume):
    """Slice in proportion to expected volume."""
    ev = np.asarray(expected_volume, dtype=float)
    w = ev / ev.sum()
    raw = w * size
    slices = np.floor(raw).astype(int)
    slices[-1] += size - slices.sum()
    return slices.tolist()

def almgren_chriss_slices(size, horizon, k=0.5, lam=1e-6):
    """Exponential decay: trade early, taper to the end."""
    kappa = np.sqrt(lam / max(k, 1e-12))
    t = np.linspace(0, 1, horizon + 1)
    remaining = size * np.sinh(kappa * (1 - t)) / np.sinh(kappa)
    return (-np.diff(remaining)).round().astype(int).tolist()

def implementation_shortfall(arrival, fills, benchmark="arrival"):
    """fills: list of (price, qty)."""
    total = sum(q for _, q in fills)
    if total == 0:
        return 0.0
    avg = sum(p * q for p, q in fills) / total
    return avg - arrival`,
      notes: [
        "TWAP is the baseline; VWAP is usually better because volume is not uniform; Almgren–Chriss is better still when you have a risk model.",
        "`implementation_shortfall` is measured against the arrival price. Report it in basis points and compare to the interval VWAP as well.",
        "The remainder handling (`slices[-1] += ...`) is not a detail: rounding errors accumulate into untraded size."
      ]
    },
    field: {
      repo: "QuantConnect Lean",
      url: "https://github.com/QuantConnect/Lean",
      title: "Execution models in an open engine",
      code: `# Lean's execution model (paraphrased):
# - spread + slippage + volume limits
# - each order is routed through an execution model
# - models: constant, volume-share, impact-aware
# The API shape:
#   execution = VolumeShareSlippageModel(volume_limit=0.025)`,
      notes: [
        "Lean is a full open-source engine with execution models you can swap, which makes it a good place to see the abstractions in context.",
        "The volume-participation limit (2.5% of bar volume) is the single most important realism knob."
      ]
    },
    pitfalls: [
      "**Trading the whole order at once.** Impact is not linear and the market notices.",
      "**No benchmark.** You cannot tell good execution from luck.",
      "**Ignoring the remainder.** Untraded size is a silent cost."
    ],
    exercise: {
      title: "Try it",
      items: [
        "Simulate a 10×ADV order with TWAP, VWAP and Almgren–Chriss and compare shortfall.",
        "Add a volume-participation cap of 5% and re-run.",
        "Compute the markout of each child fill at 1 minute and see which schedule is being picked off."
      ]
    },
    deeper: [
      { title: "Almgren & Chriss (2000)", author: "Quantitative Finance", url: "https://www.tandfonline.com/doi/abs/10.1080/14697680008757559", note: "optimal execution" },
      { title: "QuantConnect Lean", author: "QuantConnect", url: "https://github.com/QuantConnect/Lean", note: "open execution models" },
      { title: "Implementation shortfall", author: "Wikipedia", url: "https://en.wikipedia.org/wiki/Implementation_shortfall", note: "the benchmark" }
    ]
  }
];