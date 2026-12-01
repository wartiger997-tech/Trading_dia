// In-depth notes for every diagram node.
//
// The build merges these into each node's `info` object, so the inspector can
// show the short overview (from the lesson file) plus a deeper explanation
// without duplicating content across 18 lesson files. Keep entries factual and
// specific to the node — this is the "depth" layer of the course.

export default {
  "market-microstructure": {
    buyers: [
      "A buyer chooses between two costs: pay the spread now for certainty, or rest in the queue and earn a better price while accepting fill risk.",
      "The same limit order can be aggressive (priced at or through the ask) or passive (priced at or below the bid); the distinction is the whole trade-off."
    ],
    sellers: [
      "Sellers face the mirror image: crossing the spread buys immediacy, while resting on the bid sells optionality to the queue.",
      "In a falling market the resting seller is the one who gets picked off, which is why passive fills are adversely selected."
    ],
    exchange: [
      "The matching engine is a single-writer state machine: one sequence number gives every order, trade and book update a total order.",
      "Keeping the critical section single-threaded is a feature, not a limitation — it removes locks, races and non-deterministic fills."
    ],
    book: [
      "The book is two sorted maps of price to FIFO queue; the inside is the best bid and best ask, and depth is the size behind each level.",
      "Depth is not a promise: hidden size, cancellation and replenishment mean the visible book is a lower bound on what you can actually trade."
    ],
    tape: [
      "The tape is the immutable record of executed trades, each with price, size, aggressor and timestamp.",
      "The book is current state; the tape is history. Replaying the tape must reconstruct the book exactly, or your data layer is broken."
    ],
    queue: [
      "Queue position is the number of shares ahead of you at your price; it falls only when those orders trade or cancel.",
      "This is why two resting orders at the same price are not equivalent: one may be at the front, the other behind thousands of shares."
    ],
    hidden: [
      "Iceberg and reserve orders display a small slice and refill it only after the visible part trades.",
      "Hidden liquidity makes the visible book understate true depth, and the missing size tends to vanish precisely when you reach for it."
    ]
  },

  "market-data": {
    venue: [
      "Venues emit compact binary protocols (ITCH, OUCH, FIX, SBE) with sequence numbers and nanosecond timestamps.",
      "The protocol is the venue's contract; decoding it correctly is a prerequisite for every downstream number."
    ],
    gw: [
      "The gateway terminates the wire protocol, validates messages and checks sequence continuity.",
      "It is the first place a gap can be detected, and the last place where a malformed packet can be rejected cheaply."
    ],
    norm: [
      "The normaliser maps every venue onto one canonical event: symbol, event time, side, price, size and flags.",
      "Once normalisation is correct, downstream research never needs to know what ITCH or SBE looks like."
    ],
    store: [
      "The store is partitioned by event day and symbol, compressed and immutable.",
      "Columnar formats make scans cheap; versioning makes reads reproducible because old bytes never change."
    ],
    clock: [
      "PTP (IEEE 1588) or GPS-disciplined NTP keeps the ingest clock within microseconds of the venue clock.",
      "Without clock sync, latency measurements are noise and event-time ordering is only approximate."
    ],
    research: [
      "Research reads the canonical store and must see data exactly as it was known at decision time.",
      "No restatements, no future rows and no implicit 'latest value' joins — those are how look-ahead bias enters."
    ]
  },

  "tick-pipeline": {
    capture: [
      "Capture writes the raw bytes once and never mutates them; it is the ground truth that lets you re-decode after a bug fix.",
      "If you only keep decoded rows, a decoder bug silently corrupts history with no way to recover."
    ],
    decode: [
      "Decode turns bytes into typed messages while retaining the raw byte offset for every row.",
      "The offset is the audit trail: any stored event can be traced back to the exact packet that produced it."
    ],
    normal: [
      "Normalise enforces one canonical schema: integer ticks, UTC nanoseconds and one symbol convention.",
      "The schema is a contract between producers and consumers; changing it is a versioned migration, not a surprise."
    ],
    partition: [
      "Partition by event date and symbol so a query prunes to the files it actually needs.",
      "Partitioning on ingest date instead of event time makes late data land in the wrong place and quietly breaks replay."
    ],
    store: [
      "Store writes immutable Parquet files, one per partition, plus a manifest with row counts and min/max timestamps.",
      "New writes create new versions; nothing is edited in place, so any historical read is reproducible."
    ],
    replay: [
      "Replay rebuilds any historical state from the raw log and must match the live book exactly.",
      "If you cannot replay, you cannot debug a signal that worked last month or explain a bad fill."
    ],
    schema: [
      "The schema registry versions the contract between producer and consumer.",
      "A breaking change becomes an explicit migration with a version number instead of a silent production incident."
    ]
  },

  "point-in-time": {
    events: [
      "Corporate events carry two dates: when the event happened and when the market was allowed to know it.",
      "Confusing the two is the original look-ahead bug: a split announced on 14 November cannot inform a 30 September decision."
    ],
    prices: [
      "Raw prices are what traded; adjusted prices are convenient but embed a back-adjustment factor computed with hindsight.",
      "Using adjusted prices in a historical simulation imports future knowledge through the adjustment coefficient."
    ],
    universe: [
      "The tradable universe at time T contains only names that existed and could be traded then.",
      "It must include companies that later went to zero, because excluding them turns the backtest into a museum of winners."
    ],
    asof: [
      "An as-of join attaches, for each decision timestamp, the latest record whose knowledge time is at or before it.",
      "Direction 'backward' is the whole point; 'forward' or 'nearest' leaks the future into your features."
    ],
    features: [
      "Features may use only data available at the decision time, including the record's knowledge timestamp.",
      "Any feature that touches a future row is a leak, however subtle the implementation."
    ],
    restated: [
      "Reported numbers are revised; a point-in-time store keeps the first print and every revision as separate versions.",
      "Using the revised value in an old backtest is a time machine, and it flatters every strategy that consumed the number."
    ],
    delisted: [
      "Delisted names are the left tail of the return distribution, not noise to be dropped.",
      "Survivorship-free universes keep them and model the delisting return, which is often −100% and sometimes a merger payment."
    ]
  },

  returns: {
    prices: [
      "Prices are non-stationary and trending; almost every statistical tool assumes the opposite.",
      "The first transformation is to differences or log differences, not to a fancier model."
    ],
    returns: [
      "Log returns are additive over time and much closer to stationary than prices.",
      "Simple returns are what P&L actually is; log returns are the right object for aggregation and compounding."
    ],
    dist: [
      "The distribution is the first diagnostic: histogram, QQ-plot and tail index.",
      "Real returns have fat tails and volatility clustering, so a normal model understates the probability of extreme days."
    ],
    metrics: [
      "Mean, volatility, Sharpe, t-statistic, skew, kurtosis and drawdown are summaries of the same series.",
      "Each is useful, none is a conclusion, and all are meaningless without a sample period and an annualisation convention."
    ],
    autocorr: [
      "If returns are autocorrelated, the effective sample size is smaller than n and sqrt(252) annualisation is wrong.",
      "Check the ACF before annualising; the naive Sharpe can be off by 30–50% when dependence is ignored."
    ],
    bootstrap: [
      "A block bootstrap resamples contiguous blocks to respect short-range dependence.",
      "It produces a confidence interval for the mean that does not assume independence, unlike the Gaussian standard error."
    ]
  },

  factors: {
    universe: [
      "The factor universe is point-in-time and survivorship-free: a few thousand tradable names at each rebalance.",
      "Every flaw in this choice is inherited by the factor, the backtest and the reported Sharpe."
    ],
    signals: [
      "Signals are raw per-stock predictions: value, momentum, quality or a combination.",
      "Keep them simple enough to explain; complexity is not evidence and is usually just curve-fitting."
    ],
    exposures: [
      "Exposures are standardised factor loadings: cross-sectional z-scores, winsorised and neutralised to sector.",
      "Raw factor values are dominated by outliers, so winsorising before z-scoring is not cosmetic."
    ],
    regr: [
      "The cross-sectional regression runs once per period: return on exposures.",
      "The average slope is that period's factor return, and the time-series t-statistic of the slopes is the evidence."
    ],
    ic: [
      "The information coefficient is the Spearman rank correlation between prediction and forward return.",
      "A mean IC around 0.03–0.05 is a good signal; 0.2 is usually a leak or a bug."
    ],
    decay: [
      "IC decay measures the signal's predictive power by holding horizon.",
      "Fast decay implies high turnover and cost drag; slow decay means you can hold longer and pay less."
    ],
    snoop: [
      "Testing many variants guarantees that some will look significant by chance.",
      "Track the number of trials and deflate the statistic; otherwise you are measuring luck, not alpha."
    ]
  },

  overfitting: {
    ideas: [
      "Hundreds of plausible variants are generated, each a coin flip with a story attached.",
      "The selection process, not the code, is where most overfitting happens."
    ],
    trials: [
      "Every test is a draw from the luck distribution, and N — the number of trials — is a required input to honest statistics.",
      "If you do not record N, you cannot deflate the Sharpe or compute the probability of backtest overfitting."
    ],
    is: [
      "In-sample data is what you optimised on; its Sharpe is an upper bound on the truth, not an estimate of it.",
      "A high in-sample number with a long search history is usually a measure of search intensity."
    ],
    oos: [
      "Out-of-sample data is data the selection process never saw.",
      "It is the only number that should change your mind, and it must be sealed before the search begins."
    ],
    dsr: [
      "The deflated Sharpe ratio adjusts the observed Sharpe for the number of trials, skew, kurtosis and sample length.",
      "Below roughly zero, the result is indistinguishable from luck given the search that produced it."
    ],
    pbo: [
      "The probability of backtest overfitting asks how often the in-sample winner underperforms the median out-of-sample.",
      "Above 0.5 is a warning; above 0.8 is a siren that the selection process is noise."
    ],
    purge: [
      "Purged k-fold with embargo removes training labels that overlap the test window and drops a buffer after it.",
      "Random k-fold on financial data is not cross-validation; it is a leak with extra steps."
    ]
  },

  "event-engine": {
    clock: [
      "The clock advances to the next event timestamp, never to an arbitrary 'now'.",
      "Time is the only thing that moves the simulation forward, which makes the event loop deterministic."
    ],
    queue: [
      "The event queue is ordered by (timestamp, priority), with deterministic tie-breaking.",
      "Change the tie-break rule and results change, which is exactly why it must be explicit and tested."
    ],
    data: [
      "The data handler emits a bar only when it is complete; the forming bar is never visible.",
      "This is the structural defence against same-bar look-ahead."
    ],
    strategy: [
      "The strategy sees a snapshot and emits target positions or orders.",
      "It has no reference to the future by construction, because the engine only passes the current snapshot."
    ],
    portfolio: [
      "The portfolio tracks cash, positions and unrealised P&L, marked to the last traded price at each event.",
      "Marking is a modelling choice: the last trade, the mid or the close each imply a different P&L."
    ],
    fills: [
      "The fill model turns orders into trades: spread crossing, queueing, partial fills and commissions.",
      "It is the single most important source of realism, and the place where optimism goes to die."
    ],
    log: [
      "The audit log records every event, order and fill with a timestamp.",
      "Without it, a result is an assertion rather than evidence, and a replay is impossible."
    ]
  },

  "vector-backtest": {
    signals: [
      "The signal matrix is dates by symbols: one row per rebalance, one column per instrument.",
      "It is the input to everything that follows, and its alignment is the most common source of silent bugs."
    ],
    weights: [
      "Weights normalise the signal to a target exposure: long/short, dollar-neutral or long-only.",
      "The normalisation is a risk decision disguised as a coding detail."
    ],
    rets: [
      "The return matrix holds forward returns aligned so row T of weights meets the return from T to T+1.",
      "An off-by-one row shift is the classic vectorised-backtest bug and it usually improves the Sharpe, which is why it survives."
    ],
    dot: [
      "The dot product of weights and returns per period is the entire backtest in one line.",
      "It is fast and transparent, and it hides every assumption about fills, impact and path dependence."
    ],
    equity: [
      "The equity curve is the cumulative product of (1 + portfolio return).",
      "A curve is not evidence until you have costs, a sample period and a t-statistic."
    ],
    overlap: [
      "Overlapping labels make daily observations highly correlated, so the effective sample is much smaller than n.",
      "Inflate the standard error by roughly the square root of the overlap or you will believe a ghost."
    ]
  },

  costs: {
    alpha: [
      "Gross alpha is expected return per unit of risk before any trading cost.",
      "It is the easiest number to overstate and the numerator of every execution decision."
    ],
    size: [
      "Order size relative to average daily volume is the single best predictor of market impact.",
      "A signal that works in 1,000 shares may not work in 100,000, and the difference is not linear."
    ],
    spread: [
      "The spread is paid with certainty when you cross and earned only if you provide and are not picked off.",
      "For a market order it is a certain cost; for a limit order it is a risk that the queue never clears."
    ],
    impact: [
      "Temporary impact reverts after the order completes; permanent impact does not.",
      "The square-root law in participation is the standard first model for the temporary component."
    ],
    child: [
      "Child orders slice the parent to reduce impact, at the cost of longer exposure to timing risk.",
      "The schedule is the decision: TWAP, VWAP and Almgren–Chriss are different answers to the same trade-off."
    ],
    net: [
      "Net alpha is gross alpha minus commissions, spread and impact.",
      "It is the only number that matters, and the one most often omitted from a research report."
    ],
    urgency: [
      "Urgency is how fast you must finish; doubling speed raises impact by roughly 1.4× under the square-root law.",
      "It multiplies every cost you model, which is why 'trade now' is never free."
    ]
  },

  "matching-engine": {
    gw: [
      "The gateway validates and sequences inbound orders before they touch the book.",
      "Rejecting malformed messages here is cheap; rejecting them after a partial match is an incident."
    ],
    book: [
      "The book is price levels with FIFO queues and is the only mutable state in the system.",
      "The inside is the min ask and max bid; every matching decision reads or mutates this structure."
    ],
    match: [
      "The matcher walks the opposite side, emits fills, decrements sizes and removes empty levels.",
      "The loop is the engine: everything else is validation, sequencing and bookkeeping."
    ],
    trade: [
      "Every fill is published to the trade bus with a sequence number.",
      "Downstream consumers must be idempotent because reconnects and replays can duplicate messages."
    ],
    risk: [
      "Pre-trade risk checks cover max order size, max position, fat-finger limits and self-trade prevention.",
      "They run before the book is touched because a rejected order is cheaper than a bad print."
    ],
    seq: [
      "The sequence number is a total order over every event in the system.",
      "It is what makes a concurrent world behave like a single, replayable book."
    ],
    cancel: [
      "Cancel removes an order from its queue; replace is cancel plus add and therefore loses priority.",
      "That single fact drives most execution behaviour, from queue-jumping to adverse selection."
    ]
  },

  "market-making": {
    mid: [
      "The mid is the reference for every quote; get the anchor wrong and the spread is just a donation.",
      "Quotes are centred on the mid and then skewed by inventory and expected short-horizon drift."
    ],
    quotes: [
      "A two-sided quote sells immediacy and buys inventory risk.",
      "The distance between bid and ask is the compensation for adverse selection and for carrying the position."
    ],
    fills: [
      "Fills are both revenue and risk, and they arrive asymmetrically.",
      "Toxic flow fills you in bursts; markout P&L over 1s, 10s and 60s reveals which counterparties are informed."
    ],
    inv: [
      "Inventory is the state variable: its sign and size determine the next quote.",
      "Risk grows with absolute inventory, so the reservation price must move against the position."
    ],
    skew: [
      "Long inventory: lower both quotes to encourage selling. Short inventory: raise them.",
      "The skew is the control loop that keeps inventory mean-reverting instead of trending to a limit."
    ],
    tox: [
      "Toxic flow is informed trading that fills your quote and immediately moves the price.",
      "Detect it with short-horizon markouts; if fills are profitable at 1s but negative at 60s, you are being run over."
    ],
    limits: [
      "Hard inventory caps and auto-unwind are not risk-management theatre.",
      "They are the reason a bad week stays a bad week instead of becoming a fund that no longer exists."
    ]
  },

  "execution-algos": {
    parent: [
      "The parent order is the full size, the deadline and the benchmark.",
      "Everything else — schedule, child orders, venue routing — is implementation."
    ],
    schedule: [
      "TWAP is uniform, VWAP follows expected volume, and Almgren–Chriss decays exponentially.",
      "The schedule is the strategy: it decides how much impact and how much timing risk you accept."
    ],
    children: [
      "Child orders are sent to the venue through the EMS, each with its own type and limit.",
      "Every child is a real order with real queue risk, not a modelling abstraction."
    ],
    fills: [
      "Actual executions are compared with planned slices to measure execution quality.",
      "The gap between schedule and fills is where slippage and opportunity cost live."
    ],
    bench: [
      "The benchmark is arrival price or interval VWAP, chosen before trading starts.",
      "Without a benchmark, 'good execution' is an opinion; with one, it is a measurement."
    ],
    impact: [
      "Your own footprint pushes the price against you; slower trading reduces it.",
      "The schedule is the control that trades impact against timing risk."
    ],
    risk: [
      "Timing risk is the variance of the price while you work.",
      "Faster trading reduces it, which is why the optimal schedule is a balance rather than an extreme."
    ]
  },

  "risk-metrics": {
    rets: [
      "The return series is the raw input; every risk number is a summary of it.",
      "Summaries hide the path, and the path is what forces you to act at the bottom."
    ],
    dist: [
      "The full distribution, not just the standard deviation, is the risk object.",
      "The left tail is not a footnote; it is the part that ends careers."
    ],
    var: [
      "Value at Risk is the 5% quantile of the loss distribution: a threshold exceeded 5% of the time.",
      "It says nothing about how far beyond the threshold the loss goes, which is why CVaR exists."
    ],
    cvar: [
      "Conditional VaR is the average loss beyond the VaR threshold.",
      "It describes the tail's centre of mass and is always at least as large as VaR."
    ],
    dd: [
      "Drawdown is the peak-to-trough decline and is path-dependent.",
      "A 40% drawdown that lasts three years is a different product from one that lasts three weeks, even at the same Sharpe."
    ],
    stress: [
      "Stress tests replay historical crises such as 2008, 2020 and 2022.",
      "Historical simulation cannot see a crash that has not happened, so stress scenarios are a necessary supplement."
    ],
    period: [
      "A risk number without a sample period is an anecdote.",
      "Always report the window, because VaR, CVaR and Sharpe are all conditional on the data used."
    ]
  },

  portfolio: {
    assets: [
      "The investable set comes with expected returns and a covariance matrix, both estimated.",
      "Every input has error, and the optimiser will amplify that error if you let it."
    ],
    cov: [
      "The covariance matrix is the fragile part of mean–variance optimisation.",
      "Shrink it toward a structured target or the optimiser will exploit noise in the sample."
    ],
    opt: [
      "Mean–variance, risk parity and Kelly answer different questions about what you believe.",
      "The choice of optimiser is a statement about which inputs you trust."
    ],
    weights: [
      "Weights are the output and must be constrained: long-only, position caps, turnover limits.",
      "Unconstrained mean–variance weights are typically 200% long one name and −150% another."
    ],
    port: [
      "The portfolio is the realised combination of weights and returns.",
      "Its out-of-sample behaviour is the only test that matters."
    ],
    shrink: [
      "Ledoit–Wolf shrinkage is the cheapest, most reliable improvement to any covariance-based optimiser.",
      "It trades a little bias for a large reduction in estimation variance."
    ],
    kelly: [
      "The Kelly fraction is f* = mu / sigma^2, the growth-optimal bet size.",
      "Because the inputs are estimated, full Kelly is ruinous in practice; fractional Kelly is the standard compromise."
    ]
  },

  sizing: {
    signal: [
      "The signal supplies direction and conviction, and says nothing about size.",
      "Sizing on the raw signal is the most common way to let one volatile name dominate the risk."
    ],
    vol: [
      "Realised volatility over a lookback is the denominator of every volatility-targeting rule.",
      "It makes positions comparable across instruments with very different natural risk."
    ],
    target: [
      "Target risk is the portfolio volatility you choose to run.",
      "It is a preference, not an estimate, and it should be set before the backtest."
    ],
    size: [
      "Size is target volatility divided by realised volatility, scaled by conviction and capped by liquidity.",
      "The rule converts a signal into a position with a known standalone risk."
    ],
    risk: [
      "Risk contribution is how much of portfolio variance a position accounts for.",
      "Correlations decide it: two positions with identical standalone risk can contribute very differently."
    ],
    corr: [
      "Correlation is the diversification story: identical standalone risk, different portfolio contribution.",
      "Ignoring it makes equal-capital portfolios far less diversified than they appear."
    ],
    cap: [
      "The liquidity cap is position size as a fraction of average daily volume.",
      "It is the hard ceiling that keeps your own order from becoming the market."
    ]
  },

  live: {
    strategy: [
      "The strategy emits target positions and knows nothing about FIX, websockets or venue codes.",
      "Keeping the strategy pure makes it testable without a broker and portable across venues."
    ],
    oms: [
      "The OMS owns the order lifecycle and the client order id, and is the single writer of order state.",
      "Idempotency lives here: resending the same client id must return the existing order, not create a second one."
    ],
    ems: [
      "The EMS routes to venues, manages sessions and translates protocols.",
      "It is stateless with respect to strategy, so a venue outage stays inside the EMS."
    ],
    venue: [
      "The venue is the source of truth; its drop copy and execution reports override internal state.",
      "Reconciliation is not a nicety: without it, a reconnect can leave you with a phantom position."
    ],
    recon: [
      "Reconciliation compares internal positions and working orders with the venue and resolves every difference.",
      "It should run continuously and fail loudly; a silent merge is how a small discrepancy becomes a large loss."
    ],
    kill: [
      "The kill switch cancels all orders, flattens the book and halts the strategy.",
      "It must be reachable in one action and tested on a schedule; an untested switch is a decoration."
    ],
    log: [
      "The audit log records every order, fill and state transition with timestamps and sequence numbers.",
      "It is your only defence in a post-mortem and the only way to replay an incident."
    ]
  },

  monitoring: {
    metrics: [
      "Metrics cover P&L, exposure, turnover, latency, error rate and order rejection rate.",
      "If it is not measured, it is not monitored, and an unmonitored live strategy is a backtest with real money attached."
    ],
    attrib: [
      "Attribution splits P&L into signal, cost, slippage and residual.",
      "The split tells you which problem you have: a signal problem, an execution problem or a data problem."
    ],
    slo: [
      "Service level objectives cover tick-to-trade p50/p99, ack latency and fill ratio.",
      "Alert on the tail, not the mean: a p99 that doubled overnight is an incident even if the P&L is fine."
    ],
    alerts: [
      "Alerts must be actionable, routed and deduplicated.",
      "Alert fatigue is how real incidents get ignored, so every alert needs an owner and a runbook."
    ],
    kill: [
      "The kill switch is one action: cancel all, flatten, halt.",
      "It must be tested monthly and understood by whoever is on call."
    ],
    runbook: [
      "The runbook says what to check, in what order, and who to call.",
      "It is written before the incident, not during, because the person on call is not the person who built the system."
    ],
    postmortem: [
      "The post-mortem records the timeline, root cause and the specific change that prevents a repeat.",
      "It should be blameless, specific and tracked to completion, or the same incident will recur."
    ]
  }
};