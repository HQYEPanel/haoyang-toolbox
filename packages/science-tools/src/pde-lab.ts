/**
 * 偏微分方程教学实验（纯函数）：
 * - 一维周期边界：显式热方程、显式波动方程、显式黏性 Burgers 方程；
 * - 二维 Gray–Scott 反应扩散（周期边界五点拉普拉斯）。
 * 固定网格显式格式，稳定性条件不满足时抛 "unstable"，展示离散方法的限制。
 */

function validateVector(u: readonly number[], minLength = 3): void {
  if (!Array.isArray(u) || u.length < minLength || !u.every(Number.isFinite)) throw new Error("input");
}

function modIndex(i: number, n: number): number {
  return ((i % n) + n) % n;
}

/**
 * 一维周期热方程显式步：u_i^{n+1} = u_i + r (u_{i−1} − 2u_i + u_{i+1})，r = α·dt/dx²。
 * 稳定条件 0 ≤ r ≤ 0.5；r > 0.5 抛 "unstable"，r < 0 抛 "input"。
 */
export function heatStepPeriodic(u: readonly number[], r: number): number[] {
  validateVector(u);
  if (!Number.isFinite(r) || r < 0) throw new Error("input");
  if (r > 0.5) throw new Error("unstable");
  const n = u.length;
  const out = new Array<number>(n);
  for (let i = 0; i < n; i += 1) {
    const left = u[modIndex(i - 1, n)] ?? 0;
    const center = u[i] ?? 0;
    const right = u[modIndex(i + 1, n)] ?? 0;
    out[i] = center + r * (left - 2 * center + right);
  }
  return out;
}

/**
 * 一维周期波动方程显式三步格式：u^{n+1} = 2u^n − u^{n−1} + C²(u_{i+1} − 2u_i + u_{i−1})。
 * courantSquared = C² = (c·dt/dx)²，稳定条件 0 ≤ C² ≤ 1；C² > 1 抛 "unstable"。
 */
export function waveStepPeriodic(prev: readonly number[], curr: readonly number[], courantSquared: number): number[] {
  validateVector(prev);
  validateVector(curr);
  if (prev.length !== curr.length) throw new Error("input");
  if (!Number.isFinite(courantSquared) || courantSquared < 0) throw new Error("input");
  if (courantSquared > 1) throw new Error("unstable");
  const n = curr.length;
  const out = new Array<number>(n);
  for (let i = 0; i < n; i += 1) {
    const left = curr[modIndex(i - 1, n)] ?? 0;
    const center = curr[i] ?? 0;
    const right = curr[modIndex(i + 1, n)] ?? 0;
    out[i] = 2 * center - (prev[i] ?? 0) + courantSquared * (left - 2 * center + right);
  }
  return out;
}

export interface BurgersCoefficients {
  /** 对流系数 dt/(4·dx) */
  advective: number;
  /** 扩散系数 ν·dt/dx² */
  diffusive: number;
}

/**
 * 一维周期黏性 Burgers 方程显式步（守恒型对流项）：
 * u^{n+1}_i = u_i − (dt/(4dx))(u_{i+1}² − u_{i−1}²) + (ν dt/dx²)(u_{i+1} − 2u_i + u_{i−1})。
 * 稳定条件：diffusive ≤ 0.5 且 4·advective·max|u| ≤ 1；违反抛 "unstable"。
 */
export function burgersStepPeriodic(u: readonly number[], coefficients: BurgersCoefficients): number[] {
  validateVector(u);
  const { advective, diffusive } = coefficients;
  if (!Number.isFinite(advective) || !Number.isFinite(diffusive) || advective < 0 || diffusive < 0) {
    throw new Error("input");
  }
  let maxAbs = 0;
  for (const value of u) maxAbs = Math.max(maxAbs, Math.abs(value));
  if (diffusive > 0.5 || 4 * advective * maxAbs > 1 + 1e-12) throw new Error("unstable");
  const n = u.length;
  const out = new Array<number>(n);
  for (let i = 0; i < n; i += 1) {
    const left = u[modIndex(i - 1, n)] ?? 0;
    const center = u[i] ?? 0;
    const right = u[modIndex(i + 1, n)] ?? 0;
    out[i] =
      center -
      advective * (right * right - left * left) +
      diffusive * (right - 2 * center + left);
  }
  return out;
}

