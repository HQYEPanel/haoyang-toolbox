/**
 * 模拟调制实验室：AM（标准调幅）、DSB-SC（双边带抑制载波）与 FM（调频）的时域波形、频谱与功率。
 * 所有功率按 1 Ω 归一化负载计算，频谱幅度为峰值（V）。
 */

export const MODULATION_KINDS = ["am", "dsb", "fm"] as const;
export type ModulationKind = (typeof MODULATION_KINDS)[number];

export interface ModulationInput {
  kind: ModulationKind;
  /** 载波峰值幅度 Ac（V） */
  carrierAmp: number;
  /** 载波频率 fc（Hz） */
  carrierFreq: number;
  /** 消息信号峰值幅度 Am（V） */
  messageAmp: number;
  /** 消息信号频率 fm（Hz） */
  messageFreq: number;
  /** 峰值频偏 Δf（Hz），仅 FM 使用 */
  deviation?: number;
}

export interface ModulationPoint {
  /** 时间（ms） */
  timeMs: number;
  /** 归一化消息信号（-1..1） */
  message: number;
  /** 未调制载波（-1..1） */
  carrier: number;
  /** 调制信号瞬时值（V） */
  signal: number;
  /** 瞬时频率（Hz），仅 FM 有值 */
  instantFreqHz: number | null;
}

export interface SpectralLine {
  /** 相对载波的阶次（以 fm 为单位），0 为载波 */
  order: number;
  /** 偏移频率比（Hz / fm） */
  offsetRatio: number;
  /** 峰值幅度（V） */
  amplitude: number;
  side: "carrier" | "upper" | "lower";
}

export interface ModulationResult {
  kind: ModulationKind;
  /** 调制度：AM/DSB 为 m = Am/Ac，FM 为 β = Δf/fm */
  modIndex: number;
  /** 调幅百分比（仅 AM/DSB，FM 为 β×100） */
  modulationPct: number;
  overModulated: boolean;
  bandwidthHz: number;
  peakDeviationHz: number;
  /** 载波分量功率（W，1 Ω） */
  carrierPower: number;
  /** 边带总功率（W） */
  sidebandPower: number;
  totalPower: number;
  /** 边带功率占总功率百分比 */
  efficiencyPct: number;
  durationMs: number;
  waveform: ModulationPoint[];
  spectrum: SpectralLine[];
}

export const MODULATION_MIN_RATIO = 2;
export const MODULATION_MAX_RATIO = 40;

const TWO_PI = 2 * Math.PI;

function validate(input: ModulationInput): void {
  const { kind, carrierAmp, carrierFreq, messageAmp, messageFreq, deviation } = input;
  if (!MODULATION_KINDS.includes(kind)) throw new Error("input");
  for (const v of [carrierAmp, carrierFreq, messageAmp, messageFreq]) {
    if (!Number.isFinite(v)) throw new Error("input");
  }
  if (carrierAmp <= 0 || carrierAmp > 1e5) throw new Error("input");
  if (messageAmp < 0 || messageAmp > 1e5) throw new Error("input");
  if (carrierFreq <= 0 || messageFreq <= 0) throw new Error("input");
  const ratio = carrierFreq / messageFreq;
  if (ratio < MODULATION_MIN_RATIO || ratio > MODULATION_MAX_RATIO) throw new Error("input");
  if (kind === "fm") {
    if (deviation === undefined || !Number.isFinite(deviation)) throw new Error("input");
    if (deviation <= 0) throw new Error("input");
    const beta = deviation / messageFreq;
    if (beta > 20) throw new Error("input");
  }
}

/** 第一类贝塞尔函数 J_n(x)，整数阶（n ≥ 0），在 |x| ≤ 25 下用幂级数求值。 */
export function besselJ(n: number, x: number): number {
  if (!Number.isInteger(n) || n < 0) throw new Error("input");
  const half = x / 2;
  let term = Math.pow(half, n);
  // 先乘 n! 以外的级数项：J_n = (x/2)^n Σ (-1)^k (x/2)^{2k} / (k!(k+n)!)
  let factN = 1;
  for (let i = 2; i <= n; i += 1) factN *= i;
  let sum = term / factN;
  const halfSq = half * half;
  for (let k = 1; k <= 120; k += 1) {
    term = (term * halfSq) / (k * (k + n));
    sum += (k % 2 === 1 ? -1 : 1) * (term / factN);
    if (Math.abs(term / factN) < 1e-17 * Math.max(1, Math.abs(sum)) && k > Math.abs(half)) break;
  }
  return sum;
}

