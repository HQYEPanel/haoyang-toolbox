/** 数学与统计类公式计算器（批次 35：线性代数、多项式、描述统计、相关与检验、概率更新）。 */

import {
  ensureFinite,
  inputNumber,
  inputText,
  requireNonNegative,
  requirePositive,
  type FormulaSpec,
} from "./formula-core";
import { standardNormalQuantile } from "./statistics";

/** 解析逗号 / 空格 / 分号分隔的数字列表；空列表或非法数字抛 "input"。 */
function parseNumberList(text: string): number[] {
  const cleaned = text.replace(/[\[\]()]/g, " ");
  const tokens = cleaned.split(/[\s,;，；]+/).filter((token) => token.length > 0);
  if (tokens.length === 0) throw new Error("input");
  return tokens.map((token) => {
    const value = Number(token);
    if (!Number.isFinite(value)) throw new Error("input");
    return value;
  });
}

function inputList(raw: Record<string, string>, key: string): number[] {
  return parseNumberList(inputText(raw, key));
}

/** 按前端一致的规则格式化单个数字（6 位有效数字，必要时科学计数法）。 */
function fmt(value: number, digits = 6): string {
  if (value === 0) return "0";
  const abs = Math.abs(value);
  if (abs >= 1e-4 && abs < 1e6) return String(Number(value.toPrecision(digits)));
  const [mantissa, power] = value.toExponential(Math.max(0, digits - 1)).split("e");
  return `${String(Number(mantissa ?? "0"))}e${power ?? "0"}`;
}

function fmtList(values: number[], digits = 6): string {
  return values.map((value) => fmt(value, digits)).join(", ");
}

function meanOf(values: number[]): number {
  let sum = 0;
  for (const value of values) sum += value;
  return sum / values.length;
}

function sampleVariance(values: number[]): number {
  if (values.length < 2) throw new Error("input");
  const mean = meanOf(values);
  let sum = 0;
  for (const value of values) sum += (value - mean) * (value - mean);
  return sum / (values.length - 1);
}

function pearsonOf(xs: number[], ys: number[]): number {
  if (xs.length !== ys.length || xs.length < 2) throw new Error("input");
  const mx = meanOf(xs);
  const my = meanOf(ys);
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < xs.length; i += 1) {
    const dx = (xs[i] ?? 0) - mx;
    const dy = (ys[i] ?? 0) - my;
    sxy += dx * dy;
    sxx += dx * dx;
    syy += dy * dy;
  }
  if (!(sxx > 0) || !(syy > 0)) throw new Error("input");
  return sxy / Math.sqrt(sxx * syy);
}

/** 平均秩（并列取平均），用于 Spearman 秩相关。 */
function ranksOf(values: number[]): number[] {
  const order = values.map((value, index) => ({ value, index })).sort((a, b) => a.value - b.value || a.index - b.index);
  const ranks = new Array<number>(values.length).fill(0);
  let start = 0;
  while (start < order.length) {
    let end = start;
    while (end + 1 < order.length && order[end + 1]?.value === order[start]?.value) end += 1;
    const average = (start + end) / 2 + 1;
    for (let k = start; k <= end; k += 1) {
      const pos = order[k]?.index ?? 0;
      ranks[pos] = average;
    }
    start = end + 1;
  }
  return ranks;
}

/** Lanczos 对数 Gamma 函数（用于 t 分布）。 */
function logGamma(z: number): number {
  const cof = [
    76.18009172947146,
    -86.50532032941677,
    24.01409824083091,
    -1.231739572450155,
    0.1208650973866179e-2,
    -0.5395239384953e-5,
  ];
  let x = z;
  let y = z;
  let tmp = x + 5.5;
  tmp -= (x + 0.5) * Math.log(tmp);
  let ser = 1.000000000190015;
  for (const c of cof) {
    y += 1;
    ser += c / y;
  }
  return -tmp + Math.log((2.5066282746310005 * ser) / x);
}

/** 正则化不完全 Beta 的连分式（Numerical Recipes betacf）。 */
function betaContinuedFraction(a: number, b: number, x: number): number {
  const maxIter = 200;
  const eps = 3e-14;
  const fpmin = 1e-300;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < fpmin) d = fpmin;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= maxIter; m += 1) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < fpmin) d = fpmin;
    c = 1 + aa / c;
    if (Math.abs(c) < fpmin) c = fpmin;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < fpmin) d = fpmin;
    c = 1 + aa / c;
    if (Math.abs(c) < fpmin) c = fpmin;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < eps) break;
  }
  return h;
}

/** 正则化不完全 Beta 函数 I_x(a, b)。 */
function regularizedBeta(a: number, b: number, x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  if (x < (a + 1) / (a + b + 2)) return (bt * betaContinuedFraction(a, b, x)) / a;
  return 1 - (bt * betaContinuedFraction(b, a, 1 - x)) / b;
}

/** Student t 分布双侧尾概率 P(|T| ≥ |t|)。 */
function studentTwoSidedP(t: number, df: number): number {
  if (!(df > 0) || !Number.isFinite(t)) return 0;
  const x = df / (df + t * t);
  return regularizedBeta(df / 2, 0.5, x);
}

