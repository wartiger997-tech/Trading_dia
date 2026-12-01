// Module 06 — Risk. Sizing, diversification and the mathematics of survival.
export default [
  {
    slug: "risk-metrics",
    title: "VaR, CVaR and drawdown",
    subtitle:
      "Risk is not volatility. It is the shape of the left tail, and the number that tells you how much you can lose before you are forced to stop.",
    minutes: 15,
    tags: ["VaR", "CVaR", "drawdown", "risk"],
    idea: [
      `**Value at Risk** is a quantile: the loss you expect to exceed on a given fraction of days. **Conditional VaR** (expected shortfall) is the average loss *given* that you are in the tail. CVaR is the more honest number because it looks at the shape of the tail, not just its edge.`,
      `There are three ways to compute it. **Historical** simulation uses the empirical distribution — simple and assumption-free, but it cannot see a crash that has not happened yet. **Parametric** assumes a distribution (usually normal) — fast, and wrong exactly when it matters. **Monte Carlo** simulates a model — flexible, and only as good as the model.`,
      `**Drawdown** is the path-dependent risk that actually ends careers. A strategy with a 10% volatility and a 40% drawdown is not the same as one with a 40% drawdown and a 10% volatility, even if the Sharpe matches. The path matters because you are forced to act at the bottom.`,
      `The practical hierarchy: **max drawdown** for survival, **CVaR** for tail shape, **Sharpe** for efficiency. Report all three, and never report one without the sample period.`
    ],
    scene: {
      nodes: [
        { id: "rets", x: -2, z: 0, color: "blue", glyph: "pulse", label: "Return series", info: { title: "Return series", body: ["The raw input. Everything else is a summary of this."] } },
        { id: "dist", x: -1, z: 0, color: "green", glyph: "layers", label: "Distribution", hidden: true, info: { title: "Distribution", body: ["The full shape, not just the standard deviation. The left tail is the part you care about."] } },
        { id: "var", x: 0, z: 0, color: "violet", glyph: "risk", label: "VaR", info: { title: "Value at Risk", body: ["The 5% quantile of the loss distribution. A threshold, not an average."] } },
        { id: "cvar", x: 1, z: 0, color: "orange", glyph: "target", label: "CVaR", hidden: true, info: { title: "Conditional VaR", body: ["Average loss beyond the VaR threshold. The tail's centre of mass."] } },
        { id: "dd", x: 2, z: 0, color: "rose", glyph: "chart", label: "Drawdown", info: { title: "Drawdown", body: ["Peak-to-trough decline. Path-dependent, and the number that forces you to stop."] } },
        { id: "stress", x: 0, z: 2, color: "sand", glyph: "alert", label: "Stress tests", hidden: true, info: { title: "Stress tests", body: ["Replay 2008, 2020, 2022. Historical simulation cannot see a crash that has not happened."] } },
        { id: "period", x: 0, z: -2, color: "teal", glyph: "clock", label: "Sample period", hidden: true, info: { title: "Sample period", body: ["A risk number without a date range is an anecdote. Always report the window."] } }
      ],
      links: [
        { from: "rets", to: "dist" },
        { from: "dist", to: "var" },
        { from: "var", to: "cvar" },
        { from: "rets", to: "dd" },
        { from: "stress", to: "cvar" },
        { from: "period", to: "var" }
      ]
    },
    steps: [
      { title: "The series", caption: "Start with the returns. Every risk number is a summary of this object, and summaries hide things.", focus: ["rets"] },
      { title: "The shape", caption: "Plot the distribution. The left tail is not a footnote; it is the risk.", focus: ["dist"], reveal: ["dist"] },
      { title: "VaR", caption: "The 5% quantile. A threshold that is exceeded 5% of the time, by an unknown amount.", focus: ["var"] },
      { title: "CVaR", caption: "Average loss beyond the threshold. This is the number that describes the tail's centre of mass.", focus: ["cvar"], reveal: ["cvar"] },
      { title: "Drawdown", caption: "Peak to trough. The path-dependent number that ends careers, because you are forced to act at the bottom.", focus: ["dd"] },
      { title: "Stress", caption: "Replay history's worst days. A model calibrated on calm markets is a model of calm markets.", focus: ["stress"], reveal: ["stress"] },
      { title: "The window", caption: "Report the sample period. A Sharpe or a VaR without dates is an anecdote.", focus: ["period"], reveal: ["period"] }
    ],
    scratch: {
      lang: "python",
      file: "risk.py",
      code: `import numpy as np

def var(r, alpha=0.05):
    """Historical VaR as a positive loss number."""
    return -np.percentile(r, alpha * 100)

def cvar(r, alpha=0.05):
    """Expected shortfall: mean loss beyond VaR."""
    cutoff = np.percentile(r, alpha * 100)
    tail = r[r <= cutoff]
    return -tail.mean() if len(tail) else -cutoff

def drawdown(equity):
    """Return (max_drawdown, drawdown_series)."""
    eq = np.asarray(equity, dtype=float)
    peak = np.maximum.accumulate(eq)
    dd = eq / peak - 1.0
    return dd.min(), dd

def ulcer_index(equity):
    """RMS drawdown — punishes long, shallow declines."""
    _, dd = drawdown(equity)
    return np.sqrt(np.mean(dd ** 2))

def parametric_var(mu, sigma, alpha=0.05, horizon=1):
    from scipy.stats import norm
    return -(mu * horizon - norm.ppf(1 - alpha) * sigma * np.sqrt(horizon))`,
      notes: [
        "Historical VaR is a quantile of the empirical distribution. It is assumption-free and blind to anything outside the sample.",
        "CVaR is always ≥ VaR and is the more stable estimator in small samples.",
        "The ulcer index is a useful addition: it penalises the *duration* of drawdowns, which is what actually makes people quit."
      ]
    },
    field: {
      repo: "empyrical / quantstats",
      url: "https://github.com/quantopian/empyrical",
      title: "Risk metrics you can compare",
      code: `# empyrical / quantstats vocabulary:
from empyrical import max_drawdown, value_at_risk, conditional_value_at_risk
from quantstats import reports
reports.full(returns)   # drawdown, tail ratio, ulcer index, ...`,
      notes: [
        "quantstats produces a full tearsheet including tail ratio, ulcer index and drawdown duration — the metrics that matter for survival.",
        "Using a shared library keeps definitions consistent across research and production."
      ]
    },
    pitfalls: [
      "**Normal VaR.** Understates the tail by an order of magnitude in a crisis.",
      "**Ignoring drawdown duration.** A 30% drawdown that lasts 3 years is a different product from one that lasts 3 weeks.",
      "**No sample period.** Every risk number is conditional on the window."
    ],
    exercise: {
      title: "Try it",
      items: [
        "Compute VaR and CVaR on 20 years of daily returns and compare to the parametric version.",
        "Add a 2008 stress window and recompute. Report the change.",
        "Plot the drawdown series and compute the ulcer index; compare to the max drawdown."
      ]
    },
    deeper: [
      { title: "empyrical", author: "Quantopian", url: "https://github.com/quantopian/empyrical", note: "risk metric definitions" },
      { title: "quantstats", author: "ranaroussi", url: "https://github.com/ranaroussi/quantstats", note: "tearsheets" },
      { title: "Expected shortfall", author: "Wikipedia", url: "https://en.wikipedia.org/wiki/Expected_shortfall", note: "CVaR" }
    ]
  },

  {
    slug: "portfolio",
    title: "Markowitz, risk parity and Kelly",
    subtitle:
      "Three ways to turn a set of return forecasts into weights — and one uncomfortable truth about estimation error.",
    minutes: 17,
    tags: ["portfolio", "Markowitz", "risk parity", "Kelly"],
    idea: [
      `**Mean–variance optimisation** maximises return for a given variance. It is mathematically beautiful and practically fragile: the optimiser takes estimation error in the expected returns and amplifies it into extreme, unstable weights.`,
      `The standard cures are **shrinkage** (shrink the covariance matrix toward a structured target), **constraints** (no shorting, position caps), and **resampling** (average over many plausible inputs). Without at least one of these, the optimiser is a noise amplifier.`,
      `**Risk parity** ignores expected returns entirely and equalises each asset's contribution to risk. It is simpler, more stable, and usually has better out-of-sample properties — which is an indictment of our ability to forecast returns, not a endorsement of risk parity.`,
      `The **Kelly criterion** maximises long-run log growth: f* = mu / sigma^2 for a single bet. It is the theoretically optimal growth strategy and an excellent description of how overbetting destroys you. In practice, fractional Kelly (half or quarter) is used because the inputs are uncertain and the drawdowns are brutal.`
    ],
    scene: {
      nodes: [
        { id: "assets", x: -2, z: 0, color: "blue", glyph: "grid", label: "Assets", info: { title: "Assets", body: ["The investable set, with expected returns and a covariance matrix."] } },
        { id: "cov", x: -1, z: 0, color: "green", glyph: "layers", label: "Covariance", hidden: true, info: { title: "Covariance", body: ["The risk model. Shrink it toward a structured target or the optimiser will exploit the noise."] } },
        { id: "opt", x: 0, z: 0, color: "violet", glyph: "target", label: "Optimiser", info: { title: "Optimiser", body: ["Mean–variance, risk parity, or Kelly. Each answers a different question about what you believe."] } },
        { id: "weights", x: 1, z: 0, color: "orange", glyph: "scale", label: "Weights", hidden: true, info: { title: "Weights", body: ["The output. Constrain them: long-only, caps, turnover limits. Unconstrained weights are a form of noise."] } },
        { id: "port", x: 2, z: 0, color: "teal", glyph: "wallet", label: "Portfolio", info: { title: "Portfolio", body: ["The realised combination. Its behaviour out of sample is the only test that matters."] } },
        { id: "shrink", x: 0, z: 2, color: "sand", glyph: "filter", label: "Shrinkage", hidden: true, info: { title: "Shrinkage", body: ["Ledoit–Wolf or a constant-correlation target. The cheapest, most reliable improvement available."] } },
        { id: "kelly", x: 0, z: -2, color: "rose", glyph: "coin", label: "Kelly", hidden: true, info: { title: "Kelly criterion", body: ["f* = mu / sigma^2. Growth-optimal, and the reason half-Kelly exists."] } }
      ],
      links: [
        { from: "assets", to: "cov" },
        { from: "cov", to: "opt" },
        { from: "assets", to: "opt" },
        { from: "opt", to: "weights" },
        { from: "weights", to: "port" },
        { from: "shrink", to: "cov" },
        { from: "kelly", to: "weights" }
      ]
    },
    steps: [
      { title: "The set", caption: "Assets, expected returns, covariance. Every input is an estimate, and estimates have error.", focus: ["assets"] },
      { title: "Risk model", caption: "The covariance matrix is the fragile part. Shrink it before you optimise.", focus: ["cov"], reveal: ["cov"] },
      { title: "Optimise", caption: "Mean–variance, risk parity, or Kelly. The choice encodes what you actually believe.", focus: ["opt"] },
      { title: "Weights", caption: "Constrain them. Unconstrained mean–variance weights are usually 200% long one name and −150% another.", focus: ["weights"], reveal: ["weights"] },
      { title: "The portfolio", caption: "What you actually hold. Its out-of-sample behaviour is the only evidence that counts.", focus: ["port"] },
      { title: "Shrink", caption: "Ledoit–Wolf shrinkage is the single cheapest improvement to any optimiser.", focus: ["shrink"], reveal: ["shrink"] },
      { title: "Kelly", caption: "Growth-optimal, and a warning: the inputs are uncertain, so bet a fraction.", focus: ["kelly"], reveal: ["kelly"] }
    ],
    scratch: {
      lang: "python",
      file: "portfolio.py",
      code: `import numpy as np
import pandas as pd

def min_variance(cov, long_only=True, cap=0.25):
    """Closed-form min-variance, then clip and renormalise."""
    n = cov.shape[0]
    inv = np.linalg.pinv(cov)
    w = inv @ np.ones(n)
    w = w / w.sum()
    if long_only:
        w = np.clip(w, 0, cap)
        w = w / w.sum()
    return w

def risk_parity(cov, iters=500, tol=1e-10):
    """Equalise marginal risk contributions by fixed-point iteration."""
    n = cov.shape[0]
    w = np.ones(n) / n
    for _ in range(iters):
        mrc = cov @ w
        rc = w * mrc
        target = rc.mean()
        w = w * (target / np.maximum(rc, 1e-12))
        w = w / w.sum()
        if np.max(np.abs(rc / target - 1)) < tol:
            break
    return w

def kelly_fraction(mu, sigma):
    """Single-asset Kelly; use a fraction of this in practice."""
    return mu / (sigma ** 2)

def shrunk_cov(returns, delta=0.2):
    """Shrink the sample covariance toward a constant-correlation target."""
    X = returns.values
    S = np.cov(X, rowvar=False)
    n = S.shape[0]
    vol = np.sqrt(np.diag(S))
    corr = S / np.outer(vol, vol)
    c = (corr.sum() - n) / (n * (n - 1))
    F = c * np.outer(vol, vol)
    np.fill_diagonal(F, np.diag(S))
    return delta * F + (1 - delta) * S`,
      notes: [
        "The `pinv` in `min_variance` is doing a lot of work: it silently handles the singular covariance you get from correlated assets.",
        "Risk parity's fixed-point iteration is a few lines and needs no expected returns — which is why it is more robust.",
        "Shrinkage with `delta=0.2` is a reasonable default; the right value is a function of sample length and asset count."
      ]
    },
    field: {
      repo: "PyPortfolioOpt / Riskfolio-Lib",
      url: "https://github.com/robertmartin8/PyPortfolioOpt",
      title: "Constrained optimisation in practice",
      code: `# PyPortfolioOpt: the API most people actually use.
from pypfopt import EfficientFrontier, risk_models
mu = expected_returns.mean_historical_return(prices)
S = risk_models.CovarianceShrinkage(prices).ledoit_wolf()
ef = EfficientFrontier(mu, S, weight_bounds=(0, 0.25))
w = ef.min_volatility()`,
      notes: [
        "PyPortfolioOpt wraps the estimators (Ledoit–Wolf, exponentially weighted) and the constraints in a small API.",
        "Riskfolio-Lib goes further with risk-parity and hierarchical risk parity — both worth reading for the constraint handling."
      ]
    },
    pitfalls: [
      "**Unconstrained mean–variance.** Extreme weights are the optimiser telling you your inputs are noise.",
      "**No shrinkage.** Sample covariance is singular or near-singular more often than people expect.",
      "**Full Kelly.** Growth-optimal in theory, ruinous with estimated inputs."
    ],
    exercise: {
      title: "Try it",
      items: [
        "Compare min-variance with and without Ledoit–Wolf shrinkage out of sample.",
        "Implement risk parity and check that risk contributions are equal to within 1%.",
        "Compute the Kelly fraction for your strategy and then run it at 0.5× and 1.0×; compare drawdowns."
      ]
    },
    deeper: [
      { title: "PyPortfolioOpt", author: "Robert Martin", url: "https://github.com/robertmartin8/PyPortfolioOpt", note: "practical optimisation" },
      { title: "Riskfolio-Lib", author: "Dany Cajas", url: "https://github.com/dcajasn/Riskfolio-Lib", note: "risk parity, HRP" },
      { title: "Kelly criterion", author: "Wikipedia", url: "https://en.wikipedia.org/wiki/Kelly_criterion", note: "growth-optimal sizing" }
    ]
  },

  {
    slug: "sizing",
    title: "Position sizing and volatility targeting",
    subtitle:
      "The signal decides direction. The size decides whether you survive being wrong — and it is a bigger lever than the signal itself.",
    minutes: 13,
    tags: ["position sizing", "volatility targeting", "ATR", "risk budgeting"],
    idea: [
      `Two strategies with the same signal can have completely different risk profiles. **Position sizing** is the mapping from conviction to exposure, and it is where most of the risk control actually happens.`,
      `**Volatility targeting** scales exposure inversely to recent volatility: size = target_vol / realised_vol. It is simple, effective, and the reason most risk-premium strategies have their best risk-adjusted returns.`,
      `**Risk budgeting** generalises it: allocate a fixed amount of risk (not capital) to each position or strategy, then size each one so its contribution to portfolio volatility matches the budget. Correlations matter: two positions with the same standalone risk contribute differently depending on how they move together.`,
      `The failure mode is sizing on the raw signal. A signal that says "strong buy" with no volatility estimate will put the same capital into a utility and a biotech, and the biotech will dominate the risk.`
    ],
    scene: {
      nodes: [
        { id: "signal", x: -2, z: 0, color: "blue", glyph: "cpu", label: "Signal", info: { title: "Signal", body: ["Direction and conviction. It says nothing about how much to trade."] } },
        { id: "vol", x: -1, z: 0, color: "green", glyph: "pulse", label: "Volatility", hidden: true, info: { title: "Volatility", body: ["Realised vol over a lookback. The denominator of every sizing rule."] } },
        { id: "target", x: 0, z: 0, color: "violet", glyph: "target", label: "Target risk", info: { title: "Target risk", body: ["The portfolio volatility you are willing to run. A choice, not an output."] } },
        { id: "size", x: 1, z: 0, color: "orange", glyph: "box", label: "Size", hidden: true, info: { title: "Size", body: ["target_vol / realised_vol, scaled by conviction and capped by liquidity."] } },
        { id: "risk", x: 2, z: 0, color: "rose", glyph: "scale", label: "Risk contribution", info: { title: "Risk contribution", body: ["How much of portfolio variance this position accounts for. Correlations decide it."] } },
        { id: "corr", x: 0, z: 2, color: "teal", glyph: "link", label: "Correlation", hidden: true, info: { title: "Correlation", body: ["Two positions with identical standalone risk can contribute very differently to the portfolio."] } },
        { id: "cap", x: 0, z: -2, color: "sand", glyph: "shield", label: "Liquidity cap", hidden: true, info: { title: "Liquidity cap", body: ["Position size as a fraction of ADV. The hard ceiling that keeps you out of your own impact."] } }
      ],
      links: [
        { from: "signal", to: "size" },
        { from: "vol", to: "size" },
        { from: "target", to: "size" },
        { from: "size", to: "risk" },
        { from: "corr", to: "risk" },
        { from: "cap", to: "size" }
      ]
    },
    steps: [
      { title: "Signal", caption: "Direction and conviction. Useful, and insufficient: it says nothing about size.", focus: ["signal"] },
      { title: "Volatility", caption: "Realised vol over a lookback. The denominator that makes sizing comparable across instruments.", focus: ["vol"], reveal: ["vol"] },
      { title: "Target risk", caption: "The portfolio volatility you choose to run. This is a preference, not an estimate.", focus: ["target"] },
      { title: "Size", caption: "target_vol / realised_vol, scaled by conviction. The core sizing rule.", focus: ["size"], reveal: ["size"] },
      { title: "Risk contribution", caption: "What the position actually adds to portfolio variance, given correlations.", focus: ["risk"] },
      { title: "Correlation", caption: "Identical standalone risk, different contributions. Diversification is a correlation story.", focus: ["corr"], reveal: ["corr"] },
      { title: "Liquidity cap", caption: "Size as a fraction of ADV. The ceiling that stops your own order from becoming the market.", focus: ["cap"], reveal: ["cap"] }
    ],
    scratch: {
      lang: "python",
      file: "sizing.py",
      code: `import numpy as np
import pandas as pd

def realised_vol(returns, window=20):
    return returns.rolling(window).std(ddof=0) * np.sqrt(252)

def vol_target_size(returns, target_vol=0.10, window=20,
                    max_leverage=3.0, adv=1e6, price=100.0):
    """Size a position so its standalone vol matches target_vol."""
    rv = realised_vol(returns, window).replace(0, np.nan)
    raw = (target_vol / rv).clip(upper=max_leverage)
    # liquidity cap: never more than 5% of ADV
    cap = 0.05 * adv / (price * 1.0)
    return raw.clip(upper=cap).fillna(0.0)

def risk_budget_weights(cov, budgets):
    """Weights so each asset's marginal risk contribution matches its budget."""
    b = np.asarray(budgets, dtype=float)
    b = b / b.sum()
    n = cov.shape[0]
    w = b.copy()
    for _ in range(1000):
        mrc = cov @ w
        rc = w * mrc
        rc = rc / rc.sum()
        w = w * (b / np.maximum(rc, 1e-12))
        w = w / w.sum()
    return w

def kelly_size(mu, sigma, fraction=0.5):
    return fraction * mu / (sigma ** 2)`,
      notes: [
        "`vol_target_size` is the workhorse: it converts a signal into a position with a known standalone risk.",
        "The liquidity cap is not optional. A position that is 20% of ADV will pay for itself in impact.",
        "Risk budgeting generalises the idea to a portfolio: equal risk contributions, not equal capital."
      ]
    },
    field: {
      repo: "quantstats / pyfolio",
      url: "https://github.com/ranaroussi/quantstats",
      title: "Sizing diagnostics",
      code: `# The diagnostics that matter after sizing:
# - exposure over time (gross and net)
# - realised vol vs target vol
# - turnover and cost drag
# - drawdown duration
# quantstats reports all of these in one tearsheet.`,
      notes: [
        "Sizing changes the *distribution* of outcomes, not the signal. Always re-run the tearsheet after a sizing change.",
        "The most common production bug is a sizing rule that silently produces zero exposure when volatility spikes."
      ]
    },
    pitfalls: [
      "**Sizing on the raw signal.** The biotech dominates the risk.",
      "**No liquidity cap.** Your order becomes the market.",
      "**Ignoring correlation.** Equal capital is not equal risk."
    ],
    exercise: {
      title: "Try it",
      items: [
        "Compare equal-weight, inverse-vol and risk-parity sizing on the same signals.",
        "Add a 5% ADV cap and measure the change in Sharpe and turnover.",
        "Compute the Kelly fraction for your strategy and run it at 0.25×, 0.5× and 1×."
      ]
    },
    deeper: [
      { title: "quantstats", author: "ranaroussi", url: "https://github.com/ranaroussi/quantstats", note: "tearsheets" },
      { title: "Risk budgeting", author: "Wikipedia", url: "https://en.wikipedia.org/wiki/Risk_budgeting", note: "the general framework" },
      { title: "Kelly criterion", author: "Wikipedia", url: "https://en.wikipedia.org/wiki/Kelly_criterion", note: "sizing theory" }
    ]
  }
];