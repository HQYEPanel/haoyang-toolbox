/**
 * 受迫 Duffing 振子 Poincaré 截面与分岔实验室。
 * 方程 x'' + δ x' + α x + β x³ = γ cos(ω t)，驱动周期 T = 2π/ω。
 * 每个驱动周期在 t = k T 处采样 (x, v) 得到 Poincaré 截面点；
 * 扫描驱动幅值 γ 得到分岔图，并用两轨重归一化法估计最大李雅普诺夫指数，
 * 以区分周期一、周期二、多周期与混沌响应。
 */

export type AttractorType = "period1" | "period2" | "multiperiod" | "chaos";

export interface PoincareInput {
  /** 阻尼系数 δ */
  delta: number;
  /** 线性刚度 α */
  alpha: number;
  /** 立方非线性刚度 β */
  beta: number;
  /** 主工况驱动幅值 γ */
  gamma: number;
  /** 分岔扫描驱动幅值下限 */
  gammaMin: number;
  /** 分岔扫描驱动幅值上限 */
  gammaMax: number;
  /** 驱动角频率 ω（rad/s） */
  omega: number;
  /** 丢弃的瞬态周期数 */
  transient: number;
  /** 保留的截面周期数 */
  keep: number;
  /** 分岔扫描点数 */
  bifurcationSteps: number;
}

export interface SectionPoint {
  x: number;
  v: number;
}

export interface BifurcationPoint {
  gamma: number;
  x: number;
}

export interface PoincareResult {
  input: PoincareInput;
  periodS: number;
  section: SectionPoint[];
  bifurcation: BifurcationPoint[];
  attractor: AttractorType;
  clusterCount: number;
  xMin: number;
  xMax: number;
  lyapunov: number;
  divergence: number;
}

const STEPS_PER_PERIOD = 60;

