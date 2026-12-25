/** 药代动力学基础关系（纯函数）：一级消除的清除率、分布容积、消除速率常数与半衰期互换。 */

export interface EliminationResult {
  /** 消除速率常数 k = CL / Vd（h⁻¹） */
  rateConstant: number;
  /** 消除半衰期 t½ = ln2 / k（h） */
  halfLifeH: number;
}

/** 由清除率 CL（L/h）与分布容积 Vd（L）求 k 与 t½；参数须为有限正数，否则抛 "input"。 */
export function eliminationParams(clearanceLPerH: number, volumeL: number): EliminationResult {
  if (!Number.isFinite(clearanceLPerH) || !Number.isFinite(volumeL) || clearanceLPerH <= 0 || volumeL <= 0) {
    throw new Error("input");
  }
  const rateConstant = clearanceLPerH / volumeL;
  if (!Number.isFinite(rateConstant) || rateConstant <= 0) throw new Error("input");
  const halfLifeH = Math.LN2 / rateConstant;
  if (!Number.isFinite(halfLifeH)) throw new Error("input");
  return { rateConstant, halfLifeH };
}

export interface ClearanceResult {
  /** 清除率 CL（L/h） */
  clearanceLPerH: number;
  /** 消除速率常数 k（h⁻¹） */
  rateConstant: number;
}

/** 由半衰期 t½（h）与分布容积 Vd（L）反推清除率 CL = (ln2 / t½)·Vd；参数须为有限正数，否则抛 "input"。 */
export function clearanceFromHalfLife(halfLifeH: number, volumeL: number): ClearanceResult {
  if (!Number.isFinite(halfLifeH) || !Number.isFinite(volumeL) || halfLifeH <= 0 || volumeL <= 0) {
    throw new Error("input");
  }
  const rateConstant = Math.LN2 / halfLifeH;
  const clearanceLPerH = rateConstant * volumeL;
  if (!Number.isFinite(rateConstant) || !Number.isFinite(clearanceLPerH) || clearanceLPerH <= 0) {
    throw new Error("input");
  }
  return { clearanceLPerH, rateConstant };
}
