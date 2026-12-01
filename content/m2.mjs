// Module 02 — Data. Turning a firehose into something a model can trust.
export default [
  {
    slug: "tick-pipeline",
    title: "Build a tick pipeline that survives",
    subtitle:
      "Capture, decode, normalise, partition, store, replay. The boring layer that decides whether every result in this course is real.",
    minutes: 16,
    tags: ["data engineering", "parquet", "replay", "partitioning"],
    idea: [
      `A tick pipeline has one job: turn an unbounded, out-of-order, occasionally-broken stream into a **replayable, partitioned, immutable** dataset. Everything else — features, signals, backtests — is a view over that dataset.`,
      `The classic mistake is to build a pipeline that only works forwards. Research needs to go backwards: *what did the book look like at 14:32:05.123 on a Tuesday in March?* That requires **event-time partitioning** and **versioned writes**, not a folder of CSVs named by ingest date.`,
      `The second mistake is coupling. If your feature code reads the raw venue protocol, you can never change venues. Put a **canonical schema** in the middle and make the raw layer replaceable.`,
      `The third mistake is forgetting volume. A single liquid US equity can produce 10–100 million events a day. Columnar formats with per-column compression, plus partition pruning by day and symbol, are the difference between a query that takes 200 ms and one that takes 40 minutes.`
    ],
    scene: {
      nodes: [
        { id: "capture", x: -2, z: 0, color: "blue", glyph: "feed", label: "Capture", info: { title: "Capture", body: ["Raw pcap or binary log, written once, never mutated. This is your ground truth and your only defence against a bad decode."] } },
        { id: "decode", x: -1, z: 0, color: "teal", glyph: "terminal", label: "Decode", hidden: true, info: { title: "Decode", body: ["Turns bytes into typed messages. Keep the raw offset so any decoded row can be traced back to the packet."] } },
        { id: "normal", x: 0, z: 0, color: "violet", glyph: "filter", label: "Normalise", info: { title: "Normalise", body: ["One canonical schema. Prices as integer ticks, timestamps in UTC nanoseconds, symbols in one convention."] } },
        { id: "partition", x: 1, z: 0, color: "green", glyph: "grid", label: "Partition", hidden: true, info: { title: "Partition", body: ["By event date and symbol. Partition pruning is what makes a 10-billion-row table queryable."] } },
        { id: "store", x: 2, z: 0, color: "sand", glyph: "db", label: "Store", info: { title: "Store", body: ["Parquet files, one per partition, with a manifest. Immutable: new writes create new versions, never edits."] } },
        { id: "replay", x: 0, z: 2, color: "orange", glyph: "clock", label: "Replay", hidden: true, info: { title: "Replay", body: ["Rebuild any historical state from the raw log. If you cannot replay, you cannot debug."] } },
        { id: "schema", x: 0, z: -2, color: "rose", glyph: "book", label: "Schema registry", hidden: true, info: { title: "Schema registry", body: ["Versioned contracts between producer and consumer. A schema change is a migration, not a surprise."] } }
      ],
      links: [
        { from: "capture", to: "decode" },
        { from: "decode", to: "normal" },
        { from: "normal", to: "partition" },
        { from: "partition", to: "store" },
        { from: "store", to: "replay" },
        { from: "schema", to: "normal" }
      ]
    },
    steps: [
      { title: "Capture raw", caption: "Write the bytes before you interpret them. Raw capture is the only thing that lets you re-decode after a bug fix.", focus: ["capture"] },
      { title: "Decode", caption: "Bytes to messages, with byte offsets retained. Every row in the store should be traceable to an offset in the raw log.", focus: ["decode"], reveal: ["decode"] },
      { title: "Canonical schema", caption: "One schema for every venue. Integer ticks, UTC nanoseconds, one symbol convention. This is the contract.", focus: ["normal"] },
      { title: "Partition", caption: "Partition by event date and symbol so a query touches 1% of the data instead of 100%.", focus: ["partition"], reveal: ["partition"] },
      { title: "Store & replay", caption: "Immutable columnar files plus a manifest. Replay is not a nice-to-have: it is how you debug a signal that worked last month.", focus: ["store", "replay"], reveal: ["replay"] },
      { title: "Version the contract", caption: "A schema registry turns a breaking change into a migration with a version number.", focus: ["schema"], reveal: ["schema"] }
    ],
    scratch: {
      lang: "python",
      file: "pipeline.py",
      code: `import json, gzip, datetime
from pathlib import Path
from dataclasses import asdict, dataclass

@dataclass(frozen=True)
class Event:
    ts: int          # UTC nanoseconds, event time
    symbol: str
    side: str
    price: int       # integer ticks
    size: int
    seq: int

def partition_key(ts_ns: int) -> str:
    # event time -> UTC day, never ingest day
    return datetime.datetime.fromtimestamp(
        ts_ns / 1e9, datetime.timezone.utc
    ).strftime("%Y-%m-%d")

def write_partition(events, root="data/ticks"):
    """Append-only, gzip'd JSONL per (day, symbol). Swap for Parquet in production."""
    for e in events:
        day = partition_key(e.ts)
        d = Path(root) / f"day={day}" / f"symbol={e.symbol}"
        d.mkdir(parents=True, exist_ok=True)
        with gzip.open(d / "part-0.jsonl.gz", "at") as f:
            f.write(json.dumps(asdict(e)) + "\\n")

def read_partition(day, symbol, root="data/ticks"):
    p = Path(root) / f"day={day}" / f"symbol={symbol}" / "part-0.jsonl.gz"
    with gzip.open(p, "rt") as f:
        for line in f:
            yield Event(**json.loads(line))`,
      notes: [
        "The partition key is computed from **event time**, never ingest time. That one line is the difference between a reproducible store and a random one.",
        "JSONL is used for readability. In production this is Parquet with zstd compression, one file per partition, plus a manifest with row counts and min/max timestamps.",
        "`read_partition` is the only function research code should call. It returns typed events, in file order, with no filtering — filtering is the caller's job and must be explicit."
      ]
    },
    field: {
      repo: "QuestDB / ClickHouse",
      url: "https://questdb.io/",
      title: "Purpose-built time-series stores",
      code: `-- QuestDB / ClickHouse idiom: partition by day, order by symbol+ts.
CREATE TABLE ticks (
    ts        TIMESTAMP,
    symbol    SYMBOL,
    side      SYMBOL,
    price     LONG,      -- integer ticks
    size      LONG,
    seq       LONG
) TIMESTAMP(ts) PARTITION BY DAY;

-- Pruning: only reads the partitions you name.
SELECT ts, price, size
FROM ticks
WHERE symbol = 'AAPL' AND ts BETWEEN '2024-05-01' AND '2024-05-02';`,
      notes: [
        "Both QuestDB and ClickHouse store `SYMBOL` columns with dictionary encoding, which is a large win for high-cardinality-but-repetitive instrument identifiers.",
        "The `PARTITION BY DAY` clause is the whole performance story: the engine skips files whose min/max timestamp cannot match."
      ]
    },
    pitfalls: [
      "**Ingest-time partitioning.** Your backtest will read the future whenever a late message arrives.",
      "**Mutable storage.** If you can edit a partition, you cannot reproduce a result. Write new versions instead.",
      "**No manifest.** Without row counts and min/max timestamps you cannot detect a truncated write."
    ],
    exercise: {
      title: "Try it",
      items: [
        "Replace the JSONL writer with a Parquet writer (`pyarrow`) and compare file size and read latency.",
        "Add a `manifest.json` per partition with row count, min/max `ts`, and a checksum.",
        "Write a `replay(raw_log)` that returns the same events as `read_partition` and assert equality on a synthetic day."
      ]
    },
    deeper: [
      { title: "QuestDB", author: "QuestDB", url: "https://questdb.io/", note: "time-series SQL with partition pruning" },
      { title: "Parquet format", author: "Apache", url: "https://parquet.apache.org/docs/", note: "columnar storage internals" },
      { title: "Streaming 101", author: "Tyler Akidau", url: "https://www.oreilly.com/view/streaming-systems-2nd-edition/9781492097663/", note: "event time vs processing time" }
    ]
  },

  {
    slug: "point-in-time",
    title: "Point-in-time truth",
    subtitle:
      "The universe you trade is not the universe that exists today. Survivorship bias, restatements and ticker reuse will quietly inflate every result you produce.",
    minutes: 15,
    tags: ["survivorship bias", "as-of join", "bitemporal", "look-ahead"],
    idea: [
      `A **point-in-time** dataset answers: *what was known at time T?* Not what is true now. The difference is the entire source of the most common backtest lie — survivorship bias — where the universe is "all stocks that exist today", so every loser has already been deleted.`,
      `Real data has two timelines. **Event time** is when the thing happened. **Knowledge time** is when you were allowed to know it. A company reports Q3 on 14 November; the event is 30 September; the knowledge is 14 November. Joining on event time is look-ahead.`,
      `The fix is an **as-of join**: for each decision timestamp, take the most recent record whose knowledge time is ≤ that timestamp. In pandas that is merge_asof; in SQL it is a lateral join with ORDER BY ... LIMIT 1.`,
      `The second fix is a **survivorship-free universe**: keep delisted securities, keep their returns until delisting, and model the delisting return (often −100%, sometimes a merger cash payment). If your universe is "the S&P 500 today", your backtest is a marketing document.`
    ],
    scene: {
      nodes: [
        { id: "events", x: -2, z: 0, color: "blue", glyph: "pulse", label: "Corporate events", info: { title: "Corporate events", body: ["Splits, dividends, mergers, delistings, ticker changes. Each has an event date and a knowledge date."] } },
        { id: "prices", x: -1, z: 0, color: "green", glyph: "chart", label: "Prices", hidden: true, info: { title: "Prices", body: ["Raw and adjusted. Adjusted prices are convenient but dangerous: the adjustment factor embeds future knowledge."] } },
        { id: "universe", x: 0, z: 0, color: "violet", glyph: "grid", label: "Universe", info: { title: "Universe", body: ["The set of instruments tradable at time T. Must include names that later died."] } },
        { id: "asof", x: 1, z: 0, color: "orange", glyph: "link", label: "As-of join", hidden: true, info: { title: "As-of join", body: ["For each decision time, the latest record with knowledge_time <= decision_time. The single most important function in quant research."] } },
        { id: "features", x: 2, z: 0, color: "teal", glyph: "cpu", label: "Features", info: { title: "Features", body: ["Computed only from data available at T. Any feature that uses a future row is a leak, however subtle."] } },
        { id: "restated", x: 0, z: -2, color: "rose", glyph: "alert", label: "Restatements", hidden: true, info: { title: "Restatements", body: ["Reported numbers get revised. Using the revised value in a 2019 backtest is a time machine."] } },
        { id: "delisted", x: 0, z: 2, color: "sand", glyph: "box", label: "Delisted names", hidden: true, info: { title: "Delisted names", body: ["The companies that went to zero. Excluding them is the single largest source of inflated Sharpe ratios in published research."] } }
      ],
      links: [
        { from: "events", to: "universe" },
        { from: "prices", to: "asof" },
        { from: "events", to: "asof" },
        { from: "universe", to: "asof" },
        { from: "asof", to: "features" },
        { from: "restated", to: "asof" },
        { from: "delisted", to: "universe" }
      ]
    },
    steps: [
      { title: "Events have two dates", caption: "Every corporate event has an event date and a knowledge date. Confusing them is the original sin of backtesting.", focus: ["events"] },
      { title: "Prices are adjusted", caption: "Adjusted series are convenient and treacherous: the adjustment factor is computed with hindsight.", focus: ["prices"], reveal: ["prices"] },
      { title: "The tradable set", caption: "The universe at time T contains only names that existed and were tradable then — including the ones that later died.", focus: ["universe"] },
      { title: "As-of join", caption: "For each decision timestamp, take the latest record known at that time. This one function removes most look-ahead bias.", focus: ["asof"], reveal: ["asof"] },
      { title: "Restatements", caption: "Numbers get revised. A point-in-time store keeps the first print and the revision as separate versions.", focus: ["restated"], reveal: ["restated"] },
      { title: "Survivorship", caption: "Delisted names are not noise to be dropped. They are the left tail of your distribution, and dropping them is how Sharpe ratios get inflated.", focus: ["delisted", "universe"], reveal: ["delisted"] }
    ],
    scratch: {
      lang: "python",
      file: "pit.py",
      code: `import pandas as pd

def asof_join(decisions: pd.DataFrame, facts: pd.DataFrame,
              on: str = "decision_ts", by: str = "symbol") -> pd.DataFrame:
    """Attach the latest fact KNOWN at each decision time.

    facts must have a knowledge_ts column (when we could know it),
    not the event_ts (when it happened).
    """
    d = decisions.sort_values(on)
    f = facts.sort_values("knowledge_ts")
    return pd.merge_asof(
        d, f,
        left_on=on,
        right_on="knowledge_ts",
        by=by,
        direction="backward",       # never look forward
        allow_exact_matches=True,
    )

def survivorship_free_returns(prices: pd.DataFrame,
                              delistings: pd.DataFrame) -> pd.DataFrame:
    """Keep delisted names; assign the delisting return on the last day."""
    px = prices.copy()
    last = px.groupby("symbol")["date"].max().rename("last_date")
    px = px.join(last, on="symbol")
    dl = delistings.set_index("symbol")
    px["delist_ret"] = px.apply(
        lambda r: dl.loc[r.symbol, "return"] if r.date == r.last_date else 0.0, axis=1)
    px["ret"] = px["ret"].fillna(0.0) + px["delist_ret"]
    return px`,
      notes: [
        "`direction=\"backward\"` is the whole point. `forward` or `nearest` will leak the future into your features.",
        "The delisting return is usually −100% for a bankruptcy and a cash payment for an acquisition. Both belong in the series.",
        "A useful test: shuffle the `knowledge_ts` column. If your Sharpe changes materially, you had look-ahead."
      ]
    },
    field: {
      repo: "Qlib (Microsoft)",
      url: "https://github.com/microsoft/qlib",
      title: "Point-in-time data handling at scale",
      code: `# Qlib's expression engine is built around a strict
# "data available at time t" contract:
from qlib.data import D
D.features(
    instruments=["SH600000"],
    fields=["$close", "Ref($close, 1)", "Mean($close, 5)"],
    start_time="2020-01-01",
    end_time="2020-12-31",
    freq="day",
)
# Ref() and Mean() are computed causally: no future rows.`,
      notes: [
        "Qlib's expression operators (`Ref`, `Mean`, `Std`) are evaluated causally by construction, which is why it is a good reference for feature pipelines.",
        "The broader lesson: make causality a property of the *language* you compute features in, not a rule you remember to follow."
      ]
    },
    pitfalls: [
      "**Joining on event date.** The market did not know the number on 30 September.",
      "**Using today's ticker for history.** Tickers are recycled; the same symbol can be two different companies.",
      "**Dropping delistings.** Your universe becomes a museum of winners."
    ],
    exercise: {
      title: "Try it",
      items: [
        "Build a 10-year universe with 5% delisted names and compare the Sharpe of a naive momentum strategy with and without them.",
        "Take any published factor and re-run it with a `knowledge_ts` join. Report the difference.",
        "Write the shuffle test: permute `knowledge_ts` within each symbol and measure how much the backtest changes."
      ]
    },
    deeper: [
      { title: "Qlib", author: "Microsoft", url: "https://github.com/microsoft/qlib", note: "causal expression engine" },
      { title: "Pandas merge_asof", author: "pandas", url: "https://pandas.pydata.org/docs/reference/api/pandas.merge_asof.html", note: "the as-of join primitive" },
      { title: "Survivorship bias", author: "Wikipedia", url: "https://en.wikipedia.org/wiki/Survivorship_bias", note: "the classic failure mode" }
    ]
  }
];