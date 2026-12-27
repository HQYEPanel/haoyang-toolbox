/**
 * 统计推断基础函数：对数伽马函数、正则化不完全伽马函数 P/Q、
 * 卡方分布上尾概率与分位数、正则化不完全贝塔函数、学生 t 分布 CDF 与双侧 p 值、F 分布上尾概率。
 * 不含随机数，全部为确定性纯函数。
 */

const LANCZOS = [
  0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
  -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6,
  1.5056327351493116e-7,
];
const EPS = 3e-14;
const FPMIN = 1e-300;

/** 对数伽马函数 ln Γ(x)，x > 0。 */
export function logGamma(x: number): number {
  if (!(x > 0) || !Number.isFinite(x)) throw new Error("input");
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - logGamma(1 - x);
  const z = x - 1;
  let sum = LANCZOS[0]!;
  for (let i = 1; i < LANCZOS.length; i += 1) sum += LANCZOS[i]! / (z + i);
  const t = z + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(sum);
}

function gammaQContinued(a: number, x: number): number {
  let b = x + 1 - a;
  let c = 1 / FPMIN;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i < 2000; i += 1) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = b + an / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return Math.exp(-x + a * Math.log(x) - logGamma(a)) * h;
}

/** 正则化下不完全伽马函数 P(a, x) = γ(a, x)/Γ(a)。 */
export function gammaP(a: number, x: number): number {
  if (!(a > 0) || !Number.isFinite(a) || !(x >= 0) || !Number.isFinite(x)) throw new Error("input");
  if (x === 0) return 0;
  if (x < a + 1) {
    let ap = a;
    let sum = 1 / a;
    let del = sum;
    for (let n = 0; n < 2000; n += 1) {
      ap += 1;
      del *= x / ap;
      sum += del;
      if (Math.abs(del) < Math.abs(sum) * EPS) break;
    }
    return Math.min(1, sum * Math.exp(-x + a * Math.log(x) - logGamma(a)));
  }
  return 1 - gammaQContinued(a, x);
}

/** 正则化上不完全伽马函数 Q(a, x) = 1 − P(a, x)。 */
export function gammaQ(a: number, x: number): number {
  if (!(a > 0) || !Number.isFinite(a) || !(x >= 0) || !Number.isFinite(x)) throw new Error("input");
  if (x === 0) return 1;
  if (x < a + 1) return 1 - gammaP(a, x);
  return Math.max(0, Math.min(1, gammaQContinued(a, x)));
}

/** 卡方分布上尾概率 P(χ² ≥ x)，自由度 df。 */
export function chiSquarePValue(chi2: number, df: number): number {
  if (!(df > 0) || !Number.isFinite(df) || !(chi2 >= 0) || !Number.isFinite(chi2)) throw new Error("input");
  if (chi2 === 0) return 1;
  return Math.max(0, Math.min(1, gammaQ(df / 2, chi2 / 2)));
}

/** 卡方分布上尾 α 分位数 χ²(1−α; df)。 */
export function chiSquareCritical(alpha: number, df: number): number {
  if (!(alpha > 0) || !(alpha < 1) || !(df > 0)) throw new Error("input");
  if (alpha > 0.999) return 0;
  const target = 1 - alpha;
  let lo = 0;
  let hi = Math.max(1, df);
  let guard = 0;
  while (gammaP(df / 2, hi / 2) < target && guard < 80) {
    hi *= 2;
    guard += 1;
  }
  for (let i = 0; i < 100; i += 1) {
    const mid = (lo + hi) / 2;
    if (gammaP(df / 2, mid / 2) < target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

function betaContinued(a: number, b: number, x: number): number {
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= 300; m += 1) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return h;
}

/** 正则化不完全贝塔函数 I_x(a, b)。 */
export function incompleteBeta(a: number, b: number, x: number): number {
  if (!(a > 0) || !(b > 0) || !Number.isFinite(a) || !Number.isFinite(b)) throw new Error("input");
  if (!(x >= 0) || x > 1 || !Number.isFinite(x)) throw new Error("input");
  if (x === 0 || x === 1) return x;
  const front = Math.exp(
    logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x),
  );
  if (x < (a + 1) / (a + b + 2)) return Math.max(0, Math.min(1, (front * betaContinued(a, b, x)) / a));
  return Math.max(0, Math.min(1, 1 - (front * betaContinued(b, a, 1 - x)) / b));
}

/** 学生 t 分布双侧 p 值 P(|T| ≥ |t|)，自由度 df。 */
export function studentTTwoSidedP(t: number, df: number): number {
  if (!(df > 0) || !Number.isFinite(df) || !Number.isFinite(t)) throw new Error("input");
  if (t === 0) return 1;
  const x = df / (df + t * t);
  return Math.max(0, Math.min(1, incompleteBeta(df / 2, 0.5, x)));
}

/** 学生 t 分布累积分布函数 P(T ≤ t)，自由度 df。 */
export function studentTCdf(t: number, df: number): number {
  const two = studentTTwoSidedP(t, df);
  return t >= 0 ? 1 - two / 2 : two / 2;
}

/** F 分布上尾概率 P(F ≥ f)，自由度 d1（分子）、d2（分母）。 */
export function fTailP(f: number, d1: number, d2: number): number {
  if (!(d1 > 0) || !(d2 > 0) || !Number.isFinite(d1) || !Number.isFinite(d2)) throw new Error("input");
  if (!(f >= 0) || !Number.isFinite(f)) throw new Error("input");
  if (f === 0) return 1;
  return Math.max(0, Math.min(1, incompleteBeta(d2 / 2, d1 / 2, d2 / (d2 + d1 * f))));
}
