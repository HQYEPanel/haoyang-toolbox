/**
 * 一阶与二阶电路直流阶跃暂态实验室：RC、RL 与串联 RLC（欠阻尼/临界阻尼/过阻尼）的解析响应。
 * 初始条件：电容电压为 0、电感电流为 0，t = 0 时接入直流电压源 V0。
 */

export const TRANSIENT_KINDS = ["rc", "rl", "rlc"] as const;
export type TransientKind = (typeof TRANSIENT_KINDS)[number];
export type TransientRegime = "underdamped" | "critical" | "overdamped";

export interface TransientInput {
  kind: TransientKind;
  /** 电阻 R（Ω） */
  resistance: number;
  /** 电感 L（H），RL/RLC 使用 */
  inductance: number;
  /** 电容 C（F），RC/RLC 使用 */
  capacitance: number;
  /** 直流电压源 V0（V） */
  voltage: number;
}

export interface TransientPoint {
  /** 时间（ms） */
  timeMs: number;
  /** 电流（A） */
  current: number;
  /** 电容电压（V），RL 为 null */
  vC: number | null;
  /** 电阻电压（V） */
  vR: number;
  /** 电感电压（V），RC 为 null */
  vL: number | null;
}

export interface TransientResult {
  kind: TransientKind;
  /** RLC 阻尼状态，RC/RL 为 null */
  regime: TransientRegime | null;
  /** 时间常数 τ（s），RC/RL 有值 */
  tau: number | null;
  /** 衰减系数 α = R/(2L)，RLC 有值 */
  alpha: number | null;
  /** 无阻尼自然角频率 ω0 = 1/√(LC)，RLC 有值 */
  omega0: number | null;
  /** 阻尼比 ζ = α/ω0，RLC 有值 */
  zeta: number | null;
  /** 阻尼振荡角频率 ωd，欠阻尼有值 */
  omegaD: number | null;
  /** 仿真时长（ms） */
  durationMs: number;
  finalCurrent: number;
  finalVC: number | null;
  finalVR: number;
  finalVL: number | null;
  /** 稳态电流（A）与稳态电容电压（V） */
  steadyCurrent: number;
  steadyVC: number | null;
  /** 峰值电流（A）：RC/RL 取理论极限，RLC 取曲线最大绝对值 */
  peakCurrent: number;
  /** 欠阻尼时电容电压超调百分比与峰值时间（ms） */
  overshootPct: number | null;
  peakTimeMs: number | null;
  curve: TransientPoint[];
}

function validate(input: TransientInput): void {
  if (!TRANSIENT_KINDS.includes(input.kind)) throw new Error("input");
  for (const v of [input.resistance, input.voltage]) {
    if (typeof v !== "number" || !Number.isFinite(v)) throw new Error("input");
  }
  if (input.resistance < 0.01 || input.resistance > 1e6) throw new Error("input");
  if (input.voltage < 0.1 || input.voltage > 1000) throw new Error("input");
  if (input.kind === "rc" || input.kind === "rlc") {
    if (!Number.isFinite(input.capacitance) || input.capacitance < 1e-9 || input.capacitance > 10) {
      throw new Error("input");
    }
  }
  if (input.kind === "rl" || input.kind === "rlc") {
    if (!Number.isFinite(input.inductance) || input.inductance < 1e-6 || input.inductance > 1e3) {
      throw new Error("input");
    }
  }
}

interface Sample {
  i: number;
  vC: number | null;
  vR: number;
  vL: number | null;
}