/** Student t 双侧临界值：满足 P(|T| ≥ t) = 1 − confidence。 */
function studentTCritical(confidence: number, df: number): number {
  const alpha = 1 - confidence;
  let low = 0;
  let high = 1;
  while (studentTwoSidedP(high, df) > alpha && high < 1e6) high *= 2;
  for (let i = 0; i < 120; i += 1) {
    const mid = (low + high) / 2;
    if (studentTwoSidedP(mid, df) > alpha) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

/** 解析 "a, b; c, d" 形式的方阵（分号或换行分行）；非方阵或阶数超过 6 抛 "input"。 */
function parseMatrixText(text: string): number[][] {
  const rows = text
    .split(/[;\n]+/)
    .map((row) => row.trim())
    .filter((row) => row.length > 0);
  if (rows.length === 0) throw new Error("input");
  const data = rows.map((row) => parseNumberList(row));
  const n = data.length;
  if (n > 6) throw new Error("input");
  for (const row of data) {
    if (row.length !== n) throw new Error("input");
  }
  return data;
}

/** 高斯消元求行列式（部分主元），返回是否可逆。 */
function determinantOf(matrix: number[][]): { det: number; invertible: boolean } {
  const n = matrix.length;
  const a = matrix.map((row) => row.slice());
  let det = 1;
  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    for (let r = col + 1; r < n; r += 1) {
      if (Math.abs(a[r]?.[col] ?? 0) > Math.abs(a[pivot]?.[col] ?? 0)) pivot = r;
    }
    const pivotValue = a[pivot]?.[col] ?? 0;
    if (Math.abs(pivotValue) < 1e-12) return { det: 0, invertible: false };
    if (pivot !== col) {
      const tmp = a[pivot]!;
      a[pivot] = a[col]!;
      a[col] = tmp;
      det = -det;
    }
    const pv = a[col]?.[col] ?? 0;
    det *= pv;
    for (let r = col + 1; r < n; r += 1) {
      const factor = (a[r]?.[col] ?? 0) / pv;
      for (let c = col; c < n; c += 1) {
        a[r]![c] = (a[r]?.[c] ?? 0) - factor * (a[col]?.[c] ?? 0);
      }
    }
  }
  return { det, invertible: true };
}

/** 高斯-约当消元求解 Ax = b；奇异矩阵抛 "input"。 */
function solveLinearSystem(a: number[][], b: number[]): number[] {
  const n = a.length;
  const m = a.map((row, i) => [...row, b[i] ?? 0]);
  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    for (let r = col + 1; r < n; r += 1) {
      if (Math.abs(m[r]?.[col] ?? 0) > Math.abs(m[pivot]?.[col] ?? 0)) pivot = r;
    }
    const pivotValue = m[pivot]?.[col] ?? 0;
    if (Math.abs(pivotValue) < 1e-12) throw new Error("input");
    if (pivot !== col) {
      const tmp = m[pivot]!;
      m[pivot] = m[col]!;
      m[col] = tmp;
    }
    const pv = m[col]?.[col] ?? 0;
    for (let c = col; c <= n; c += 1) m[col]![c] = (m[col]?.[c] ?? 0) / pv;
    for (let r = 0; r < n; r += 1) {
      if (r === col) continue;
      const factor = m[r]?.[col] ?? 0;
      if (factor === 0) continue;
      for (let c = col; c <= n; c += 1) m[r]![c] = (m[r]?.[c] ?? 0) - factor * (m[col]?.[c] ?? 0);
    }
  }
  return m.map((row) => row[n] ?? 0);
}

interface ComplexValue {
  re: number;
  im: number;
}

function cAdd(a: ComplexValue, b: ComplexValue): ComplexValue {
  return { re: a.re + b.re, im: a.im + b.im };
}

function cSub(a: ComplexValue, b: ComplexValue): ComplexValue {
  return { re: a.re - b.re, im: a.im - b.im };
}

function cMul(a: ComplexValue, b: ComplexValue): ComplexValue {
  return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re };
}

function cDiv(a: ComplexValue, b: ComplexValue): ComplexValue {
  const denom = b.re * b.re + b.im * b.im;
  return { re: (a.re * b.re + a.im * b.im) / denom, im: (a.im * b.re - a.re * b.im) / denom };
}

function cAbs(a: ComplexValue): number {
  return Math.hypot(a.re, a.im);
}

function evalPolynomialComplex(coeffs: number[], z: ComplexValue): ComplexValue {
  let result: ComplexValue = { re: 0, im: 0 };
  for (const c of coeffs) result = cAdd(cMul(result, z), { re: c, im: 0 });
  return result;
}

/** Durand–Kerner 迭代求复根（次数 1 至 6）。 */
function polynomialRoots(coeffs: number[]): ComplexValue[] {
  const degree = coeffs.length - 1;
  const leading = coeffs[0] ?? 1;
  const monic = coeffs.map((c) => c / leading);
  if (degree === 1) return [{ re: -(monic[1] ?? 0), im: 0 }];
  const radius = 1 + Math.max(...monic.slice(1).map((c) => Math.abs(c)));
  let roots: ComplexValue[] = Array.from({ length: degree }, (_, k) => {
    const angle = (2 * Math.PI * k) / degree + 0.35;
    return { re: radius * Math.cos(angle), im: radius * Math.sin(angle) };
  });
  let converged = false;
  for (let iter = 0; iter < 1000; iter += 1) {
    let maxDelta = 0;
    const next: ComplexValue[] = roots.map((z, i) => {
      const value = evalPolynomialComplex(monic, z);
      let denom: ComplexValue = { re: 1, im: 0 };
      for (let j = 0; j < roots.length; j += 1) {
        if (j !== i) denom = cMul(denom, cSub(z, roots[j] ?? { re: 0, im: 0 }));
      }
      if (cAbs(denom) < 1e-300) return z;
      const delta = cDiv(value, denom);
      maxDelta = Math.max(maxDelta, cAbs(delta));
      return cSub(z, delta);
    });
    roots = next;
    if (maxDelta < 1e-12) {
      converged = true;
      break;
    }
  }
  if (!converged) throw new Error("input");
  return roots;
}

