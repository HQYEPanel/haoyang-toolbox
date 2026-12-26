/**
 * 混沌与分形教学实验（纯函数）：
 * - Lorenz 吸引子：四阶 Runge–Kutta 配合步长加倍自适应误差控制；
 * - Mandelbrot 集：有限迭代逃逸时间（z ← z² + c，|z| > 2 视为逃逸）。
 * 长期混沌轨迹对初值敏感，仅用于演示，不作精确预测。
 */

export interface LorenzParams {
  sigma: number;
  rho: number;
  beta: number;
}

export interface LorenzState {
  x: number;
  y: number;
  z: number;
}

export interface LorenzPoint extends LorenzState {
  t: number;
}

export interface LorenzOptions {
  initial: LorenzState;
  params: LorenzParams;
  tEnd: number;
  dt?: number;
  tolerance?: number;
  maxSteps?: number;
}

export interface LorenzRun {
  points: LorenzPoint[];
  accepted: number;
  rejected: number;
  t: number;
  final: LorenzState;
  maxAbsX: number;
}

export const DEFAULT_LORENZ_PARAMS: LorenzParams = { sigma: 10, rho: 28, beta: 8 / 3 };

/** Lorenz 微分方程右端项：dx/dt = σ(y−x)，dy/dt = x(ρ−z) − y，dz/dt = xy − βz。 */
export function lorenzDerivative(state: LorenzState, params: LorenzParams): LorenzState {
  return {
    x: params.sigma * (state.y - state.x),
    y: state.x * (params.rho - state.z) - state.y,
    z: state.x * state.y - params.beta * state.z,
  };
}

function rk4Step(state: LorenzState, h: number, params: LorenzParams): LorenzState {
  const k1 = lorenzDerivative(state, params);
  const k2 = lorenzDerivative(
    { x: state.x + (h / 2) * k1.x, y: state.y + (h / 2) * k1.y, z: state.z + (h / 2) * k1.z },
    params
  );
  const k3 = lorenzDerivative(
    { x: state.x + (h / 2) * k2.x, y: state.y + (h / 2) * k2.y, z: state.z + (h / 2) * k2.z },
    params
  );
  const k4 = lorenzDerivative(
    { x: state.x + h * k3.x, y: state.y + h * k3.y, z: state.z + h * k3.z },
    params
  );
  return {
    x: state.x + (h / 6) * (k1.x + 2 * k2.x + 2 * k3.x + k4.x),
    y: state.y + (h / 6) * (k1.y + 2 * k2.y + 2 * k3.y + k4.y),
    z: state.z + (h / 6) * (k1.z + 2 * k2.z + 2 * k3.z + k4.z),
  };
}

/**
 * 自适应积分 Lorenz 系统：用一步与两步半步的差除以 15 估算局部误差，
 * 误差超限则步长减半重试，接受时做 Richardson 外推并按需增大步长。
 * 参数须有限，sigma > 0、beta > 0，tEnd > 0，tolerance > 0。
 */
export function integrateLorenz(options: LorenzOptions): LorenzRun {
  const { initial, params, tEnd } = options;
  const tolerance = options.tolerance ?? 1e-4;
  const maxSteps = options.maxSteps ?? 40000;
  const numbers = [initial.x, initial.y, initial.z, params.sigma, params.rho, params.beta, tEnd, tolerance];
  if (!numbers.every(Number.isFinite) || params.sigma <= 0 || params.beta <= 0 || tEnd <= 0 || tEnd > 1000 || tolerance <= 0) {
    throw new Error("input");
  }
  if (!Number.isInteger(maxSteps) || maxSteps < 10) throw new Error("input");
  let h = Math.min(Math.max(options.dt ?? 0.01, 1e-6), 0.05);
  const hMax = 0.025;
  let state: LorenzState = { ...initial };
  let t = 0;
  let accepted = 0;
  let rejected = 0;
  let maxAbsX = Math.abs(state.x);
  const points: LorenzPoint[] = [{ ...state, t: 0 }];
  while (t < tEnd - 1e-12) {
    if (accepted + rejected > maxSteps) throw new Error("toolarge");
    if (points.length > 20000) throw new Error("toolarge");
    const step = Math.min(h, tEnd - t);
    const full = rk4Step(state, step, params);
    const half = rk4Step(rk4Step(state, step / 2, params), step / 2, params);
    const diff = Math.max(Math.abs(full.x - half.x), Math.abs(full.y - half.y), Math.abs(full.z - half.z));
    const error = diff / 15;
    if (!Number.isFinite(error)) throw new Error("toolarge");
    if (error > tolerance && step > 1e-7) {
      h = step / 2;
      rejected += 1;
      continue;
    }
    state = {
      x: half.x + (half.x - full.x) / 15,
      y: half.y + (half.y - full.y) / 15,
      z: half.z + (half.z - full.z) / 15,
    };
    t += step;
    accepted += 1;
    maxAbsX = Math.max(maxAbsX, Math.abs(state.x));
    points.push({ ...state, t });
    if (error < tolerance / 8) h = Math.min(h * 2, hMax);
  }
  return { points, accepted, rejected, t, final: { ...state }, maxAbsX };
}

