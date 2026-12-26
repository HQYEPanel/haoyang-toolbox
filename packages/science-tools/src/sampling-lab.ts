/**
 * 采样定理、量化与混叠实验室（纯函数）：
 * - 模拟信号 x(t) = A·sin(2π f0 t)，以采样率 fs 等间隔采样 N 点（t_n = n/fs）；
 * - 奈奎斯特频率 fs/2；当 f0 > fs/2 时发生混叠，折叠频率 f_alias = |f0 − round(f0/fs)·fs| ∈ [0, fs/2]，
 *   带符号折叠频率 r = f0 − round(f0/fs)·fs，采样序列与 A·sin(2π r t) 的采样完全一致；
 * - 均匀中升量化器：位数 b，电平数 L = 2^b，步长 Δ = 2A/L，码字 k = clamp(round((x+A)/Δ − 0.5), 0, L−1)，
 *   量化值 x_q = −A + (k + 0.5)·Δ，最大量化误差为 Δ/2；
 * - 理想正弦满幅量化信噪比近似 SNR ≈ 6.02·b + 1.76 dB；
 * - 频谱：加 Hann 窗的 DFT，输出 0 到 fs/2 的归一化幅度谱（峰值归一化为 1），用于观察混叠峰位置。
 */

export interface SamplingInput {
  /** 模拟信号频率 f0（Hz，0.1–50000） */
  signalFreqHz: number;
  /** 采样率 fs（Hz，1–200000） */
  sampleRateHz: number;
  /** 量化位数 b（2–16 的整数） */
  bits: number;
  /** 信号幅值 A（0.01–100） */
  amplitude: number;
  /** 采样点数 N（16–128 的偶数，缺省 64） */
  sampleCount?: number;
}

export interface SampledPoint {
  n: number;
  /** 采样时刻（s） */
  time: number;
  /** 模拟采样值 */
  analog: number;
  /** 量化值 */
  quantized: number;
  /** 量化误差 = 量化值 − 模拟值 */
  error: number;
}

export interface SpectrumPoint {
  freqHz: number;
  /** 归一化幅度（峰值 = 1） */
  magnitude: number;
}

export interface SamplingResult {
  input: Required<SamplingInput>;
  nyquistHz: number;
  aliased: boolean;
  /** 折叠后的混叠频率（Hz） */
  aliasFreqHz: number;
  /** 带符号折叠频率 r = f0 − round(f0/fs)·fs（Hz） */
  signedAliasFreqHz: number;
  /** 理想重构波形 A·sin(2π r t) 的参数 */
  reconstructedFreqHz: number;
  samples: SampledPoint[];
  spectrum: SpectrumPoint[];
  peakSpectrumFreqHz: number;
  rmsSignal: number;
  rmsError: number;
  /** 实测量化信噪比（dB） */
  snrDb: number;
  /** 理论信噪比 6.02b + 1.76（dB） */
  theoreticalSnrDb: number;
  quantizationStep: number;
}

function validate(input: Required<SamplingInput>): void {
  const { signalFreqHz, sampleRateHz, bits, amplitude, sampleCount } = input;
  if ([signalFreqHz, sampleRateHz, amplitude].some((v) => !Number.isFinite(v))) throw new Error("input");
  if (!(signalFreqHz >= 0.1 && signalFreqHz <= 50000)) throw new Error("input");
  if (!(sampleRateHz >= 1 && sampleRateHz <= 200000)) throw new Error("input");
  if (!Number.isInteger(bits) || bits < 2 || bits > 16) throw new Error("input");
  if (!(amplitude >= 0.01 && amplitude <= 100)) throw new Error("input");
  if (!Number.isInteger(sampleCount) || sampleCount < 16 || sampleCount > 128 || sampleCount % 2 !== 0) {
    throw new Error("input");
  }
}

/** 折叠后的混叠频率 |f0 − round(f0/fs)·fs|。 */
export function aliasFrequency(signalFreqHz: number, sampleRateHz: number): number {
  if (!Number.isFinite(signalFreqHz) || !Number.isFinite(sampleRateHz) || signalFreqHz < 0 || sampleRateHz <= 0) {
    throw new Error("input");
  }
  return Math.abs(signalFreqHz - Math.round(signalFreqHz / sampleRateHz) * sampleRateHz);
}