// ---------------------------------------------------------- Gray–Scott 2D

export interface GrayScottParams {
  /** U 的扩散系数 Du */
  Du: number;
  /** V 的扩散系数 Dv */
  Dv: number;
  /** 进料速率 F */
  F: number;
  /** 去除速率 k */
  k: number;
  /** 时间步长 dt（默认 1） */
  dt: number;
}

export const DEFAULT_GRAY_SCOTT: GrayScottParams = { Du: 0.16, Dv: 0.08, F: 0.035, k: 0.06, dt: 1 };

/** 初始化 w×h 网格：a = 1、b = 0，并在中心 (W/2, H/2) 与左下方 (W/3, 2H/3) 各放一个激活方块（确定性）。 */
export function grayScottInit(width: number, height: number): { a: Float64Array; b: Float64Array } {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 3 || height < 3 || width > 200 || height > 200) {
    throw new Error("input");
  }
  const a = new Float64Array(width * height).fill(1);
  const b = new Float64Array(width * height);
  const half = Math.max(2, Math.floor(Math.min(width, height) / 9));
  const seeds: Array<[number, number]> = [
    [Math.floor(width / 2), Math.floor(height / 2)],
    [Math.floor(width / 3), Math.floor((height * 2) / 3)],
  ];
  for (const [sx, sy] of seeds) {
    for (let y = sy - half; y <= sy + half; y += 1) {
      for (let x = sx - half; x <= sx + half; x += 1) {
        if (x < 0 || y < 0 || x >= width || y >= height) continue;
        const idx = y * width + x;
        a[idx] = 0.5;
        b[idx] = 1;
      }
    }
  }
  return { a, b };
}

/**
 * Gray–Scott 单步（周期边界五点拉普拉斯）：
 * ∂a/∂t = Du∇²a − ab² + F(1−a)，∂b/∂t = Dv∇²b + ab² − (F+k)b。
 */
export function grayScottStep(
  a: Float64Array,
  b: Float64Array,
  width: number,
  height: number,
  params: GrayScottParams
): { a: Float64Array; b: Float64Array } {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 3 || height < 3 || width > 200 || height > 200) {
    throw new Error("input");
  }
  if (a.length !== width * height || b.length !== width * height) throw new Error("input");
  const { Du, Dv, F, k, dt } = params;
  if (![Du, Dv, F, k, dt].every((value) => Number.isFinite(value) && value >= 0) || dt <= 0) throw new Error("input");
  const nextA = new Float64Array(width * height);
  const nextB = new Float64Array(width * height);
  for (let y = 0; y < height; y += 1) {
    const yUp = modIndex(y - 1, height);
    const yDown = modIndex(y + 1, height);
    for (let x = 0; x < width; x += 1) {
      const xLeft = modIndex(x - 1, width);
      const xRight = modIndex(x + 1, width);
      const idx = y * width + x;
      const centerA = a[idx] ?? 0;
      const centerB = b[idx] ?? 0;
      const lapA = ((a[y * width + xLeft] ?? 0) + (a[y * width + xRight] ?? 0) + (a[yUp * width + x] ?? 0) + (a[yDown * width + x] ?? 0) - 4 * centerA);
      const lapB = ((b[y * width + xLeft] ?? 0) + (b[y * width + xRight] ?? 0) + (b[yUp * width + x] ?? 0) + (b[yDown * width + x] ?? 0) - 4 * centerB);
      const reaction = centerA * centerB * centerB;
      nextA[idx] = centerA + dt * (Du * lapA - reaction + F * (1 - centerA));
      nextB[idx] = centerB + dt * (Dv * lapB + reaction - (F + k) * centerB);
    }
  }
  return { a: nextA, b: nextB };
}

/** 网格均值（用于展示守恒/反应进度）。 */
export function fieldMean(values: Float64Array): number {
  if (values.length === 0) return 0;
  let sum = 0;
  for (const value of values) sum += value;
  return sum / values.length;
}
