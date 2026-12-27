/**
 * IIR 数字滤波器设计实验室：Butterworth / Chebyshev I 型低通或高通数字滤波器，
 * 采用预畸变双线性变换由模拟原型极点直接映射为 z 平面零极点，
 * 按二阶节（SOS）输出系数，并给出数字幅频响应、z 平面零极点、通带边缘增益、
 * 阻带衰减、通带边缘群时延与最大极点半径（稳定性）。
 */

export const IIR_TYPES = ["butterworth", "chebyshev1"] as const;
export type IirType = (typeof IIR_TYPES)[number];
export const IIR_MODES = ["lowpass", "highpass"] as const;
export type IirMode = (typeof IIR_MODES)[number];

export interface IirInput {
  filterType: IirType;
  mode: IirMode;
  /** 滤波器阶数（1–6 整数） */
  order: number;
  /** 采样率（Hz） */
  sampleRateHz: number;
  /** 截止频率（Hz），低通为通带边缘，高通为阻带边缘 */
  cutoffHz: number;
  /** Chebyshev I 型通带波纹（dB） */
  rippleDb: number;
}

export interface IirSos {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
}

export interface IirPoleZero {
  re: number;
  im: number;
}

export interface IirResult {
  input: IirInput;
  sos: IirSos[];
  poles: IirPoleZero[];
  zeros: IirPoleZero[];
  freqHz: number[];
  magDb: number[];
  phaseDeg: number[];
  gainAtCutoffDb: number;
  stopbandFreqHz: number;
  stopbandAttenDb: number;
  groupDelayAtEdge: number;
  maxPoleRadius: number;
  prewarpOmega: number;
  sections: number;
}

interface Complex {
  re: number;
  im: number;
}

const cAdd = (a: Complex, b: Complex): Complex => ({ re: a.re + b.re, im: a.im + b.im });
const cSub = (a: Complex, b: Complex): Complex => ({ re: a.re - b.re, im: a.im - b.im });
const cMul = (a: Complex, b: Complex): Complex => ({
  re: a.re * b.re - a.im * b.im,
  im: a.re * b.im + a.im * b.re,
});
const cDiv = (a: Complex, b: Complex): Complex => {
  const d = b.re * b.re + b.im * b.im;
  return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d };
};
const cAbs = (a: Complex): number => Math.hypot(a.re, a.im);

function validateIir(input: IirInput): void {
  if (!(IIR_TYPES as readonly string[]).includes(input.filterType)) throw new Error("input");
  if (!(IIR_MODES as readonly string[]).includes(input.mode)) throw new Error("input");
  const nums = [input.order, input.sampleRateHz, input.cutoffHz, input.rippleDb];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (!Number.isInteger(input.order) || input.order < 1 || input.order > 6) throw new Error("input");
  if (input.sampleRateHz < 100 || input.sampleRateHz > 1e6) throw new Error("input");
  if (input.cutoffHz <= 0.001 * input.sampleRateHz || input.cutoffHz >= 0.49 * input.sampleRateHz) throw new Error("input");
  if (input.rippleDb < 0.01 || input.rippleDb > 6) throw new Error("input");
}

function prototypePoles(input: IirInput): Complex[] {
  const n = input.order;
  const poles: Complex[] = [];
  if (input.filterType === "butterworth") {
    for (let k = 0; k < n; k += 1) {
      const angle = Math.PI / 2 + ((2 * k + 1) * Math.PI) / (2 * n);
      poles.push({ re: Math.cos(angle), im: Math.sin(angle) });
    }
    return poles;
  }
  const eps = Math.sqrt(Math.pow(10, input.rippleDb / 10) - 1);
  const mu = Math.asinh(1 / eps) / n;
  for (let k = 0; k < n; k += 1) {
    const phi = ((2 * k + 1) * Math.PI) / (2 * n);
    poles.push({ re: -Math.sinh(mu) * Math.sin(phi), im: Math.cosh(mu) * Math.cos(phi) });
  }
  return poles;
}

function evalSos(sos: IirSos[], zinv: Complex): Complex {
  let h: Complex = { re: 1, im: 0 };
  for (const s of sos) {
    const z2 = cMul(zinv, zinv);
    const num: Complex = {
      re: s.b0 + s.b1 * zinv.re + s.b2 * z2.re,
      im: s.b1 * zinv.im + s.b2 * z2.im,
    };
    const den: Complex = {
      re: 1 + s.a1 * zinv.re + s.a2 * z2.re,
      im: s.a1 * zinv.im + s.a2 * z2.im,
    };
    h = cMul(h, cDiv(num, den));
  }
  return h;
}

function evalAtFreq(sos: IirSos[], omega: number): Complex {
  return evalSos(sos, { re: Math.cos(omega), im: -Math.sin(omega) });
}