export function solveTransient(input: TransientInput, points = 601): TransientResult {
  if (!Number.isInteger(points) || points < 101 || points > 4001) throw new Error("input");
  validate(input);
  const { kind, resistance: R, inductance: L, capacitance: C, voltage: V0 } = input;

  let tau: number | null = null;
  let alpha: number | null = null;
  let omega0: number | null = null;
  let zeta: number | null = null;
  let omegaD: number | null = null;
  let regime: TransientRegime | null = null;
  let duration: number;
  let evaluate: (t: number) => Sample;

  if (kind === "rc") {
    tau = R * C;
    duration = 5 * tau;
    evaluate = (t) => {
      const decay = Math.exp(-t / tau!);
      const i = (V0 / R) * decay;
      return { i, vC: V0 * (1 - decay), vR: V0 * decay, vL: null };
    };
  } else if (kind === "rl") {
    tau = L / R;
    duration = 5 * tau;
    evaluate = (t) => {
      const decay = Math.exp(-t / tau!);
      const i = (V0 / R) * (1 - decay);
      return { i, vC: null, vR: R * i, vL: V0 * decay };
    };
  } else {
    alpha = R / (2 * L);
    omega0 = 1 / Math.sqrt(L * C);
    zeta = alpha / omega0;
    if (zeta < 1 - 1e-6) {
      regime = "underdamped";
      omegaD = omega0 * Math.sqrt(1 - zeta * zeta);
      duration = Math.min(8 / alpha, (8 * 2 * Math.PI) / omegaD);
      evaluate = (t) => {
        const decay = Math.exp(-alpha! * t);
        const wd = omegaD!;
        const vc = V0 * (1 - decay * (Math.cos(wd * t) + (alpha! / wd) * Math.sin(wd * t)));
        const i = (V0 / (L * wd)) * decay * Math.sin(wd * t);
        const vR = R * i;
        return { i, vC: vc, vR, vL: V0 - vc - vR };
      };
    } else if (zeta <= 1 + 1e-6) {
      regime = "critical";
      duration = 8 / omega0;
      evaluate = (t) => {
        const decay = Math.exp(-omega0! * t);
        const vc = V0 * (1 - decay * (1 + omega0! * t));
        const i = (V0 / L) * t * decay;
        const vR = R * i;
        return { i, vC: vc, vR, vL: V0 - vc - vR };
      };
    } else {
      regime = "overdamped";
      const beta = Math.sqrt(alpha * alpha - omega0 * omega0);
      const s1 = -alpha + beta;
      const s2 = -alpha - beta;
      duration = 6 / (alpha - beta);
      const a1 = (V0 * s2) / (s1 - s2);
      const a2 = -V0 - a1;
      evaluate = (t) => {
        const e1 = Math.exp(s1 * t);
        const e2 = Math.exp(s2 * t);
        const vc = V0 + a1 * e1 + a2 * e2;
        const i = C * (a1 * s1 * e1 + a2 * s2 * e2);
        const vR = R * i;
        return { i, vC: vc, vR, vL: V0 - vc - vR };
      };
    }
  }
  if (!Number.isFinite(duration) || duration <= 0 || duration > 1e5) throw new Error("input");

  const curve: TransientPoint[] = [];
  let peakCurrent = kind === "rlc" ? 0 : V0 / R;
  for (let k = 0; k < points; k += 1) {
    const t = (duration * k) / (points - 1);
    const s = evaluate(t);
    if (kind === "rlc") peakCurrent = Math.max(peakCurrent, Math.abs(s.i));
    curve.push({
      timeMs: t * 1000,
      current: s.i,
      vC: s.vC,
      vR: s.vR,
      vL: s.vL,
    });
  }
  const final = curve[curve.length - 1]!;
  let overshootPct: number | null = null;
  let peakTimeMs: number | null = null;
  if (kind === "rlc" && regime === "underdamped" && zeta !== null && omegaD !== null) {
    overshootPct = 100 * Math.exp((-Math.PI * zeta) / Math.sqrt(1 - zeta * zeta));
    peakTimeMs = (Math.PI / omegaD) * 1000;
  }
  return {
    kind,
    regime,
    tau,
    alpha,
    omega0,
    zeta,
    omegaD,
    durationMs: duration * 1000,
    finalCurrent: final.current,
    finalVC: final.vC,
    finalVR: final.vR,
    finalVL: final.vL,
    steadyCurrent: kind === "rl" ? V0 / R : 0,
    steadyVC: kind === "rl" ? null : V0,
    peakCurrent,
    overshootPct,
    peakTimeMs,
    curve,
  };
}