function fmtComplex(z: ComplexValue): string {
  const re = Math.abs(z.re) < 1e-8 ? 0 : z.re;
  const im = Math.abs(z.im) < 1e-8 ? 0 : z.im;
  if (im === 0) return fmt(re);
  const imAbs = Math.abs(im);
  const imPart = imAbs === 1 ? `${im > 0 ? "" : "-"}i` : `${im > 0 ? "" : "-"}${fmt(imAbs)}i`;
  if (re === 0) return imPart;
  return `${fmt(re)} ${im > 0 ? "+" : "-"} ${fmt(imAbs)}i`;
}

/** 多项式最小二乘拟合，返回按最高次到常数项排列的系数。 */
function polynomialFit(xs: number[], ys: number[], degree: number): number[] {
  const count = xs.length;
  const terms = degree + 1;
  if (count < terms) throw new Error("input");
  const powerSums = new Array<number>(2 * degree + 1).fill(0);
  const target = new Array<number>(terms).fill(0);
  for (let i = 0; i < count; i += 1) {
    const x = xs[i] ?? 0;
    const y = ys[i] ?? 0;
    let power = 1;
    for (let k = 0; k <= 2 * degree; k += 1) {
      powerSums[k] = (powerSums[k] ?? 0) + power;
      if (k <= degree) target[k] = (target[k] ?? 0) + y * power;
      power *= x;
    }
  }
  const matrix: number[][] = [];
  for (let row = 0; row < terms; row += 1) matrix.push(powerSums.slice(row, row + terms));
  const ascending = solveLinearSystem(matrix, target);
  return ascending.slice().reverse();
}

export const LINEAR_SYSTEM_SPEC: FormulaSpec = {
  id: "linear-system",
  fields: [
    { key: "matrix", defaultValue: "2, 1; 1, 3", kind: "text" },
    { key: "rhs", defaultValue: "5, 10", kind: "text" },
  ],
  outputs: [
    { key: "solution" },
    { key: "determinant" },
    { key: "dimension", format: "integer" },
  ],
  compute: (raw) => {
    const matrix = parseMatrixText(inputText(raw, "matrix"));
    const rhs = parseNumberList(inputText(raw, "rhs"));
    if (rhs.length !== matrix.length) throw new Error("input");
    const { det } = determinantOf(matrix);
    const solution = solveLinearSystem(matrix, rhs);
    ensureFinite(det, ...solution);
    return { solution: fmtList(solution), determinant: det, dimension: matrix.length };
  },
};

export const EIGEN_SPECTRUM_SPEC: FormulaSpec = {
  id: "eigen-spectrum",
  fields: [{ key: "matrix", defaultValue: "4, 1; 1, 3", kind: "text" }],
  outputs: [
    { key: "eigenvalue1" },
    { key: "eigenvalue2" },
    { key: "principalAngleDeg", unit: "°" },
  ],
  compute: (raw) => {
    const matrix = parseMatrixText(inputText(raw, "matrix"));
    if (matrix.length !== 2) throw new Error("input");
    const a = matrix[0]?.[0] ?? 0;
    const b = matrix[0]?.[1] ?? 0;
    const c = matrix[1]?.[0] ?? 0;
    const d = matrix[1]?.[1] ?? 0;
    if (Math.abs(b - c) > 1e-12) throw new Error("input");
    // 2×2 实对称矩阵的特征值闭式解与主轴方向角
    const average = (a + d) / 2;
    const halfDiff = (a - d) / 2;
    const radius = Math.hypot(halfDiff, b);
    const eigenvalue1 = average + radius;
    const eigenvalue2 = average - radius;
    const principalAngleDeg = (0.5 * Math.atan2(2 * b, a - d) * 180) / Math.PI;
    ensureFinite(eigenvalue1, eigenvalue2, principalAngleDeg);
    return { eigenvalue1, eigenvalue2, principalAngleDeg };
  },
};

export const POLYNOMIAL_ROOTS_SPEC: FormulaSpec = {
  id: "polynomial-roots",
  fields: [{ key: "coefficients", defaultValue: "1, -6, 11, -6", kind: "text" }],
  outputs: [
    { key: "roots" },
    { key: "degree", format: "integer" },
    { key: "realRootCount", format: "integer" },
  ],
  compute: (raw) => {
    const coeffs = inputList(raw, "coefficients");
    if (coeffs.length < 2 || coeffs.length > 7 || (coeffs[0] ?? 0) === 0) throw new Error("input");
    const roots = polynomialRoots(coeffs);
    const cleaned = roots
      .map((z) => ({ re: Math.abs(z.re) < 1e-7 ? 0 : z.re, im: Math.abs(z.im) < 1e-7 ? 0 : z.im }))
      .sort((p, q) => q.re - p.re || q.im - p.im);
    ensureFinite(...cleaned.flatMap((z) => [z.re, z.im]));
    const realRootCount = cleaned.filter((z) => z.im === 0).length;
    return {
      roots: cleaned.map((z) => fmtComplex(z)).join(", "),
      degree: coeffs.length - 1,
      realRootCount,
    };
  },
};

