/**
 * PID 参数整定实验室：一阶加纯滞后（FOPDT）过程 G(s) = K·e^(−θs)/(τs+1)，
 * 比较 Ziegler–Nichols 开环反应曲线法、Ziegler–Nichols 临界比例度法、
 * Cohen–Coon 法与 IMC-PID 整定得到的 PID 参数，并做闭环阶跃响应仿真，
 * 给出超调量、上升时间、调节时间、IAE、ISE、最大控制量与稳定性判断。
 */

export const PID_METHODS = ["znOpen", "znClosed", "cohenCoon", "imc"] as const;
export type PidMethod = (typeof PID_METHODS)[number];

export interface PidTuneInput {
  /** 过程静态增益 K */
  gainK: number;
  /** 时间常数 τ（s） */
  tauS: number;
  /** 纯滞后时间 θ（s） */
  delayS: number;
  /** IMC 滤波时间常数与滞后的比值 λ/θ */
  lambdaRatio: number;
  /** 阶跃设定值 */
  setpoint: number;
  /** 当前选中的整定方法 */
  method: PidMethod;
}

export interface PidMetrics {
  method: PidMethod;
  kp: number;
  ti: number;
  td: number;
  stable: boolean;
  overshootPct: number | null;
  riseTimeS: number | null;
  settlingTimeS: number | null;
  iae: number | null;
  ise: number | null;
  peakU: number | null;
  finalY: number | null;
}

export interface PidResponse {
  method: PidMethod;
  tS: number[];
  y: number[];
  u: number[];
}

export interface PidTuneResult {
  input: PidTuneInput;
  thetaRatio: number;
  ku: number;
  tuS: number;
  methods: PidMetrics[];
  selected: PidMetrics;
  responses: PidResponse[];
  timeEndS: number;
}

interface Gains {
  kp: number;
  ti: number;
  td: number;
}

function validatePid(input: PidTuneInput): void {
  if (!(PID_METHODS as readonly string[]).includes(input.method)) throw new Error("input");
  const nums = [input.gainK, input.tauS, input.delayS, input.lambdaRatio, input.setpoint];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (input.gainK < 0.1 || input.gainK > 20) throw new Error("input");
  if (input.tauS < 0.2 || input.tauS > 200) throw new Error("input");
  if (input.delayS < 0.02 || input.delayS > 100) throw new Error("input");
  if (input.delayS > input.tauS * 3) throw new Error("input");
  if (input.lambdaRatio < 0.2 || input.lambdaRatio > 5) throw new Error("input");
  if (input.setpoint < 0.1 || input.setpoint > 20) throw new Error("input");
}

function ultimateGain(input: PidTuneInput): { ku: number; tuS: number } {
  // 相位条件 ωθ + atan(ωτ) = π
  const f = (w: number): number => w * input.delayS + Math.atan(w * input.tauS);
  let lo = 0;
  let hi = Math.PI / input.delayS;
  for (let i = 0; i < 100; i += 1) {
    const mid = (lo + hi) / 2;
    if (f(mid) < Math.PI) lo = mid;
    else hi = mid;
  }
  const wu = (lo + hi) / 2;
  const ku = Math.sqrt(1 + Math.pow(wu * input.tauS, 2)) / input.gainK;
  return { ku, tuS: (2 * Math.PI) / wu };
}

function gainsFor(method: PidMethod, input: PidTuneInput, ku: number, tuS: number): Gains {
  const { gainK: k, tauS: tau, delayS: theta } = input;
  if (method === "znOpen") {
    return { kp: (1.2 * tau) / (k * theta), ti: 2 * theta, td: 0.5 * theta };
  }
  if (method === "znClosed") {
    return { kp: 0.6 * ku, ti: 0.5 * tuS, td: 0.125 * tuS };
  }
  if (method === "cohenCoon") {
    const r = theta / tau;
    return {
      kp: (1 / k) * (1.35 / r + 0.27),
      ti: (theta * (32 + 6 * r)) / (13 + 8 * r),
      td: (theta * 4) / (11 + 2 * r),
    };
  }
  const lambda = input.lambdaRatio * theta;
  return {
    kp: (tau + theta / 2) / (k * (lambda + theta / 2)),
    ti: tau + theta / 2,
    td: (tau * theta) / (2 * tau + theta),
  };
}