/** 将轨迹按固定间隔抽样用于绘图（保留首尾与端点）。 */
export function downsampleSeries<T>(items: readonly T[], maxPoints: number): T[] {
  if (!Number.isInteger(maxPoints) || maxPoints < 2) throw new Error("input");
  if (items.length <= maxPoints) return [...items];
  const out: T[] = [];
  const stride = (items.length - 1) / (maxPoints - 1);
  for (let i = 0; i < maxPoints; i += 1) out.push(items[Math.round(i * stride)]!);
  return out;
}

export interface EscapeResult {
  /** 逃逸时的迭代步数（1..maxIter）；未逃逸时为 maxIter */
  iterations: number;
  escaped: boolean;
}

/** Mandelbrot 单点逃逸时间：z₀ = 0，z ← z² + c，|z| > 2 时逃逸。 */
export function mandelbrotEscape(cx: number, cy: number, maxIter: number): EscapeResult {
  if (!Number.isFinite(cx) || !Number.isFinite(cy) || !Number.isInteger(maxIter) || maxIter < 1 || maxIter > 5000) {
    throw new Error("input");
  }
  let x = 0;
  let y = 0;
  for (let n = 1; n <= maxIter; n += 1) {
    const nextX = x * x - y * y + cx;
    const nextY = 2 * x * y + cy;
    x = nextX;
    y = nextY;
    if (x * x + y * y > 4) return { iterations: n, escaped: true };
  }
  return { iterations: maxIter, escaped: false };
}

export interface MandelbrotBounds {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

export interface MandelbrotField {
  width: number;
  height: number;
  maxIter: number;
  /** 每像素逃逸迭代数；0 表示在 maxIter 内未逃逸（属于集合内部或深部） */
  values: Uint16Array;
  escapedCount: number;
  insideCount: number;
}

/** 对矩形视窗按像素中心采样逃逸时间，用于 canvas 绘制与统计。 */
export function mandelbrotField(bounds: MandelbrotBounds, width: number, height: number, maxIter: number): MandelbrotField {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    width > 640 ||
    height > 480 ||
    !Number.isInteger(maxIter) ||
    maxIter < 1 ||
    maxIter > 5000
  ) {
    throw new Error("input");
  }
  const { xMin, xMax, yMin, yMax } = bounds;
  if (![xMin, xMax, yMin, yMax].every(Number.isFinite) || xMax <= xMin || yMax <= yMin) throw new Error("input");
  const values = new Uint16Array(width * height);
  let escapedCount = 0;
  for (let py = 0; py < height; py += 1) {
    const cy = yMax - ((py + 0.5) / height) * (yMax - yMin);
    for (let px = 0; px < width; px += 1) {
      const cx = xMin + ((px + 0.5) / width) * (xMax - xMin);
      let x = 0;
      let y = 0;
      let iter = 0;
      for (let n = 1; n <= maxIter; n += 1) {
        const nextX = x * x - y * y + cx;
        const nextY = 2 * x * y + cy;
        x = nextX;
        y = nextY;
        if (x * x + y * y > 4) {
          iter = n;
          break;
        }
      }
      values[py * width + px] = iter;
      if (iter > 0) escapedCount += 1;
    }
  }
  return { width, height, maxIter, values, escapedCount, insideCount: width * height - escapedCount };
}