/** 量化步长 Δ = 2A / 2^b。 */
export function quantizationStep(amplitude: number, bits: number): number {
  if (!Number.isFinite(amplitude) || amplitude <= 0 || !Number.isInteger(bits) || bits < 2 || bits > 16) {
    throw new Error("input");
  }
  return (2 * amplitude) / Math.pow(2, bits);
}

/** 均匀中升量化：返回量化后的值，误差不超过 Δ/2。 */
export function quantizeSample(value: number, amplitude: number, bits: number): number {
  if (!Number.isFinite(value)) throw new Error("input");
  const step = quantizationStep(amplitude, bits);
  const levels = Math.pow(2, bits);
  const clamped = Math.min(amplitude, Math.max(-amplitude, value));
  const code = Math.min(levels - 1, Math.max(0, Math.round((clamped + amplitude) / step - 0.5)));
  return -amplitude + (code + 0.5) * step;
}

/** 理论量化信噪比（dB）：6.02·b + 1.76。 */
export function theoreticalSnrDb(bits: number): number {
  if (!Number.isInteger(bits) || bits < 1 || bits > 32) throw new Error("input");
  return 6.02 * bits + 1.76;
}

/** 采样、量化并计算频谱与信噪比。 */
export function sampleSignal(input: SamplingInput): SamplingResult {
  const complete: Required<SamplingInput> = { ...input, sampleCount: input.sampleCount ?? 64 };
  validate(complete);
  const { signalFreqHz, sampleRateHz, bits, amplitude, sampleCount } = complete;
  const nyquistHz = sampleRateHz / 2;
  const signedAliasFreqHz = signalFreqHz - Math.round(signalFreqHz / sampleRateHz) * sampleRateHz;
  const aliasFreqHz = Math.abs(signedAliasFreqHz);
  const aliased = signalFreqHz > nyquistHz + 1e-9;

  const samples: SampledPoint[] = [];
  let sumSignalSq = 0;
  let sumErrorSq = 0;
  for (let n = 0; n < sampleCount; n += 1) {
    const time = n / sampleRateHz;
    const analog = amplitude * Math.sin(2 * Math.PI * signalFreqHz * time);
    const quantized = quantizeSample(analog, amplitude, bits);
    const error = quantized - analog;
    samples.push({ n, time, analog, quantized, error });
    sumSignalSq += analog * analog;
    sumErrorSq += error * error;
  }
  const rmsSignal = Math.sqrt(sumSignalSq / sampleCount);
  const rmsError = Math.sqrt(sumErrorSq / sampleCount);
  const snrDb = rmsError > 0 ? 20 * Math.log10(rmsSignal / rmsError) : Number.POSITIVE_INFINITY;

  // Hann 窗 DFT（仅取 0..N/2）
  const half = sampleCount / 2;
  const rawMag: number[] = [];
  for (let k = 0; k <= half; k += 1) {
    let re = 0;
    let im = 0;
    for (let n = 0; n < sampleCount; n += 1) {
      const window = 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / (sampleCount - 1));
      const x = samples[n]!.analog * window;
      const angle = (2 * Math.PI * k * n) / sampleCount;
      re += x * Math.cos(angle);
      im -= x * Math.sin(angle);
    }
    rawMag.push(Math.hypot(re, im));
  }
  const maxMag = Math.max(1e-12, ...rawMag);
  const spectrum: SpectrumPoint[] = rawMag.map((mag, k) => ({
    freqHz: (k * sampleRateHz) / sampleCount,
    magnitude: mag / maxMag,
  }));
  let peakIndex = 0;
  for (let k = 1; k < spectrum.length; k += 1) {
    if (spectrum[k]!.magnitude > spectrum[peakIndex]!.magnitude) peakIndex = k;
  }

  return {
    input: complete,
    nyquistHz,
    aliased,
    aliasFreqHz,
    signedAliasFreqHz,
    reconstructedFreqHz: signedAliasFreqHz,
    samples,
    spectrum,
    peakSpectrumFreqHz: spectrum[peakIndex]!.freqHz,
    rmsSignal,
    rmsError,
    snrDb,
    theoreticalSnrDb: theoreticalSnrDb(bits),
    quantizationStep: quantizationStep(amplitude, bits),
  };
}
