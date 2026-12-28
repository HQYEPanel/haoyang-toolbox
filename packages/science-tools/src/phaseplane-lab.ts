/**
 * 相平面与极限环实验室。
 * 模式一：范德波尔振子 x1' = x2，x2' = μ(1 − x1²) x2 − x1，μ > 0 时存在稳定极限环（振幅约 2）；
 * 模式二：带阻尼单摆 x1' = x2，x2' = −(g/L) sin x1 − c x2，小角度线性化自然频率 ω0 = √(g/L)、
 * 阻尼比 ζ = c/(2 ω0)。用 RK4 在相平面 (x1, x2) 上积分，统计极限环振幅与周期、单摆周期、
 * 能量衰减与阻尼类型。
 */

export type PhaseMode = "vanDerPol" | "pendulum";
export type DampingType = "under" | "critical" | "over";

export interface PhaseInput {
  mode: PhaseMode;
  /** 范德波尔阻尼参数 μ */
  mu: number;
  /** 初始 x1（VdP 为位移，单摆为摆角 rad） */
  x10: number;
  /** 初始 x2（速度或角速度） */
  x20: number;
  /** 单摆阻尼系数 c（1/s） */
  damping: number;
  /** 重力加速度 g（m/s²） */
  gravity: number;
  /** 摆长 L（m） */
  lengthM: number;
  /** 仿真时长（s） */
  durationS: number;
}

export interface PhaseSample {
  t: number;
  x1: number;
  x2: number;
}

export interface PhaseResult {
  input: PhaseInput;
  mode: PhaseMode;
  samples: PhaseSample[];
  x1Min: number;
  x1Max: number;
  x2Min: number;
  x2Max: number;
  limitCycleAmp: number | null;
  ampVariationPct: number | null;
  limitCycleReached: boolean | null;
  periodS: number | null;
  periodTheoryS: number | null;
  energyInitial: number | null;
  energyFinal: number | null;
  energyRatio: number | null;
  omega0: number | null;
  zeta: number | null;
  dampingType: DampingType | null;
  maxAngleDeg: number | null;
  finalAngleRad: number | null;
}

