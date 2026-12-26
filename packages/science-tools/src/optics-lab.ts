/**
 * 双缝干涉与光栅衍射实验室（纯函数）：
 * - 双缝：光强 I(y) ∝ sinc²(π·a·sinθ/λ)·cos²(π·d·sinθ/λ)，其中 sinθ = y/√(L² + y²)；
 * - 光栅：N 条缝的夫琅禾费衍射 I(y) ∝ [sin(Nδ/2)/(N·sin(δ/2))]²·sinc²(π·a·sinθ/λ)，δ = 2π·d·sinθ/λ；
 * - 主极大方向满足 d·sinθ = mλ，屏上位置 y = L·tanθ；第一级角散 dθ/dλ = m/(d·cosθ)，分辨本领 R = mN；
 * - 坐标约定：波长 nm、缝距/缝宽 µm、屏距 m、屏坐标与半宽 mm。
 */

export interface DoubleSlitInput {
  /** 波长（nm，380–780） */
  wavelengthNm: number;
  /** 双缝中心间距 d（µm） */
  slitSpacingUm: number;
  /** 单缝宽度 a（µm） */
  slitWidthUm: number;
  /** 缝到屏的距离 L（m） */
  screenDistanceM: number;
  /** 屏幕半宽（mm） */
  halfWidthMm: number;
}

export interface GratingInput {
  /** 波长（nm，380–780） */
  wavelengthNm: number;
  /** 光栅常数 d（µm） */
  gratingSpacingUm: number;
  /** 透光缝宽 a（µm） */
  slitWidthUm: number;
  /** 缝数 N（2–500） */
  slitCount: number;
  /** 光栅到屏的距离 L（m） */
  screenDistanceM: number;
  /** 屏幕半宽（mm） */
  halfWidthMm: number;
}

export interface PatternPoint {
  yMm: number;
  intensity: number;
}

export interface DoubleSlitResult {
  points: PatternPoint[];
  /** 相邻亮纹间距 Δy = λL/d（mm） */
  fringeSpacingMm: number;
  /** 相邻亮纹角间距 λ/d（rad） */
  angularSpacingRad: number;
  /** 单缝衍射包络零点在屏上的位置（mm，仅列出屏内的前几级） */
  envelopeZerosMm: number[];
}

export interface GratingOrder {
  order: number;
  angleDeg: number;
  yMm: number;
  inside: boolean;
}

export interface GratingResult {
  points: PatternPoint[];
  /** 所有物理上存在的级次（|m| ≤ d/λ），按 m 升序 */
  orders: GratingOrder[];
  /** 落在屏幕范围内的级次 */
  visibleOrders: GratingOrder[];
  maxOrder: number;
  firstOrderAngleDeg: number | null;
  firstOrderYMm: number | null;
  /** 第一级角色散（度/nm） */
  angularDispersionDegPerNm: number | null;
  /** 第一级分辨本领 R = N */
  resolvingPowerFirst: number;
  peakIntensity: number;
}

const MIN_WL = 380;
const MAX_WL = 780;

function validateWavelength(wavelengthNm: number): void {
  if (!Number.isFinite(wavelengthNm) || wavelengthNm < MIN_WL || wavelengthNm > MAX_WL) throw new Error("input");
}

function validateDouble(input: DoubleSlitInput): void {
  validateWavelength(input.wavelengthNm);
  const { slitSpacingUm, slitWidthUm, screenDistanceM, halfWidthMm } = input;
  if ([slitSpacingUm, slitWidthUm, screenDistanceM, halfWidthMm].some((v) => !Number.isFinite(v))) {
    throw new Error("input");
  }
  if (!(slitSpacingUm >= 2 && slitSpacingUm <= 2000)) throw new Error("input");
  if (!(slitWidthUm >= 0.2 && slitWidthUm <= slitSpacingUm)) throw new Error("input");
  if (!(screenDistanceM >= 0.05 && screenDistanceM <= 20)) throw new Error("input");
  if (!(halfWidthMm >= 0.5 && halfWidthMm <= 500)) throw new Error("input");
}

