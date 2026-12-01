// Module 07 — Production. The gap between a backtest and a live P&L.
export default [
  {
    slug: "live",
    title: "From backtest to live: OMS and EMS",
    subtitle:
      "A live system is a state machine with a network on the side. Orders duplicate, connections drop, and the exchange is the only source of truth.",
    minutes: 18,
    tags: ["live trading", "OMS", "EMS", "reconciliation", "state machine"],
    idea: [
      `The **OMS** (order management system) owns the lifecycle of an order: new, pending, partially filled, filled, cancelled, rejected. The **EMS** (execution management system) owns routing and the connection to venues. The split exists so that a venue outage does not take down your strategy.`,
      `The hard part is not sending orders. It is **reconciliation**: your internal state says 1,000 shares working, the venue says 600, and the difference is a partial fill you missed because a websocket reconnected. The only safe design is to treat the venue's drop copy as the source of truth and your state as a cache.`,
      `**Idempotency** is the other requirement. Every order carries a client order id; resending the same id must not create a second order. Every fill is processed exactly once, using the exchange's trade id as the dedupe key.`,
      `The operational layer is not optional: **kill switches**, **throttles**, **fat-finger checks**, and a **runbook**. A live system without a kill switch is not a trading system, it is a liability with a P&L.`
    ],
    scene: {
      nodes: [
        { id: "strategy", x: -2, z: 0, color: "blue", glyph: "cpu", label: "Strategy", info: { title: "Strategy", body: ["Emits target positions. It should know nothing about FIX, websockets or venue codes."] } },
        { id: "oms", x: -1, z: 0, color: "green", glyph: "layers", label: "OMS", hidden: true, info: { title: "OMS", body: ["Owns the order lifecycle and the client order id. The single writer of order state."] } },
        { id: "ems", x: 0, z: 0, color: "violet", glyph: "exchange", label: "EMS", info: { title: "EMS", body: ["Routes to venues, manages sessions, translates protocols. Stateless with respect to strategy."] } },
        { id: "venue", x: 1, z: 0, color: "orange", glyph: "bank", label: "Venue", hidden: true, info: { title: "Venue", body: ["The source of truth. Its drop copy and execution reports override your internal state."] } },
        { id: "recon", x: 2, z: 0, color: "teal", glyph: "check", label: "Reconciliation", info: { title: "Reconciliation", body: ["Compare internal positions/orders to the venue, and resolve every difference before the next order."] } },
        { id: "kill", x: 0, z: 2, color: "rose", glyph: "shield", label: "Kill switch", hidden: true, info: { title: "Kill switch", body: ["Cancel all, flatten, and stop. Tested regularly, not just present in the diagram."] } },
        { id: "log", x: 0, z: -2, color: "sand", glyph: "terminal", label: "Audit log", hidden: true, info: { title: "Audit log", body: ["Every order, fill and state transition, with timestamps and sequence numbers. Your only defence in a post-mortem."] } }
      ],
      links: [
        { from: "strategy", to: "oms" },
        { from: "oms", to: "ems" },
        { from: "ems", to: "venue" },
        { from: "venue", to: "recon" },
        { from: "recon", to: "oms" },
        { from: "kill", to: "oms" },
        { from: "oms", to: "log" }
      ]
    },
    steps: [
      { title: "Strategy", caption: "The strategy emits target positions. It must not know what a FIX message is.", focus: ["strategy"] },
      { title: "OMS", caption: "The OMS owns the order lifecycle and assigns the client order id. One writer, one state.", focus: ["oms"], reveal: ["oms"] },
      { title: "EMS", caption: "The EMS routes, translates and manages sessions. Venue outages stay inside the EMS.", focus: ["ems"] },
      { title: "Venue", caption: "The venue is the source of truth. Its execution reports and drop copy win every disagreement.", focus: ["venue"], reveal: ["venue"] },
      { title: "Reconcile", caption: "Positions and working orders are compared to the venue and every difference is resolved.", focus: ["recon"] },
      { title: "Kill switch", caption: "Cancel, flatten, stop. Tested on a schedule, because an untested switch is a decoration.", focus: ["kill"], reveal: ["kill"] },
      { title: "Audit", caption: "Every transition is logged with a sequence number. Without the log, a post-mortem is a guess.", focus: ["log"], reveal: ["log"] }
    ],
    scratch: {
      lang: "python",
      file: "oms.py",
      code: `from enum import Enum
from dataclasses import dataclass, field

class State(Enum):
    NEW = "NEW"
    PENDING = "PENDING"
    PARTIAL = "PARTIAL"
    FILLED = "FILLED"
    CANCELLED = "CANCELLED"
    REJECTED = "REJECTED"

ALLOWED = {
    State.NEW: {State.PENDING, State.REJECTED},
    State.PENDING: {State.PARTIAL, State.FILLED, State.CANCELLED, State.REJECTED},
    State.PARTIAL: {State.PARTIAL, State.FILLED, State.CANCELLED, State.REJECTED},
}

@dataclass
class Order:
    client_id: str          # idempotency key
    symbol: str
    side: str
    qty: int
    filled: int = 0
    state: State = State.NEW
    venue_id: str = None
    fills: list = field(default_factory=list)

class OMS:
    def __init__(self):
        self.orders = {}
        self.by_venue = {}
        self.trade_ids = set()

    def submit(self, o: Order):
        if o.client_id in self.orders:
            return self.orders[o.client_id]      # idempotent
        self.orders[o.client_id] = o
        o.state = State.PENDING
        return o

    def on_fill(self, client_id, trade_id, qty, price):
        if trade_id in self.trade_ids:
            return                              # duplicate
        self.trade_ids.add(trade_id)
        o = self.orders[client_id]
        if o.state not in ALLOWED:
            return
        o.filled += qty
        o.fills.append((trade_id, qty, price))
        o.state = State.FILLED if o.filled >= o.qty else State.PARTIAL

    def reconcile(self, venue_positions, venue_orders):
        """Venue wins. Report every difference."""
        diffs = []
        for cid, o in self.orders.items():
            v = venue_orders.get(cid)
            if v is None:
                diffs.append((cid, "missing_at_venue", o.state))
            elif v.filled != o.filled:
                diffs.append((cid, "fill_mismatch", (o.filled, v.filled)))
        return diffs`,
      notes: [
        "The `client_id` check in `submit` is idempotency. Without it, a network retry becomes a double order.",
        "`trade_ids` dedupes fills. Venues replay execution reports on reconnect; you must not double-count them.",
        "`reconcile` is deliberately one-directional: the venue's numbers overwrite yours, and the differences are reported rather than silently merged."
      ]
    },
    field: {
      repo: "NautilusTrader / Lean",
      url: "https://github.com/nautechsystems/nautilus_trader",
      title: "Live engines with reconciliation",
      code: `# Both engines separate:
#   - a strategy (emits orders)
#   - an execution engine (OMS/EMS)
#   - a venue adapter (FIX / broker API)
# NautilusTrader additionally provides a reconciliation
# step on connect and a full event log for replay.`,
      notes: [
        "Lean and NautilusTrader both model the OMS/EMS split explicitly, which is why their live code is testable without a broker.",
        "The adapter boundary is the important one: everything venue-specific lives behind it."
      ]
    },
    pitfalls: [
      "**Duplicate orders on reconnect.** Always idempotency keys.",
      "**Trusting internal state over the drop copy.** The venue is right.",
      "**No kill switch.** Or one that has never been tested."
    ],
    exercise: {
      title: "Try it",
      items: [
        "Add a `cancel_all()` that transitions every working order to CANCELLED and emits the requests.",
        "Simulate a websocket reconnect that replays 10 fills; assert the position is unchanged.",
        "Write a reconciliation loop that runs every second and logs every difference."
      ]
    },
    deeper: [
      { title: "NautilusTrader", author: "nautilus", url: "https://github.com/nautechsystems/nautilus_trader", note: "live + backtest parity" },
      { title: "QuantConnect Lean", author: "QuantConnect", url: "https://github.com/QuantConnect/Lean", note: "brokerage adapters" },
      { title: "FIX protocol", author: "FIX Trading Community", url: "https://www.fixtrading.org/", note: "the wire standard" }
    ]
  },

  {
    slug: "monitoring",
    title: "Monitoring, attribution and the kill switch",
    subtitle:
      "A strategy that is live but unmonitored is a backtest with real money attached. You need to know, in minutes, whether it is doing what you think.",
    minutes: 15,
    tags: ["monitoring", "attribution", "SLO", "incident response"],
    idea: [
      `Production monitoring answers three questions continuously: **is it running**, **is it making money**, and **is it doing what it was designed to do**. The third is the one people skip, and it is the one that catches the interesting bugs.`,
      `**P&L attribution** splits the realised P&L into its sources: signal, costs, slippage versus benchmark, and residual. If the signal P&L is positive and the cost P&L is negative, you have an execution problem, not an alpha problem.`,
      `**Latency SLOs** are the other half. Tick-to-trade, order-ack, and fill-latency distributions tell you whether you are being picked off. A p99 that doubled overnight is an incident even if the P&L is fine.`,
      `The **kill switch** is the last line of defence: cancel all orders, flatten, and halt. It must be reachable in one action, tested on a schedule, and understood by whoever is on call.`
    ],
    scene: {
      nodes: [
        { id: "metrics", x: -2, z: 0, color: "blue", glyph: "pulse", label: "Metrics", info: { title: "Metrics", body: ["P&L, exposure, turnover, latency, error rate, order rejection rate."] } },
        { id: "attrib", x: -1, z: 0, color: "green", glyph: "scale", label: "Attribution", hidden: true, info: { title: "Attribution", body: ["Split P&L into signal, cost, slippage and residual. The split tells you which problem you have."] } },
        { id: "slo", x: 0, z: 0, color: "violet", glyph: "target", label: "SLOs", info: { title: "Service level objectives", body: ["Tick-to-trade p50/p99, ack latency, fill ratio. Alerts on the p99, not the mean."] } },
        { id: "alerts", x: 1, z: 0, color: "orange", glyph: "alert", label: "Alerts", hidden: true, info: { title: "Alerts", body: ["Actionable, routed, and deduplicated. Alert fatigue is how real incidents get ignored."] } },
        { id: "kill", x: 2, z: 0, color: "rose", glyph: "shield", label: "Kill switch", info: { title: "Kill switch", body: ["One action: cancel all, flatten, halt. Tested monthly."] } },
        { id: "runbook", x: 0, z: 2, color: "teal", glyph: "book", label: "Runbook", hidden: true, info: { title: "Runbook", body: ["What to check, in what order, and who to call. Written before the incident, not during."] } },
        { id: "postmortem", x: 0, z: -2, color: "sand", glyph: "terminal", label: "Post-mortem", hidden: true, info: { title: "Post-mortem", body: ["Timeline, root cause, and the specific change that prevents a repeat. Blameless, specific, and tracked."] } }
      ],
      links: [
        { from: "metrics", to: "attrib" },
        { from: "metrics", to: "slo" },
        { from: "slo", to: "alerts" },
        { from: "alerts", to: "kill" },
        { from: "runbook", to: "alerts" },
        { from: "kill", to: "postmortem" }
      ]
    },
    steps: [
      { title: "Metrics", caption: "P&L, exposure, turnover, latency, rejections. If it is not measured, it is not monitored.", focus: ["metrics"] },
      { title: "Attribution", caption: "Split P&L into signal, cost, slippage and residual. The split tells you which problem you actually have.", focus: ["attrib"], reveal: ["attrib"] },
      { title: "SLOs", caption: "Tick-to-trade p50/p99, ack latency, fill ratio. Alert on the tail, not the mean.", focus: ["slo"] },
      { title: "Alerts", caption: "Actionable, routed, deduplicated. An alert nobody acts on is worse than no alert.", focus: ["alerts"], reveal: ["alerts"] },
      { title: "Kill switch", caption: "Cancel, flatten, halt — in one action, tested on a schedule.", focus: ["kill"] },
      { title: "Runbook", caption: "What to check, in what order, and who to call. Written before the incident.", focus: ["runbook"], reveal: ["runbook"] },
      { title: "Post-mortem", caption: "Timeline, root cause, and the specific change that prevents a repeat. Blameless and tracked.", focus: ["postmortem"], reveal: ["postmortem"] }
    ],
    scratch: {
      lang: "python",
      file: "monitor.py",
      code: `import time
from collections import defaultdict, deque

class Monitor:
    def __init__(self, window=300):
        self.window = window
        self.lat = deque(maxlen=10000)      # tick-to-trade samples
        self.pnl = defaultdict(float)       # bucket -> pnl
        self.kill = False

    def record_latency(self, ns):
        self.lat.append(ns)

    def record_pnl(self, bucket, amount):
        self.pnl[bucket] += amount

    def percentile(self, p):
        if not self.lat:
            return None
        s = sorted(self.lat)
        k = max(0, min(len(s) - 1, int(p / 100 * len(s))))
        return s[k]

    def attribution(self):
        gross = self.pnl["signal"] + self.pnl["carry"]
        cost = self.pnl["cost"] + self.pnl["slippage"]
        return {"gross": gross, "cost": cost, "net": gross + cost,
                "residual": self.pnl["residual"]}

    def should_kill(self, max_drawdown=0.2, equity=1.0, peak=1.0):
        dd = equity / peak - 1
        if dd <= -max_drawdown or self.percentile(99) and self.percentile(99) > 5e6:
            self.kill = True
        return self.kill`,
      notes: [
        "The latency deque is bounded: a monitor that grows forever will eventually take down the process it is monitoring.",
        "`attribution` is the report you want at 09:05 when the strategy is down 1.5% and nobody knows why.",
        "`should_kill` combines a drawdown limit and a latency tripwire. Both are crude, and both are better than nothing."
      ]
    },
    field: {
      repo: "Prometheus / Grafana",
      url: "https://prometheus.io/",
      title: "The standard stack",
      code: `# The metric names that matter:
#   strategy_pnl_total{bucket="signal|cost|slippage"}
#   order_latency_seconds{quantile="0.99"}
#   order_reject_total{reason="..."}
#   exposure{side="net|gross"}
# Alert on rate() and histogram_quantile(), not on raw counters.`,
      notes: [
        "Prometheus + Grafana is the default open stack; the metric taxonomy above is the part worth copying.",
        "Alert on *symptoms* (p99 latency, reject rate, drawdown) rather than causes (CPU, memory)."
      ]
    },
    pitfalls: [
      "**Alert fatigue.** Too many alerts means no alerts.",
      "**No runbook.** The on-call engineer becomes the incident.",
      "**Untested kill switch.** The worst time to discover it is broken is during an incident."
    ],
    exercise: {
      title: "Try it",
      items: [
        "Implement the attribution buckets and log one day of simulated trading.",
        "Add a p99 latency alert and trigger it with a synthetic spike.",
        "Write a one-page runbook for 'strategy down 2% in 10 minutes'."
      ]
    },
    deeper: [
      { title: "Prometheus", author: "CNCF", url: "https://prometheus.io/", note: "metrics and alerting" },
      { title: "Grafana", author: "Grafana Labs", url: "https://grafana.com/", note: "dashboards" },
      { title: "Google SRE", author: "Google", url: "https://sre.google/books/", note: "SLOs and incident response" }
    ]
  }
];