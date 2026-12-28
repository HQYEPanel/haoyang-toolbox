/**
 * 二阶系统 PID 控制实验室（纯函数）：
 * - 被控对象 G(s) = K / (s² + 2ζωn·s + ωn²)，控制器 C(s) = Kp + Ki/s + Kd·s（单位负反馈）；
 * - 开环频率响应 L(jω) = C(jω)G(jω)，给出伯德图、增益穿越频率与相位裕度、相位穿越频率与增益裕度；
 * - 闭环特征方程 D(s) = s(s² + 2ζωn·s + ωn²) + K(Kd·s² + Kp·s + Ki)，用 Routh–Hurwitz 判据判断稳定性；
 * - 阶跃响应由可控标准型状态空间 RK4 积分得到，并统计超调量、上升时间、峰值时间与调节时间。
 */

export interface PlantInput {
  /** 静态增益 K */
  gain: number;
  /** 无阻尼自然频率 ωn（rad/s） */
  omegaN: number;
  /** 阻尼比 ζ */
  zeta: number;
}

export interface PidInput {
  kp: number;
  ki: number;
  kd: number;
}

export interface ControlInput {
  plant: PlantInput;
  pid: PidInput;
}

export interface BodePoint {
  omega: number;
  mag: number;
  magDb: number;
  /** 展开后的连续相位（度） */
  phaseDeg: number;
}

export interface BodeResult {
  points: BodePoint[];
  /** 最低的增益穿越频率（rad/s），无穿越时为 null */
  gainCrossover: number | null;
  /** 相位裕度（度）：180° + ∠L(jω_c) */
  phaseMargin: number | null;
  /** 最低的相位穿越频率（rad/s），无穿越时为 null */
  phaseCrossover: number | null;
  /** 增益裕度（dB）：−|L(jω_p)| */
  gainMarginDb: number | null;
  stable: boolean;
}

export interface StepPoint {
  t: number;
  y: number;
}

export interface StepResult {
  points: StepPoint[];
  stable: boolean;
  /** 理论终值；不稳定时为 null */
  steady: number | null;
  /** 超调量（%） */
  overshootPct: number | null;
  /** 10%–90% 上升时间（s） */
  riseTime: number | null;
  peakTime: number | null;
  peak: number | null;
  /** ±2% 调节时间（s），模拟时域内未进入误差带时为 null */
  settlingTime: number | null;
  settled: boolean;
  finalValue: number;
}

export interface ControlResult {
  bode: BodeResult;
  step: StepResult;
  controllerForm: "P" | "I" | "D" | "PI" | "PD" | "ID" | "PID";
  coefficients: { a2: number; a1: number; a0: number };
  closedLoopDc: number | null;
}

const MIN_OMEGA = 1e-4;
const MAX_OMEGA = 1e6;

function validate(input: ControlInput): void {
  const { plant, pid } = input;
  const values = [plant.gain, plant.omegaN, plant.zeta, pid.kp, pid.ki, pid.kd];
  if (values.some((value) => !Number.isFinite(value))) throw new Error("input");
  if (!(plant.gain > 0 && plant.gain <= 100)) throw new Error("input");
  if (!(plant.omegaN >= 1e-3 && plant.omegaN <= 100)) throw new Error("input");
  if (!(plant.zeta > 0 && plant.zeta <= 5)) throw new Error("input");
  for (const value of [pid.kp, pid.ki, pid.kd]) {
    if (!(value >= 0 && value <= 100)) throw new Error("input");
  }
  if (pid.kp === 0 && pid.ki === 0 && pid.kd === 0) throw new Error("input");
}

function complexMul(a: { re: number; im: number }, b: { re: number; im: number }): { re: number; im: number } {
  return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re };
}

/** 开环 L(jω) 的频率响应。 */
export function openLoopAt(input: ControlInput, omega: number): BodePoint {
  if (!Number.isFinite(omega) || omega <= 0) throw new Error("input");
  const { gain, omegaN, zeta } = input.plant;
  const { kp, ki, kd } = input.pid;
  const c = { re: kp, im: kd * omega - ki / omega };
  const gw = omegaN * omegaN;
  const denom = { re: gw - omega * omega, im: 2 * zeta * omegaN * omega };
  const denomMagSq = denom.re * denom.re + denom.im * denom.im;
  // G = K / denom = K * conj(denom) / |denom|²
  const g = {
    re: (gain * denom.re) / denomMagSq,
    im: (-gain * denom.im) / denomMagSq,
  };
  const l = complexMul(c, g);
  const mag = Math.hypot(l.re, l.im);
  const magDb = 20 * Math.log10(Math.max(mag, 1e-12));
  let phaseDeg = (Math.atan2(l.im, l.re) * 180) / Math.PI;
  if (phaseDeg <= -180) phaseDeg += 360;
  if (phaseDeg > 180) phaseDeg -= 360;
  return { omega, mag, magDb, phaseDeg };
}

