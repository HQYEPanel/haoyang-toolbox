/**
 * 相平衡教学实验（纯函数）：
 * - 二元对称规则溶液模型（无量纲自由能 g = G/RT，相互作用参数 χ = Ω/RT）：旋节线、双节线与混溶间隙；
 * - 三元单相规则溶液自由能及局部稳定性（Hessian 正定判据），不输出完整三元共存相平衡。
 */

export const GAS_CONSTANT = 8.314462618;

/** 无量纲相互作用参数 χ = Ω / (R·T)（Ω 单位 J/mol，T 单位 K）。 */
export function chiParameter(omega: number, temperature: number): number {
  if (!Number.isFinite(omega) || !Number.isFinite(temperature) || omega < 0 || temperature <= 0) {
    throw new Error("input");
  }
  return omega / (GAS_CONSTANT * temperature);
}

/** 对称规则溶液临界温度 T_c = Ω / (2R)（K）；Ω 须非负。 */
export function criticalTemperature(omega: number): number {
  if (!Number.isFinite(omega) || omega < 0) throw new Error("input");
  return omega / (2 * GAS_CONSTANT);
}

export interface BinaryPoint {
  /** 无量纲自由能 g = G/RT */
  g: number;
  /** 二阶导数 g''(x) = 1/x + 1/(1−x) − 2χ */
  curvature: number;
}

/** 二元对称规则溶液：g(x) = x ln x + (1−x) ln(1−x) + χ·x(1−x)，x ∈ (0, 1)。 */
export function binaryRegularSolution(x: number, chi: number): BinaryPoint {
  if (!Number.isFinite(x) || x <= 0 || x >= 1 || !Number.isFinite(chi) || chi < 0) throw new Error("input");
  const g = x * Math.log(x) + (1 - x) * Math.log(1 - x) + chi * x * (1 - x);
  const curvature = 1 / x + 1 / (1 - x) - 2 * chi;
  return { g, curvature };
}

/** 旋节线组成（g'' = 0）：χ > 2 时 [0.5 − 0.5√(1−2/χ), 0.5 + 0.5√(1−2/χ)]，否则 null。 */
export function binarySpinodal(chi: number): [number, number] | null {
  if (!Number.isFinite(chi) || chi < 0) throw new Error("input");
  if (chi <= 2) return null;
  const half = 0.5 * Math.sqrt(1 - 2 / chi);
  return [0.5 - half, 0.5 + half];
}

/** 双节线（公切线）组成：对称模型中解 ln(x/(1−x)) + χ(1−2x) = 0，χ > 2 时返回 [x, 1−x]。 */
export function binaryBinodal(chi: number): [number, number] | null {
  if (!Number.isFinite(chi) || chi < 0) throw new Error("input");
  if (chi > 500) throw new Error("toolarge");
  if (chi <= 2) return null;
  // f(x) = ln(x/(1−x)) + χ(1−2x) 在 (0, 0.5) 内有唯一非平凡根（x = 0.5 为平凡根）。
  // 高 χ 时根约 e^(−χ)，在 x 上直接二分会因区间绝对精度不足而停在 ~1e-37，故令 x = e^(−t)
  // 在对数尺度 t 上二分：t = ln2 处 f = 0（平凡根），t = χ + 50 处 x 极小且 f ≈ −50 < 0。
  const fLog = (t: number): number => {
    const x = Math.exp(-t);
    return Math.log(x / (1 - x)) + chi * (1 - 2 * x);
  };
  let lo = Math.LN2;
  let hi = chi + 50;
  for (let i = 0; i < 160; i += 1) {
    const mid = (lo + hi) / 2;
    if (mid === lo || mid === hi) break;
    if (fLog(mid) > 0) lo = mid;
    else hi = mid;
  }
  const x = Math.exp(-(lo + hi) / 2);
  return [x, 1 - x];
}

export interface TernaryState {
  x1: number;
  x2: number;
  x3: number;
  /** 无量纲自由能 g = G/RT */
  g: number;
  /** Hessian 元素（以 x1、x2 为独立变量，x3 = 1 − x1 − x2） */
  h11: number;
  h12: number;
  h22: number;
  det: number;
  /** h11 > 0 且 det > 0（局部稳定） */
  stable: boolean;
}

/**
 * 三元对称规则溶液（单相）：g = Σ xᵢ ln xᵢ + χ(x1x2 + x1x3 + x2x3)，
 * Hessian：H11 = 1/x1 + 1/x3 − 2χ，H12 = 1/x3 − χ，H22 = 1/x2 + 1/x3 − 2χ。
 * x1 > 0、x2 > 0、x1 + x2 < 1，χ ≥ 0。
 */
export function ternaryRegularSolution(x1: number, x2: number, chi: number): TernaryState {
  if (![x1, x2, chi].every(Number.isFinite) || chi < 0 || x1 <= 0 || x2 <= 0 || x1 + x2 >= 1) {
    throw new Error("input");
  }
  const x3 = 1 - x1 - x2;
  const g =
    x1 * Math.log(x1) + x2 * Math.log(x2) + x3 * Math.log(x3) + chi * (x1 * x2 + x1 * x3 + x2 * x3);
  const h11 = 1 / x1 + 1 / x3 - 2 * chi;
  const h12 = 1 / x3 - chi;
  const h22 = 1 / x2 + 1 / x3 - 2 * chi;
  const det = h11 * h22 - h12 * h12;
  return { x1, x2, x3, g, h11, h12, h22, det, stable: h11 > 0 && det > 0 };
}
