/** 溶液稀释与配液计算（纯函数）：母液稀释 C1V1 = C2V2 与溶质质量 m = c·V·M。 */

export interface DilutionResult {
  /** 需取母液体积（与目标体积同单位） */
  stockVolume: number;
  /** 需补加溶剂体积（与目标体积同单位） */
  diluentVolume: number;
  /** 稀释倍数 C1 / C2 */
  fold: number;
}

/**
 * 稀释方案：c1 母液浓度、c2 目标浓度、v2 目标体积，三者单位各自一致即可（如 mol/L 与 mL）。
 * 目标浓度高于母液浓度时无法稀释，抛 "concentration"；参数非法抛 "input"。
 */
export function dilutionPlan(stockConc: number, targetConc: number, targetVolume: number): DilutionResult {
  if (
    !Number.isFinite(stockConc) ||
    !Number.isFinite(targetConc) ||
    !Number.isFinite(targetVolume) ||
    stockConc <= 0 ||
    targetConc <= 0 ||
    targetVolume <= 0
  ) {
    throw new Error("input");
  }
  if (targetConc > stockConc) throw new Error("concentration");
  const stockVolume = (targetConc * targetVolume) / stockConc;
  const fold = stockConc / targetConc;
  if (!Number.isFinite(stockVolume) || !Number.isFinite(fold)) throw new Error("input");
  return {
    stockVolume,
    diluentVolume: targetVolume - stockVolume,
    fold,
  };
}

export interface SoluteMassResult {
  grams: number;
  mg: number;
}

/** 溶质质量 m = c·V·M：c（mol/L）、V（L）、M（g/mol）→ 克与毫克。参数非法抛 "input"。 */
export function soluteMass(concentration: number, volumeL: number, molarMass: number): SoluteMassResult {
  if (
    !Number.isFinite(concentration) ||
    !Number.isFinite(volumeL) ||
    !Number.isFinite(molarMass) ||
    concentration < 0 ||
    volumeL < 0 ||
    molarMass <= 0
  ) {
    throw new Error("input");
  }
  const grams = concentration * volumeL * molarMass;
  if (!Number.isFinite(grams)) throw new Error("input");
  return { grams, mg: grams * 1000 };
}
