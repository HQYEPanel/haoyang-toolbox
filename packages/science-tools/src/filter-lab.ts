/**
 * 模拟滤波器设计实验室（纯函数）：
 * - 原型：Butterworth（最平坦幅频）、Chebyshev I 型（等波纹通带，波纹 Rp dB）、Bessel（最平坦群时延）；
 * - 阶数 1–4，低通 / 高通变换，特征频率 fc（Hz）；
 * - 低通原型极点 a_k（归一化到 ωc = 1 rad/s）：
 *   Butterworth：a_k = exp(j(π/2 + π(2k+1)/(2n)))；
 *   Chebyshev I：ε = √(10^(Rp/10) − 1)，s = asinh(1/ε)/n，a_k = −sinh(s)·sinθ_k + j·cosh(s)·cosθ_k，θ_k = π(2k+1)/(2n)；
 *   Bessel：反向 Bessel 多项式 θ_n(s) 的根（群时延归一化为 1 s）。
 * - 低通响应：H(jx) = (DC·∏(−a_k)) / ∏(jx − a_k)，x = f/fc；Chebyshev 偶数阶 DC = 1/√(1+ε²)，奇数阶与其他原型 DC = 1；
 * - 高通响应：H(jx) = DC·(jx)^n / ∏(jx − 1/a_k)（即低通经 s → ωc²/s 变换，通带高频增益趋于 DC）；
 * - 群时延 τg = −(1/360)·dφ_deg/df（秒），采用中心差分计算；输出 −3 dB 截止频率、10 倍频程阻带衰减（高通取 0.1fc）等指标。
 */

export const FILTER_TYPES = ["butterworth", "chebyshev1", "bessel"] as const;
export type FilterType = (typeof FILTER_TYPES)[number];
export const FILTER_MODES = ["lowpass", "highpass"] as const;
export type FilterMode = (typeof FILTER_MODES)[number];
export const FILTER_ORDERS = [1, 2, 3, 4] as const;
export type FilterOrder = (typeof FILTER_ORDERS)[number];

export interface FilterInput {
  type: FilterType;
  mode: FilterMode;
  order: number;
  /** 特征频率 fc（Hz，0.001–1e9）；Butterworth 即为 −3 dB 截止频率，Bessel 为归一化频率 */
  cutoffHz: number;
  /** Chebyshev 通带波纹（dB，0.1–2.0；其他原型忽略） */
  rippleDb: number;
}

export interface Complex {
  re: number;
  im: number;
}

export interface FilterPoint {
  freqHz: number;
  /** 相对特征频率的比值 x = f / fc */
  ratio: number;
  mag: number;
  magDb: number;
  /** 展开后的连续相位（度） */
  phaseDeg: number;
  groupDelayMs: number;
}

export interface FilterAnalysis {
  input: FilterInput;
  poles: Complex[];
  zeros: Complex[];
  dcGain: number;
  dcGainDb: number;
  passbandRippleDb: number;
  points: FilterPoint[];
  cutoff3dbHz: number;
  stopbandFreqHz: number;
  stopbandAttenuationDb: number;
  phaseAtCutoffDeg: number;
  groupDelayAtCutoffMs: number;
  groupDelayAtDcMs: number;
}

const BESSEL_POLES: Record<number, [number, number][]> = {
  1: [[-1, 0]],
  2: [
    [-1.5, 0.8660254037844386],
    [-1.5, -0.8660254037844386],
  ],
  3: [
    [-1.8389073227, 1.7543809598],
    [-1.8389073227, -1.7543809598],
    [-2.3221853546, 0],
  ],
  4: [
    [-2.1037893972, 2.6574180419],
    [-2.1037893972, -2.6574180419],
    [-2.8962106028, 0.8672341289],
    [-2.8962106028, -0.8672341289],
  ],
};

