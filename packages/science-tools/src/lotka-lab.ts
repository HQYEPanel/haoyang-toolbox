/**
 * 捕食者–猎物（Lotka–Volterra / 逻辑斯蒂猎物）动力学实验室：
 * 四阶 Runge–Kutta 积分、相轨线、时间序列、平衡点与经典守恒量漂移监测。
 */

export interface LotkaInput {
  /** 猎物内禀增长率 α */
  alpha: number;
  /** 捕食率 β */
  beta: number;
  /** 捕食者死亡率 γ */
  gamma: number;
  /** 捕食转化效率 δ */
  delta: number;
  /** 初始猎物种群 x0 */
  prey0: number;
  /** 初始捕食者种群 y0 */
  predator0: number;
  /** 演化时长 */
  duration: number;
  /** 猎物环境容纳量 K；0 表示无环境限制（经典 Lotka–Volterra） */
  carryingCapacity?: number;
}

export interface LotkaPoint {
  t: number;
  prey: number;
  predator: number;
}

export interface LotkaResult {
  alpha: number;
  beta: number;
  gamma: number;
  delta: number;
  carryingCapacity: number;
  duration: number;
  points: LotkaPoint[];
  /** 非零共存平衡点；K 有限且 K ≤ γ/δ 时为 null（捕食者灭绝） */
  equilibrium: { prey: number; predator: number } | null;
  maxPrey: number;
  minPrey: number;
  maxPredator: number;
  minPredator: number;
  finalPrey: number;
  finalPredator: number;
  /** 经典模式下的守恒量 H = δx − γlnx + βy − αlny */
  invariant: { initial: number; final: number; driftPct: number } | null;
  /** 捕食者是否趋于灭绝（终值低于初始值的 1e-4 倍） */
  predatorCollapsed: boolean;
}

function validateInput(input: LotkaInput): void {
  const nums = [
    input.alpha,
    input.beta,
    input.gamma,
    input.delta,
    input.prey0,
    input.predator0,
    input.duration,
  ];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  const k = input.carryingCapacity ?? 0;
  if (!Number.isFinite(k)) throw new Error("input");
  if (input.alpha < 0.01 || input.alpha > 10) throw new Error("input");
  if (input.beta < 0.005 || input.beta > 5) throw new Error("input");
  if (input.gamma < 0.005 || input.gamma > 10) throw new Error("input");
  if (input.delta < 0.005 || input.delta > 5) throw new Error("input");
  if (input.prey0 < 0.01 || input.prey0 > 1000) throw new Error("input");
  if (input.predator0 < 0.01 || input.predator0 > 1000) throw new Error("input");
  if (input.duration < 5 || input.duration > 500) throw new Error("input");
  if (k !== 0 && (k < 0.1 || k > 5000)) throw new Error("input");
}

function derivatives(
  x: number,
  y: number,
  alpha: number,
  beta: number,
  gamma: number,
  delta: number,
  k: number,
): [number, number] {
  const logistic = k > 0 ? 1 - x / k : 1;
  return [alpha * x * logistic - beta * x * y, delta * x * y - gamma * y];
}

/** 用 RK4 求解捕食者–猎物系统并返回时间序列、极值、平衡点与守恒量。 */
export function solveLotka(input: LotkaInput): LotkaResult {
  validateInput(input);
  const k = input.carryingCapacity ?? 0;
  const { alpha, beta, gamma, delta, duration } = input;
  const steps = Math.max(400, Math.round(duration / 0.005));
  const dt = duration / steps;
  const stride = Math.max(1, Math.round(steps / 400));
  let x = input.prey0;
  let y = input.predator0;
  const points: LotkaPoint[] = [{ t: 0, prey: x, predator: y }];
  let maxPrey = x;
  let minPrey = x;
  let maxPredator = y;
  let minPredator = y;

  for (let step = 1; step <= steps; step += 1) {
    const [k1x, k1y] = derivatives(x, y, alpha, beta, gamma, delta, k);
    const [k2x, k2y] = derivatives(
      x + 0.5 * dt * k1x,
      y + 0.5 * dt * k1y,
      alpha,
      beta,
      gamma,
      delta,
      k,
    );
    const [k3x, k3y] = derivatives(
      x + 0.5 * dt * k2x,
      y + 0.5 * dt * k2y,
      alpha,
      beta,
      gamma,
      delta,
      k,
    );
    const [k4x, k4y] = derivatives(
      x + dt * k3x,
      y + dt * k3y,
      alpha,
      beta,
      gamma,
      delta,
      k,
    );
    x = Math.max(0, x + (dt / 6) * (k1x + 2 * k2x + 2 * k3x + k4x));
    y = Math.max(0, y + (dt / 6) * (k1y + 2 * k2y + 2 * k3y + k4y));
    if (x > maxPrey) maxPrey = x;
    if (x < minPrey) minPrey = x;
    if (y > maxPredator) maxPredator = y;
    if (y < minPredator) minPredator = y;
    if (step % stride === 0 || step === steps) {
      points.push({ t: step * dt, prey: x, predator: y });
    }
  }

  const xStar = gamma / delta;
  let equilibrium: { prey: number; predator: number } | null;
  if (k > 0) {
    if (k > xStar) {
      equilibrium = { prey: xStar, predator: (alpha / beta) * (1 - xStar / k) };
    } else {
      equilibrium = null;
    }
  } else {
    equilibrium = { prey: xStar, predator: alpha / beta };
  }

  let invariant: { initial: number; final: number; driftPct: number } | null = null;
  if (k === 0) {
    const hAt = (px: number, py: number): number =>
      delta * px - gamma * Math.log(px) + beta * py - alpha * Math.log(py);
    const h0 = hAt(input.prey0, input.predator0);
    const h1 = hAt(x, y);
    const denom = Math.max(1, Math.abs(h0));
    invariant = {
      initial: h0,
      final: h1,
      driftPct: (Math.abs(h1 - h0) / denom) * 100,
    };
  }

  return {
    alpha,
    beta,
    gamma,
    delta,
    carryingCapacity: k,
    duration,
    points,
    equilibrium,
    maxPrey,
    minPrey,
    maxPredator,
    minPredator,
    finalPrey: x,
    finalPredator: y,
    invariant,
    predatorCollapsed: y < input.predator0 * 1e-4,
  };
}