export const POLYNOMIAL_INTEGRAL_SPEC: FormulaSpec = {
  id: "polynomial-integral",
  fields: [
    { key: "coefficients", defaultValue: "1, 2, 3", kind: "text" },
    { key: "lower", defaultValue: "0" },
    { key: "upper", defaultValue: "1" },
  ],
  outputs: [
    { key: "integral" },
    { key: "antiderivative" },
  ],
  compute: (raw) => {
    const coeffs = inputList(raw, "coefficients");
    const lower = inputNumber(raw, "lower");
    const upper = inputNumber(raw, "upper");
    const degree = coeffs.length - 1;
    if (degree < 1) throw new Error("input");
    // 原函数系数（最高次在前），常数项补 0
    const antiderivative = coeffs.map((c, i) => c / (degree - i + 1));
    antiderivative.push(0);
    const evaluate = (cs: number[], x: number): number => {
      let value = 0;
      for (const c of cs) value = value * x + c;
      return value;
    };
    const integral = evaluate(antiderivative, upper) - evaluate(antiderivative, lower);
    ensureFinite(integral);
    return { integral, antiderivative: fmtList(antiderivative) };
  },
};

export const SAMPLE_QUANTILES_SPEC: FormulaSpec = {
  id: "sample-quantiles",
  fields: [
    { key: "data", defaultValue: "1, 2, 3, 4, 5, 6, 7, 8, 9, 10", kind: "text" },
    { key: "probability", defaultValue: "0.5" },
  ],
  outputs: [
    { key: "quantile" },
    { key: "median" },
    { key: "q1" },
    { key: "q3" },
    { key: "iqr" },
  ],
  compute: (raw) => {
    const data = inputList(raw, "data").slice().sort((a, b) => a - b);
    const p = inputNumber(raw, "probability");
    if (!(p >= 0 && p <= 1)) throw new Error("input");
    const quantileAt = (prob: number): number => {
      const pos = (data.length - 1) * prob;
      const lo = Math.floor(pos);
      const hi = Math.ceil(pos);
      const start = data[lo] ?? 0;
      const end = data[hi] ?? 0;
      return start + (end - start) * (pos - lo);
    };
    const quantile = quantileAt(p);
    const median = quantileAt(0.5);
    const q1 = quantileAt(0.25);
    const q3 = quantileAt(0.75);
    const iqr = q3 - q1;
    ensureFinite(quantile, median, q1, q3, iqr);
    return { quantile, median, q1, q3, iqr };
  },
};

export const PEARSON_CORRELATION_SPEC: FormulaSpec = {
  id: "pearson-correlation",
  fields: [
    { key: "x", defaultValue: "1, 2, 3, 4, 5", kind: "text" },
    { key: "y", defaultValue: "2, 4, 5, 4, 5", kind: "text" },
  ],
  outputs: [
    { key: "r" },
    { key: "rSquared" },
    { key: "n", format: "integer" },
    { key: "slope" },
    { key: "intercept" },
  ],
  compute: (raw) => {
    const xs = inputList(raw, "x");
    const ys = inputList(raw, "y");
    const r = pearsonOf(xs, ys);
    const mx = meanOf(xs);
    const my = meanOf(ys);
    let sxy = 0;
    let sxx = 0;
    for (let i = 0; i < xs.length; i += 1) {
      const dx = (xs[i] ?? 0) - mx;
      sxy += dx * ((ys[i] ?? 0) - my);
      sxx += dx * dx;
    }
    const slope = sxy / sxx;
    const intercept = my - slope * mx;
    ensureFinite(r, r * r, slope, intercept);
    return { r, rSquared: r * r, n: xs.length, slope, intercept };
  },
};

export const SPEARMAN_CORRELATION_SPEC: FormulaSpec = {
  id: "spearman-correlation",
  fields: [
    { key: "x", defaultValue: "1, 2, 3, 4, 5", kind: "text" },
    { key: "y", defaultValue: "5, 6, 7, 8, 7", kind: "text" },
  ],
  outputs: [
    { key: "rho" },
    { key: "rhoSquared" },
    { key: "n", format: "integer" },
  ],
  compute: (raw) => {
    const xs = inputList(raw, "x");
    const ys = inputList(raw, "y");
    if (xs.length !== ys.length || xs.length < 2) throw new Error("input");
    const rho = pearsonOf(ranksOf(xs), ranksOf(ys));
    ensureFinite(rho, rho * rho);
    return { rho, rhoSquared: rho * rho, n: xs.length };
  },
};