/** 解析带宽（Hz）：AM/DSB 为 2fm；FM 为 Carson 带宽 2(Δf + fm)。 */
export function modulationBandwidth(input: ModulationInput): number {
  validate(input);
  if (input.kind === "fm") return 2 * ((input.deviation as number) + input.messageFreq);
  return 2 * input.messageFreq;
}

export function solveModulation(input: ModulationInput, samples = 801): ModulationResult {
  validate(input);
  if (!Number.isInteger(samples) || samples < 101 || samples > 8001) throw new Error("input");
  const { kind, carrierAmp, carrierFreq, messageAmp, messageFreq, deviation } = input;
  const m = messageAmp / carrierAmp;
  const beta = kind === "fm" ? (deviation as number) / messageFreq : 0;
  const modIndex = kind === "fm" ? beta : m;
  const durationMs = (2 / messageFreq) * 1000;
  const wm = TWO_PI * messageFreq;
  const wc = TWO_PI * carrierFreq;

  const waveform: ModulationPoint[] = [];
  for (let i = 0; i < samples; i += 1) {
    const tMs = (durationMs * i) / (samples - 1);
    const t = tMs / 1000;
    const phaseM = wm * t;
    const msg = messageAmp === 0 ? 0 : Math.cos(phaseM);
    const carrier = Math.cos(wc * t);
    let signal: number;
    let instantFreqHz: number | null = null;
    if (kind === "am") {
      signal = carrierAmp * (1 + m * Math.cos(phaseM)) * carrier;
    } else if (kind === "dsb") {
      signal = carrierAmp * m * Math.cos(phaseM) * carrier;
    } else {
      const d = deviation as number;
      signal = carrierAmp * Math.cos(wc * t + beta * Math.sin(phaseM));
      instantFreqHz = carrierFreq + d * Math.cos(phaseM);
    }
    waveform.push({ timeMs: tMs, message: msg, carrier, signal, instantFreqHz });
  }

  const pc = (carrierAmp * carrierAmp) / 2;
  let carrierPower: number;
  let totalPower: number;
  let spectrum: SpectralLine[] = [];
  if (kind === "am") {
    carrierPower = pc;
    const sb = (pc * m * m) / 2;
    totalPower = pc + sb;
    const amp = (carrierAmp * m) / 2;
    spectrum = [
      { order: -1, offsetRatio: -1, amplitude: amp, side: "lower" },
      { order: 0, offsetRatio: 0, amplitude: carrierAmp, side: "carrier" },
      { order: 1, offsetRatio: 1, amplitude: amp, side: "upper" },
    ];
  } else if (kind === "dsb") {
    carrierPower = 0;
    totalPower = (pc * m * m) / 2;
    const amp = (carrierAmp * m) / 2;
    spectrum = [
      { order: -1, offsetRatio: -1, amplitude: amp, side: "lower" },
      { order: 1, offsetRatio: 1, amplitude: amp, side: "upper" },
    ];
  } else {
    carrierPower = pc * besselJ(0, beta) ** 2;
    totalPower = pc;
    const maxOrder = Math.min(30, Math.ceil(beta) + 10);
    const lines: SpectralLine[] = [];
    for (let n = -maxOrder; n <= maxOrder; n += 1) {
      const amplitude = carrierAmp * Math.abs(besselJ(Math.abs(n), beta));
      if (amplitude < carrierAmp * 1e-5) continue;
      lines.push({
        order: n,
        offsetRatio: n,
        amplitude,
        side: n === 0 ? "carrier" : n > 0 ? "upper" : "lower",
      });
    }
    spectrum = lines;
  }
  const sidebandPower = Math.max(0, totalPower - carrierPower);
  return {
    kind,
    modIndex,
    modulationPct: modIndex * 100,
    overModulated: kind === "am" && m > 1,
    bandwidthHz: modulationBandwidth(input),
    peakDeviationHz: kind === "fm" ? (deviation as number) : 0,
    carrierPower,
    sidebandPower,
    totalPower,
    efficiencyPct: totalPower > 0 ? (sidebandPower / totalPower) * 100 : 0,
    durationMs,
    waveform,
    spectrum,
  };
}