function validateGrating(input: GratingInput): void {
  validateWavelength(input.wavelengthNm);
  if (!Number.isInteger(input.slitCount) || input.slitCount < 2 || input.slitCount > 500) throw new Error("input");
  const { gratingSpacingUm, slitWidthUm, screenDistanceM, halfWidthMm } = input;
  if ([gratingSpacingUm, slitWidthUm, screenDistanceM, halfWidthMm].some((v) => !Number.isFinite(v))) {
    throw new Error("input");
  }
  if (!(gratingSpacingUm >= 2 && gratingSpacingUm <= 200)) throw new Error("input");
  if (!(slitWidthUm >= 0.2 && slitWidthUm <= gratingSpacingUm)) throw new Error("input");
  if (!(screenDistanceM >= 0.1 && screenDistanceM <= 10)) throw new Error("input");
  if (!(halfWidthMm >= 1 && halfWidthMm <= 5000)) throw new Error("input");
}

function sinc(x: number): number {
  if (Math.abs(x) < 1e-9) return 1;
  return Math.sin(x) / x;
}

/** 双缝屏坐标 y（mm）处的归一化光强（中心为 1）。 */
export function doubleSlitIntensity(input: DoubleSlitInput, yMm: number): number {
  validateDouble(input);
  if (!Number.isFinite(yMm)) throw new Error("input");
  const lambda = input.wavelengthNm * 1e-9;
  const d = input.slitSpacingUm * 1e-6;
  const a = input.slitWidthUm * 1e-6;
  const L = input.screenDistanceM;
  const y = yMm * 1e-3;
  const sinTheta = y / Math.hypot(L, y);
  const alpha = (Math.PI * a * sinTheta) / lambda;
  const beta = (Math.PI * d * sinTheta) / lambda;
  const s = sinc(alpha);
  return s * s * Math.cos(beta) * Math.cos(beta);
}

/** 双缝干涉条纹扫描。 */
export function sweepDoubleSlit(input: DoubleSlitInput, samples = 401): DoubleSlitResult {
  validateDouble(input);
  if (!Number.isInteger(samples) || samples < 101 || samples > 4001) throw new Error("input");
  const lambda = input.wavelengthNm * 1e-9;
  const d = input.slitSpacingUm * 1e-6;
  const a = input.slitWidthUm * 1e-6;
  const L = input.screenDistanceM;
  const points: PatternPoint[] = [];
  for (let i = 0; i < samples; i += 1) {
    const yMm = -input.halfWidthMm + (2 * input.halfWidthMm * i) / (samples - 1);
    points.push({ yMm, intensity: doubleSlitIntensity(input, yMm) });
  }
  const envelopeZerosMm: number[] = [];
  const sinMax = input.halfWidthMm / 1000 / Math.hypot(L, input.halfWidthMm / 1000);
  for (let m = 1; m <= 12; m += 1) {
    const sinTheta = (m * lambda) / a;
    if (sinTheta > 1 || sinTheta > sinMax * 1.000001) break;
    const y = L * Math.tan(Math.asin(sinTheta)) * 1000;
    if (y <= input.halfWidthMm) envelopeZerosMm.push(y);
  }
  return {
    points,
    fringeSpacingMm: (lambda * L * 1000) / d,
    angularSpacingRad: lambda / d,
    envelopeZerosMm,
  };
}

/** 光栅屏坐标 y（mm）处的归一化光强（主极大为 1）。 */
export function gratingIntensity(input: GratingInput, yMm: number): number {
  validateGrating(input);
  if (!Number.isFinite(yMm)) throw new Error("input");
  const lambda = input.wavelengthNm * 1e-9;
  const d = input.gratingSpacingUm * 1e-6;
  const a = input.slitWidthUm * 1e-6;
  const L = input.screenDistanceM;
  const y = yMm * 1e-3;
  const sinTheta = y / Math.hypot(L, y);
  const delta = (2 * Math.PI * d * sinTheta) / lambda;
  const alpha = (Math.PI * a * sinTheta) / lambda;
  const half = delta / 2;
  const denom = Math.sin(half);
  let grating: number;
  if (Math.abs(denom) < 1e-10) {
    grating = 1;
  } else {
    const ratio = Math.sin((input.slitCount * delta) / 2) / (input.slitCount * denom);
    grating = ratio * ratio;
  }
  const env = sinc(alpha);
  return grating * env * env;
}

