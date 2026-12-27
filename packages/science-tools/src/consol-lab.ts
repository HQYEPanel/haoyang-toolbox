/**
 * 太沙基一维固结实验室：饱和黏土层单面/双面排水，正常固结压缩沉降。
 * 时间因数 Tv = cv·t/Hd²，平均固结度 U(Tv) 由 Terzaghi 级数求解，
 * 输出最终沉降、当前沉降、达目标固结度所需时间、U–Tv 曲线、沉降–时间曲线
 * 以及不同时刻沿深度的超孔隙水压力等时线。
 */

export const DRAINAGE_MODES = ["single", "double"] as const;
export type DrainageMode = (typeof DRAINAGE_MODES)[number];

export interface ConsolidationInput {
  /** 压缩土层厚度 H（m） */
  layerThicknessM: number;
  /** 排水条件：single 单面排水、double 双面排水 */
  drainage: DrainageMode;
  /** 固结系数 cv（m²/年） */
  cvM2Yr: number;
  /** 当前时间 t（年） */
  timeYr: number;
  /** 初始有效应力 σ0（kPa） */
  sigma0Kpa: number;
  /** 附加应力增量 Δσ（kPa） */
  dSigmaKpa: number;
  /** 初始孔隙比 e0 */
  e0: number;
  /** 压缩指数 Cc */
  cc: number;
  /** 目标固结度（%） */
  targetUPct: number;
}

export interface ConsolidationCurvePoint {
  timeYr: number;
  tv: number;
  avgU: number;
  settlementMm: number;
}

export interface ConsolidationIsochrone {
  timeYr: number;
  tv: number;
  avgU: number;
  depthRatio: number[];
  excessRatio: number[];
}

export interface ConsolidationResult {
  input: ConsolidationInput;
  /** 最大排水距离 Hd（m） */
  hdM: number;
  tv: number;
  /** 当前平均固结度（0–1） */
  avgU: number;
  finalSettlementMm: number;
  settlementMm: number;
  targetTv: number;
  timeForTargetYr: number;
  time90Yr: number;
  uTvCurve: { tv: number; u: number }[];
  settlementCurve: ConsolidationCurvePoint[];
  isochrones: ConsolidationIsochrone[];
}

/** 双面排水条件（Hd = H/2）下平均固结度 U(Tv)。 */
export function consolidationAverage(tv: number): number {
  if (!Number.isFinite(tv) || tv < 0) throw new Error("input");
  if (tv === 0) return 0;
  if (tv < 1e-5) return Math.min(1, (2 * Math.sqrt(tv)) / Math.sqrt(Math.PI));
  let sum = 0;
  for (let m = 0; m < 60; m += 1) {
    const M = ((2 * m + 1) * Math.PI) / 2;
    const term = (2 / (M * M)) * Math.exp(-M * M * tv);
    sum += term;
    if (term < 1e-16 * sum && m > 2) break;
  }
  return Math.max(0, Math.min(1, 1 - sum));
}

/** 深度比 zRatio = z/Hd（0 为排水面，1 为不透水面或对称中心）处超孔压比 u/u0。 */
export function consolidationPoreRatio(zRatio: number, tv: number): number {
  if (!Number.isFinite(zRatio) || zRatio < 0 || zRatio > 1 || tv < 0) throw new Error("input");
  if (tv === 0) return zRatio === 0 ? 0 : 1;
  let sum = 0;
  for (let m = 0; m < 60; m += 1) {
    const M = ((2 * m + 1) * Math.PI) / 2;
    const term = (4 / ((2 * m + 1) * Math.PI)) * Math.sin(((2 * m + 1) * Math.PI * zRatio) / 2) * Math.exp(-M * M * tv);
    sum += term;
    if (Math.abs(term) < 1e-15 && m > 3) break;
  }
  return Math.max(0, Math.min(1, sum));
}