function unwrapPhase(raw: number, previous: number | null): number {
  if (previous === null) return raw;
  let value = raw;
  while (value - previous > 180) value -= 360;
  while (value - previous < -180) value += 360;
  return value;
}

/** Routh–Hurwitz 判据：D(s) = s³ + a2·s² + a1·s + a0（Ki = 0 时退化处理）。 */
export function isClosedLoopStable(input: ControlInput): boolean {
  const { gain, omegaN, zeta } = input.plant;
  const { kp, ki, kd } = input.pid;
  const a2 = 2 * zeta * omegaN + gain * kd;
  const a1 = omegaN * omegaN + gain * kp;
  const a0 = gain * ki;
  if (ki > 0) {
    return a2 > 0 && a1 > 0 && a0 > 0 && a2 * a1 > a0;
  }
  // Ki = 0：控制器与对象分母中的 s 约去，二阶闭环分母 s² + a2·s + a1
  return a2 > 0 && a1 > 0;
}

/** 计算伯德图与稳定裕度。 */
export function bodeAnalysis(input: ControlInput, points = 240, spanDecades = 3): BodeResult {
  validate(input);
  if (!Number.isInteger(points) || points < 40 || points > 2000) throw new Error("input");
  if (!(spanDecades >= 1 && spanDecades <= 6)) throw new Error("input");
  const wMin = Math.max(MIN_OMEGA, input.plant.omegaN * Math.pow(10, -spanDecades));
  const wMax = Math.min(MAX_OMEGA, input.plant.omegaN * Math.pow(10, spanDecades));
  const logMin = Math.log10(wMin);
  const logMax = Math.log10(wMax);
  const list: BodePoint[] = [];
  let prevPhase: number | null = null;
  for (let i = 0; i < points; i += 1) {
    // 在截断后的端点之间按对数均匀取点，保证频率序列严格递增（ωn 很小时低端截断不再造成回折）
    const omega = Math.pow(10, logMin + ((logMax - logMin) * i) / (points - 1));
    const raw = openLoopAt(input, omega);
    const phase = unwrapPhase(raw.phaseDeg, prevPhase);
    prevPhase = phase;
    list.push({ omega, mag: raw.mag, magDb: raw.magDb, phaseDeg: phase });
  }

  // 增益穿越：|L| 从大于 1 变为小于等于 1 的首个区间
  let gainCrossover: number | null = null;
  let phaseMargin: number | null = null;
  let crossIndex = -1;
  for (let i = 0; i < list.length - 1; i += 1) {
    if (list[i]!.mag >= 1 && list[i + 1]!.mag < 1) {
      crossIndex = i;
      break;
    }
  }
  if (crossIndex >= 0) {
    let lo = list[crossIndex]!.omega;
    let hi = list[crossIndex + 1]!.omega;
    for (let iter = 0; iter < 60; iter += 1) {
      const mid = Math.sqrt(lo * hi);
      const mag = openLoopAt(input, mid).mag;
      if (mag >= 1) lo = mid;
      else hi = mid;
      if (hi / lo < 1 + 1e-12) break;
    }
    const wc = Math.sqrt(lo * hi);
    // 相邻采样点相位差远小于 180°，以左端展开相位为基准折算穿越点相位
    const phase = unwrapPhase(openLoopAt(input, wc).phaseDeg, list[crossIndex]!.phaseDeg);
    gainCrossover = wc;
    phaseMargin = 180 + phase;
  }

  // 相位穿越：展开相位由大于 −180° 变为小于等于 −180° 的首个区间
  let phaseCrossover: number | null = null;
  let gainMarginDb: number | null = null;
  let phaseIndex = -1;
  for (let i = 0; i < list.length - 1; i += 1) {
    if (list[i]!.phaseDeg > -180 && list[i + 1]!.phaseDeg <= -180) {
      phaseIndex = i;
      break;
    }
  }
  if (phaseIndex >= 0) {
    const base = list[phaseIndex]!.phaseDeg;
    let lo = list[phaseIndex]!.omega;
    let hi = list[phaseIndex + 1]!.omega;
    for (let iter = 0; iter < 60; iter += 1) {
      const mid = Math.sqrt(lo * hi);
      const phase = unwrapPhase(openLoopAt(input, mid).phaseDeg, base);
      if (phase > -180) lo = mid;
      else hi = mid;
      if (hi / lo < 1 + 1e-12) break;
    }
    const wp = Math.sqrt(lo * hi);
    const db = openLoopAt(input, wp).magDb;
    phaseCrossover = wp;
    gainMarginDb = -db;
  }

  return {
    points: list,
    gainCrossover,
    phaseMargin,
    phaseCrossover,
    gainMarginDb,
    stable: isClosedLoopStable(input),
  };
}