function validate(input: FilterInput): void {
  const { type, mode, order, cutoffHz, rippleDb } = input;
  if (!FILTER_TYPES.includes(type)) throw new Error("input");
  if (!FILTER_MODES.includes(mode)) throw new Error("input");
  if (!Number.isInteger(order) || order < 1 || order > 4) throw new Error("input");
  if (!Number.isFinite(cutoffHz) || cutoffHz < 0.001 || cutoffHz > 1e9) throw new Error("input");
  if (!Number.isFinite(rippleDb) || rippleDb < 0.1 || rippleDb > 2) throw new Error("input");
}

function chebyshevEpsilon(rippleDb: number): number {
  return Math.sqrt(Math.pow(10, rippleDb / 10) - 1);
}

/** 归一化低通原型极点（ωc = 1 rad/s）。 */
export function prototypePoles(type: FilterType, order: number, rippleDb = 1): Complex[] {
  if (!FILTER_TYPES.includes(type)) throw new Error("input");
  if (!Number.isInteger(order) || order < 1 || order > 4) throw new Error("input");
  if (!Number.isFinite(rippleDb) || rippleDb < 0.1 || rippleDb > 2) throw new Error("input");
  if (type === "butterworth") {
    const out: Complex[] = [];
    for (let k = 0; k < order; k += 1) {
      const angle = Math.PI / 2 + (Math.PI * (2 * k + 1)) / (2 * order);
      out.push({ re: Math.cos(angle), im: Math.sin(angle) });
    }
    return out;
  }
  if (type === "chebyshev1") {
    const eps = chebyshevEpsilon(rippleDb);
    const s = Math.asinh(1 / eps) / order;
    const out: Complex[] = [];
    for (let k = 0; k < order; k += 1) {
      const theta = (Math.PI * (2 * k + 1)) / (2 * order);
      out.push({ re: -Math.sinh(s) * Math.sin(theta), im: Math.cosh(s) * Math.cos(theta) });
    }
    return out;
  }
  return BESSEL_POLES[order]!.map(([re, im]) => ({ re, im }));
}

function dcGainOf(type: FilterType, order: number, rippleDb: number): number {
  if (type === "chebyshev1" && order % 2 === 0) {
    const eps = chebyshevEpsilon(rippleDb);
    return 1 / Math.sqrt(1 + eps * eps);
  }
  return 1;
}

function poleNegProduct(poles: Complex[]): number {
  let p = { re: 1, im: 0 };
  for (const pole of poles) {
    p = { re: p.re * -pole.re - p.im * -pole.im, im: p.re * -pole.im + p.im * -pole.re };
  }
  return p.re;
}

function complexMul(a: Complex, b: Complex): Complex {
  return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re };
}

function complexPow(base: Complex, exp: number): Complex {
  let out: Complex = { re: 1, im: 0 };
  for (let i = 0; i < exp; i += 1) out = complexMul(out, base);
  return out;
}

interface RawResponse {
  re: number;
  im: number;
  mag: number;
  phaseDeg: number;
}

function rawResponse(input: FilterInput, freqHz: number): RawResponse {
  const poles = prototypePoles(input.type, input.order, input.rippleDb);
  const dcGain = dcGainOf(input.type, input.order, input.rippleDb);
  const x = freqHz / input.cutoffHz;
  let num: Complex;
  let den: Complex = { re: 1, im: 0 };
  if (input.mode === "lowpass") {
    const k = dcGain * poleNegProduct(poles);
    num = { re: k, im: 0 };
    for (const p of poles) {
      den = complexMul(den, { re: -p.re, im: x - p.im });
    }
  } else {
    num = complexPow({ re: 0, im: x }, input.order);
    num = { re: num.re * dcGain, im: num.im * dcGain };
    for (const p of poles) {
      // 1 / (a + jb) = (a - jb) / |p|²
      const sq = p.re * p.re + p.im * p.im;
      const q = { re: p.re / sq, im: -p.im / sq };
      den = complexMul(den, { re: -q.re, im: x - q.im });
    }
  }
  const denSq = den.re * den.re + den.im * den.im;
  const re = (num.re * den.re + num.im * den.im) / denSq;
  const im = (num.im * den.re - num.re * den.im) / denSq;
  const mag = Math.hypot(re, im);
  return { re, im, mag, phaseDeg: (Math.atan2(im, re) * 180) / Math.PI };
}

