/**
 * FIR 数字滤波器（窗函数法）实验室：
 * 低通 / 高通 / 带通理想滤波器加矩形、Hann、Hamming、Blackman 窗，
 * 输出单位冲激响应、幅频/相频响应、理论过渡带与阻带衰减、−3 dB 边界与群时延。
 */

export const FIR_WINDOWS = ["rect", "hann", "hamming", "blackman"] as const;
export type FirWindow = (typeof FIR_WINDOWS)[number];

export const FIR_FILTER_TYPES = ["lowpass", "highpass", "bandpass"] as const;
export type FirFilterType = (typeof FIR_FILTER_TYPES)[number];

export interface FirInput {
  window: FirWindow;
  filterType: FirFilterType;
  /** 抽头数 M（奇数，9–129） */
  taps: number;
  /** 低通/高通截止频率或带通下边界（归一化 cycles/sample，0–0.5） */
  cutoff: number;
  /** 带通上边界（归一化 cycles/sample），仅 bandpass 使用 */
  cutoff2?: number;
}

export interface FirPoint {
  freq: number;
  magDb: number;
  phaseDeg: number;
}

export interface FirResult {
  window: FirWindow;
  filterType: FirFilterType;
  taps: number;
  cutoff: number;
  cutoff2: number | null;
  /** 理论过渡带宽度 Δf（cycles/sample） */
  transitionWidth: number;
  /** 窗函数理论阻带衰减（dB） */
  stopbandAttenDb: number;
  groupDelaySamples: number;
  /** 单位冲激响应 h[n]（长度 taps） */
  impulse: number[];
  /** 幅频与相频响应（401 点，0–0.5） */
  response: FirPoint[];
  /** 通带参考频率处的增益（dB） */
  passbandGainDb: number;
  /** −3 dB 通带下边界（低通为 null） */
  cutoff3DbLow: number | null;
  /** −3 dB 通带上边界（高通为 null） */
  cutoff3DbHigh: number | null;
  /** 根据窗函数过渡带估计的阻带内最大增益（dB，负值）；无阻带采样点时为空 */
  measuredAttenDb: number | null;
  /** 通带内最大增益偏离 0 dB 的峰（dB） */
  passbandRippleDb: number;
}

const TRANSITION_FACTOR: Record<FirWindow, number> = {
  rect: 0.9,
  hann: 3.1,
  hamming: 3.3,
  blackman: 5.5,
};

const WINDOW_ATTEN_DB: Record<FirWindow, number> = {
  rect: 21,
  hann: 44,
  hamming: 53,
  blackman: 74,
};

function validateInput(input: FirInput): void {
  if (!FIR_WINDOWS.includes(input.window)) throw new Error("input");
  if (!FIR_FILTER_TYPES.includes(input.filterType)) throw new Error("input");
  if (!Number.isInteger(input.taps) || input.taps < 9 || input.taps > 129 || input.taps % 2 !== 1) {
    throw new Error("input");
  }
  if (!Number.isFinite(input.cutoff) || input.cutoff < 0.02 || input.cutoff > 0.47) {
    throw new Error("input");
  }
  if (input.filterType === "bandpass") {
    const f2 = input.cutoff2;
    if (f2 === undefined || !Number.isFinite(f2)) throw new Error("input");
    if (input.cutoff > 0.43) throw new Error("input");
    if (f2 <= input.cutoff + 0.02 || f2 > 0.48) throw new Error("input");
  }
}

function sinc(x: number): number {
  if (Math.abs(x) < 1e-9) return 1;
  const a = Math.PI * x;
  return Math.sin(a) / a;
}

function windowValue(window: FirWindow, n: number, m: number): number {
  const denom = m - 1;
  const x = (2 * Math.PI * n) / denom;
  if (window === "rect") return 1;
  if (window === "hann") return 0.5 - 0.5 * Math.cos(x);
  if (window === "hamming") return 0.54 - 0.46 * Math.cos(x);
  return 0.42 - 0.5 * Math.cos(x) + 0.08 * Math.cos(2 * x);
}

function idealLowpass(fc: number, m: number): number {
  return 2 * fc * sinc(2 * fc * m);
}

