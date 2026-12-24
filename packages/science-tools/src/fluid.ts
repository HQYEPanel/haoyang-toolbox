/** 圆管流动（纯函数）：雷诺数、流态、达西摩擦因子（Swamee–Jain 显式近似）与 Darcy–Weisbach 沿程压降。 */

export type FlowRegime = "laminar" | "transitional" | "turbulent";

export const LAMINAR_MAX_RE = 2300;
export const TURBULENT_MIN_RE = 4000;
/** 标准重力加速度（m/s²） */
export const GRAVITY = 9.80665;

/** 按雷诺数判定流态：< 2300 层流，2300–4000 过渡流，≥ 4000 湍流。 */
export function flowRegime(reynolds: number): FlowRegime {
  if (reynolds < LAMINAR_MAX_RE) return "laminar";
  if (reynolds < TURBULENT_MIN_RE) return "transitional";
  return "turbulent";
}

/**
 * 达西摩擦因子：层流（Re < 2300）取 64/Re；过渡与湍流用 Swamee–Jain 显式近似
 * f = 0.25 / [log10(ε/(3.7D) + 5.74/Re^0.9)]²，relativeRoughness = ε/D。参数非法抛 "input"。
 */
export function darcyFrictionFactor(reynolds: number, relativeRoughness = 0): number {
  if (!Number.isFinite(reynolds) || reynolds <= 0 || !Number.isFinite(relativeRoughness) || relativeRoughness < 0) {
    throw new Error("input");
  }
  if (reynolds < LAMINAR_MAX_RE) return 64 / reynolds;
  const term = Math.log10(relativeRoughness / 3.7 + 5.74 / Math.pow(reynolds, 0.9));
  return 0.25 / (term * term);
}

export interface PipeFlowInput {
  /** 管内径（m） */
  diameterM: number;
  /** 体积流量（m³/s） */
  flowM3PerS: number;
  /** 流体密度（kg/m³） */
  densityKgM3: number;
  /** 动力黏度（Pa·s） */
  viscosityPaS: number;
  /** 管长（m） */
  lengthM: number;
  /** 绝对粗糙度（m） */
  roughnessM: number;
}

export interface PipeFlowResult {
  areaM2: number;
  velocityMS: number;
  reynolds: number;
  regime: FlowRegime;
  relativeRoughness: number;
  frictionFactor: number;
  /** 沿程压降（Pa） */
  pressureDropPa: number;
  /** 沿程水头损失（m） */
  headLossM: number;
}

/** 圆管流动综合计算；所有输入须为有限数且直径、流量、密度、黏度、管长为正，粗糙度非负，否则抛 "input"。 */
export function pipeFlow(input: PipeFlowInput): PipeFlowResult {
  const { diameterM, flowM3PerS, densityKgM3, viscosityPaS, lengthM, roughnessM } = input;
  if (
    ![diameterM, flowM3PerS, densityKgM3, viscosityPaS, lengthM, roughnessM].every(Number.isFinite) ||
    diameterM <= 0 ||
    flowM3PerS <= 0 ||
    densityKgM3 <= 0 ||
    viscosityPaS <= 0 ||
    lengthM <= 0 ||
    roughnessM < 0
  ) {
    throw new Error("input");
  }
  const areaM2 = (Math.PI * diameterM * diameterM) / 4;
  const velocityMS = flowM3PerS / areaM2;
  const reynolds = (densityKgM3 * velocityMS * diameterM) / viscosityPaS;
  if (!Number.isFinite(reynolds) || reynolds <= 0) throw new Error("input");
  const relativeRoughness = roughnessM / diameterM;
  const frictionFactor = darcyFrictionFactor(reynolds, relativeRoughness);
  const pressureDropPa = (frictionFactor * (lengthM / diameterM) * (densityKgM3 * velocityMS * velocityMS)) / 2;
  const headLossM = pressureDropPa / (densityKgM3 * GRAVITY);
  if (![areaM2, velocityMS, frictionFactor, pressureDropPa, headLossM].every(Number.isFinite)) throw new Error("input");
  return {
    areaM2,
    velocityMS,
    reynolds,
    regime: flowRegime(reynolds),
    relativeRoughness,
    frictionFactor,
    pressureDropPa,
    headLossM,
  };
}
