/** 微生物生长动力学（纯函数）：两点法比生长速率、倍增时间、世代数与指数生长预测。 */

export interface GrowthParams {
  /** 比生长速率 μ（h⁻¹） */
  specificRate: number;
  /** 倍增时间 td = ln2/μ（h） */
  doublingTimeH: number;
  /** 世代数 n = log2(N₁/N₀) */
  generations: number;
}

/**
 * 两点法：N₀ 初始生物量、N₁ 末次生物量（同一单位，如 OD600 或细胞数）、hours 间隔（h）。
 * N₁ ≤ N₀ 视为未生长抛 "noGrowth"；参数非法抛 "input"。
 */
export function growthFromTwoPoints(n0: number, n1: number, hours: number): GrowthParams {
  if (!Number.isFinite(n0) || !Number.isFinite(n1) || !Number.isFinite(hours) || n0 <= 0 || n1 <= 0 || hours <= 0) {
    throw new Error("input");
  }
  if (n1 <= n0) throw new Error("noGrowth");
  const generations = Math.log2(n1 / n0);
  const specificRate = (generations * Math.LN2) / hours;
  return {
    specificRate,
    doublingTimeH: Math.LN2 / specificRate,
    generations,
  };
}

/**
 * 指数生长预测 N(t) = N₀·e^(μt)：n0 初始生物量、specificRate μ（h⁻¹，可为负表示衰减）、hours 时长（h，≥ 0）。
 * 结果溢出（非有限数）抛 "toolarge"，参数非法抛 "input"。
 */
export function exponentialBiomass(n0: number, specificRate: number, hours: number): number {
  if (!Number.isFinite(n0) || !Number.isFinite(specificRate) || !Number.isFinite(hours) || n0 <= 0 || hours < 0) {
    throw new Error("input");
  }
  const value = n0 * Math.exp(specificRate * hours);
  if (!Number.isFinite(value)) throw new Error("toolarge");
  return value;
}
