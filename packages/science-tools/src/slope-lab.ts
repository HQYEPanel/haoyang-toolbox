/**
 * 挡土墙土压力与边坡稳定实验室：
 * 1) 重力式挡土墙：Rankine 主动/被动土压力（含黏聚力张裂隙区），抗倾覆、抗滑移、
 *    基底偏心距与最大/最小基底压力校核；
 * 2) 无限边坡：干坡与沿坡面渗流两种工况的安全系数及安全系数随深度变化。
 */

export const SLOPE_MODES = ["retaining", "infinite"] as const;
export type SlopeMode = (typeof SLOPE_MODES)[number];

export interface RetainingInput {
  /** 墙高 H（m） */
  wallHeightM: number;
  /** 墙后填土重度 γ（kN/m³） */
  unitWeightKnM3: number;
  /** 有效内摩擦角 φ（°） */
  frictionDeg: number;
  /** 有效黏聚力 c（kPa，砂土取 0） */
  cohesionKpa: number;
  /** 墙后均布超载 q（kPa） */
  surchargeKpa: number;
  /** 墙底宽度 B（m） */
  baseWidthM: number;
  /** 基底摩擦系数 μ */
  baseFriction: number;
  /** 圬工重度 γc（kN/m³） */
  concreteUnitWeightKnM3: number;
  /** 地基容许承载力（kPa） */
  allowableBearingKpa: number;
}

export interface ActivePressurePoint {
  depthM: number;
  pressureKpa: number;
}

export interface RetainingResult {
  mode: "retaining";
  input: RetainingInput;
  ka: number;
  kp: number;
  /** 张裂隙深度 zc（m，0 表示无张裂区） */
  tensionCrackM: number;
  /** 主动土压力合力 Pa（kN/m） */
  activeThrustKnM: number;
  /** 合力作用点距墙底高度（m） */
  thrustArmM: number;
  /** 倾覆力矩 M_o（kN·m/m，绕墙趾） */
  overturningMomentKnMM: number;
  /** 墙身自重 W（kN/m） */
  wallWeightKnM: number;
  /** 抗倾覆力矩 M_r（kN·m/m，绕墙趾） */
  resistingMomentKnMM: number;
  fsOverturning: number | null;
  fsSliding: number | null;
  /** 基底合力作用点距墙趾距离（m） */
  resultantXM: number;
  /** 荷载偏心距 e（m，>B/6 出现基底拉应力） */
  eccentricityM: number;
  qMaxKpa: number;
  qMinKpa: number;
  tensionBase: boolean;
  bearingOk: boolean;
  overturningOk: boolean;
  slidingOk: boolean;
  safe: boolean;
  /** 主动土压力沿深度分布（41 点） */
  profile: ActivePressurePoint[];
}

export interface InfiniteSlopeInput {
  /** 边坡坡角 β（°） */
  slopeAngleDeg: number;
  /** 计算深度 z（m） */
  depthM: number;
  /** 土重度 γ（kN/m³）；渗流工况按饱和重度 */
  unitWeightKnM3: number;
  /** 有效内摩擦角 φ（°） */
  frictionDeg: number;
  /** 有效黏聚力 c（kPa） */
  cohesionKpa: number;
  /** 是否沿坡面稳定渗流（地下水位与坡面齐平） */
  seepage: boolean;
}

export interface SlopeDepthPoint {
  depthM: number;
  fs: number;
}

export interface InfiniteSlopeResult {
  mode: "infinite";
  input: InfiniteSlopeInput;
  /** 渗流工况下有效（浮）重度 γ'（kN/m³），干坡为 null */
  gammaSubmergedKnM3: number | null;
  /** 计算深度处有效法向应力 σ'（kPa） */
  normalStressKpa: number;
  /** 剪应力 τ（kPa） */
  shearStressKpa: number;
  /** 抗剪强度 τf（kPa） */
  shearStrengthKpa: number;
  fs: number;
  stable: boolean;
  /** 无黏性土（c=0）临界坡角（°）：干坡为 φ，沿坡渗流为 arctan((γ'/γsat)·tanφ) */
  betaCriticalDeg: number;
  /** 安全系数随深度曲线（61 点） */
  fsCurve: SlopeDepthPoint[];
  maxDepthM: number;
}