function rawPhaseDeg(input: FilterInput, freqHz: number): number {
  return rawResponse(input, freqHz).phaseDeg;
}

/** 沿对数频率路径连续展开的相位（低通从极低频 0° 累加，高通从极高频 0° 反向累加）。 */
function continuousPhaseDeg(input: FilterInput, freqHz: number): number {
  const targetLog = Math.log10(freqHz);
  const isLowpass = input.mode === "lowpass";
  const anchorLog = isLowpass ? targetLog - 4 : targetLog + 4;
  const startLog = isLowpass ? Math.min(anchorLog, targetLog) : Math.max(anchorLog, targetLog);
  const steps = 96;
  let previous: number | null = null;
  let phase = 0;
  for (let i = 0; i <= steps; i += 1) {
    const logF = startLog + ((targetLog - startLog) * i) / steps;
    const raw = rawPhaseDeg(input, Math.pow(10, logF));
    if (previous === null) {
      phase = raw;
    } else {
      let value = raw;
      while (value - previous > 180) value -= 360;
      while (value - previous < -180) value += 360;
      phase = value;
    }
    previous = phase;
    if (i === steps) return phase;
  }
  return phase;
}

function groupDelaySeconds(input: FilterInput, freqHz: number): number {
  const rel = 1e-4;
  const f1 = freqHz * (1 - rel);
  const f2 = freqHz * (1 + rel);
  let p1 = rawPhaseDeg(input, f1);
  let p2 = rawPhaseDeg(input, f2);
  while (p2 - p1 > 180) p2 -= 360;
  while (p2 - p1 < -180) p2 += 360;
  return (-(p2 - p1) / (f2 - f1)) * (1 / 360);
}

/** 指定频率处的滤波器响应。 */
export function filterResponse(input: FilterInput, freqHz: number): {
  freqHz: number;
  ratio: number;
  mag: number;
  magDb: number;
  phaseDeg: number;
  groupDelayMs: number;
} {
  validate(input);
  if (!Number.isFinite(freqHz) || freqHz <= 0) throw new Error("input");
  const raw = rawResponse(input, freqHz);
  return {
    freqHz,
    ratio: freqHz / input.cutoffHz,
    mag: raw.mag,
    magDb: 20 * Math.log10(Math.max(raw.mag, 1e-15)),
    phaseDeg: continuousPhaseDeg(input, freqHz),
    groupDelayMs: groupDelaySeconds(input, freqHz) * 1000,
  };
}

function solveCutoff3db(input: FilterInput): number {
  const lo = input.cutoffHz * 1e-3;
  const hi = input.cutoffHz * 1e3;
  const steps = 1200;
  const threshold = Math.SQRT1_2;
  const freqAt = (i: number): number => lo * Math.pow(hi / lo, i / steps);
  let bracket: [number, number] | null = null;
  if (input.mode === "lowpass") {
    for (let i = 0; i < steps; i += 1) {
      const f1 = freqAt(i);
      const f2 = freqAt(i + 1);
      const m1 = rawResponse(input, f1).mag;
      const m2 = rawResponse(input, f2).mag;
      if (m1 >= threshold && m2 < threshold) {
        bracket = [f1, f2];
        break;
      }
    }
  } else {
    for (let i = 0; i < steps; i += 1) {
      const f1 = freqAt(i);
      const f2 = freqAt(i + 1);
      const m1 = rawResponse(input, f1).mag;
      const m2 = rawResponse(input, f2).mag;
      if (m1 < threshold && m2 >= threshold) {
        bracket = [f1, f2];
        break;
      }
    }
  }
  if (!bracket) throw new Error("input");
  let [a, b] = bracket;
  for (let iter = 0; iter < 70; iter += 1) {
    const mid = Math.sqrt(a * b);
    const mag = rawResponse(input, mid).mag;
    if (input.mode === "lowpass" ? mag >= threshold : mag < threshold) a = mid;
    else b = mid;
    if (b / a < 1 + 1e-12) break;
  }
  return Math.sqrt(a * b);
}