export const ONE_SAMPLE_T_SPEC: FormulaSpec = {
  id: "one-sample-t",
  fields: [
    { key: "data", defaultValue: "10.2, 9.8, 10.5, 9.9, 10.1", kind: "text" },
    { key: "mu0", defaultValue: "10" },
  ],
  outputs: [
    { key: "tStatistic" },
    { key: "df", format: "integer" },
    { key: "pValue" },
    { key: "mean" },
    { key: "sampleSd" },
  ],
  compute: (raw) => {
    const data = inputList(raw, "data");
    const mu0 = inputNumber(raw, "mu0");
    const n = data.length;
    if (n < 2) throw new Error("input");
    const mean = meanOf(data);
    const sampleSd = Math.sqrt(sampleVariance(data));
    if (!(sampleSd > 0)) throw new Error("input");
    const tStatistic = (mean - mu0) / (sampleSd / Math.sqrt(n));
    const pValue = Math.min(1, Math.max(0, studentTwoSidedP(Math.abs(tStatistic), n - 1)));
    ensureFinite(tStatistic, pValue, mean, sampleSd);
    return { tStatistic, df: n - 1, pValue, mean, sampleSd };
  },
};

export const MEAN_CONFIDENCE_SPEC: FormulaSpec = {
  id: "mean-confidence",
  fields: [
    { key: "data", defaultValue: "10.2, 9.8, 10.5, 9.9, 10.1", kind: "text" },
    { key: "confidencePercent", defaultValue: "95" },
  ],
  outputs: [
    { key: "mean" },
    { key: "marginOfError" },
    { key: "lower" },
    { key: "upper" },
    { key: "tCritical" },
    { key: "df", format: "integer" },
  ],
  compute: (raw) => {
    const data = inputList(raw, "data");
    const confidencePercent = inputNumber(raw, "confidencePercent");
    if (!(confidencePercent > 0 && confidencePercent < 100)) throw new Error("input");
    const n = data.length;
    if (n < 2) throw new Error("input");
    const mean = meanOf(data);
    const sampleSd = Math.sqrt(sampleVariance(data));
    const standardError = sampleSd / Math.sqrt(n);
    const tCritical = studentTCritical(confidencePercent / 100, n - 1);
    const marginOfError = tCritical * standardError;
    const lower = mean - marginOfError;
    const upper = mean + marginOfError;
    ensureFinite(mean, marginOfError, lower, upper, tCritical);
    return { mean, marginOfError, lower, upper, tCritical, df: n - 1 };
  },
};

export const HISTOGRAM_SPEC: FormulaSpec = {
  id: "histogram",
  fields: [
    { key: "data", defaultValue: "1, 2, 2, 3, 3, 3, 4, 5, 6, 7", kind: "text" },
    { key: "bins", defaultValue: "5" },
  ],
  outputs: [
    { key: "binWidth" },
    { key: "counts" },
    { key: "modeCount", format: "integer" },
    { key: "n", format: "integer" },
  ],
  compute: (raw) => {
    const data = inputList(raw, "data");
    const bins = inputNumber(raw, "bins");
    if (!Number.isInteger(bins) || bins < 1 || bins > 50) throw new Error("input");
    let min = Number.POSITIVE_INFINITY;
    let max = Number.NEGATIVE_INFINITY;
    for (const value of data) {
      if (value < min) min = value;
      if (value > max) max = value;
    }
    const binWidth = (max - min) / bins;
    const counts = new Array<number>(bins).fill(0);
    for (const value of data) {
      const index = binWidth === 0 ? 0 : Math.min(bins - 1, Math.floor((value - min) / binWidth));
      counts[index] = (counts[index] ?? 0) + 1;
    }
    ensureFinite(binWidth);
    return { binWidth, counts: counts.join(", "), modeCount: Math.max(...counts), n: data.length };
  },
};

export const MOVING_AVERAGE_SPEC: FormulaSpec = {
  id: "moving-average",
  fields: [
    { key: "data", defaultValue: "1, 2, 3, 4, 5, 6, 7, 8", kind: "text" },
    { key: "window", defaultValue: "3" },
  ],
  outputs: [
    { key: "smoothed" },
    { key: "first" },
    { key: "last" },
    { key: "points", format: "integer" },
  ],
  compute: (raw) => {
    const data = inputList(raw, "data");
    const window = inputNumber(raw, "window");
    if (!Number.isInteger(window) || window < 1 || window > data.length) throw new Error("input");
    const smoothed: number[] = [];
    for (let i = 0; i + window <= data.length; i += 1) {
      let sum = 0;
      for (let j = 0; j < window; j += 1) sum += data[i + j] ?? 0;
      smoothed.push(sum / window);
    }
    const first = smoothed[0] ?? 0;
    const last = smoothed[smoothed.length - 1] ?? 0;
    ensureFinite(...smoothed);
    return { smoothed: fmtList(smoothed), first, last, points: smoothed.length };
  },
};

export const TRAPEZOID_INTEGRAL_SPEC: FormulaSpec = {
  id: "trapezoid-integral",
  fields: [
    { key: "x", defaultValue: "0, 1, 2, 3, 4", kind: "text" },
    { key: "y", defaultValue: "0, 1, 4, 9, 16", kind: "text" },
  ],
  outputs: [
    { key: "integral" },
    { key: "meanValue" },
    { key: "intervals", format: "integer" },
  ],
  compute: (raw) => {
    const xs = inputList(raw, "x");
    const ys = inputList(raw, "y");
    if (xs.length !== ys.length || xs.length < 2) throw new Error("input");
    for (let i = 1; i < xs.length; i += 1) {
      if (!((xs[i] ?? 0) > (xs[i - 1] ?? 0))) throw new Error("input");
    }
    let integral = 0;
    for (let i = 1; i < xs.length; i += 1) {
      integral += (((ys[i] ?? 0) + (ys[i - 1] ?? 0)) / 2) * ((xs[i] ?? 0) - (xs[i - 1] ?? 0));
    }
    const meanValue = integral / ((xs[xs.length - 1] ?? 0) - (xs[0] ?? 0));
    ensureFinite(integral, meanValue);
    return { integral, meanValue, intervals: xs.length - 1 };
  },
};