function integrateSection(
  p: Pick<PoincareInput, "delta" | "alpha" | "beta" | "omega" | "transient" | "keep">,
  gamma: number,
): SectionPoint[] {
  const { delta, alpha, beta, omega, transient, keep } = p;
  const period = (2 * Math.PI) / omega;
  const dt = period / STEPS_PER_PERIOD;
  // 截面点取 t = k T，按周期相位推进，避免累积漂移
  let x = 1;
  let v = 0;
  const out: SectionPoint[] = [];
  const totalPeriods = transient + keep;
  for (let k = 0; k < totalPeriods; k += 1) {
    for (let s = 0; s < STEPS_PER_PERIOD; s += 1) {
      const phase = s * dt;
      // RK4 四个阶段必须使用各自的时刻计算强迫力 γ cos(ω t)，否则外部激励被冻结在步初相位
      const f = (xx: number, vv: number, ph: number): [number, number] => [
        vv,
        -delta * vv - alpha * xx - beta * xx * xx * xx + gamma * Math.cos(omega * ph),
      ];
      const k1 = f(x, v, phase);
      const k2 = f(x + (dt / 2) * k1[0], v + (dt / 2) * k1[1], phase + dt / 2);
      const k3 = f(x + (dt / 2) * k2[0], v + (dt / 2) * k2[1], phase + dt / 2);
      const k4 = f(x + dt * k3[0], v + dt * k3[1], phase + dt);
      x += (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
      v += (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
    }
    if (k >= transient) out.push({ x, v });
  }
  return out;
}

function estimateLyapunov(
  p: Pick<PoincareInput, "delta" | "alpha" | "beta" | "omega" | "transient" | "keep">,
  gamma: number,
): number {
  const { delta, alpha, beta, omega, transient, keep } = p;
  const period = (2 * Math.PI) / omega;
  const dt = period / STEPS_PER_PERIOD;
  const d0 = 1e-7;
  let x1 = 1; let v1 = 0;
  let x2 = 1 + d0; let v2 = 0;
  const f = (xx: number, vv: number, phase: number): [number, number] => [
    vv,
    -delta * vv - alpha * xx - beta * xx * xx * xx + gamma * Math.cos(omega * phase),
  ];
  let logSum = 0;
  let counted = 0;
  for (let k = 0; k < transient + keep; k += 1) {
    for (let s = 0; s < STEPS_PER_PERIOD; s += 1) {
      const phase = s * dt;
      const a = f(x1, v1, phase);
      const b = f(x1 + (dt / 2) * a[0], v1 + (dt / 2) * a[1], phase + dt / 2);
      const c = f(x1 + (dt / 2) * b[0], v1 + (dt / 2) * b[1], phase + dt / 2);
      const d = f(x1 + dt * c[0], v1 + dt * c[1], phase + dt);
      x1 += (dt / 6) * (a[0] + 2 * b[0] + 2 * c[0] + d[0]);
      v1 += (dt / 6) * (a[1] + 2 * b[1] + 2 * c[1] + d[1]);

      const e = f(x2, v2, phase);
      const g = f(x2 + (dt / 2) * e[0], v2 + (dt / 2) * e[1], phase + dt / 2);
      const h = f(x2 + (dt / 2) * g[0], v2 + (dt / 2) * g[1], phase + dt / 2);
      const j = f(x2 + dt * h[0], v2 + dt * h[1], phase + dt);
      x2 += (dt / 6) * (e[0] + 2 * g[0] + 2 * h[0] + j[0]);
      v2 += (dt / 6) * (e[1] + 2 * g[1] + 2 * h[1] + j[1]);
    }
    const dist = Math.hypot(x2 - x1, v2 - v1);
    if (!Number.isFinite(dist) || dist <= 0) return NaN;
    if (k >= transient) {
      logSum += Math.log(dist / d0);
      counted += 1;
    }
    const scale = d0 / dist;
    x2 = x1 + (x2 - x1) * scale;
    v2 = v1 + (v2 - v1) * scale;
  }
  return counted > 0 ? logSum / counted : NaN;
}

export function solvePoincare(input: PoincareInput): PoincareResult {
  const {
    delta, alpha, beta, gamma, gammaMin, gammaMax,
    omega, transient, keep, bifurcationSteps,
  } = input;
  const vals = [delta, alpha, beta, gamma, gammaMin, gammaMax, omega, transient, keep, bifurcationSteps];
  if (vals.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (delta <= 0 || delta > 1) throw new Error("input");
  if (alpha < -5 || alpha > 5 || beta < -5 || beta > 5) throw new Error("input");
  if (gammaMin < 0 || gammaMin > 5 || gammaMax <= gammaMin || gammaMax > 5) throw new Error("input");
  if (gamma < gammaMin || gamma > gammaMax) throw new Error("input");
  if (omega < 0.2 || omega > 5) throw new Error("input");
  if (!Number.isInteger(transient) || transient < 10 || transient > 100) throw new Error("input");
  if (!Number.isInteger(keep) || keep < 20 || keep > 160) throw new Error("input");
  if (!Number.isInteger(bifurcationSteps) || bifurcationSteps < 12 || bifurcationSteps > 60) throw new Error("input");

  const periodS = (2 * Math.PI) / omega;
  const section = integrateSection(input, gamma);
  const lyapunov = estimateLyapunov(input, gamma);

  // 对最后至多 40 个截面点按 x 距离聚类，估计吸引子点数
  const tail = section.slice(Math.max(0, section.length - 40));
  const xs = tail.map((p) => p.x);
  const span = Math.max(...xs) - Math.min(...xs);
  const tol = Math.max(0.01, 0.015 * Math.max(1, span));
  const centers: number[] = [];
  for (const pt of tail) {
    if (!centers.some((c) => Math.abs(c - pt.x) <= tol)) centers.push(pt.x);
  }
  const clusterCount = centers.length;
  let attractor: AttractorType;
  if (Number.isFinite(lyapunov) && lyapunov > 0.02 && clusterCount > 6) {
    attractor = "chaos";
  } else if (clusterCount === 1) {
    attractor = "period1";
  } else if (clusterCount === 2) {
    attractor = "period2";
  } else if (clusterCount <= 6) {
    attractor = "multiperiod";
  } else {
    attractor = "chaos";
  }

  const bifurcation: BifurcationPoint[] = [];
  const scanKeep = Math.min(20, keep);
  const scanInput = { ...input, keep: scanKeep };
  for (let i = 0; i <= bifurcationSteps; i += 1) {
    const g = gammaMin + ((gammaMax - gammaMin) * i) / bifurcationSteps;
    const pts = integrateSection(scanInput, g);
    for (const pt of pts) bifurcation.push({ gamma: g, x: pt.x });
  }

  return {
    input,
    periodS,
    section,
    bifurcation,
    attractor,
    clusterCount,
    xMin: Math.min(...xs),
    xMax: Math.max(...xs),
    lyapunov,
    divergence: span,
  };
}
