/** 二项分布与泊松分布（纯函数）：点概率 P(X = k)、累积概率 P(X ≤ k)、均值与方差。 */

/** 对数伽马函数 lgamma(x)（Lanczos 近似，g = 7，n = 9，精度约 1e-15）。 */
const LANCZOS = [
  0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
  12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
];

export function lgamma(x: number): number {
  if (!Number.isFinite(x) || x <= 0) throw new Error("input");
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgamma(1 - x);
  const z = x - 1;
  let a = LANCZOS[0]!;
  const t = z + 7.5;
  for (let i = 1; i < LANCZOS.length; i += 1) a += LANCZOS[i]! / (z + i);
  const value = 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(a);
  if (!Number.isFinite(value)) throw new Error("input");
  return value;
}

export interface DiscreteDistribution {
  /** 点概率 P(X = k) */
  pmf: number;
  /** 累积概率 P(X ≤ k) */
  cdf: number;
  mean: number;
  variance: number;
}

/**
 * 二项分布 X ~ B(n, p)：trials n 为 0–10000 的整数，successes k 为 0–n 的整数，p ∈ [0, 1]。
 * 非法输入抛 "input"。
 */
export function binomialProbability(trials: number, successes: number, probability: number): DiscreteDistribution {
  if (
    !Number.isInteger(trials) ||
    !Number.isInteger(successes) ||
    trials < 0 ||
    trials > 10000 ||
    successes < 0 ||
    successes > trials ||
    !Number.isFinite(probability) ||
    probability < 0 ||
    probability > 1
  ) {
    throw new Error("input");
  }
  const n = trials;
  const k = successes;
  const p = probability;
  const logPmf = (i: number): number => {
    if (p === 0) return i === 0 ? 0 : Number.NEGATIVE_INFINITY;
    if (p === 1) return i === n ? 0 : Number.NEGATIVE_INFINITY;
    return lgamma(n + 1) - lgamma(i + 1) - lgamma(n - i + 1) + i * Math.log(p) + (n - i) * Math.log1p(-p);
  };
  // 理论概率不超 1；lgamma 的浮点误差可能让极端值略超 1，这里夹紧
  const pmf = Math.min(1, Math.max(0, Math.exp(logPmf(k))));
  let cdf = 0;
  if (k <= n / 2) {
    for (let i = 0; i <= k; i += 1) cdf += Math.exp(logPmf(i));
  } else {
    let upper = 0;
    for (let i = k + 1; i <= n; i += 1) upper += Math.exp(logPmf(i));
    cdf = 1 - upper;
  }
  return {
    pmf,
    cdf: Math.min(1, Math.max(0, cdf)),
    mean: n * p,
    variance: n * p * (1 - p),
  };
}

/**
 * 泊松分布 X ~ Poisson(λ)：mean λ ∈ [0, 1e6]，k 为 0–1500000 的整数（覆盖 λ + 12σ 邻域）。
 * pmf 用对数伽马一次求得，累积概率用相邻项递推（k ≤ λ 向下累加、k > λ 用上尾互补），避免大参数下求和失真。
 * 非法输入抛 "input"。
 */
export function poissonProbability(mean: number, k: number): DiscreteDistribution {
  if (!Number.isFinite(mean) || mean < 0 || mean > 1e6 || !Number.isInteger(k) || k < 0 || k > 1500000) {
    throw new Error("input");
  }
  if (mean === 0) {
    const pmf = k === 0 ? 1 : 0;
    return { pmf, cdf: 1, mean: 0, variance: 0 };
  }
  const pmf = Math.min(1, Math.max(0, Math.exp(-mean + k * Math.log(mean) - lgamma(k + 1))));
  let cdf: number;
  if (k <= mean) {
    let term = pmf;
    let sum = term;
    for (let i = k; i >= 1; i -= 1) {
      term = (term * i) / mean;
      sum += term;
      if (i < k && term < 1e-18 * sum) break;
    }
    cdf = sum;
  } else {
    let term = pmf;
    let upper = 0;
    const limit = k + 100000;
    for (let i = k + 1; i <= limit; i += 1) {
      term = (term * mean) / i;
      if (term === 0) break;
      upper += term;
      if (upper > 0 && term < 1e-18 * upper) break;
    }
    cdf = 1 - upper;
  }
  return {
    pmf,
    cdf: Math.min(1, Math.max(0, cdf)),
    mean,
    variance: mean,
  };
}