export const NUMERIC_DERIVATIVE_SPEC: FormulaSpec = {
  id: "numeric-derivative",
  fields: [
    { key: "x", defaultValue: "0, 1, 2, 3, 4", kind: "text" },
    { key: "y", defaultValue: "0, 1, 4, 9, 16", kind: "text" },
  ],
  outputs: [
    { key: "derivatives" },
    { key: "maxDerivative" },
    { key: "meanDerivative" },
  ],
  compute: (raw) => {
    const xs = inputList(raw, "x");
    const ys = inputList(raw, "y");
    if (xs.length !== ys.length || xs.length < 2) throw new Error("input");
    for (let i = 1; i < xs.length; i += 1) {
      if (!((xs[i] ?? 0) > (xs[i - 1] ?? 0))) throw new Error("input");
    }
    const n = xs.length;
    const derivatives: number[] = [];
    for (let i = 0; i < n; i += 1) {
      let slope: number;
      if (i === 0) {
        slope = ((ys[1] ?? 0) - (ys[0] ?? 0)) / ((xs[1] ?? 0) - (xs[0] ?? 0));
      } else if (i === n - 1) {
        slope = ((ys[n - 1] ?? 0) - (ys[n - 2] ?? 0)) / ((xs[n - 1] ?? 0) - (xs[n - 2] ?? 0));
      } else {
        slope =
          ((ys[i + 1] ?? 0) - (ys[i - 1] ?? 0)) /
          ((xs[i + 1] ?? 0) - (xs[i - 1] ?? 0));
      }
      derivatives.push(slope);
    }
    const maxDerivative = Math.max(...derivatives);
    const meanDerivative = meanOf(derivatives);
    ensureFinite(...derivatives, maxDerivative, meanDerivative);
    return { derivatives: fmtList(derivatives), maxDerivative, meanDerivative };
  },
};

export const POLYNOMIAL_FIT_SPEC: FormulaSpec = {
  id: "polynomial-fit",
  fields: [
    { key: "x", defaultValue: "0, 1, 2, 3, 4", kind: "text" },
    { key: "y", defaultValue: "1, 3, 5, 7, 9", kind: "text" },
    { key: "degree", defaultValue: "1" },
  ],
  outputs: [
    { key: "coefficients" },
    { key: "rSquared" },
    { key: "rmse" },
  ],
  compute: (raw) => {
    const xs = inputList(raw, "x");
    const ys = inputList(raw, "y");
    const degree = inputNumber(raw, "degree");
    if (xs.length !== ys.length || xs.length < 2) throw new Error("input");
    if (!Number.isInteger(degree) || degree < 1 || degree > 3) throw new Error("input");
    const coeffs = polynomialFit(xs, ys, degree);
    const evaluate = (x: number): number => {
      let value = 0;
      for (const c of coeffs) value = value * x + c;
      return value;
    };
    let ssRes = 0;
    let ssTot = 0;
    const my = meanOf(ys);
    for (let i = 0; i < xs.length; i += 1) {
      const y = ys[i] ?? 0;
      const predicted = evaluate(xs[i] ?? 0);
      ssRes += (y - predicted) * (y - predicted);
      ssTot += (y - my) * (y - my);
    }
    const rSquared = ssTot > 0 ? 1 - ssRes / ssTot : 1;
    const rmse = Math.sqrt(ssRes / xs.length);
    ensureFinite(...coeffs, rSquared, rmse);
    return { coefficients: fmtList(coeffs), rSquared, rmse };
  },
};

export const AUTOCORRELATION_SPEC: FormulaSpec = {
  id: "autocorrelation",
  fields: [
    { key: "data", defaultValue: "1, 2, 3, 2, 1, 2, 3, 4, 3, 2", kind: "text" },
    { key: "lag", defaultValue: "1" },
  ],
  outputs: [
    { key: "autocorrelation" },
    { key: "pairs", format: "integer" },
    { key: "lag", format: "integer" },
  ],
  compute: (raw) => {
    const data = inputList(raw, "data");
    const lag = inputNumber(raw, "lag");
    const n = data.length;
    if (n < 3) throw new Error("input");
    if (!Number.isInteger(lag) || lag < 1 || lag >= n) throw new Error("input");
    const mean = meanOf(data);
    let denominator = 0;
    for (const value of data) denominator += (value - mean) * (value - mean);
    if (!(denominator > 0)) throw new Error("input");
    let numerator = 0;
    for (let i = 0; i + lag < n; i += 1) {
      numerator += ((data[i] ?? 0) - mean) * ((data[i + lag] ?? 0) - mean);
    }
    const autocorrelation = numerator / denominator;
    ensureFinite(autocorrelation);
    return { autocorrelation, pairs: n - lag, lag };
  },
};