/** 完整分析：极点零点、扫描点、−3 dB 截止频率、阻带衰减、相位与群时延。 */
export function analyzeFilter(input: FilterInput): FilterAnalysis {
  validate(input);
  const polesProto = prototypePoles(input.type, input.order, input.rippleDb);
  const dcGain = dcGainOf(input.type, input.order, input.rippleDb);

  let poles: Complex[];
  let zeros: Complex[];
  if (input.mode === "lowpass") {
    poles = polesProto;
    zeros = [];
  } else {
    poles = polesProto.map((p) => {
      const sq = p.re * p.re + p.im * p.im;
      return { re: p.re / sq, im: -p.im / sq };
    });
    zeros = Array.from({ length: input.order }, () => ({ re: 0, im: 0 }));
  }

  const pointsCount = 241;
  const span = 2;
  const exponents: number[] = [];
  for (let i = 0; i < pointsCount; i += 1) exponents.push(-span + (2 * span * i) / (pointsCount - 1));
  // 低通从低频向高频展开，高通从高频向低频展开（高频相位趋于 0°）
  const order = input.mode === "lowpass" ? exponents : [...exponents].reverse();
  const rawList = order.map((exponent) => {
    const freqHz = input.cutoffHz * Math.pow(10, exponent);
    const raw = rawResponse(input, freqHz);
    return {
      freqHz,
      ratio: Math.pow(10, exponent),
      mag: raw.mag,
      magDb: 20 * Math.log10(Math.max(raw.mag, 1e-15)),
      rawPhase: raw.phaseDeg,
      groupDelayMs: groupDelaySeconds(input, freqHz) * 1000,
    };
  });
  let prevPhase: number | null = null;
  const unwrapped = rawList.map((item) => {
    let phase = item.rawPhase;
    if (prevPhase !== null) {
      while (phase - prevPhase > 180) phase -= 360;
      while (phase - prevPhase < -180) phase += 360;
    }
    prevPhase = phase;
    return { ...item, phaseDeg: phase };
  });
  const ordered = input.mode === "lowpass" ? unwrapped : unwrapped.reverse();
  const points: FilterPoint[] = ordered.map((item) => ({
    freqHz: item.freqHz,
    ratio: item.ratio,
    mag: item.mag,
    magDb: item.magDb,
    phaseDeg: item.phaseDeg,
    groupDelayMs: item.groupDelayMs,
  }));

  const cutoff3dbHz = solveCutoff3db(input);
  const stopbandFreqHz = input.mode === "lowpass" ? input.cutoffHz * 10 : input.cutoffHz * 0.1;
  const stopMag = rawResponse(input, stopbandFreqHz).mag;
  const stopbandAttenuationDb = -20 * Math.log10(Math.max(stopMag, 1e-15));
  const phaseAtCutoffDeg = continuousPhaseDeg(input, cutoff3dbHz);
  const groupDelayAtCutoffMs = groupDelaySeconds(input, cutoff3dbHz) * 1000;
  const groupDelayAtDcMs = groupDelaySeconds(input, input.cutoffHz * 1e-3) * 1000;

  return {
    input: { ...input },
    poles,
    zeros,
    dcGain,
    dcGainDb: 20 * Math.log10(dcGain),
    passbandRippleDb: input.type === "chebyshev1" ? input.rippleDb : 0,
    points,
    cutoff3dbHz,
    stopbandFreqHz,
    stopbandAttenuationDb,
    phaseAtCutoffDeg,
    groupDelayAtCutoffMs,
    groupDelayAtDcMs,
  };
}
