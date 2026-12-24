/** 能斯特方程（纯函数）：E = E° − (RT / nF) ln Q。 */

/** 摩尔气体常数 R（J·mol⁻¹·K⁻¹） */
export const MOLAR_GAS_CONSTANT = 8.314462618;
/** 法拉第常数 F（C/mol） */
export const FARADAY_CONSTANT = 96485.33212;

export interface NernstResult {
  /** 电极电位（V） */
  potential: number;
  /** 热力学温度（K） */
  temperatureK: number;
  /** 25 ℃ 以外的温度下每十倍浓度变化的电位斜率 RT ln10 / (nF)（V/decade） */
  slopePerDecade: number;
}

/**
 * 能斯特方程：e0 标准电极电位（V）、electrons 转移电子数（正整数）、reactionQuotient 反应商 Q（> 0）、
 * temperatureC 温度（℃）。参数非法抛 "input"。
 */
export function nernstPotential(e0: number, electrons: number, reactionQuotient: number, temperatureC: number): NernstResult {
  if (
    !Number.isFinite(e0) ||
    !Number.isFinite(electrons) ||
    !Number.isFinite(reactionQuotient) ||
    !Number.isFinite(temperatureC)
  ) {
    throw new Error("input");
  }
  if (!Number.isInteger(electrons) || electrons < 1) throw new Error("input");
  if (reactionQuotient <= 0) throw new Error("input");
  const temperatureK = temperatureC + 273.15;
  if (temperatureK <= 0) throw new Error("input");
  const thermal = (MOLAR_GAS_CONSTANT * temperatureK) / (electrons * FARADAY_CONSTANT);
  return {
    potential: e0 - thermal * Math.log(reactionQuotient),
    temperatureK,
    slopePerDecade: thermal * Math.LN10,
  };
}
