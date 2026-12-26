/**
 * 串联 RLC 电路谐振与频率响应实验室（纯函数）：
 * - 输入电阻 R（Ω）、电感 L（mH）、电容 C（µF）与电源电压 V（V）；
 * - 谐振角频率 ω0 = 1/√(LC)，f0 = ω0/(2π)，特性阻抗 Z0 = √(L/C)，品质因数 Q = Z0/R；
 * - 带宽 BW = f0/Q = R/(2πL)，半功率频率 f = f0·(√(1 + 1/(4Q²)) ± 1/(2Q))；
 * - 阻抗 Z(jω) = R + j(ωL − 1/(ωC))，电流 I = V/|Z|，相位（阻抗角）φ = atan2(X, R)；
 * - 谐振时 UL = UC = Q·V，电阻电压等于电源电压，发生电压放大现象。
 */

export interface RlcInput {
  /** 电阻 R（Ω） */
  resistance: number;
  /** 电感 L（mH） */
  inductance: number;
  /** 电容 C（µF） */
  capacitance: number;
  /** 电源电压有效值 V（V） */
  voltage: number;
}

export type RlcRegime = "underdamped" | "critically-damped" | "overdamped";

export interface RlcResonance {
  omega0: number;
  f0: number;
  z0: number;
  q: number;
  bandwidth: number;
  fLow: number;
  fHigh: number;
  /** 阻尼比 ζ = R/2·√(C/L) = 1/(2Q) */
  dampingRatio: number;
  regime: RlcRegime;
}

export interface RlcPoint {
  freq: number;
  omega: number;
  /** 感抗 XL = ωL（Ω） */
  xL: number;
  /** 容抗 XC = 1/(ωC)（Ω） */
  xC: number;
  /** 电抗 X = XL − XC（Ω） */
  x: number;
  magZ: number;
  /** 电流有效值（A） */
  current: number;
  /** 阻抗角（度）：正为感性，负为容性 */
  phaseDeg: number;
  vR: number;
  vL: number;
  vC: number;
  /** 电流归一化值 I / (V/R)，谐振时为 1 */
  currentNorm: number;
  /** 电感电压与电源电压之比 VL/V，谐振时为 Q */
  vLNorm: number;
  /** 电容电压与电源电压之比 VC/V，谐振时为 Q */
  vCNorm: number;
}

export interface RlcSweepResult {
  resonance: RlcResonance;
  points: RlcPoint[];
  /** 谐振点的详细量 */
  atResonance: RlcPoint;
}

function validate(input: RlcInput): void {
  const { resistance, inductance, capacitance, voltage } = input;
  if ([resistance, inductance, capacitance, voltage].some((v) => !Number.isFinite(v))) throw new Error("input");
  if (!(resistance > 0 && resistance <= 1e6)) throw new Error("input");
  if (!(inductance > 0 && inductance <= 1e6)) throw new Error("input");
  if (!(capacitance > 0 && capacitance <= 1e6)) throw new Error("input");
  if (!(voltage > 0 && voltage <= 1e5)) throw new Error("input");
}

/** 串联 RLC 谐振参数。 */
export function resonanceParams(input: RlcInput): RlcResonance {
  validate(input);
  const L = input.inductance * 1e-3;
  const C = input.capacitance * 1e-6;
  const omega0 = 1 / Math.sqrt(L * C);
  const f0 = omega0 / (2 * Math.PI);
  const z0 = Math.sqrt(L / C);
  const q = z0 / input.resistance;
  const bandwidth = f0 / q;
  const dampingRatio = 1 / (2 * q);
  const root = Math.sqrt(1 + 1 / (4 * q * q));
  const fHigh = f0 * (root + 1 / (2 * q));
  const fLow = f0 * (root - 1 / (2 * q));
  const regime: RlcRegime =
    Math.abs(dampingRatio - 1) < 1e-12 ? "critically-damped" : dampingRatio < 1 ? "underdamped" : "overdamped";
  return { omega0, f0, z0, q, bandwidth, fLow, fHigh, dampingRatio, regime };
}

function pointAtFreq(input: RlcInput, freq: number): RlcPoint {
  if (!Number.isFinite(freq) || freq <= 0) throw new Error("input");
  const R = input.resistance;
  const L = input.inductance * 1e-3;
  const C = input.capacitance * 1e-6;
  const omega = 2 * Math.PI * freq;
  const xL = omega * L;
  const xC = 1 / (omega * C);
  const x = xL - xC;
  const magZ = Math.hypot(R, x);
  const current = input.voltage / magZ;
  const phaseDeg = (Math.atan2(x, R) * 180) / Math.PI;
  const vR = current * R;
  const vL = current * xL;
  const vC = current * xC;
  return {
    freq,
    omega,
    xL,
    xC,
    x,
    magZ,
    current,
    phaseDeg,
    vR,
    vL,
    vC,
    currentNorm: current / (input.voltage / R),
    vLNorm: vL / input.voltage,
    vCNorm: vC / input.voltage,
  };
}

/** 指定频率下的电路响应（freq 单位 Hz）。 */
export function rlcAtFrequency(input: RlcInput, freq: number): RlcPoint {
  validate(input);
  return pointAtFreq(input, freq);
}

/** 在 f0/10^span 到 f0·10^span 范围按对数间隔扫描。 */
export function sweepRlc(input: RlcInput, points = 241, span = 2): RlcSweepResult {
  validate(input);
  if (!Number.isInteger(points) || points < 41 || points > 2001) throw new Error("input");
  if (!(span >= 0.3 && span <= 4)) throw new Error("input");
  const resonance = resonanceParams(input);
  const list: RlcPoint[] = [];
  for (let i = 0; i < points; i += 1) {
    const exponent = -span + (2 * span * i) / (points - 1);
    list.push(pointAtFreq(input, resonance.f0 * Math.pow(10, exponent)));
  }
  return { resonance, points: list, atResonance: pointAtFreq(input, resonance.f0) };
}
