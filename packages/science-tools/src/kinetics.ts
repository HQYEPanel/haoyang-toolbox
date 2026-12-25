/** 阿伦尼乌斯方程（纯函数）：由参考温度的速率常数与活化能换算另一温度下的速率常数。 */

/** 摩尔气体常数（kJ·mol⁻¹·K⁻¹） */
export const GAS_CONSTANT_KJ = 8.314462618e-3;

export interface ArrheniusResult {
  /** k₂ / k₁ 倍率 */
  ratio: number;
  /** 温度 T₂ 下的速率常数（与 k₁ 同单位） */
  rateAtTemp2: number;
  temp1K: number;
  temp2K: number;
}

/**
 * 阿伦尼乌斯换算：ln(k₂/k₁) = −(Ea/R)·(1/T₂ − 1/T₁)。
 * rate1 > 0，温度（℃）须高于 −273.15，Ea 为活化能（kJ/mol，可为负的负活化能特例）。
 * 参数非法抛 "input"，结果溢出抛 "toolarge"。
 */
export function arrheniusRate(rate1: number, tempC1: number, tempC2: number, activationEnergyKj: number): ArrheniusResult {
  if (
    !Number.isFinite(rate1) ||
    !Number.isFinite(tempC1) ||
    !Number.isFinite(tempC2) ||
    !Number.isFinite(activationEnergyKj) ||
    rate1 <= 0
  ) {
    throw new Error("input");
  }
  const temp1K = tempC1 + 273.15;
  const temp2K = tempC2 + 273.15;
  if (temp1K <= 0 || temp2K <= 0) throw new Error("input");
  const lnRatio = -(activationEnergyKj / GAS_CONSTANT_KJ) * (1 / temp2K - 1 / temp1K);
  const ratio = Math.exp(lnRatio);
  const rateAtTemp2 = rate1 * ratio;
  if (!Number.isFinite(ratio) || !Number.isFinite(rateAtTemp2) || ratio <= 0 || rateAtTemp2 <= 0) {
    throw new Error("toolarge");
  }
  return { ratio, rateAtTemp2, temp1K, temp2K };
}
