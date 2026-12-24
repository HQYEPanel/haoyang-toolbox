/** 缓冲液与 pH（纯函数）：Henderson–Hasselbalch 方程、pH 与氢离子浓度互算。 */

/** Henderson–Hasselbalch：pH = pKa + log10(共轭碱浓度 / 弱酸浓度)；浓度须 > 0，否则抛 "input"。 */
export function bufferPh(pKa: number, baseConc: number, acidConc: number): number {
  if (!Number.isFinite(pKa) || !Number.isFinite(baseConc) || !Number.isFinite(acidConc) || baseConc <= 0 || acidConc <= 0) {
    throw new Error("input");
  }
  const ph = pKa + Math.log10(baseConc / acidConc);
  if (!Number.isFinite(ph)) throw new Error("input");
  return ph;
}

/** 由目标 pH 与 pKa 求共轭碱 / 弱酸浓度比 10^(pH − pKa)；结果须为有限正数，否则抛 "input"。 */
export function bufferRatio(ph: number, pKa: number): number {
  if (!Number.isFinite(ph) || !Number.isFinite(pKa)) throw new Error("input");
  const ratio = Math.pow(10, ph - pKa);
  if (!Number.isFinite(ratio) || ratio <= 0) throw new Error("input");
  return ratio;
}

/** 由氢离子浓度 [H⁺]（mol/L）求 pH = −log10[H⁺]；浓度须为有限正数，否则抛 "input"。 */
export function phFromHydrogen(hydrogenConc: number): number {
  if (!Number.isFinite(hydrogenConc) || hydrogenConc <= 0) throw new Error("input");
  return -Math.log10(hydrogenConc);
}

/** 由 pH 求氢离子浓度 [H⁺] = 10^(−pH)（mol/L）；极端 pH 导致 0 或溢出时抛 "input"。 */
export function hydrogenFromPh(ph: number): number {
  if (!Number.isFinite(ph)) throw new Error("input");
  const conc = Math.pow(10, -ph);
  if (!Number.isFinite(conc) || conc <= 0) throw new Error("input");
  return conc;
}
