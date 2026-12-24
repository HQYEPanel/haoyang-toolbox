/** 比尔-朗伯定律（纯函数）：吸光度 A = ε·c·l，透光率 T = 10^(−A)。 */

export interface BeerAbsorbanceResult {
  absorbance: number;
  /** 透光率（0–1 比例，非百分数） */
  transmittance: number;
}

/** 由浓度求吸光度与透光率：ε（L·mol⁻¹·cm⁻¹）、c（mol/L）、l（cm）；参数非法抛 "input"。 */
export function beerAbsorbance(epsilon: number, concentration: number, pathCm: number): BeerAbsorbanceResult {
  if (
    !Number.isFinite(epsilon) ||
    !Number.isFinite(concentration) ||
    !Number.isFinite(pathCm) ||
    epsilon <= 0 ||
    concentration < 0 ||
    pathCm <= 0
  ) {
    throw new Error("input");
  }
  const absorbance = epsilon * concentration * pathCm;
  if (!Number.isFinite(absorbance)) throw new Error("input");
  return { absorbance, transmittance: Math.pow(10, -absorbance) };
}

/** 由吸光度求浓度 c = A/(ε·l)（mol/L）；参数非法抛 "input"。 */
export function beerConcentration(absorbance: number, epsilon: number, pathCm: number): number {
  if (
    !Number.isFinite(absorbance) ||
    !Number.isFinite(epsilon) ||
    !Number.isFinite(pathCm) ||
    absorbance < 0 ||
    epsilon <= 0 ||
    pathCm <= 0
  ) {
    throw new Error("input");
  }
  const concentration = absorbance / (epsilon * pathCm);
  if (!Number.isFinite(concentration)) throw new Error("input");
  return concentration;
}

/** 透光率（0–1）转吸光度 A = −log10(T)。 */
export function absorbanceFromTransmittance(transmittance: number): number {
  if (!Number.isFinite(transmittance) || transmittance <= 0 || transmittance > 1) throw new Error("input");
  return -Math.log10(transmittance);
}

/** 吸光度转透光率 T = 10^(−A)。 */
export function transmittanceFromAbsorbance(absorbance: number): number {
  if (!Number.isFinite(absorbance) || absorbance < 0) throw new Error("input");
  return Math.pow(10, -absorbance);
}