export const SINGULAR_VALUES_SPEC: FormulaSpec = {
  id: "singular-values",
  fields: [{ key: "matrix", defaultValue: "1, 2; 3, 4", kind: "text" }],
  outputs: [
    { key: "singularValue1" },
    { key: "singularValue2" },
    { key: "determinant" },
  ],
  compute: (raw) => {
    const matrix = parseMatrixText(inputText(raw, "matrix"));
    if (matrix.length !== 2) throw new Error("input");
    const a = matrix[0]?.[0] ?? 0;
    const b = matrix[0]?.[1] ?? 0;
    const c = matrix[1]?.[0] ?? 0;
    const d = matrix[1]?.[1] ?? 0;
    // AᵀA 的 2×2 特征值闭式解，奇异值为其平方根
    const ata11 = a * a + c * c;
    const ata22 = b * b + d * d;
    const determinant = a * d - b * c;
    const trace = ata11 + ata22;
    const disc = Math.sqrt(Math.max(0, trace * trace - 4 * determinant * determinant));
    const lambda1 = (trace + disc) / 2;
    const lambda2 = (trace - disc) / 2;
    const singularValue1 = Math.sqrt(Math.max(0, lambda1));
    const singularValue2 = Math.sqrt(Math.max(0, lambda2));
    ensureFinite(singularValue1, singularValue2, determinant);
    return { singularValue1, singularValue2, determinant };
  },
};

export const MATRIX_DETERMINANT_SPEC: FormulaSpec = {
  id: "matrix-determinant",
  fields: [{ key: "matrix", defaultValue: "2, 1, 0; 1, 3, 1; 0, 1, 2", kind: "text" }],
  outputs: [
    { key: "determinant" },
    { key: "size", format: "integer" },
    { key: "invertible", format: "integer" },
  ],
  compute: (raw) => {
    const matrix = parseMatrixText(inputText(raw, "matrix"));
    const { det, invertible } = determinantOf(matrix);
    ensureFinite(det);
    return { determinant: det, size: matrix.length, invertible: invertible ? 1 : 0 };
  },
};

export const EXPONENTIAL_CDF_SPEC: FormulaSpec = {
  id: "exponential-cdf",
  fields: [
    { key: "rate", defaultValue: "0.5" },
    { key: "x", defaultValue: "2" },
  ],
  outputs: [
    { key: "cdf" },
    { key: "survival" },
    { key: "mean" },
  ],
  compute: (raw) => {
    const rate = inputNumber(raw, "rate");
    const x = inputNumber(raw, "x");
    requirePositive(rate);
    requireNonNegative(x);
    // 指数分布：F(x) = 1 − e^(−λx)，用 expm1 避免 x 很小时的相消误差
    const survival = Math.exp(-rate * x);
    const cdf = -Math.expm1(-rate * x);
    const mean = 1 / rate;
    ensureFinite(cdf, survival, mean);
    return { cdf, survival, mean };
  },
};

export const NORMAL_QUANTILE_SPEC: FormulaSpec = {
  id: "normal-quantile",
  fields: [
    { key: "probability", defaultValue: "0.975" },
    { key: "mean", defaultValue: "0" },
    { key: "sd", defaultValue: "1" },
  ],
  outputs: [
    { key: "quantile" },
    { key: "zScore" },
  ],
  compute: (raw) => {
    const probability = inputNumber(raw, "probability");
    const mean = inputNumber(raw, "mean");
    const sd = inputNumber(raw, "sd");
    if (!(probability > 0 && probability < 1)) throw new Error("input");
    requirePositive(sd);
    const zScore = standardNormalQuantile(probability);
    const quantile = mean + sd * zScore;
    ensureFinite(zScore, quantile);
    return { quantile, zScore };
  },
};

export const BAYESIAN_BINARY_SPEC: FormulaSpec = {
  id: "bayesian-binary",
  fields: [
    { key: "prior", defaultValue: "0.01" },
    { key: "sensitivity", defaultValue: "0.95" },
    { key: "specificity", defaultValue: "0.95" },
  ],
  outputs: [
    { key: "posteriorPositive" },
    { key: "posteriorNegative" },
    { key: "positiveRate" },
  ],
  compute: (raw) => {
    const prior = inputNumber(raw, "prior");
    const sensitivity = inputNumber(raw, "sensitivity");
    const specificity = inputNumber(raw, "specificity");
    for (const value of [prior, sensitivity, specificity]) {
      if (value < 0 || value > 1) throw new Error("input");
    }
    const positiveRate = prior * sensitivity + (1 - prior) * (1 - specificity);
    const negativeRate = prior * (1 - sensitivity) + (1 - prior) * specificity;
    if (!(positiveRate > 0) || !(negativeRate > 0)) throw new Error("input");
    const posteriorPositive = (prior * sensitivity) / positiveRate;
    const posteriorNegative = (prior * (1 - sensitivity)) / negativeRate;
    ensureFinite(posteriorPositive, posteriorNegative, positiveRate);
    return { posteriorPositive, posteriorNegative, positiveRate };
  },
};

/** 数学追加公式（批次 36：保形三次插值、离散傅里叶频谱）。 */

