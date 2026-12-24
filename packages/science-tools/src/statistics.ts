/** 正态分布（纯函数）：互补误差函数、密度函数、累积分布、区间概率与分位数。 */

/**
 * 互补误差函数 erfc(x)。
 * - |x| < 1：用 erf 的麦克劳林级数（收敛快，误差 < 1e-16），避免 1 − erf 之外的近似误差；
 * - |x| ≥ 1：Numerical Recipes erfcc 有理近似（对 x ≥ 0 相对误差 < 1.2e-7），
 *   直接计算负半轴的累积概率，避免 1 + erf(−|z|) 的相消误差。
 */
export function erfc(x: number): number {
  if (Number.isNaN(x)) return Number.NaN;
  if (x === Number.POSITIVE_INFINITY) return 0;
  if (x === Number.NEGATIVE_INFINITY) return 2;
  const z = Math.abs(x);
  if (z < 1) {
    // erf(x) = (2/√π) Σ (−1)^n x^(2n+1) / (n! (2n+1))
    let term = z;
    let sum = z;
    for (let n = 1; n <= 60; n += 1) {
      term *= (-z * z * (2 * n - 1)) / (n * (2 * n + 1));
      sum += term;
      if (Math.abs(term) < 1e-18 * Math.abs(sum)) break;
    }
    const erfAbs = (2 / Math.sqrt(Math.PI)) * sum;
    return x >= 0 ? 1 - erfAbs : 1 + erfAbs;
  }
  const t = 1 / (1 + z / 2);
  const poly =
    -1.26551223 +
    t *
      (1.00002368 +
        t *
          (0.37409196 +
            t *
              (0.09678418 +
                t *
                  (-0.18628806 +
                    t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277))))))));
  const ans = t * Math.exp(-z * z + poly);
  return x >= 0 ? ans : 2 - ans;
}

/** 误差函数 erf(x) = 1 − erfc(x)。 */
export function erf(x: number): number {
  return 1 - erfc(x);
}

function checkNormalParams(mean: number, sd: number): void {
  if (!Number.isFinite(mean) || !Number.isFinite(sd) || sd <= 0) throw new Error("input");
}

/** 正态分布概率密度 φ((x−μ)/σ)/σ；标准差 ≤ 0 或非有限数抛 "input"。 */
export function normalPdf(x: number, mean = 0, sd = 1): number {
  if (!Number.isFinite(x)) throw new Error("input");
  checkNormalParams(mean, sd);
  const z = (x - mean) / sd;
  return Math.exp(-0.5 * z * z) / (sd * Math.sqrt(2 * Math.PI));
}

/** 累积分布函数 P(X ≤ x)；标准差 ≤ 0 或非有限数抛 "input"。 */
export function normalCdf(x: number, mean = 0, sd = 1): number {
  if (!Number.isFinite(x)) throw new Error("input");
  checkNormalParams(mean, sd);
  const z = (x - mean) / sd;
  return 0.5 * erfc(-z / Math.SQRT2);
}

/** 区间概率 P(lower ≤ X ≤ upper)；lower > upper 抛 "input"。 */
export function normalInterval(lower: number, upper: number, mean = 0, sd = 1): number {
  if (!Number.isFinite(lower) || !Number.isFinite(upper) || lower > upper) throw new Error("input");
  return normalCdf(upper, mean, sd) - normalCdf(lower, mean, sd);
}

/**
 * 标准正态分位数 z = Φ⁻¹(p)：Acklam 有理近似（绝对误差 < 1.15e-9），再做一步 Halley 修正。
 * p 须在 (0, 1) 内，否则抛 "prob"。
 */
export function standardNormalQuantile(p: number): number {
  if (!Number.isFinite(p) || p <= 0 || p >= 1) throw new Error("prob");
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
  const pLow = 0.02425;
  const pHigh = 1 - pLow;
  let x: number;
  if (p < pLow) {
    const q = Math.sqrt(-2 * Math.log(p));
    x = (((((c[0]! * q + c[1]!) * q + c[2]!) * q + c[3]!) * q + c[4]!) * q + c[5]!) / ((((d[0]! * q + d[1]!) * q + d[2]!) * q + d[3]!) * q + 1);
  } else if (p <= pHigh) {
    const q = p - 0.5;
    const r = q * q;
    x =
      ((((((a[0]! * r + a[1]!) * r + a[2]!) * r + a[3]!) * r + a[4]!) * r + a[5]!) * q) /
      (((((b[0]! * r + b[1]!) * r + b[2]!) * r + b[3]!) * r + b[4]!) * r + 1);
  } else {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    x = -(((((c[0]! * q + c[1]!) * q + c[2]!) * q + c[3]!) * q + c[4]!) * q + c[5]!) / ((((d[0]! * q + d[1]!) * q + d[2]!) * q + d[3]!) * q + 1);
  }
  // 一步 Halley 修正提高精度
  const err = normalCdf(x) - p;
  const pdf = Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
  if (pdf > 0) x -= err / (pdf * (1 + (x * err) / 2));
  return x;
}

/** 一般正态分布分位数 x = μ + σ·Φ⁻¹(p)；p 不在 (0,1) 抛 "prob"，参数非法抛 "input"。 */
export function normalQuantile(p: number, mean = 0, sd = 1): number {
  checkNormalParams(mean, sd);
  return mean + sd * standardNormalQuantile(p);
}