interface StepOptions {
  /** 模拟时长（s），缺省按对象自然频率自动选取 */
  tEnd?: number;
}

function simulateStep(input: ControlInput, tEnd: number, steps: number): { points: StepPoint[]; diverged: boolean } {
  const { gain, omegaN, zeta } = input.plant;
  const { kp, ki, kd } = input.pid;
  const a2 = 2 * zeta * omegaN + gain * kd;
  const a1 = omegaN * omegaN + gain * kp;
  const a0 = gain * ki;
  const c0 = gain * ki;
  const c1 = gain * kp;
  const c2 = gain * kd;
  let x0 = 0;
  let x1 = 0;
  let x2 = 0;
  const dt = tEnd / steps;
  const deriv = (s0: number, s1: number, s2: number) => [s1, s2, -a0 * s0 - a1 * s1 - a2 * s2 + 1] as const;
  const out: StepPoint[] = [{ t: 0, y: 0 }];
  const sampleEvery = Math.max(1, Math.floor(steps / 240));
  let diverged = false;
  for (let i = 0; i < steps; i += 1) {
    const k1 = deriv(x0, x1, x2);
    const k2 = deriv(x0 + (dt / 2) * k1[0], x1 + (dt / 2) * k1[1], x2 + (dt / 2) * k1[2]);
    const k3 = deriv(x0 + (dt / 2) * k2[0], x1 + (dt / 2) * k2[1], x2 + (dt / 2) * k2[2]);
    const k4 = deriv(x0 + dt * k3[0], x1 + dt * k3[1], x2 + dt * k3[2]);
    x0 += (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
    x1 += (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
    x2 += (dt / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]);
    if (!Number.isFinite(x0) || !Number.isFinite(x1) || !Number.isFinite(x2) || Math.abs(x0) > 1e12) {
      diverged = true;
      break;
    }
    if ((i + 1) % sampleEvery === 0 || i === steps - 1) {
      const y = c0 * x0 + c1 * x1 + c2 * x2;
      if (!Number.isFinite(y)) {
        diverged = true;
        break;
      }
      out.push({ t: (i + 1) * dt, y });
    }
  }
  return { points: out, diverged };
}

/** 单位阶跃响应与性能指标。 */
export function stepResponse(input: ControlInput, options: StepOptions = {}): StepResult {
  validate(input);
  const { gain, omegaN, zeta } = input.plant;
  const { kp, ki, kd } = input.pid;
  const stable = isClosedLoopStable(input);
  const a2 = 2 * zeta * omegaN + gain * kd;
  const a1 = omegaN * omegaN + gain * kp;
  const a0 = gain * ki;

  const tEnd = options.tEnd ?? Math.min(80, Math.max(4, 18 / Math.max(0.25, omegaN)));
  if (!Number.isFinite(tEnd) || tEnd <= 0 || tEnd > 500) throw new Error("input");
  const rate = Math.max(1, Math.abs(a2), Math.sqrt(Math.abs(a1)), Math.cbrt(Math.abs(a0)), omegaN);
  let steps = Math.min(30000, Math.max(1600, Math.ceil(tEnd * rate * 10)));
  // 高增益/高微分使闭环特征值模很大时，RK4 需要 dt·|λ| 不超过约 2.78 才稳定；
  // 用特征值模上界 (1 + max|a_i|) 限制步长，超出步数上限时缩短模拟时域而不是让数值发散。
  const spectrum = 1 + Math.max(Math.abs(a2), Math.abs(a1), Math.abs(a0));
  const minSteps = Math.ceil((tEnd * spectrum) / 2);
  let simEnd = tEnd;
  if (minSteps > steps) {
    if (minSteps <= 30000) {
      steps = minSteps;
    } else {
      steps = 30000;
      simEnd = (steps * 2) / spectrum;
    }
  }
  const sim = simulateStep(input, simEnd, steps);

  let steady: number | null = null;
  if (stable) {
    if (ki > 0) steady = 1;
    else if (kp > 0) steady = (gain * kp) / (omegaN * omegaN + gain * kp);
    else steady = 0;
  }
  const finalValue = sim.points[sim.points.length - 1]?.y ?? Number.NaN;
  let peak: number | null = null;
  let peakTime: number | null = null;
  let overshootPct: number | null = null;
  let riseTime: number | null = null;
  let settlingTime: number | null = null;
  let settled = false;

  if (stable && steady !== null) {
    let maxY = -Infinity;
    let maxT = 0;
    for (const point of sim.points) {
      if (point.y > maxY) {
        maxY = point.y;
        maxT = point.t;
      }
    }
    peak = maxY;
    peakTime = maxT;
    overshootPct = steady > 1e-12 ? Math.max(0, ((maxY - steady) / steady) * 100) : 0;

    if (steady > 1e-12) {
      const low = 0.1 * steady;
      const high = 0.9 * steady;
      let tLow: number | null = null;
      let tHigh: number | null = null;
      for (let i = 1; i < sim.points.length; i += 1) {
        const prev = sim.points[i - 1]!;
        const cur = sim.points[i]!;
        if (tLow === null && prev.y < low && cur.y >= low) {
          tLow = prev.t + ((low - prev.y) / (cur.y - prev.y || 1)) * (cur.t - prev.t);
        }
        if (tHigh === null && prev.y < high && cur.y >= high) {
          tHigh = prev.t + ((high - prev.y) / (cur.y - prev.y || 1)) * (cur.t - prev.t);
        }
        if (tLow !== null && tHigh !== null) break;
      }
      if (tLow !== null && tHigh !== null) riseTime = Math.max(0, tHigh - tLow);

      const band = 0.02 * Math.abs(steady);
      let lastOutside = -1;
      for (let i = 0; i < sim.points.length; i += 1) {
        if (Math.abs(sim.points[i]!.y - steady) > band) lastOutside = i;
      }
      if (lastOutside === -1) {
        settled = true;
        settlingTime = 0;
      } else if (lastOutside < sim.points.length - 1) {
        settled = true;
        settlingTime = sim.points[lastOutside]!.t;
      } else {
        settled = false;
        settlingTime = null;
      }
    }
  }

  return {
    points: sim.points,
    stable,
    steady,
    overshootPct,
    riseTime,
    peakTime,
    peak,
    settlingTime,
    settled,
    finalValue,
  };
}

/** 综合伯德图、阶跃响应与稳定判据。 */
export function analyzeControl(input: ControlInput): ControlResult {
  validate(input);
  const bode = bodeAnalysis(input);
  const step = stepResponse(input);
  const { gain, omegaN, zeta } = input.plant;
  const { kp, ki, kd } = input.pid;
  const hasP = kp > 0;
  const hasI = ki > 0;
  const hasD = kd > 0;
  const controllerForm: ControlResult["controllerForm"] =
    hasP && hasI && hasD
      ? "PID"
      : hasP && hasI
        ? "PI"
        : hasP && hasD
          ? "PD"
          : hasI && hasD
            ? "ID"
            : hasP
              ? "P"
              : hasI
                ? "I"
                : "D";
  const a2 = 2 * zeta * omegaN + gain * kd;
  const a1 = omegaN * omegaN + gain * kp;
  const a0 = gain * ki;
  let closedLoopDc: number | null = null;
  if (bode.stable) {
    if (ki > 0) closedLoopDc = 1;
    else if (kp > 0) closedLoopDc = (gain * kp) / (omegaN * omegaN + gain * kp);
    else closedLoopDc = 0;
  }
  return { bode, step, controllerForm, coefficients: { a2, a1, a0 }, closedLoopDc };
}