function tvForAverage(target: number): number {
  if (!(target > 0) || target >= 1) throw new Error("input");
  let lo = 0;
  let hi = 20;
  for (let i = 0; i < 100; i += 1) {
    const mid = (lo + hi) / 2;
    if (consolidationAverage(mid) < target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

function validateConsolidation(input: ConsolidationInput): void {
  if (!(DRAINAGE_MODES as readonly string[]).includes(input.drainage)) throw new Error("input");
  const nums = [
    input.layerThicknessM,
    input.cvM2Yr,
    input.timeYr,
    input.sigma0Kpa,
    input.dSigmaKpa,
    input.e0,
    input.cc,
    input.targetUPct,
  ];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (input.layerThicknessM < 0.5 || input.layerThicknessM > 60) throw new Error("input");
  if (input.cvM2Yr < 0.01 || input.cvM2Yr > 200) throw new Error("input");
  if (input.timeYr < 0.001 || input.timeYr > 200) throw new Error("input");
  if (input.sigma0Kpa < 1 || input.sigma0Kpa > 2000) throw new Error("input");
  if (input.dSigmaKpa < 0.1 || input.dSigmaKpa > 2000) throw new Error("input");
  if (input.e0 < 0.1 || input.e0 > 5) throw new Error("input");
  if (input.cc < 0.005 || input.cc > 2) throw new Error("input");
  if (input.targetUPct < 5 || input.targetUPct > 99) throw new Error("input");
}

/** 求解一维固结与沉降。 */
export function solveConsolidation(input: ConsolidationInput): ConsolidationResult {
  validateConsolidation(input);
  const hdM = input.drainage === "double" ? input.layerThicknessM / 2 : input.layerThicknessM;
  const tv = (input.cvM2Yr * input.timeYr) / (hdM * hdM);
  const avgU = consolidationAverage(tv);
  const finalSettlementMm =
    (input.layerThicknessM *
      1000 *
      input.cc *
      Math.log10((input.sigma0Kpa + input.dSigmaKpa) / input.sigma0Kpa)) /
    (1 + input.e0);
  const settlementMm = avgU * finalSettlementMm;
  const targetTv = tvForAverage(input.targetUPct / 100);
  const timeForTargetYr = (targetTv * hdM * hdM) / input.cvM2Yr;
  const time90Yr = (tvForAverage(0.9) * hdM * hdM) / input.cvM2Yr;

  const tvMax = Math.max(1.5, targetTv * 1.25);
  const uTvCurve: { tv: number; u: number }[] = [];
  for (let i = 0; i <= 80; i += 1) {
    const x = (tvMax * i) / 80;
    uTvCurve.push({ tv: x, u: consolidationAverage(x) });
  }

  const tMax = Math.max(input.timeYr * 4, timeForTargetYr * 1.1, time90Yr * 1.05);
  const settlementCurve: ConsolidationCurvePoint[] = [];
  for (let i = 0; i <= 80; i += 1) {
    const t = (tMax * i) / 80;
    const tvk = (input.cvM2Yr * t) / (hdM * hdM);
    const uk = consolidationAverage(tvk);
    settlementCurve.push({ timeYr: t, tv: tvk, avgU: uk, settlementMm: uk * finalSettlementMm });
  }

  const isochrones: ConsolidationIsochrone[] = [];
  const depthRatio: number[] = [];
  for (let i = 0; i <= 20; i += 1) depthRatio.push(i / 20);
  for (const rel of [0.25, 1, 4]) {
    const tk = input.timeYr * rel;
    const tvk = (input.cvM2Yr * tk) / (hdM * hdM);
    const bulk = consolidationAverage(tvk);
    isochrones.push({
      timeYr: tk,
      tv: tvk,
      avgU: bulk,
      depthRatio,
      excessRatio: depthRatio.map((z) => consolidationPoreRatio(z, tvk)),
    });
  }

  return {
    input,
    hdM,
    tv,
    avgU,
    finalSettlementMm,
    settlementMm,
    targetTv,
    timeForTargetYr,
    time90Yr,
    uTvCurve,
    settlementCurve,
    isochrones,
  };
}
