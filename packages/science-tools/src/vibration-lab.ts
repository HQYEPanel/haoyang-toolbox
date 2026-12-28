/**
 * 单自由度有阻尼受迫振动教学工具（纯函数）：
 * - 模型：m·ẍ + c·ẋ + k·x = F0·sin(ωt)，ω_n = 2π·fn，ζ = c / (2√(mk))，r = ω / ω_n；
 * - 稳态幅值放大系数 M = 1 / √((1 − r²)² + (2ζr)²)，相位滞后 φ = atan2(2ζr, 1 − r²)；
 * - 位移传递率 TR = √((1 + (2ζr)²) / ((1 − r²)² + (2ζr)²))；
 * - 共振峰（ζ < 1/√2）：r_peak = √(1 − 2ζ²)，M_max = 1 / (2ζ√(1 − ζ²))；
 * - 有阻尼固有频率 f_d = fn·√(1 − ζ²)（ζ < 1），品质因数 Q = 1 / (2ζ)。
 */

export interface ForcedInput {
  /** 固有频率 fn（Hz） */
  fn: number;
  /** 阻尼比 ζ */
  zeta: number;
  /** 频率比 r = f / fn */
  ratio: number;
  /** 质量 m（kg），用于计算静位移与稳态幅值 */
  mass: number;
  /** 激振力幅值 F0（N） */
  force: number;
}

export interface ForcedResult {
  /** 幅值放大系数 M */
  magnification: number;
  /** 相位滞后（度，0–180） */
  phaseDeg: number;
  /** 位移传递率 TR */
  transmissibility: number;
  /** 固有圆频率 ω_n（rad/s） */
  omegaN: number;
  /** 激励圆频率 ω（rad/s） */
  omega: number;
  /** 静位移 F0 / k（m） */
  staticDeflection: number;
  /** 稳态幅值 X = (F0/k)·M（m） */
  amplitude: number;
  /** 阻尼系数 c = 2ζ√(mk)（N·s/m） */
  damping: number;
}

export interface ResonantPeak {
  /** 峰值频率比 r_peak = √(1 − 2ζ²) */
  ratio: number;
  magnification: number;
}

export interface ResponsePoint {
  ratio: number;
  magnification: number;
  phaseDeg: number;
  transmissibility: number;
}

export interface TimePoint {
  t: number;
  /** 稳态位移（m） */
  x: number;
}

export interface TimeSeriesResult {
  omega: number;
  amplitude: number;
  phaseRad: number;
  /** 稳态周期 T = 1/f（s） */
  period: number;
  points: TimePoint[];
}

/** 单个频率比下的稳态响应；参数非法抛 "input"。 */
export function forcedResponse(input: ForcedInput): ForcedResult {
  const { fn, zeta, ratio, mass, force } = input;
  const values = [fn, zeta, ratio, mass, force];
  if (values.some((value) => !Number.isFinite(value))) throw new Error("input");
  if (!(fn > 0 && fn <= 500)) throw new Error("input");
  if (!(zeta > 0 && zeta <= 2)) throw new Error("input");
  if (!(ratio >= 0 && ratio <= 5)) throw new Error("input");
  if (!(mass > 0 && mass <= 1e6)) throw new Error("input");
  if (!(force > 0 && force <= 1e9)) throw new Error("input");
  const omegaN = 2 * Math.PI * fn;
  const stiffness = mass * omegaN * omegaN;
  const real = 1 - ratio * ratio;
  const imag = 2 * zeta * ratio;
  const denom = Math.hypot(real, imag);
  const magnification = 1 / denom;
  const phaseDeg = (Math.atan2(imag, real) * 180) / Math.PI;
  const transmissibility = Math.sqrt((1 + imag * imag) / (real * real + imag * imag));
  const staticDeflection = force / stiffness;
  const amplitude = staticDeflection * magnification;
  const damping = 2 * zeta * Math.sqrt(mass * stiffness);
  return {
    magnification,
    phaseDeg,
    transmissibility,
    omegaN,
    omega: ratio * omegaN,
    staticDeflection,
    amplitude,
    damping,
  };
}