/** 设计数字 IIR 滤波器并计算响应。 */
export function solveIir(input: IirInput): IirResult {
  validateIir(input);
  const n = input.order;
  const fs = input.sampleRateHz;
  const w = Math.tan((Math.PI * input.cutoffHz) / fs);
  const proto = prototypePoles(input);
  const poles: IirPoleZero[] = [];
  for (const p of proto) {
    const sNorm = input.mode === "lowpass" ? { re: w * p.re, im: w * p.im } : cDiv({ re: w, im: 0 }, p);
    const z = cDiv(cAdd({ re: 1, im: 0 }, sNorm), cSub({ re: 1, im: 0 }, sNorm));
    poles.push({ re: z.re, im: Math.abs(z.im) < 1e-12 ? 0 : z.im });
  }
  const zeroAt = input.mode === "lowpass" ? -1 : 1;
  const zeros: IirPoleZero[] = Array.from({ length: n }, () => ({ re: zeroAt, im: 0 }));

  // 复共轭极点对 + 可选实极点，配成二阶节
  const used = new Array<boolean>(n).fill(false);
  const sections: Array<{ a1: number; a2: number; b1: number; b2: number; order: number }> = [];
  for (let i = 0; i < n; i += 1) {
    if (used[i]) continue;
    const p = poles[i]!;
    if (Math.abs(p.im) < 1e-9) {
      used[i] = true;
      sections.push({ a1: -p.re, a2: 0, b1: -zeroAt, b2: 0, order: 1 });
    } else {
      let partner = -1;
      for (let j = i + 1; j < n; j += 1) {
        if (!used[j] && Math.abs(poles[j]!.re - p.re) < 1e-8 && Math.abs(poles[j]!.im + p.im) < 1e-8) {
          partner = j;
          break;
        }
      }
      used[i] = true;
      if (partner >= 0) used[partner] = true;
      const radius2 = p.re * p.re + p.im * p.im;
      sections.push({ a1: -2 * p.re, a2: radius2, b1: -2 * zeroAt, b2: 1, order: 2 });
    }
  }
  sections.sort((x, y) => x.order - y.order);
  const sos: IirSos[] = sections.map((s) => ({ b0: 1, b1: s.b1, b2: s.b2, a1: s.a1, a2: s.a2 }));

  // 归一化：低通直流（z=1）增益 1，高通奈奎斯特（z=−1）增益 1
  const normPoint = input.mode === "lowpass" ? { re: 1, im: 0 } : { re: -1, im: 0 };
  const raw = evalSos(sos, normPoint);
  let scale = 1 / cAbs(raw);
  if (input.filterType === "chebyshev1" && n % 2 === 0) {
    // 偶数阶 Chebyshev 原型直流（或奈奎斯特）位于通带波纹谷底，归一化到通带峰值 0 dB
    const eps = Math.sqrt(Math.pow(10, input.rippleDb / 10) - 1);
    scale /= Math.sqrt(1 + eps * eps);
  }
  sos[0]!.b0 *= scale;
  sos[0]!.b1 *= scale;
  sos[0]!.b2 *= scale;

  const freqCount = 241;
  const freqHz: number[] = [];
  const magDb: number[] = [];
  const phaseDeg: number[] = [];
  let prevPhase = 0;
  let unwrapped = 0;
  for (let i = 0; i < freqCount; i += 1) {
    const f = ((fs / 2) * i) / (freqCount - 1);
    const h = evalAtFreq(sos, (2 * Math.PI * f) / fs);
    freqHz.push(f);
    const mag = cAbs(h);
    magDb.push(20 * Math.log10(Math.max(mag, 1e-12)));
    const ph = (Math.atan2(h.im, h.re) * 180) / Math.PI;
    if (i === 0) {
      unwrapped = ph;
    } else {
      let delta = ph - prevPhase;
      while (delta > 180) delta -= 360;
      while (delta < -180) delta += 360;
      unwrapped += delta;
    }
    prevPhase = ph;
    phaseDeg.push(unwrapped);
  }

  const hCut = evalAtFreq(sos, (2 * Math.PI * input.cutoffHz) / fs);
  const gainAtCutoffDb = 20 * Math.log10(Math.max(cAbs(hCut), 1e-12));
  const stopbandFreqHz =
    input.mode === "lowpass"
      ? Math.min(2 * input.cutoffHz, 0.499 * fs)
      : Math.max(input.cutoffHz / 2, 0.001 * fs);
  const hStop = evalAtFreq(sos, (2 * Math.PI * stopbandFreqHz) / fs);
  const stopbandAttenDb = -20 * Math.log10(Math.max(cAbs(hStop), 1e-12));

  // 群时延（采样点）：τg(ω) = Re[Σ z_k e^{-jω}/(1 − z_k e^{-jω}) − Σ p_k e^{-jω}/(1 − p_k e^{-jω})]
  const point = input.mode === "lowpass" ? { re: 1, im: 0 } : { re: -1, im: 0 };
  let delay = 0;
  for (const z of zeros) {
    const ze = { re: z.re * point.re, im: z.im * point.im };
    delay -= cDiv(ze, cSub({ re: 1, im: 0 }, ze)).re;
  }
  for (const p of poles) {
    const pe = { re: p.re * point.re, im: p.im * point.im };
    delay += cDiv(pe, cSub({ re: 1, im: 0 }, pe)).re;
  }

  const maxPoleRadius = poles.reduce((m, p) => Math.max(m, Math.hypot(p.re, p.im)), 0);
  return {
    input,
    sos,
    poles,
    zeros,
    freqHz,
    magDb,
    phaseDeg,
    gainAtCutoffDb,
    stopbandFreqHz,
    stopbandAttenDb,
    groupDelayAtEdge: delay,
    maxPoleRadius,
    prewarpOmega: w,
    sections: sos.length,
  };
}
