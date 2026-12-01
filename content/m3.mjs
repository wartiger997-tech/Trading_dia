// Module 03 — Research. Statistics, factors, and the many ways to fool yourself.
export default [
  {
    slug: "returns",
    title: "Returns, noise and the statistics that matter",
    subtitle:
      "Before you find alpha, learn to describe the noise. Most 'discoveries' are a t-statistic that was computed on the wrong denominator.",
    minutes: 14,
    tags: ["returns", "sharpe", "stationarity", "bootstrap"],
    idea: [
      `A return is a difference, but *which* difference matters. **Simple return** is P_t / P_{t-1} − 1; **log return** is log(P_t / P_{t-1}). Log returns are time-additive, which makes them the right choice for aggregation and for anything involving compounding; simple returns are what your P&L actually is.`,
      `The first diagnostic is not a model, it is a **distribution**. Plot the histogram. Real returns have fat tails and volatility clustering: a normal distribution will understate the probability of a 5-sigma day by orders of magnitude. If your risk model assumes normality, you are not measuring risk, you are measuring a parameter.`,
      `The **Sharpe ratio** is mean excess return over volatility. The **t-statistic** of the mean is mean / (std / sqrt(n)). They are the same object in different clothes, and both are meaningless without a decision about annualisation and autocorrelation.`,
      `Annualising a daily Sharpe by sqrt(252) assumes returns are i.i.d. They are not. If returns are autocorrelated, the correct scaling uses the autocorrelation-adjusted variance, and the naive number can be off by 30–50%.`
    ],
    scene: {
      nodes: [
        { id: "prices", x: -2, z: 0, color: "blue", glyph: "chart", label: "Prices", info: { title: "Prices", body: ["The raw series. Non-stationary, trending, and the only thing you actually observe."] } },
        { id: "returns", x: -1, z: 0, color: "green", glyph: "pulse", label: "Returns", hidden: true, info: { title: "Returns", body: ["Differences of log prices. Closer to stationary, and additive across time."] } },
        { id: "dist", x: 0, z: 0, color: "violet", glyph: "layers", label: "Distribution", info: { title: "Distribution", body: ["Histogram, QQ-plot, tail index. Fat tails are the norm, not the exception."] } },
        { id: "metrics", x: 1, z: 0, color: "orange", glyph: "scale", label: "Metrics", hidden: true, info: { title: "Metrics", body: ["Mean, volatility, Sharpe, t-stat, skew, kurtosis, drawdown."] } },
        { id: "autocorr", x: 0, z: -2, color: "rose", glyph: "link", label: "Autocorrelation", hidden: true, info: { title: "Autocorrelation", body: ["If returns are autocorrelated, sqrt(n) scaling is wrong. Check the ACF before you annualise anything."] } },
        { id: "bootstrap", x: 0, z: 2, color: "teal", glyph: "grid", label: "Bootstrap", hidden: true, info: { title: "Bootstrap", body: ["Resample blocks to get a confidence interval that respects dependence. The mean's standard error is not std/sqrt(n) when data is dependent."] } }
      ],
      links: [
        { from: "prices", to: "returns" },
        { from: "returns", to: "dist" },
        { from: "dist", to: "metrics" },
        { from: "autocorr", to: "metrics" },
        { from: "returns", to: "bootstrap" }
      ]
    },
    steps: [
      { title: "Start with prices", caption: "Prices trend and are non-stationary. Almost every statistical tool you own assumes the opposite.", focus: ["prices"] },
      { title: "Difference them", caption: "Log returns are additive over time and much closer to stationary. This is the first transformation, not the last.", focus: ["returns"], reveal: ["returns"] },
      { title: "Look at the shape", caption: "Before any metric, look at the distribution. Fat tails and volatility clustering are features of the data, not bugs.", focus: ["dist"] },
      { title: "Compute metrics", caption: "Mean, volatility, Sharpe, t-stat. Each is a summary; none is a conclusion.", focus: ["metrics"], reveal: ["metrics"] },
      { title: "Check dependence", caption: "If returns are autocorrelated, the effective sample size is smaller than n and sqrt(252) annualisation lies to you.", focus: ["autocorr", "metrics"], reveal: ["autocorr"] },
      { title: "Resample", caption: "A block bootstrap gives a confidence interval that respects dependence. Use it instead of a Gaussian standard error.", focus: ["bootstrap"], reveal: ["bootstrap"] }
    ],
    scratch: {
      lang: "python",
      file: "stats.py",
      code: `import numpy as np

def log_returns(px):
    px = np.asarray(px, dtype=float)
    return np.diff(np.log(px))

def sharpe(r, periods=252):
    r = np.asarray(r, dtype=float)
    sd = r.std(ddof=1)
    return np.sqrt(periods) * r.mean() / sd if sd > 0 else np.nan

def tstat(r):
    r = np.asarray(r, dtype=float)
    return r.mean() / (r.std(ddof=1) / np.sqrt(len(r)))

def autocorr(r, lag=1):
    r = np.asarray(r, dtype=float)
    return np.corrcoef(r[:-lag], r[lag:])[0, 1]

def block_bootstrap_mean(r, n_boot=2000, block=20, seed=0):
    """Confidence interval that respects short-range dependence."""
    rng = np.random.default_rng(seed)
    r = np.asarray(r, dtype=float)
    n_blocks = int(np.ceil(len(r) / block))
    means = []
    for _ in range(n_boot):
        idx = rng.integers(0, len(r) - block, n_blocks)
        sample = np.concatenate([r[i:i + block] for i in idx])[: len(r)]
        means.append(sample.mean())
    return np.percentile(means, [2.5, 97.5])

if __name__ == "__main__":
    px = 100 * np.exp(np.cumsum(rng_normal(0, 0.01, 2000)))
    r = log_returns(px)
    print("sharpe", round(sharpe(r), 2), "t", round(tstat(r), 2),
          "ac1", round(autocorr(r), 3), "ci", block_bootstrap_mean(r))`,
      notes: [
        "`ddof=1` matters: the sample standard deviation with `ddof=0` is biased low and inflates Sharpe, especially on short samples.",
        "The bootstrap block length is a modelling choice. Too short and you destroy the dependence you are trying to respect; too long and you get almost no independent draws.",
        "A t-statistic of 2 is not a discovery. With 1,000 strategies tested, you expect ~50 of them to clear that bar by luck."
      ]
    },
    field: {
      repo: "empyrical / pyfolio",
      url: "https://github.com/quantopian/empyrical",
      title: "The reference metric library",
      code: `# empyrical's API is the de-facto vocabulary:
from empyrical import sharpe_ratio, sortino_ratio, max_drawdown, cagr
sharpe_ratio(returns)      # annualised, risk-free adjusted
sortino_ratio(returns)     # downside deviation only
max_drawdown(returns)      # worst peak-to-trough
cagr(returns)              # compound annual growth`,
      notes: [
        "empyrical (now maintained in `empyrical-reloaded`) is worth reading as a specification: it pins down annualisation factors and edge-case behaviour.",
        "The important habit is to use *one* library's definitions everywhere, so a number means the same thing in a paper, a slide and a monitor."
      ]
    },
    pitfalls: [
      "**Annualising without checking autocorrelation.** `sqrt(252)` is an assumption, not a law.",
      "**Reporting Sharpe without a sample size.** A 2.0 Sharpe over 40 days is noise.",
      "**Using `ddof=0`.** Small-sample bias is largest exactly when you have the least data."
    ],
    exercise: {
      title: "Try it",
      items: [
        "Generate 2,000 days of i.i.d. normal returns with Sharpe 0.5. Run the block bootstrap and report the 95% interval.",
        "Add AR(1) noise with `phi=0.3` and recompute. Explain the change in the t-statistic.",
        "Compare `sharpe()` with `sqrt(252)` scaling to the autocorrelation-adjusted version on real data."
      ]
    },
    deeper: [
      { title: "empyrical", author: "Quantopian", url: "https://github.com/quantopian/empyrical", note: "metric definitions" },
      { title: "Advances in Financial Machine Learning", author: "López de Prado", url: "https://www.wiley.com/en-us/Advances+in+Financial+Machine+Learning-p-9781119482086", note: "chapters 2–4 on returns and statistics" },
      { title: "Block bootstrap", author: "Wikipedia", url: "https://en.wikipedia.org/wiki/Bootstrapping_(statistics)", note: "dependence-aware resampling" }
    ]
  },

  {
    slug: "factors",
    title: "Factors and the cross-section",
    subtitle:
      "A factor is a return stream you can explain. The cross-section is where most equity alpha actually lives — and where most data-snooping happens.",
    minutes: 17,
    tags: ["factors", "Fama-MacBeth", "IC", "cross-section"],
    idea: [
      `A **factor** is a systematic source of return: market beta, size, value, momentum, profitability, investment. The Fama–French family is the canonical taxonomy, and the reason it matters is not the factors themselves but the discipline: if your new signal is just a repackaged value tilt, you have learned nothing.`,
      `The workhorse estimator is the **Fama–MacBeth regression**: run a cross-sectional regression each period, then average the coefficients and compute a t-statistic from the time series of coefficients. It is simple, robust to cross-sectional correlation, and it is the standard for a reason.`,
      `The **information coefficient (IC)** is the rank correlation between your prediction at time T and the realised return from T to T+1. It is the cleanest single number for "does this signal rank stocks well?" — and its decay curve tells you your holding period.`,
      `The trap is that the cross-section is small. A few thousand stocks, a few hundred effective independent bets, and a research process that tests hundreds of variants. The multiple-testing correction is not optional; it is the difference between research and numerology.`
    ],
    scene: {
      nodes: [
        { id: "universe", x: -2, z: 0, color: "blue", glyph: "grid", label: "Universe", info: { title: "Universe", body: ["A few thousand tradable names at each rebalance. Survivorship-free, point-in-time."] } },
        { id: "signals", x: -1, z: 0, color: "green", glyph: "cpu", label: "Signals", hidden: true, info: { title: "Signals", body: ["Raw predictions per stock: value, momentum, quality, your own combination."] } },
        { id: "exposures", x: 0, z: 0, color: "violet", glyph: "layers", label: "Exposures", info: { title: "Exposures", body: ["Standardised factor loadings. Cross-sectional z-scores, winsorised, neutralised to sector."] } },
        { id: "regr", x: 1, z: 0, color: "orange", glyph: "scale", label: "Cross-section", hidden: true, info: { title: "Cross-sectional regression", body: ["One regression per period: return on exposures. The slope is that period's factor return."] } },
        { id: "ic", x: 2, z: 0, color: "teal", glyph: "target", label: "IC", info: { title: "Information coefficient", body: ["Spearman correlation of prediction and forward return. Mean IC ~0.03–0.05 is a good signal; 0.2 is usually a bug."] } },
        { id: "decay", x: 0, z: 2, color: "sand", glyph: "clock", label: "Decay", hidden: true, info: { title: "IC decay", body: ["IC by holding horizon. Fast decay means high turnover; slow decay means you can hold longer and pay less."] } },
        { id: "snoop", x: 0, z: -2, color: "rose", glyph: "alert", label: "Data snooping", hidden: true, info: { title: "Data snooping", body: ["Testing 200 variants guarantees a few 'significant' results. Correct for the number of trials or you are measuring luck."] } }
      ],
      links: [
        { from: "universe", to: "signals" },
        { from: "signals", to: "exposures" },
        { from: "exposures", to: "regr" },
        { from: "regr", to: "ic" },
        { from: "ic", to: "decay" },
        { from: "snoop", to: "regr" }
      ]
    },
    steps: [
      { title: "Pick a universe", caption: "Point-in-time, survivorship-free, tradable. Everything downstream inherits the flaws of this choice.", focus: ["universe"] },
      { title: "Build signals", caption: "Raw predictions per stock. Keep them simple enough to explain; complexity is not evidence.", focus: ["signals"], reveal: ["signals"] },
      { title: "Standardise", caption: "Cross-sectional z-scores, winsorised, sector-neutral. Raw factor values are dominated by outliers.", focus: ["exposures"] },
      { title: "Regress", caption: "One cross-sectional regression per period. The average slope is the factor return; its t-stat is the evidence.", focus: ["regr"], reveal: ["regr"] },
      { title: "Measure IC", caption: "Rank correlation of prediction and forward return. This is the number that tells you whether the signal orders stocks correctly.", focus: ["ic"] },
      { title: "Check decay", caption: "IC by horizon tells you how long the edge lasts — and therefore how much turnover you can afford.", focus: ["decay"], reveal: ["decay"] },
      { title: "Correct for trials", caption: "If you tried 200 variants, a t of 2.5 is expected by chance. Deflate it.", focus: ["snoop"], reveal: ["snoop"] }
    ],
    scratch: {
      lang: "python",
      file: "factor.py",
      code: `import numpy as np
import pandas as pd

def zscore(x: pd.Series, clip: float = 3.0) -> pd.Series:
    """Winsorise then standardise — the standard cross-sectional prep."""
    lo, hi = x.quantile(0.01), x.quantile(0.99)
    x = x.clip(lo, hi)
    sd = x.std(ddof=0)
    return (x - x.mean()) / sd if sd > 0 else x * 0.0

def fama_macbeth(returns: pd.DataFrame, factors: pd.DataFrame):
    """returns: index=date, cols=symbol. factors: MultiIndex (date, symbol)."""
    coefs = {}
    for date, row in returns.iterrows():
        f = factors.loc[date].dropna()
        y = row.reindex(f.index).dropna()
        f = f.loc[y.index]
        if len(y) < 30:
            continue
        X = np.column_stack([np.ones(len(f)), f.values])
        beta, *_ = np.linalg.lstsq(X, y.values, rcond=None)
        coefs[date] = beta[1:]
    C = pd.DataFrame(coefs).T
    t = C.mean() / (C.std(ddof=1) / np.sqrt(len(C)))
    return C.mean(), t

def information_coefficient(score: pd.Series, fwd: pd.Series) -> float:
    """Spearman rank IC — robust to outliers, standard in the field."""
    return score.corr(fwd, method="spearman")`,
      notes: [
        "Winsorising at 1%/99% before z-scoring is not cosmetic: a single 50-bps outlier can dominate an OLS slope.",
        "Fama–MacBeth is preferred over a pooled regression because it does not assume independence across stocks within a period.",
        "A mean IC of 0.03 with a t-stat above 3 is a real signal. An IC of 0.2 is almost always a leak."
      ]
    },
    field: {
      repo: "Alphalens (Quantopian)",
      url: "https://github.com/quantopian/alphalens",
      title: "Signal evaluation, done properly",
      code: `# Alphalens tearsheet: IC, decay, quantile returns, turnover.
from alphalens.performance import mean_information_coefficient
from alphalens.plotting import plot_ic_decay

ic = mean_information_coefficient(factor_data, groupby="sector")
plot_ic_decay(ic)   # the decay curve is the holding-period answer`,
      notes: [
        "Alphalens is the reference implementation of factor evaluation: IC, IC decay, quantile spread, turnover.",
        "The quantile return plot is the most honest picture of a signal: it shows whether the monotonic relationship you assumed actually exists."
      ]
    },
    pitfalls: [
      "**Testing until something works.** With enough variants, significance is guaranteed. Track the number of trials.",
      "**Ignoring turnover.** An IC of 0.05 with daily rebalancing can lose money after costs.",
      "**Using raw prices instead of cross-sectional ranks.** Outliers dominate."
    ],
    exercise: {
      title: "Try it",
      items: [
        "Implement `zscore` with and without winsorising and compare the Fama–MacBeth t-stat on a real factor.",
        "Compute IC decay for 1, 5, 10, 20 days and choose a holding period from the curve.",
        "Run 200 random signals on the same data and report how many clear |t| > 2.5."
      ]
    },
    deeper: [
      { title: "Alphalens", author: "Quantopian", url: "https://github.com/quantopian/alphalens", note: "factor tearsheets" },
      { title: "Fama & French (1993)", author: "Journal of Financial Economics", url: "https://www.sciencedirect.com/science/article/pii/0304405X93900236", note: "the three-factor model" },
      { title: "Qlib", author: "Microsoft", url: "https://github.com/microsoft/qlib", note: "factor model at scale" }
    ]
  },

  {
    slug: "overfitting",
    title: "Overfitting, and how to not fool yourself",
    subtitle:
      "The most expensive bug in quant research is not in the code. It is in the selection process that produced the strategy.",
    minutes: 16,
    tags: ["overfitting", "deflated sharpe", "PBO", "purged CV"],
    idea: [
      `If you test 1,000 strategies and pick the best, the best one is not the best strategy — it is the luckiest draw. This is **selection bias**, and it is why a backtest with a Sharpe of 3 that took six months to find is usually worth less than a Sharpe of 1 that took an afternoon.`,
      `The **deflated Sharpe ratio** (Bailey & López de Prado) adjusts the observed Sharpe for the number of trials, the skewness and kurtosis of the returns, and the sample length. It answers: *given that I tried N things, how surprising is this?*`,
      `The **probability of backtest overfitting (PBO)** asks a different question: if I split the data into in-sample and out-of-sample halves, how often does the in-sample winner underperform the median out-of-sample? A PBO near 1 means your selection process is noise.`,
      `The structural fix is **purged k-fold cross-validation with embargo**: remove training samples whose labels overlap the test window, and drop a buffer of samples after the test set to stop serial correlation leaking across the boundary. Random k-fold on financial data is not cross-validation; it is a leak with extra steps.`
    ],
    scene: {
      nodes: [
        { id: "ideas", x: -2, z: 0, color: "blue", glyph: "book", label: "Ideas", info: { title: "Ideas", body: ["Hundreds of plausible variants. Each one is a coin flip with a story attached."] } },
        { id: "trials", x: -1, z: 0, color: "green", glyph: "grid", label: "Trials", hidden: true, info: { title: "Trials", body: ["Every test is a draw. Record N — the number of trials is a required input to every honest statistic."] } },
        { id: "is", x: 0, z: 0, color: "violet", glyph: "chart", label: "In-sample", info: { title: "In-sample", body: ["The data you optimised on. Its Sharpe is an upper bound on the truth, not an estimate of it."] } },
        { id: "oos", x: 1, z: 0, color: "orange", glyph: "target", label: "Out-of-sample", hidden: true, info: { title: "Out-of-sample", body: ["Data the selection process never saw. The only number that should change your mind."] } },
        { id: "dsr", x: 2, z: 0, color: "teal", glyph: "scale", label: "Deflated Sharpe", info: { title: "Deflated Sharpe", body: ["Sharpe adjusted for N trials, skew, kurtosis and length. Below ~0, the result is indistinguishable from luck."] } },
        { id: "pbo", x: 0, z: 2, color: "rose", glyph: "alert", label: "PBO", hidden: true, info: { title: "Probability of backtest overfitting", body: ["How often the in-sample winner loses to the median out-of-sample. Above 0.5 is a warning; above 0.8 is a siren."] } },
        { id: "purge", x: 0, z: -2, color: "sand", glyph: "filter", label: "Purged CV", hidden: true, info: { title: "Purged CV with embargo", body: ["Drop overlapping labels from training, then embargo a buffer after the test window. The only CV that respects time."] } }
      ],
      links: [
        { from: "ideas", to: "trials" },
        { from: "trials", to: "is" },
        { from: "is", to: "oos" },
        { from: "oos", to: "dsr" },
        { from: "pbo", to: "dsr" },
        { from: "purge", to: "oos" }
      ]
    },
    steps: [
      { title: "Ideas are cheap", caption: "Every idea is a coin flip with a story. The story is what makes the coin flip feel like evidence.", focus: ["ideas"] },
      { title: "Count your trials", caption: "N is not metadata. It is the input that turns a Sharpe ratio into a probability statement.", focus: ["trials"], reveal: ["trials"] },
      { title: "In-sample", caption: "The optimisation set. Its Sharpe is an upper bound; treat it as a ceiling, not an estimate.", focus: ["is"] },
      { title: "Out-of-sample", caption: "The only data the selection process never touched. If it disagrees with in-sample, believe it.", focus: ["oos"], reveal: ["oos"] },
      { title: "Deflate", caption: "Adjust for N, skew, kurtosis and length. A deflated Sharpe near zero means you found noise.", focus: ["dsr"] },
      { title: "Estimate PBO", caption: "Reshuffle in-sample/out-of-sample splits and measure how often the winner loses. High PBO means the selection is the strategy.", focus: ["pbo"], reveal: ["pbo"] },
      { title: "Purge & embargo", caption: "Remove overlapping labels and add a buffer. Random k-fold on time series is a leak.", focus: ["purge"], reveal: ["purge"] }
    ],
    scratch: {
      lang: "python",
      file: "overfit.py",
      code: `import numpy as np
from scipy.stats import norm, skew, kurtosis

def deflated_sharpe(sharpe, n_obs, n_trials, skew_r=0.0, kurt_r=3.0):
    """Bailey & Lopez de Prado (2014), simplified to the normal case."""
    if n_obs < 30 or n_trials < 1:
        return np.nan
    # expected maximum Sharpe under N independent trials
    e = 0.5772156649
    n = max(n_trials, 2)
    z = norm.ppf(1 - 1 / n) * (1 - e) + norm.ppf(1 - 1 / (n * np.e)) * e
    denom = np.sqrt(1 - skew_r * sharpe + (kurt_r - 1) / 4 * sharpe ** 2)
    sr0 = z / denom
    # standard error of the observed Sharpe
    se = np.sqrt((1 - skew_r * sharpe + (kurt_r - 1) / 4 * sharpe ** 2) / n_obs)
    return norm.cdf((sharpe - sr0) / se)

def purged_kfold(n, k=5, embargo=0.02):
    """Yield (train_idx, test_idx) with an embargo around each test block."""
    fold = n // k
    for i in range(k):
        test = np.arange(i * fold, (i + 1) * fold)
        gap = int(embargo * n)
        train = np.concatenate([
            np.arange(0, max(0, test[0] - gap)),
            np.arange(min(n, test[-1] + gap), n),
        ])
        yield train, test

def pbo(insample_perf, oos_perf):
    """Probability that the IS winner underperforms the OOS median."""
    wins = 0
    for is_row, oos_row in zip(insample_perf, oos_perf):
        best = int(np.argmax(is_row))
        if oos_row[best] < np.median(oos_row):
            wins += 1
    return wins / len(insample_perf)`,
      notes: [
        "The deflated Sharpe needs three inputs people forget: the number of trials, the skew, and the kurtosis. All three are available from your return series.",
        "Purged k-fold with a 2% embargo is a reasonable default for daily data; for intraday, the embargo should cover your label horizon.",
        "PBO is computed over many reshuffled splits. It is a property of your *selection process*, not of any single strategy."
      ]
    },
    field: {
      repo: "mlfinlab (Hudson & Thames)",
      url: "https://github.com/hudson-and-thames/mlfinlab",
      title: "Deflated Sharpe and PBO in practice",
      code: `# mlfinlab implements the full battery:
from mlfinlab.backtest_statistics import deflated_sharpe_ratio
from mlfinlab.backtest_statistics import probability_of_backtest_overfitting

dsr = deflated_sharpe_ratio(observed_sharpe, returns, n_trials=200)
pbo = probability_of_backtest_overfitting(returns_matrix)`,
      notes: [
        "mlfinlab is the most complete open-source implementation of the López de Prado toolkit: purged CV, combinatorial CV, DSR, PBO.",
        "Use it as a specification even if you write your own: the edge cases (short samples, skew, kurtosis) are where naive implementations go wrong."
      ]
    },
    pitfalls: [
      "**Reporting the best of N without N.** The number is meaningless without the denominator.",
      "**Random k-fold on time series.** Overlapping labels leak the future into training.",
      "**Optimising on the test set.** One look is enough to destroy it; the second look is just a formality."
    ],
    exercise: {
      title: "Try it",
      items: [
        "Generate 200 random strategies on the same data, pick the best, and compute its deflated Sharpe. Compare to the naive Sharpe.",
        "Implement PBO with 50 reshuffled splits on your own research pipeline and report the value.",
        "Add a 5% embargo to your walk-forward split and measure how much the out-of-sample Sharpe changes."
      ]
    },
    deeper: [
      { title: "The Deflated Sharpe Ratio", author: "Bailey & López de Prado", url: "https://papers.ssrn.com/sol3/papers.cfm?abstract_id=2460895", note: "the original paper" },
      { title: "mlfinlab", author: "Hudson & Thames", url: "https://github.com/hudson-and-thames/mlfinlab", note: "reference implementations" },
      { title: "Advances in Financial ML", author: "López de Prado", url: "https://www.wiley.com/en-us/Advances+in+Financial+Machine+Learning-p-9781119482086", note: "chapters 7–11" }
    ]
  }
];