const WATER_UNIT_WEIGHT = 9.81;
const RETAINING_FS_OVERTURNING = 2.0;
const RETAINING_FS_SLIDING = 1.5;
const SLOPE_FS_ACCEPTABLE = 1.3;

function checkFinite(values: number[]): void {
  if (values.some((v) => !Number.isFinite(v))) throw new Error("input");
}

const DEG = Math.PI / 180;

/** 重力式挡土墙（Rankine 理论，墙背竖直光滑、填土面水平）。 */
export function solveRetaining(input: RetainingInput): RetainingResult {
  checkFinite([
    input.wallHeightM,
    input.unitWeightKnM3,
    input.frictionDeg,
    input.cohesionKpa,
    input.surchargeKpa,
    input.baseWidthM,
    input.baseFriction,
    input.concreteUnitWeightKnM3,
    input.allowableBearingKpa,
  ]);
  if (input.wallHeightM < 1 || input.wallHeightM > 20) throw new Error("input");
  if (input.unitWeightKnM3 < 12 || input.unitWeightKnM3 > 26) throw new Error("input");
  if (input.frictionDeg < 15 || input.frictionDeg > 45) throw new Error("input");
  if (input.cohesionKpa < 0 || input.cohesionKpa > 120) throw new Error("input");
  if (input.surchargeKpa < 0 || input.surchargeKpa > 150) throw new Error("input");
  if (input.baseWidthM < 0.5 || input.baseWidthM > 20) throw new Error("input");
  if (input.baseFriction < 0.2 || input.baseFriction > 0.9) throw new Error("input");
  if (input.concreteUnitWeightKnM3 < 20 || input.concreteUnitWeightKnM3 > 28) throw new Error("input");
  if (input.allowableBearingKpa < 50 || input.allowableBearingKpa > 1500) throw new Error("input");

  const H = input.wallHeightM;
  const phi = input.frictionDeg * DEG;
  const ka = Math.tan(Math.PI / 4 - phi / 2) ** 2;
  const kp = 1 / ka;

  // 主动压力 σa(z) = (q + γz)·Ka − 2c√Ka，张拉区截断为 0
  const a0 = input.surchargeKpa * ka - 2 * input.cohesionKpa * Math.sqrt(ka);
  const a1 = input.unitWeightKnM3 * ka;
  const zcRaw = -a0 / a1;
  const zTension = Math.min(H, Math.max(0, zcRaw));
  const z0 = zTension;
  const pa = a0 * (H - z0) + (a1 / 2) * (H * H - z0 * z0);
  // 主动压力对墙顶的力矩 ∫ z·σa(z) dz，用于求合力作用点深度
  const mTop = (a0 / 2) * (H * H - z0 * z0) + (a1 / 3) * (H * H * H - z0 * z0 * z0);
  const activeThrust = Math.max(0, pa);
  // 绕墙趾（墙底）的倾覆力矩 = Pa·H − ∫ z·σa dz，合力距墙底高度 = M_o / Pa
  const overturningMoment = Math.max(0, H * activeThrust - mTop);
  const thrustArm = activeThrust > 1e-9 ? overturningMoment / activeThrust : 0;

  const B = input.baseWidthM;
  const wallWeight = input.concreteUnitWeightKnM3 * B * H;
  const resistingMoment = wallWeight * (B / 2);

  const fsOverturning = overturningMoment > 1e-9 ? resistingMoment / overturningMoment : null;
  const fsSliding = activeThrust > 1e-9 ? (input.baseFriction * wallWeight) / activeThrust : null;

  const resultantX = (resistingMoment - overturningMoment) / wallWeight;
  const eccentricity = B / 2 - resultantX;
  const bearingAvg = wallWeight / B;
  const qMax = bearingAvg * (1 + (6 * eccentricity) / B);
  const qMin = bearingAvg * (1 - (6 * eccentricity) / B);
  const tensionBase = eccentricity > B / 6 + 1e-9;
  const bearingOk = !tensionBase && qMax <= input.allowableBearingKpa + 1e-9;
  const overturningOk = fsOverturning === null || fsOverturning >= RETAINING_FS_OVERTURNING;
  const slidingOk = fsSliding === null || fsSliding >= RETAINING_FS_SLIDING;
  const safe = overturningOk && slidingOk && bearingOk;

  const profile: ActivePressurePoint[] = [];
  for (let i = 0; i <= 40; i += 1) {
    const z = (H * i) / 40;
    const raw = a0 + a1 * z;
    profile.push({ depthM: z, pressureKpa: z <= z0 ? 0 : Math.max(0, raw) });
  }

  return {
    mode: "retaining",
    input,
    ka,
    kp,
    tensionCrackM: zTension,
    activeThrustKnM: activeThrust,
    thrustArmM: thrustArm,
    overturningMomentKnMM: overturningMoment,
    wallWeightKnM: wallWeight,
    resistingMomentKnMM: resistingMoment,
    fsOverturning,
    fsSliding,
    resultantXM: resultantX,
    eccentricityM: eccentricity,
    qMaxKpa: qMax,
    qMinKpa: qMin,
    tensionBase,
    bearingOk,
    overturningOk,
    slidingOk,
    safe,
    profile,
  };
}

