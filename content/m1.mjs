// Module 01 — Foundations. Two lessons on what a market actually is.
export default [
  {
    slug: "market-microstructure",
    title: "The order book is the market",
    subtitle:
      "Prices are not numbers that arrive from nowhere. They are the last trade of a queue, and the queue is the thing you are really trading.",
    minutes: 15,
    tags: ["microstructure", "limit order book", "priority"],
    idea: [
      `A chart shows you one number per bar. The market is not one number: it is a **limit order book** — a list of resting orders to buy at every price and to sell at every price, each with a size and a position in a queue. The "price" you see is just the last trade that happened to clear.`,
      `Two rules make the whole machine work. **Price priority**: better prices trade first. **Time priority**: at the same price, the order that arrived first trades first. Everything else in this course — market making, impact, slippage, queue position — is downstream of those two sentences.`,
      `The **spread** is the gap between the best bid and the best ask. It is the price of immediacy: cross it and you pay it, sit inside it and you earn it (until someone picks you off). Depth tells you how much size sits behind the touch; the **tick size** is the smallest price increment the venue allows, and it decides whether queue-jumping is even possible.`,
      `Traders who ignore the book trade a fiction. A backtest that fills you at the mid price is assuming you can be both buyer and seller at once, instantly, in unlimited size. The rest of this module is about replacing that fiction with mechanics.`
    ],
    scene: {
      nodes: [
        { id: "buyers", x: -2, z: 0, color: "green", glyph: "wallet", label: "Buyers", info: { title: "Buyers", body: ["Buy orders rest on the bid side. A buyer who wants certainty pays the spread by sending a marketable limit order; a buyer who wants the spread waits in the queue."] } },
        { id: "sellers", x: 2, z: 0, color: "rose", glyph: "coin", label: "Sellers", info: { title: "Sellers", body: ["Sell orders rest on the ask side. The same trade-off applies: cross the spread for immediacy, or queue for a better price and accept that you may never fill."] } },
        { id: "exchange", x: 0, z: 0, color: "blue", glyph: "exchange", label: "Matching engine", info: { title: "Matching engine", body: ["The venue's single-writer process. It applies price–time priority, emits trade prints and updates the book. One process, one sequence number, total order."] } },
        { id: "book", x: 0, z: 2, color: "violet", glyph: "layers", label: "Limit order book", hidden: true, info: { title: "Limit order book", body: ["Two sorted sides. The inside (best bid / best ask) is what the market sees; the depth behind it is what actually absorbs your size."] } },
        { id: "tape", x: 0, z: -2, color: "orange", glyph: "pulse", label: "Tape / trades", hidden: true, info: { title: "Tape", body: ["The trade prints. Each print has a price, a size, an aggressor side and a timestamp. The tape is history; the book is the current state."] } },
        { id: "queue", x: 2, z: 2, color: "teal", glyph: "grid", label: "Queue position", hidden: true, info: { title: "Queue position", body: ["Your rank at your price. If 4,000 shares are ahead of you and 500 arrive, you do not trade. Queue position is the real state variable of a resting order."] } },
        { id: "hidden", x: -2, z: -2, color: "sand", glyph: "box", label: "Hidden liquidity", hidden: true, info: { title: "Hidden liquidity", body: ["Iceberg and reserve orders expose a slice and hide the rest. The visible book understates true depth — which is why size can vanish exactly when you need it."] } }
      ],
      links: [
        { from: "buyers", to: "exchange" },
        { from: "sellers", to: "exchange" },
        { from: "exchange", to: "book" },
        { from: "exchange", to: "tape" },
        { from: "hidden", to: "book" },
        { from: "queue", to: "book" }
      ]
    },
    steps: [
      { title: "Two sides", caption: "Every market is two queues: buyers resting on the bid, sellers resting on the ask. The chart you see is a summary of these two queues.", focus: ["buyers", "sellers"] },
      { title: "The book", caption: "Orders land in the book, sorted by price then time. The best bid and best ask form the inside; the spread is the distance between them.", focus: ["exchange", "book"], reveal: ["book"] },
      { title: "Matching", caption: "When a marketable order arrives it walks the book, trading at each resting price until it is filled or the book is empty. Every fill prints to the tape.", focus: ["exchange", "tape"], reveal: ["tape"] },
      { title: "Priority", caption: "Price first, then time. The queue ahead of you is the reason a resting order is not a promise of a fill — it is a place in line.", focus: ["queue", "book"], reveal: ["queue"] },
      { title: "What you cannot see", caption: "Iceberg orders hide size. The book you see is a lower bound on depth, and the hidden part is the part that disappears when you reach for it.", focus: ["hidden", "book"], reveal: ["hidden"] }
    ],
    scratch: {
      lang: "python",
      file: "book.py",
      code: `from collections import defaultdict, deque
from dataclasses import dataclass, field

@dataclass
class Book:
    bids: dict = field(default_factory=lambda: defaultdict(deque))  # price -> queue
    asks: dict = field(default_factory=lambda: defaultdict(deque))
    trades: list = field(default_factory=list)

    def add(self, side, price, qty, order_id):
        """Rest an order. Returns a list of fills (price, qty)."""
        book = self.bids if side == "BID" else self.asks
        book[price].append([order_id, qty])
        return []

    def best_bid(self):
        return max(self.bids) if self.bids else None

    def best_ask(self):
        return min(self.asks) if self.asks else None

    def spread(self):
        b, a = self.best_bid(), self.best_ask()
        return (a - b) if (b is not None and a is not None) else None

    def market_buy(self, qty):
        """Walk the ask side in price-time order."""
        fills = []
        for price in sorted(self.asks):
            while self.asks[price] and qty > 0:
                order_id, resting = self.asks[price][0]
                take = min(qty, resting)
                resting -= take
                qty -= take
                fills.append((price, take))
                self.trades.append((price, take, "BUY"))
                if resting == 0:
                    self.asks[price].popleft()
            if not self.asks[price]:
                del self.asks[price]
            if qty == 0:
                break
        return fills

    def depth(self, levels=5):
        bids = sorted(self.bids, reverse=True)[:levels]
        asks = sorted(self.asks)[:levels]
        return ([(p, sum(q for _, q in self.bids[p])) for p in bids],
                [(p, sum(q for _, q in self.asks[p])) for p in asks])`,
      notes: [
        "**Two dictionaries of deques** is all a book is. `dict` gives O(1) access by price; `deque` gives O(1) append and popleft, which is exactly the queue semantics you need.",
        "The important design choice is that a price level is a *queue of orders*, not a single number. Aggregating size into one float destroys time priority and makes queue position unmodellable.",
        "This is deliberately minimal: no cancels, no partial-fill book updates, no sequence numbers. The next lesson adds the plumbing that makes it a real feed."
      ]
    },
    field: {
      repo: "hftbacktest (nkaz001)",
      url: "https://github.com/nkaz001/hftbacktest",
      title: "Queue-aware backtesting",
      code: `# The idea, as used by queue-aware backtesters:
# each order carries a queue position, and a fill happens only
# when the queue ahead of it is cleared by incoming volume.
class QueueModel:
    def __init__(self, book):
        self.book = book
        self.queue = {}          # order_id -> shares ahead

    def on_trade(self, price, qty, aggressor):
        for oid in list(self.queue):
            if self.queue[oid] > 0:
                self.queue[oid] = max(0, self.queue[oid] - qty)

    def on_order(self, oid, price, qty):
        ahead = self.book.size_at(price)
        self.queue[oid] = ahead`,
      notes: [
        "Projects such as hftbacktest and NautilusTrader model the book at the individual-order level precisely because aggregate-volume backtests overstate fill probability for resting orders.",
        "The lesson to steal: **store queue position, not just size**. It is the difference between a backtest that flatters you and one that survives contact with a real venue."
      ]
    },
    table: {
      head: ["Term", "What it means", "Why a trader cares"],
      rows: [
        ["Spread", "best ask − best bid", "the cost of crossing; the reward for providing"],
        ["Depth", "size resting at each price", "how much you can trade before moving the market"],
        ["Tick size", "minimum price increment", "whether queue-jumping and sub-penny pricing exist"],
        ["Queue", "orders ahead at your price", "your real probability of filling"],
        ["Adverse selection", "getting filled right before the price moves", "why market making loses money when it is run naively"]
      ]
    },
    pitfalls: [
      "**Filling at the mid.** If your backtest assumes a fill at the midpoint, you have assumed a free option. Model the queue or pay the spread.",
      "**Ignoring tick size.** A model that lets you price at 100.0001 when the tick is 0.01 is not a model of the venue.",
      "**Treating the book as static.** Depth replenishes and vanishes. A snapshot is a photograph of a moving object."
    ],
    exercise: {
      title: "Try it",
      items: [
        "Add a `cancel(order_id)` method that removes an order from its price queue and deletes the level when empty.",
        "Add a market *sell* that walks the bid side, and assert that `spread()` is unchanged by a trade that does not cross.",
        "Simulate 1,000 random orders and check the invariant: the sum of queue sizes at a price equals the size you would see in the depth snapshot."
      ]
    },
    deeper: [
      { title: "Trading and Exchanges", author: "Larry Harris", url: "https://www.goodreads.com/book/show/1000353.Trading_and_Exchanges", note: "the canonical microstructure text" },
      { title: "hftbacktest", author: "nkaz001", url: "https://github.com/nkaz001/hftbacktest", note: "queue-position-accurate simulation" },
      { title: "NautilusTrader docs", author: "nautilus", url: "https://nautilustrader.io/docs/", note: "production-grade order book and matching" }
    ]
  },

  {
    slug: "market-data",
    title: "Feeds, timestamps and the shape of data",
    subtitle:
      "A tick is not a row. It is an event with a venue, a sequence number, an event time and an ingest time — and confusing the last two is how look-ahead bias is born.",
    minutes: 14,
    tags: ["market data", "timestamps", "L2", "sequence"],
    idea: [
      `Market data comes in layers. **L1** is the inside: best bid, best ask, last trade. **L2** is depth by price level. **L3** is every individual order. Each layer answers a different question, and each one is a different amount of data — L3 can be 10–50× L1.`,
      `Every message carries at least two clocks. **Event time** is when the exchange says it happened. **Ingest time** is when your process received it. They differ by microseconds in the same datacentre and by milliseconds over the public internet. If you sort or join on ingest time, you have built a machine that knows the future.`,
      `Feeds are not clean. They gap, they duplicate, they replay, they reset at the open. A production handler tracks a **sequence number** per channel, detects gaps, requests recovery, and only then marks the data complete. Research code that silently drops gaps produces results that cannot be reproduced.`,
      `The practical shape of the problem: normalise many venue-specific protocols into one canonical event, timestamp it with the venue clock, partition it by day and symbol, and make it replayable. Everything in the rest of the course reads from that layer.`
    ],
    scene: {
      nodes: [
        { id: "venue", x: -2, z: 0, color: "blue", glyph: "bank", label: "Venue", info: { title: "Venue", body: ["The exchange or dark pool. Emits a binary protocol (ITCH, OUCH, FIX, SBE) with sequence numbers and nanosecond timestamps."] } },
        { id: "gw", x: -1, z: 0, color: "teal", glyph: "cpu", label: "Gateway", hidden: true, info: { title: "Gateway", body: ["Terminates the wire protocol, checks sequence continuity, and forwards decoded messages. The first place a gap can be detected."] } },
        { id: "norm", x: 0, z: 0, color: "violet", glyph: "filter", label: "Normaliser", info: { title: "Normaliser", body: ["Maps every venue onto one canonical schema: symbol, event_time, side, price, size, flags. This is the contract every downstream model depends on."] } },
        { id: "store", x: 1, z: 0, color: "green", glyph: "db", label: "Store", hidden: true, info: { title: "Store", body: ["Partitioned by day and symbol, compressed, immutable. Columnar formats (Parquet, ClickHouse, kdb+) make scans cheap."] } },
        { id: "clock", x: 0, z: -2, color: "orange", glyph: "clock", label: "Clock sync", hidden: true, info: { title: "Clock sync", body: ["PTP (IEEE 1588) or GPS-disciplined NTP keeps your ingest clock within microseconds of the venue. Without it, latency measurement is noise."] } },
        { id: "research", x: 2, z: 0, color: "sand", glyph: "chart", label: "Research", info: { title: "Research", body: ["Reads the canonical store. Must see data exactly as it was known at decision time — no restatements, no future rows."] } }
      ],
      links: [
        { from: "venue", to: "gw" },
        { from: "gw", to: "norm" },
        { from: "norm", to: "store" },
        { from: "store", to: "research" },
        { from: "clock", to: "gw" }
      ]
    },
    steps: [
      { title: "The wire", caption: "A venue emits a binary stream of events. It is fast, compact and completely unforgiving about ordering.", focus: ["venue"] },
      { title: "Decode & check", caption: "The gateway decodes and checks sequence numbers. A gap is not a cosmetic problem: it is missing information you must recover before you can trust the book.", focus: ["gw"], reveal: ["gw"] },
      { title: "One schema", caption: "The normaliser collapses every protocol into one canonical event. Downstream code should never learn what ITCH or SBE is.", focus: ["norm"] },
      { title: "Persist", caption: "Partitioned, compressed, immutable storage. Replay is the feature: the same bytes must produce the same book, forever.", focus: ["store"], reveal: ["store"] },
      { title: "Two clocks", caption: "Event time is truth; ingest time is when you found out. Synchronise the second to the first, or every latency number you compute is fiction.", focus: ["clock", "gw"], reveal: ["clock"] }
    ],
    scratch: {
      lang: "python",
      file: "feed.py",
      code: `from dataclasses import dataclass
from typing import Iterator

@dataclass(frozen=True)
class Tick:
    ts_event: int      # nanoseconds, venue clock
    ts_recv: int       # nanoseconds, our clock
    symbol: str
    side: str          # "B" / "A" / "T"
    price: int         # integer ticks — never float
    size: int
    seq: int

class SequenceGuard:
    """Detect gaps and duplicates before they poison a backtest."""
    def __init__(self):
        self.expected = {}

    def accept(self, t: Tick) -> bool:
        exp = self.expected.get(t.symbol)
        if exp is None:
            self.expected[t.symbol] = t.seq + 1
            return True
        if t.seq == exp:
            self.expected[t.symbol] = exp + 1
            return True
        if t.seq < exp:
            return False              # duplicate / replay
        self.expected[t.symbol] = t.seq + 1
        return False                  # gap: caller must recover

def normalise(raw: Iterator[dict]) -> Iterator[Tick]:
    guard = SequenceGuard()
    for m in raw:
        t = Tick(
            ts_event=m["ts_event"],
            ts_recv=__import__("time").time_ns(),
            symbol=m["symbol"],
            side=m["side"],
            price=int(round(m["price"] * 10_000)),  # 1/10000 tick units
            size=int(m["size"]),
            seq=int(m["seq"]),
        )
        if guard.accept(t):
            yield t`,
      notes: [
        "**Integers, not floats.** Prices are `int` in tick units. `0.1 + 0.2 != 0.3` has ended more than one backtest.",
        "The guard makes gaps *visible*. A silent `continue` on a bad sequence is how a research pipeline becomes unreproducible.",
        "Normalising at ingest means every model downstream sees one schema. The cost is a decode step; the benefit is that you can change venues without rewriting research."
      ]
    },
    field: {
      repo: "ArcticDB / ClickHouse / kdb+",
      url: "https://github.com/man-group/ArcticDB",
      title: "Research stores for tick data",
      code: `# ArcticDB-style: versioned, columnar, point-in-time correct reads.
# The API shape that matters for research:
store = Arctic("lmdb://data")
lib = store.get_library("ticks")
lib.write("AAPL.NORMALISED", df, metadata={"schema": 3})

# Read exactly what was known at time T (no future restatements):
snapshot = lib.read("AAPL.NORMALISED", as_of="2024-05-01T00:00:00Z")`,
      notes: [
        "Man Group's ArcticDB and kdb+ are the two reference designs for tick storage: columnar, partitioned, versioned.",
        "The key research feature is **versioned reads** — `as_of` a timestamp — which is the storage-level implementation of point-in-time correctness."
      ]
    },
    pitfalls: [
      "**Sorting by ingest time.** You get a backtest that trades on information that had not arrived yet.",
      "**Dropping gaps silently.** Recover or fail loudly; never interpolate a missing book update.",
      "**Float prices.** Use integer ticks or `Decimal`. Equality on floats is a bug generator."
    ],
    exercise: {
      title: "Try it",
      items: [
        "Extend `SequenceGuard` to emit a `Gap(symbol, from_seq, to_seq)` object instead of a bare `False`.",
        "Write a `replay(events)` function that rebuilds the book from a list of ticks and assert it matches the live book.",
        "Measure `ts_recv - ts_event` over a day and plot the distribution. Explain the spikes."
      ]
    },
    deeper: [
      { title: "ArcticDB", author: "Man Group", url: "https://github.com/man-group/ArcticDB", note: "versioned columnar store" },
      { title: "ClickHouse docs", author: "ClickHouse", url: "https://clickhouse.com/docs", note: "columnar OLAP for tick scans" },
      { title: "IEEE 1588 PTP", author: "IEEE", url: "https://en.wikipedia.org/wiki/Precision_Time_Protocol", note: "microsecond clock sync" }
    ]
  }
];