/** 求解窗函数法 FIR 滤波器的冲激响应与频率响应。 */
export function solveFir(input: FirInput): FirResult {
  validateInput(input);
  const M = input.taps;
  const alpha = (M - 1) / 2;
  const fc = input.cutoff;
  const f2 = input.filterType === "bandpass" ? input.cutoff2! : null;

  const impulse: number[] = [];
  for (let n = 0; n < M; n += 1) {
    const m = n - alpha;
    let hd: number;
    if (input.filterType === "lowpass") {
      hd = idealLowpass(fc, m);
    } else if (input.filterType === "highpass") {
      hd = (Math.abs(m) < 1e-12 ? 1 : 0) - idealLowpass(fc, m);
    } else {
      hd = idealLowpass(f2!, m) - idealLowpass(fc, m);
    }
    impulse.push(hd * windowValue(input.window, n, M));
  }

  const response: FirPoint[] = [];
  const mags: number[] = [];
  const N_POINTS = 400;
  for (let i = 0; i <= N_POINTS; i += 1) {
    const freq = (0.5 * i) / N_POINTS;
    let re = 0;
    let im = 0;
    for (let n = 0; n < M; n += 1) {
      const ang = -2 * Math.PI * freq * n;
      re += impulse[n]! * Math.cos(ang);
      im += impulse[n]! * Math.sin(ang);
    }
    const mag = Math.hypot(re, im);
    mags.push(mag);
    response.push({
      freq,
      magDb: 20 * Math.log10(Math.max(mag, 1e-10)),
      phaseDeg: -180 * freq * (M - 1),
    });
  }

  const magAt = (freq: number): number => {
    const idx = Math.round((freq / 0.5) * N_POINTS);
    return mags[Math.max(0, Math.min(N_POINTS, idx))]!;
  };

  let passFreq: number;
  if (input.filterType === "lowpass") passFreq = 0;
  else if (input.filterType === "highpass") passFreq = 0.5;
  else passFreq = (fc + f2!) / 2;
  const passbandGainDb = 20 * Math.log10(Math.max(magAt(passFreq), 1e-10));

  // −3 dB 通带边界（|H| = 1/√2）
  const threshold = Math.SQRT1_2;
  const crossUp = (start: number, end: number): number | null => {
    const i0 = Math.floor((start / 0.5) * N_POINTS);
    const i1 = Math.min(N_POINTS, Math.ceil((end / 0.5) * N_POINTS));
    for (let i = Math.max(1, i0); i <= i1; i += 1) {
      if (mags[i - 1]! < threshold && mags[i]! >= threshold) {
        const t = (threshold - mags[i - 1]!) / (mags[i]! - mags[i - 1]! || 1);
        return (0.5 * (i - 1 + t)) / N_POINTS;
      }
    }
    return null;
  };
  const crossDown = (start: number, end: number): number | null => {
    const i0 = Math.floor((start / 0.5) * N_POINTS);
    const i1 = Math.min(N_POINTS, Math.ceil((end / 0.5) * N_POINTS));
    for (let i = Math.max(1, i0); i <= i1; i += 1) {
      if (mags[i - 1]! >= threshold && mags[i]! < threshold) {
        const t = (mags[i - 1]! - threshold) / (mags[i - 1]! - mags[i]! || 1);
        return (0.5 * (i - 1 + t)) / N_POINTS;
      }
    }
    return null;
  };
  let cutoff3DbLow: number | null = null;
  let cutoff3DbHigh: number | null = null;
  if (input.filterType === "lowpass") {
    cutoff3DbHigh = crossDown(0.001, 0.5);
  } else if (input.filterType === "highpass") {
    cutoff3DbLow = crossUp(0.001, 0.5);
  } else {
    cutoff3DbLow = crossUp(0.001, fc + (f2! - fc) * 0.5);
    cutoff3DbHigh = crossDown(fc + (f2! - fc) * 0.5, 0.5);
  }

  const transitionWidth = TRANSITION_FACTOR[input.window] / M;
  const half = transitionWidth / 2;
  const stopRanges: [number, number][] = [];
  if (input.filterType === "lowpass") stopRanges.push([fc + half, 0.5]);
  else if (input.filterType === "highpass") stopRanges.push([0, fc - half]);
  else {
    stopRanges.push([0, fc - half]);
    stopRanges.push([f2! + half, 0.5]);
  }
  let maxStop = 0;
  let hasStop = false;
  for (const [a, b] of stopRanges) {
    if (b <= a) continue;
    for (let i = 0; i <= N_POINTS; i += 1) {
      const f = (0.5 * i) / N_POINTS;
      if (f >= a - 1e-9 && f <= b + 1e-9) {
        hasStop = true;
        if (mags[i]! > maxStop) maxStop = mags[i]!;
      }
    }
  }
  const measuredAttenDb = hasStop ? -20 * Math.log10(Math.max(maxStop, 1e-10)) : null;

  // 通带内增益偏离 0 dB 的最大幅度
  const passRanges: [number, number][] = [];
  if (input.filterType === "lowpass") passRanges.push([0, Math.max(0, fc - half)]);
  else if (input.filterType === "highpass") passRanges.push([Math.min(0.5, fc + half), 0.5]);
  else passRanges.push([fc + half, f2! - half]);
  let ripple = 0;
  for (const [a, b] of passRanges) {
    if (b < a) continue;
    for (let i = 0; i <= N_POINTS; i += 1) {
      const f = (0.5 * i) / N_POINTS;
      if (f >= a - 1e-9 && f <= b + 1e-9) {
        const db = 20 * Math.log10(Math.max(mags[i]!, 1e-10));
        ripple = Math.max(ripple, Math.abs(db));
      }
    }
  }

  return {
    window: input.window,
    filterType: input.filterType,
    taps: M,
    cutoff: fc,
    cutoff2: f2,
    transitionWidth,
    stopbandAttenDb: WINDOW_ATTEN_DB[input.window],
    groupDelaySamples: alpha,
    impulse,
    response,
    passbandGainDb,
    cutoff3DbLow,
    cutoff3DbHigh,
    measuredAttenDb,
    passbandRippleDb: ripple,
  };
}