/** 光栅主极大级次表（含 0 级）。 */
export function gratingOrders(input: GratingInput): GratingOrder[] {
  validateGrating(input);
  const lambda = input.wavelengthNm * 1e-9;
  const d = input.gratingSpacingUm * 1e-6;
  const L = input.screenDistanceM;
  const maxOrder = Math.floor(d / lambda + 1e-12);
  const list: GratingOrder[] = [];
  for (let m = -maxOrder; m <= maxOrder; m += 1) {
    const sinTheta = Math.min(1, Math.max(-1, (m * lambda) / d));
    const angle = Math.asin(sinTheta);
    const yMm = L * Math.tan(angle) * 1000;
    list.push({
      order: m,
      angleDeg: (angle * 180) / Math.PI,
      yMm,
      inside: Math.abs(yMm) <= input.halfWidthMm + 1e-9,
    });
  }
  return list;
}

/** 光栅衍射图样扫描（在均匀采样基础上补充各级主极大位置，避免窄峰漏采）。 */
export function sweepGrating(input: GratingInput, samples = 1201): GratingResult {
  validateGrating(input);
  if (!Number.isInteger(samples) || samples < 201 || samples > 6001) throw new Error("input");
  const lambda = input.wavelengthNm * 1e-9;
  const d = input.gratingSpacingUm * 1e-6;
  const L = input.screenDistanceM;
  const orders = gratingOrders(input);
  const visibleOrders = orders.filter((o) => o.inside);
  const maxOrder = Math.floor(d / lambda + 1e-12);

  const map = new Map<string, PatternPoint>();
  const addPoint = (yMm: number): void => {
    if (yMm < -input.halfWidthMm - 1e-9 || yMm > input.halfWidthMm + 1e-9) return;
    const key = yMm.toFixed(4);
    if (!map.has(key)) map.set(key, { yMm, intensity: gratingIntensity(input, yMm) });
  };
  for (let i = 0; i < samples; i += 1) {
    addPoint(-input.halfWidthMm + (2 * input.halfWidthMm * i) / (samples - 1));
  }
  for (const order of visibleOrders) addPoint(order.yMm);
  const points = [...map.values()].sort((p, q) => p.yMm - q.yMm);
  let peakIntensity = 0;
  for (const p of points) peakIntensity = Math.max(peakIntensity, p.intensity);

  let firstOrderAngleDeg: number | null = null;
  let firstOrderYMm: number | null = null;
  let angularDispersionDegPerNm: number | null = null;
  if (maxOrder >= 1) {
    const sinTheta = lambda / d;
    const theta = Math.asin(sinTheta);
    firstOrderAngleDeg = (theta * 180) / Math.PI;
    firstOrderYMm = L * Math.tan(theta) * 1000;
    angularDispersionDegPerNm = ((1 / (d * Math.cos(theta))) * 1e-9 * 180) / Math.PI;
  }

  return {
    points,
    orders,
    visibleOrders,
    maxOrder,
    firstOrderAngleDeg,
    firstOrderYMm,
    angularDispersionDegPerNm,
    resolvingPowerFirst: input.slitCount,
    peakIntensity,
  };
}

/** 近似可见光谱波长 → RGB（0–1），用于绘制屏幕条纹色带。 */
export function wavelengthToRgb(wavelengthNm: number): { r: number; g: number; b: number } {
  const wl = Math.min(MAX_WL, Math.max(MIN_WL, Number.isFinite(wavelengthNm) ? wavelengthNm : 550));
  let r = 0;
  let g = 0;
  let b = 0;
  if (wl < 440) {
    r = (440 - wl) / (440 - 380);
    b = 1;
  } else if (wl < 490) {
    g = (wl - 440) / (490 - 440);
    b = 1;
  } else if (wl < 510) {
    g = 1;
    b = (510 - wl) / (510 - 490);
  } else if (wl < 580) {
    r = (wl - 510) / (580 - 510);
    g = 1;
  } else if (wl < 645) {
    r = 1;
    g = (645 - wl) / (645 - 580);
  } else {
    r = 1;
  }
  const clamp = (v: number): number => Math.min(1, Math.max(0, v));
  return { r: clamp(r), g: clamp(g), b: clamp(b) };
}

export { MIN_WL as OPTICS_MIN_WAVELENGTH_NM, MAX_WL as OPTICS_MAX_WAVELENGTH_NM };