/** 共振峰位置与峰值；ζ ≥ 1/√2 时无峰，返回 null。 */
export function resonantPeak(zeta: number): ResonantPeak | null {
  if (!Number.isFinite(zeta) || zeta <= 0 || zeta > 2) throw new Error("input");
  if (zeta >= Math.SQRT1_2) return null;
  return {
    ratio: Math.sqrt(1 - 2 * zeta * zeta),
    magnification: 1 / (2 * zeta * Math.sqrt(1 - zeta * zeta)),
  };
}

/** 有阻尼固有频率 f_d = fn·√(1 − ζ²)；ζ ≥ 1 返回 null（过阻尼/临界阻尼不振）。 */
export function dampedNaturalFrequency(fn: number, zeta: number): number | null {
  if (!Number.isFinite(fn) || fn <= 0 || !Number.isFinite(zeta) || zeta <= 0) throw new Error("input");
  if (zeta >= 1) return null;
  return fn * Math.sqrt(1 - zeta * zeta);
}

/** 品质因数 Q = 1 / (2ζ) 与半功率带宽 Δf = 2ζ·fn（Hz）。 */
export function qualityFactor(fn: number, zeta: number): { q: number; bandwidthHz: number } {
  if (!Number.isFinite(fn) || fn <= 0 || !Number.isFinite(zeta) || zeta <= 0) throw new Error("input");
  return { q: 1 / (2 * zeta), bandwidthHz: 2 * zeta * fn };
}

/** 幅频/相频曲线采样（r ∈ [0, 3]，count 个点）。 */
export function sweepResponse(fn: number, zeta: number, mass: number, force: number, count = 181, maxRatio = 3): ResponsePoint[] {
  const total = Math.max(2, Math.min(721, Math.floor(count)));
  if (!(maxRatio > 0)) throw new Error("input");
  const points: ResponsePoint[] = [];
  for (let i = 0; i < total; i += 1) {
    const ratio = (maxRatio * i) / (total - 1);
    const result = forcedResponse({ fn, zeta, ratio, mass, force });
    points.push({ ratio, magnification: result.magnification, phaseDeg: result.phaseDeg, transmissibility: result.transmissibility });
  }
  return points;
}

/**
 * 稳态位移时程 x(t) = X·sin(ωt − φ)，覆盖 cycles 个激励周期（默认 3），每周期 40 点；
 * r = 0 的静载工况下位移恒为静位移 F0/k，时间轴按对象固有周期铺开（避免 ω = 0 时出现 NaN）。
 */
export function steadyStateSeries(input: ForcedInput, cycles = 3, pointsPerCycle = 40): TimeSeriesResult {
  const result = forcedResponse(input);
  const perCycle = Math.max(8, Math.min(200, Math.floor(pointsPerCycle)));
  const totalCycles = Math.max(1, Math.min(20, Math.floor(cycles)));
  const count = totalCycles * perCycle;
  if (result.omega === 0) {
    const period = 1 / input.fn;
    const points: TimePoint[] = [];
    for (let i = 0; i <= count; i += 1) {
      points.push({ t: (period * totalCycles * i) / count, x: result.amplitude });
    }
    return { omega: 0, amplitude: result.amplitude, phaseRad: 0, period, points };
  }
  const period = 1 / (result.omega / (2 * Math.PI));
  const phaseRad = (result.phaseDeg * Math.PI) / 180;
  const points: TimePoint[] = [];
  for (let i = 0; i <= count; i += 1) {
    const t = (period * totalCycles * i) / count;
    points.push({ t, x: result.amplitude * Math.sin(result.omega * t - phaseRad) });
  }
  return { omega: result.omega, amplitude: result.amplitude, phaseRad, period, points };
}