function infiniteFs(
  gamma: number,
  gammaEff: number,
  beta: number,
  friction: number,
  cohesion: number,
  z: number,
): { fs: number; normal: number; shear: number; strength: number } {
  const normal = gammaEff * z * Math.cos(beta) ** 2;
  const shear = gamma * z * Math.sin(beta) * Math.cos(beta);
  const strength = cohesion + normal * Math.tan(friction);
  const fs = shear > 1e-12 ? strength / shear : Number.POSITIVE_INFINITY;
  return { fs, normal, shear, strength };
}

/** 无限边坡安全系数（干坡 / 沿坡面稳定渗流）。 */
export function solveInfiniteSlope(input: InfiniteSlopeInput): InfiniteSlopeResult {
  checkFinite([
    input.slopeAngleDeg,
    input.depthM,
    input.unitWeightKnM3,
    input.frictionDeg,
    input.cohesionKpa,
  ]);
  if (input.slopeAngleDeg < 5 || input.slopeAngleDeg > 75) throw new Error("input");
  if (input.depthM < 0.1 || input.depthM > 60) throw new Error("input");
  if (input.unitWeightKnM3 < 12 || input.unitWeightKnM3 > 26) throw new Error("input");
  if (input.frictionDeg < 5 || input.frictionDeg > 50) throw new Error("input");
  if (input.cohesionKpa < 0 || input.cohesionKpa > 200) throw new Error("input");

  const beta = input.slopeAngleDeg * DEG;
  const friction = input.frictionDeg * DEG;
  const gammaSat = input.unitWeightKnM3;
  const gammaSub = input.seepage ? gammaSat - WATER_UNIT_WEIGHT : null;
  if (gammaSub !== null && gammaSub <= 0) throw new Error("input");
  const gammaEff = gammaSub !== null ? gammaSub : gammaSat;

  const at = infiniteFs(gammaSat, gammaEff, beta, friction, input.cohesionKpa, input.depthM);
  const maxDepth = Math.max(10, input.depthM * 2);
  const fsCurve: SlopeDepthPoint[] = [];
  for (let i = 0; i <= 60; i += 1) {
    const z = 0.1 + ((maxDepth - 0.1) * i) / 60;
    const fs = infiniteFs(gammaSat, gammaEff, beta, friction, input.cohesionKpa, z).fs;
    fsCurve.push({ depthM: z, fs: Number.isFinite(fs) ? fs : 1e6 });
  }

  return {
    mode: "infinite",
    input,
    gammaSubmergedKnM3: gammaSub,
    normalStressKpa: at.normal,
    shearStressKpa: at.shear,
    shearStrengthKpa: at.strength,
    fs: Number.isFinite(at.fs) ? at.fs : 1e6,
    stable: at.fs >= SLOPE_FS_ACCEPTABLE,
    betaCriticalDeg: input.seepage
      ? (Math.atan((gammaEff / gammaSat) * Math.tan(friction)) * 180) / Math.PI
      : input.frictionDeg,
    fsCurve,
    maxDepthM: maxDepth,
  };
}
