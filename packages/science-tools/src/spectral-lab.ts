/**
 * 频谱分析与窗函数实验室：单频余弦信号的加窗、补零与 FFT。
 * 比较矩形窗、Hann 窗、Hamming 窗与 Blackman 窗的主瓣宽度、最高旁瓣电平，
 * 演示非整周期采样引起的频谱泄漏与栅栏效应，并给出峰值频率/幅度估计误差。
 */

export const SPECTRAL_WINDOWS = ["rect", "hann", "hamming", "blackman"] as const;
export type SpectralWindow = (typeof SPECTRAL_WINDOWS)[number];

export const SPECTRAL_NSAMPLES = [64, 128, 256, 512, 1024] as const;
export const SPECTRAL_ZEROPADS = [1, 2, 4, 8] as const;

export interface SpectralWindowSpec {
  /** 相干增益（幅度恢复系数） */
  coherentGain: number;
  /** 主瓣零点宽度（以原始频率分辨率 df 计，单位 bin） */
  mainlobeBins: number;
  /** 理论最高旁瓣电平（dB，相对主瓣峰值） */
  sidelobeDb: number;
}

export const SPECTRAL_WINDOW_SPECS: Record<SpectralWindow, SpectralWindowSpec> = {
  rect: { coherentGain: 1, mainlobeBins: 2, sidelobeDb: -13.3 },
  hann: { coherentGain: 0.5, mainlobeBins: 4, sidelobeDb: -31.5 },
  hamming: { coherentGain: 0.54, mainlobeBins: 4, sidelobeDb: -42.7 },
  blackman: { coherentGain: 0.42, mainlobeBins: 6, sidelobeDb: -58.1 },
};

export interface SpectralInput {
  /** 信号幅度 A */
  amplitude: number;
  /** 信号频率 f（Hz） */
  freqHz: number;
  /** 采样率 fs（Hz） */
  sampleRateHz: number;
  /** 采样点数 N（2 的幂） */
  nSamples: number;
  /** 窗函数 */
  window: SpectralWindow;
  /** 补零倍数（FFT 点数 = N × zeroPad） */
  zeroPad: number;
}

export interface SpectralBin {
  freqHz: number;
  mag: number;
  db: number;
}

export interface SpectralResult {
  input: SpectralInput;
  /** 原始频率分辨率 fs/N（Hz） */
  dfHz: number;
  /** FFT 长度 */
  nfft: number;
  /** 补零后频率分辨率 fs/nfft（Hz） */
  binWidthHz: number;
  coherentGain: number;
  peakBin: number;
  peakFreqHz: number;
  peakMag: number;
  ampErrPct: number;
  freqErrHz: number;
  freqErrBins: number;
  /** 实测 −3 dB 主瓣宽度（Hz） */
  mainlobeMeasuredHz: number;
  /** 理论主瓣零点宽度（Hz，按原始 N 计） */
  mainlobeTheoryHz: number;
  /** 理论最高旁瓣电平（dB） */
  sidelobeTheoryDb: number;
  /** 实测最高旁瓣电平（dB，可能在网格上略低于理论值） */
  sidelobeMeasuredDb: number | null;
  bins: SpectralBin[];
}

function windowValue(win: SpectralWindow, n: number, N: number): number {
  const denom = Math.max(1, N - 1);
  const x = (2 * Math.PI * n) / denom;
  switch (win) {
    case "rect":
      return 1;
    case "hann":
      return 0.5 - 0.5 * Math.cos(x);
    case "hamming":
      return 0.54 - 0.46 * Math.cos(x);
    case "blackman":
      return 0.42 - 0.5 * Math.cos(x) + 0.08 * Math.cos(2 * x);
    default:
      throw new Error("input");
  }
}

/** 原地 radix-2 FFT（长度必须为 2 的幂） */
function fftInPlace(re: number[], im: number[]): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i += 1) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = re[i]!;
      re[i] = re[j]!;
      re[j] = tr;
      const ti = im[i]!;
      im[i] = im[j]!;
      im[j] = ti;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    const half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < half; k += 1) {
        const a = i + k;
        const b = a + half;
        const vr = re[b]! * cr - im[b]! * ci;
        const vi = re[b]! * ci + im[b]! * cr;
        const ur = re[a]!;
        const ui = im[a]!;
        re[a] = ur + vr;
        im[a] = ui + vi;
        re[b] = ur - vr;
        im[b] = ui - vi;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = ncr;
      }
    }
  }
}