/** Fritsch–Carlson 单调保形三次 Hermite 节点斜率。 */
function pchipSlopes(xs: number[], ys: number[]): number[] {
  const n = xs.length;
  const h: number[] = [];
  const delta: number[] = [];
  for (let i = 0; i < n - 1; i += 1) {
    const step = (xs[i + 1] ?? 0) - (xs[i] ?? 0);
    if (!(step > 0)) throw new Error("input");
    h.push(step);
    delta.push(((ys[i + 1] ?? 0) - (ys[i] ?? 0)) / step);
  }
  const slopes = new Array<number>(n).fill(0);
  if (n === 2) {
    slopes[0] = delta[0] ?? 0;
    slopes[1] = delta[0] ?? 0;
    return slopes;
  }
  for (let k = 1; k < n - 1; k += 1) {
    const left = delta[k - 1] ?? 0;
    const right = delta[k] ?? 0;
    if (left * right <= 0) {
      slopes[k] = 0;
    } else {
      const w1 = 2 * (h[k] ?? 0) + (h[k - 1] ?? 0);
      const w2 = (h[k] ?? 0) + 2 * (h[k - 1] ?? 0);
      slopes[k] = (w1 + w2) / (w1 / left + w2 / right);
    }
  }
  const endSlope = (h0: number, h1: number, d0: number, d1: number): number => {
    let slope = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1);
    if (Math.sign(slope) !== Math.sign(d0)) slope = 0;
    else if (Math.sign(d0) !== Math.sign(d1) && Math.abs(slope) > 3 * Math.abs(d0)) slope = 3 * d0;
    return slope;
  };
  slopes[0] = endSlope(h[0] ?? 1, h[1] ?? 1, delta[0] ?? 0, delta[1] ?? 0);
  slopes[n - 1] = endSlope(h[n - 2] ?? 1, h[n - 3] ?? 1, delta[n - 2] ?? 0, delta[n - 3] ?? 0);
  return slopes;
}

export const PCHIP_INTERPOLATION_SPEC: FormulaSpec = {
  id: "pchip-interpolation",
  fields: [
    { key: "x", defaultValue: "0, 1, 2, 3, 4", kind: "text" },
    { key: "y", defaultValue: "0, 1, 4, 9, 16", kind: "text" },
    { key: "queryX", defaultValue: "1.5" },
  ],
  outputs: [
    { key: "value" },
    { key: "slope" },
    { key: "segment", format: "integer" },
  ],
  compute: (raw) => {
    const xs = inputList(raw, "x");
    const ys = inputList(raw, "y");
    const queryX = inputNumber(raw, "queryX");
    if (xs.length !== ys.length || xs.length < 2) throw new Error("input");
    const slopes = pchipSlopes(xs, ys);
    const first = xs[0] ?? 0;
    const last = xs[xs.length - 1] ?? 0;
    if (!(queryX >= first && queryX <= last)) throw new Error("input");
    let segment = 0;
    for (let i = 0; i < xs.length - 1; i += 1) {
      if (queryX >= (xs[i] ?? 0)) segment = i;
    }
    const x0 = xs[segment] ?? 0;
    const x1 = xs[segment + 1] ?? 0;
    const y0 = ys[segment] ?? 0;
    const y1 = ys[segment + 1] ?? 0;
    const step = x1 - x0;
    const t = (queryX - x0) / step;
    const d0 = slopes[segment] ?? 0;
    const d1 = slopes[segment + 1] ?? 0;
    const t2 = t * t;
    const t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;
    const value = h00 * y0 + h10 * step * d0 + h01 * y1 + h11 * step * d1;
    const slope =
      ((6 * t2 - 6 * t) * y0 + (3 * t2 - 4 * t + 1) * step * d0 + (-6 * t2 + 6 * t) * y1 + (3 * t2 - 2 * t) * step * d1) /
      step;
    ensureFinite(value, slope);
    return { value, slope, segment: segment + 1 };
  },
};

export const FFT_SPECTRUM_SPEC: FormulaSpec = {
  id: "fft-spectrum",
  fields: [
    { key: "signal", defaultValue: "0, 1, 0, -1, 0, 1, 0, -1", kind: "text" },
    { key: "sampleRateHz", defaultValue: "1" },
  ],
  outputs: [
    { key: "dominantFrequencyBin", format: "integer" },
    { key: "dominantFrequencyHz", unit: "Hz" },
    { key: "peakMagnitude" },
    { key: "magnitudes" },
    { key: "points", format: "integer" },
  ],
  compute: (raw) => {
    const signal = inputList(raw, "signal");
    const sampleRateHz = inputNumber(raw, "sampleRateHz");
    const n = signal.length;
    if (n < 2 || n > 64) throw new Error("input");
    requirePositive(sampleRateHz);
    const half = Math.floor(n / 2);
    const magnitudes: number[] = [];
    for (let k = 0; k <= half; k += 1) {
      let re = 0;
      let im = 0;
      for (let i = 0; i < n; i += 1) {
        const angle = (-2 * Math.PI * k * i) / n;
        const value = signal[i] ?? 0;
        re += value * Math.cos(angle);
        im += value * Math.sin(angle);
      }
      let magnitude = Math.hypot(re, im);
      if (magnitude < 1e-9) magnitude = 0;
      magnitudes.push(magnitude);
    }
    let dominantIndex = 0;
    let peakMagnitude = 0;
    magnitudes.forEach((magnitude, index) => {
      if (magnitude > peakMagnitude) {
        peakMagnitude = magnitude;
        dominantIndex = index;
      }
    });
    const dominantFrequencyHz = (dominantIndex * sampleRateHz) / n;
    ensureFinite(dominantFrequencyHz, peakMagnitude, ...magnitudes);
    return {
      dominantFrequencyBin: dominantIndex,
      dominantFrequencyHz,
      peakMagnitude,
      magnitudes: fmtList(magnitudes),
      points: n,
    };
  },
};