export function solvePhase(input: PhaseInput): PhaseResult {
  const { mode, mu, x10, x20, damping, gravity, lengthM, durationS } = input;
  const vals = [mu, x10, x20, damping, gravity, lengthM, durationS];
  if (vals.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (mode !== "vanDerPol" && mode !== "pendulum") throw new Error("input");
  if (durationS < 1 || durationS > 200) throw new Error("input");
  if (mu < 0 || mu > 5) throw new Error("input");
  if (Math.abs(x10) > 10 || Math.abs(x20) > 20) throw new Error("input");
  if (damping < 0 || damping > 20) throw new Error("input");
  if (gravity < 0.1 || gravity > 50) throw new Error("input");
  if (lengthM < 0.01 || lengthM > 100) throw new Error("input");
  if (mode === "pendulum" && Math.abs(x10) > Math.PI + 1e-9) throw new Error("input");

  const deriv = (x1: number, x2: number): [number, number] => {
    if (mode === "vanDerPol") {
      return [x2, mu * (1 - x1 * x1) * x2 - x1];
    }
    return [x2, -(gravity / lengthM) * Math.sin(x1) - damping * x2];
  };

  const steps = 6000;
  const dt = durationS / steps;
  const stride = 12;
  let x1 = x10;
  let x2 = x20;
  const samples: PhaseSample[] = [{ t: 0, x1, x2 }];
  let x1Min = x1;
  let x1Max = x1;
  let x2Min = x2;
  let x2Max = x2;

  for (let i = 0; i < steps; i += 1) {
    const a = deriv(x1, x2);
    const b = deriv(x1 + (dt / 2) * a[0], x2 + (dt / 2) * a[1]);
    const c = deriv(x1 + (dt / 2) * b[0], x2 + (dt / 2) * b[1]);
    const d = deriv(x1 + dt * c[0], x2 + dt * c[1]);
    x1 += (dt / 6) * (a[0] + 2 * b[0] + 2 * c[0] + d[0]);
    x2 += (dt / 6) * (a[1] + 2 * b[1] + 2 * c[1] + d[1]);
    if ((i + 1) % stride === 0 || i === steps - 1) {
      samples.push({ t: (i + 1) * dt, x1, x2 });
      x1Min = Math.min(x1Min, x1);
      x1Max = Math.max(x1Max, x1);
      x2Min = Math.min(x2Min, x2);
      x2Max = Math.max(x2Max, x2);
    }
  }

  // 正峰值：x2 由正变负且 x1 > 0
  const peaks: { t: number; x1: number }[] = [];
  for (let i = 1; i < samples.length; i += 1) {
    const prev = samples[i - 1]!;
    const cur = samples[i]!;
    if (prev.x2 >= 0 && cur.x2 < 0) {
      const den = prev.x2 - cur.x2;
      const frac = den > 1e-15 ? prev.x2 / den : 0;
      const tPeak = prev.t + frac * (cur.t - prev.t);
      const xPeak = prev.x1 + frac * (cur.x1 - prev.x1);
      if (xPeak > 0) peaks.push({ t: tPeak, x1: xPeak });
    }
  }
  let periodS: number | null = null;
  if (peaks.length >= 2) {
    // 仅用最后至多 3 个峰值，避开起振或大幅衰减的瞬态阶段
    const recent = peaks.length > 3 ? peaks.slice(peaks.length - 3) : peaks;
    periodS = (recent[recent.length - 1]!.t - recent[0]!.t) / (recent.length - 1);
  }

  if (mode === "vanDerPol") {
    const halfStart = durationS * 0.5;
    const tailPeaks = peaks.filter((p) => p.t >= halfStart);
    let amp: number;
    let variation: number | null = null;
    let reached: boolean | null = null;
    if (tailPeaks.length >= 1) {
      const values = tailPeaks.map((p) => p.x1);
      const mx = Math.max(...values);
      const mn = Math.min(...values);
      amp = values.reduce((a, b) => a + b, 0) / values.length;
      if (values.length >= 2) {
        variation = mx > 1e-12 ? ((mx - mn) / mx) * 100 : 0;
        reached = variation < 5;
      } else {
        reached = false;
      }
    } else {
      const tail = samples.filter((s) => s.t >= halfStart);
      amp = Math.max(...tail.map((s) => Math.abs(s.x1)));
    }
    return {
      input,
      mode,
      samples,
      x1Min,
      x1Max,
      x2Min,
      x2Max,
      limitCycleAmp: amp,
      ampVariationPct: variation,
      limitCycleReached: reached,
      periodS,
      periodTheoryS: 2 * Math.PI,
      energyInitial: null,
      energyFinal: null,
      energyRatio: null,
      omega0: null,
      zeta: null,
      dampingType: null,
      maxAngleDeg: null,
      finalAngleRad: null,
    };
  }

  const omega0 = Math.sqrt(gravity / lengthM);
  const zeta = damping / (2 * omega0);
  const dampingType: DampingType = zeta < 0.98 ? "under" : zeta <= 1.02 ? "critical" : "over";
  const energy = (a: number, b: number): number =>
    0.5 * lengthM * lengthM * b * b + gravity * lengthM * (1 - Math.cos(a));
  const e0 = energy(x10, x20);
  const last = samples[samples.length - 1]!;
  const eEnd = energy(last.x1, last.x2);

  return {
    input,
    mode,
    samples,
    x1Min,
    x1Max,
    x2Min,
    x2Max,
    limitCycleAmp: null,
    ampVariationPct: null,
    limitCycleReached: null,
    periodS,
    periodTheoryS: (2 * Math.PI) / omega0,
    energyInitial: e0,
    energyFinal: eEnd,
    energyRatio: e0 > 1e-12 ? eEnd / e0 : null,
    omega0,
    zeta,
    dampingType,
    maxAngleDeg: (Math.max(Math.abs(x1Min), Math.abs(x1Max)) * 180) / Math.PI,
    finalAngleRad: last.x1,
  };
}