function simulate(
  input: PidTuneInput,
  method: PidMethod,
  gains: Gains,
  dt: number,
  steps: number,
): { metrics: Omit<PidMetrics, "method" | "kp" | "ti" | "td">; response: PidResponse } {
  const { gainK: k, tauS: tau, delayS: theta, setpoint: sp } = input;
  const a = Math.exp(-dt / tau);
  const b = k * (1 - a);
  const delaySteps = Math.max(1, Math.round(theta / dt));
  const buffer = new Float64Array(delaySteps + 1);
  let bufPos = 0;
  const nFilter = 10;
  const tdFilter = gains.td > 0 ? gains.td / nFilter : 0;
  let y = 0;
  let yPrev = 0;
  let integral = 0;
  let dFilt = 0;
  let unstable = false;
  const tS: number[] = [];
  const ys: number[] = [];
  const us: number[] = [];
  let maxY = 0;
  let peakU = 0;
  let iae = 0;
  let ise = 0;
  let riseStart = -1;
  let riseEnd = -1;
  let lastOutside = 0;

  for (let i = 0; i <= steps; i += 1) {
    const t = i * dt;
    const e = sp - y;
    if (gains.ti > 0) integral += e * dt;
    const dy = i === 0 ? 0 : (y - yPrev) / dt;
    if (tdFilter > 0) dFilt += (dt / (tdFilter + dt)) * (-dy - dFilt);
    const u = gains.kp * (e + (gains.ti > 0 ? integral / gains.ti : 0) + gains.td * dFilt);
    tS.push(t);
    ys.push(y);
    us.push(u);
    if (!unstable) {
      maxY = Math.max(maxY, y);
      peakU = Math.max(peakU, Math.abs(u));
      iae += Math.abs(e) * dt;
      ise += e * e * dt;
      if (y >= 0.1 * sp && riseStart < 0) riseStart = t;
      if (y >= 0.9 * sp && riseEnd < 0) riseEnd = t;
      if (Math.abs(y - sp) > 0.02 * Math.abs(sp)) lastOutside = t;
      if (!Number.isFinite(y) || Math.abs(y) > 1e4 * Math.max(1, Math.abs(sp)) || Math.abs(u) > 1e9) {
        unstable = true;
      }
    }
    yPrev = y;
    buffer[bufPos] = u;
    bufPos = (bufPos + 1) % buffer.length;
    const delayed = buffer[bufPos]!;
    y = a * y + b * delayed;
  }

  if (unstable) {
    return {
      metrics: {
        stable: false,
        overshootPct: null,
        riseTimeS: null,
        settlingTimeS: null,
        iae: null,
        ise: null,
        peakU: null,
        finalY: null,
      },
      response: { method, tS, y: ys, u: us },
    };
  }
  const overshootPct = sp > 0 ? (Math.max(0, (maxY - sp) / sp) * 100) : 0;
  const riseTimeS = riseStart >= 0 && riseEnd >= 0 ? riseEnd - riseStart : null;
  const settlingTimeS = lastOutside === 0 ? 0 : Math.min(input.tauS * 1000 + 1, lastOutside + dt);
  return {
    metrics: {
      stable: true,
      overshootPct,
      riseTimeS,
      settlingTimeS,
      iae,
      ise,
      peakU,
      finalY: ys[ys.length - 1]!,
    },
    response: { method, tS, y: ys, u: us },
  };
}

/** 计算四种整定方法参数并仿真闭环阶跃响应。 */
export function solvePidTune(input: PidTuneInput): PidTuneResult {
  validatePid(input);
  const { ku, tuS } = ultimateGain(input);
  const timeEndS = Math.max(10 * input.tauS + 8 * input.delayS, 30 * input.delayS, 5);
  const steps = 1600;
  const dt = timeEndS / steps;
  const methods: PidMetrics[] = [];
  const responses: PidResponse[] = [];
  for (const method of PID_METHODS) {
    const gains = gainsFor(method, input, ku, tuS);
    const { metrics, response } = simulate(input, method, gains, dt, steps);
    methods.push({ method, kp: gains.kp, ti: gains.ti, td: gains.td, ...metrics });
    responses.push(response);
  }
  const selected = methods.find((m) => m.method === input.method) ?? methods[0]!;
  return {
    input,
    thetaRatio: input.delayS / input.tauS,
    ku,
    tuS,
    methods,
    selected,
    responses,
    timeEndS,
  };
}