export function solveSpectral(input: SpectralInput): SpectralResult {
  const { amplitude, freqHz, sampleRateHz, nSamples, window, zeroPad } = input;
  if ([amplitude, freqHz, sampleRateHz, nSamples, zeroPad].some((v) => !Number.isFinite(v))) {
    throw new Error("input");
  }
  if (!(SPECTRAL_WINDOWS as readonly string[]).includes(window)) throw new Error("input");
  if (!(SPECTRAL_NSAMPLES as readonly number[]).includes(nSamples)) throw new Error("input");
  if (!(SPECTRAL_ZEROPADS as readonly number[]).includes(zeroPad)) throw new Error("input");
  if (amplitude < 0.1 || amplitude > 100) throw new Error("input");
  if (sampleRateHz < 100 || sampleRateHz > 200000) throw new Error("input");
  if (freqHz < 0.01 || freqHz >= sampleRateHz / 2) throw new Error("input");

  const dfHz = sampleRateHz / nSamples;
  const spec = SPECTRAL_WINDOW_SPECS[window];
  const nfft = nSamples * zeroPad;
  const re = new Array<number>(nfft).fill(0);
  const im = new Array<number>(nfft).fill(0);
  for (let n = 0; n < nSamples; n += 1) {
    const x = amplitude * Math.cos((2 * Math.PI * freqHz * n) / sampleRateHz);
    re[n] = x * windowValue(window, n, nSamples);
  }
  fftInPlace(re, im);
  const half = nfft / 2;
  const scale = 2 / (nSamples * spec.coherentGain);
  const bins: SpectralBin[] = [];
  let peakBin = 1;
  let peakMag = -Infinity;
  for (let k = 0; k <= half; k += 1) {
    const magRaw = Math.hypot(re[k]!, im[k]!);
    const mag = k === 0 || k === half ? magRaw / (nSamples * spec.coherentGain) : magRaw * scale;
    bins.push({
      freqHz: (k * sampleRateHz) / nfft,
      mag,
      db: 20 * Math.log10(Math.max(mag, 1e-12)),
    });
    if (k > 0 && k < half && mag > peakMag) {
      peakMag = mag;
      peakBin = k;
    }
  }
  const binWidthHz = sampleRateHz / nfft;
  const peakFreqHz = peakBin * binWidthHz;

  // 实测 −3 dB 主瓣宽度：峰值两侧首次低于 peak/√2 的位置
  const halfLevel = peakMag / Math.SQRT2;
  let left = peakBin;
  let right = peakBin;
  while (left > 0 && bins[left - 1]!.mag >= halfLevel) left -= 1;
  while (right < half && bins[right + 1]!.mag >= halfLevel) right += 1;
  const mainlobeMeasuredHz = Math.max(binWidthHz, (right - left) * binWidthHz);

  // 实测最高旁瓣：排除主瓣（理论主瓣零点宽）后的最大幅度
  const guard = Math.ceil((spec.mainlobeBins / 2) * zeroPad);
  let sidelobePeak = 0;
  for (let k = 1; k < half; k += 1) {
    if (Math.abs(k - peakBin) <= guard) continue;
    sidelobePeak = Math.max(sidelobePeak, bins[k]!.mag);
  }
  const sidelobeMeasuredDb = sidelobePeak > 1e-9 * peakMag ? 20 * Math.log10(sidelobePeak / peakMag) : null;

  return {
    input,
    dfHz,
    nfft,
    binWidthHz,
    coherentGain: spec.coherentGain,
    peakBin,
    peakFreqHz,
    peakMag,
    ampErrPct: ((peakMag - amplitude) / amplitude) * 100,
    freqErrHz: peakFreqHz - freqHz,
    freqErrBins: (peakFreqHz - freqHz) / dfHz,
    mainlobeMeasuredHz,
    mainlobeTheoryHz: spec.mainlobeBins * dfHz,
    sidelobeTheoryDb: spec.sidelobeDb,
    sidelobeMeasuredDb,
    bins,
  };
}
