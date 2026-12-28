/**
 * 地基承载力与基础尺寸实验室（Terzaghi 公式 + Vesic 系数）。
 * 条形基础：qu = c·Nc + q·Nq + 0.5·γ·B·Nγ；
 * 矩形基础：qu = c·Nc·(1+0.3·B/L) + q·Nq + 0.5·γ·B·Nγ·(1−0.2·B/L)。
 * 同时计算承载力系数随内摩擦角变化曲线与基底压力验算。
 */

export const FOOTING_TYPES = ["strip", "rect"] as const;
export type FootingType = (typeof FOOTING_TYPES)[number];

export interface BearingInput {
  footingType: FootingType;
  /** 基础宽度 B（m） */
  widthM: number;
  /** 基础长度 L（m），仅矩形基础使用 */
  lengthM: number;
  /** 埋深 Df（m） */
  depthM: number;
  /** 土重度 γ（kN/m³） */
  gammaKnM3: number;
  /** 黏聚力 c（kPa） */
  cohesionKpa: number;
  /** 内摩擦角 φ（deg） */
  frictionDeg: number;
  /** 竖向荷载 F（kN；条形基础为每延米荷载 kN/m） */
  loadKn: number;
  /** 安全系数 */
  factorOfSafety: number;
}

export interface BearingCurvePoint {
  phiDeg: number;
  nc: number;
  nq: number;
  ngamma: number;
}

export interface BearingResult {
  input: BearingInput;
  nc: number;
  nq: number;
  ngamma: number;
  shapeCohesion: number;
  shapeGamma: number;
  overburdenKpa: number;
  termCohesionKpa: number;
  termSurchargeKpa: number;
  termWeightKpa: number;
  qUltimateKpa: number;
  qAllowableKpa: number;
  selfWeightKpa: number;
  basePressureKpa: number;
  util: number;
  passes: boolean;
  curve: BearingCurvePoint[];
}

export function bearingFactors(phiDeg: number): { nc: number; nq: number; ngamma: number } {
  if (phiDeg < 0.05) return { nc: 5.14, nq: 1, ngamma: 0 };
  const phi = (phiDeg * Math.PI) / 180;
  const tan = Math.tan(phi);
  const t = Math.tan(Math.PI / 4 + phi / 2);
  const nq = Math.exp(Math.PI * tan) * t * t;
  const nc = (nq - 1) / tan;
  const ngamma = 2 * (nq + 1) * tan;
  return { nc, nq, ngamma };
}

export function solveBearing(input: BearingInput): BearingResult {
  const { footingType, widthM, lengthM, depthM, gammaKnM3, cohesionKpa, frictionDeg, loadKn, factorOfSafety } = input;
  if (!(FOOTING_TYPES as readonly string[]).includes(footingType)) throw new Error("input");
  const nums = [widthM, lengthM, depthM, gammaKnM3, cohesionKpa, frictionDeg, loadKn, factorOfSafety];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (widthM < 0.5 || widthM > 30) throw new Error("input");
  if (lengthM < 0.5 || lengthM > 60) throw new Error("input");
  if (depthM < 0 || depthM > 12) throw new Error("input");
  if (gammaKnM3 < 10 || gammaKnM3 > 26) throw new Error("input");
  if (cohesionKpa < 0 || cohesionKpa > 120) throw new Error("input");
  if (frictionDeg < 0 || frictionDeg > 45) throw new Error("input");
  if (loadKn < 10 || loadKn > 300000) throw new Error("input");
  if (factorOfSafety < 1.5 || factorOfSafety > 6) throw new Error("input");

  const { nc, nq, ngamma } = bearingFactors(frictionDeg);
  const isStrip = footingType === "strip";
  // 矩形基础以短边为 B、长边为 L，使 B/L ≤ 1（避免宽度大于长度时 (1−0.2B/L) 变负）
  const B = isStrip ? widthM : Math.min(widthM, lengthM);
  const L = isStrip ? lengthM : Math.max(widthM, lengthM);
  const shapeCohesion = isStrip ? 1 : 1 + (0.3 * B) / L;
  const shapeGamma = isStrip ? 0.5 : 0.5 * (1 - (0.2 * B) / L);
  const q = gammaKnM3 * depthM;
  const termCohesion = cohesionKpa * nc * shapeCohesion;
  const termSurcharge = q * nq;
  const termWeight = shapeGamma * gammaKnM3 * B * ngamma;
  const qu = termCohesion + termSurcharge + termWeight;
  const qa = qu / factorOfSafety;
  const selfWeight = gammaKnM3 * depthM;
  const base = isStrip ? loadKn / widthM + selfWeight : loadKn / (widthM * lengthM) + selfWeight;
  const util = base / qa;

  const curve: BearingCurvePoint[] = [];
  for (let phi = 0; phi <= 45; phi += 1) {
    const f = bearingFactors(phi);
    curve.push({ phiDeg: phi, nc: f.nc, nq: f.nq, ngamma: f.ngamma });
  }

  return {
    input,
    nc,
    nq,
    ngamma,
    shapeCohesion,
    shapeGamma,
    overburdenKpa: q,
    termCohesionKpa: termCohesion,
    termSurchargeKpa: termSurcharge,
    termWeightKpa: termWeight,
    qUltimateKpa: qu,
    qAllowableKpa: qa,
    selfWeightKpa: selfWeight,
    basePressureKpa: base,
    util,
    passes: util <= 1,
    curve,
  };
}
