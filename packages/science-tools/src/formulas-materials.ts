/** 材料与晶体类公式计算器（热膨胀、晶胞理论密度、混合法则、立方晶面间距）。 */

import { ensureFinite, inputNumber, requireNonNegative, requirePositive, type FormulaSpec } from "./formula-core";

const AVOGADRO = 6.02214076e23;

export const THERMAL_EXPANSION_SPEC: FormulaSpec = {
  id: "thermal-expansion",
  fields: [
    { key: "alpha", defaultValue: "0.000012" },
    { key: "lengthMm", defaultValue: "1000" },
    { key: "deltaT", defaultValue: "100" },
  ],
  outputs: [
    { key: "expansionMm", unit: "mm" },
    { key: "microstrain", unit: "µε" },
  ],
  compute: (raw) => {
    const alpha = inputNumber(raw, "alpha");
    const lengthMm = inputNumber(raw, "lengthMm");
    const deltaT = inputNumber(raw, "deltaT");
    requirePositive(lengthMm);
    const expansionMm = alpha * lengthMm * deltaT;
    const microstrain = alpha * deltaT * 1e6;
    ensureFinite(expansionMm, microstrain);
    return { expansionMm, microstrain };
  },
};

export const CRYSTAL_DENSITY_SPEC: FormulaSpec = {
  id: "crystal-density",
  fields: [
    { key: "atomsPerCell", defaultValue: "4" },
    { key: "molarMass", defaultValue: "58.44" },
    { key: "latticeA", defaultValue: "5.64" },
  ],
  outputs: [{ key: "densityGcm3", unit: "g/cm³" }],
  compute: (raw) => {
    const atomsPerCell = inputNumber(raw, "atomsPerCell");
    const molarMass = inputNumber(raw, "molarMass");
    const latticeA = inputNumber(raw, "latticeA");
    requirePositive(atomsPerCell, molarMass, latticeA);
    // ρ = Z·M/(N_A·a³)，a 由 Å 换算为 cm
    const cellCm = latticeA * 1e-8;
    const densityGcm3 = (atomsPerCell * molarMass) / (AVOGADRO * cellCm * cellCm * cellCm);
    ensureFinite(densityGcm3);
    return { densityGcm3 };
  },
};

export const RULE_MIXTURES_SPEC: FormulaSpec = {
  id: "rule-mixtures",
  fields: [
    { key: "e1", defaultValue: "200" },
    { key: "e2", defaultValue: "3" },
    { key: "f1", defaultValue: "0.6" },
  ],
  outputs: [
    { key: "upperGpa", unit: "GPa" },
    { key: "lowerGpa", unit: "GPa" },
  ],
  compute: (raw) => {
    const e1 = inputNumber(raw, "e1");
    const e2 = inputNumber(raw, "e2");
    const f1 = inputNumber(raw, "f1");
    requirePositive(e1, e2);
    if (f1 < 0 || f1 > 1) throw new Error("input");
    const upperGpa = f1 * e1 + (1 - f1) * e2;
    const lowerGpa = 1 / (f1 / e1 + (1 - f1) / e2);
    ensureFinite(upperGpa, lowerGpa);
    return { upperGpa, lowerGpa };
  },
};

export const CUBIC_SPACING_SPEC: FormulaSpec = {
  id: "cubic-spacing",
  fields: [
    { key: "latticeA", defaultValue: "5.64" },
    { key: "h", defaultValue: "1" },
    { key: "k", defaultValue: "1" },
    { key: "l", defaultValue: "1" },
  ],
  outputs: [
    { key: "spacingA", unit: "Å" },
    { key: "spacingNm", unit: "nm" },
  ],
  compute: (raw) => {
    const latticeA = inputNumber(raw, "latticeA");
    const h = inputNumber(raw, "h");
    const k = inputNumber(raw, "k");
    const l = inputNumber(raw, "l");
    requirePositive(latticeA);
    if (!Number.isInteger(h) || !Number.isInteger(k) || !Number.isInteger(l) || h < 0 || k < 0 || l < 0 || h + k + l === 0) {
      throw new Error("input");
    }
    const spacingA = latticeA / Math.sqrt(h * h + k * k + l * l);
    const spacingNm = spacingA / 10;
    ensureFinite(spacingA, spacingNm);
    return { spacingA, spacingNm };
  },
};

export const HALL_PETCH_SPEC: FormulaSpec = {
  id: "hall-petch",
  fields: [
    { key: "sigma0Mpa", defaultValue: "100" },
    { key: "hallPetchK", defaultValue: "0.5" },
    { key: "grainSizeUm", defaultValue: "10" },
  ],
  outputs: [{ key: "yieldStrengthMpa", unit: "MPa" }],
  compute: (raw) => {
    const sigma0Mpa = inputNumber(raw, "sigma0Mpa");
    const hallPetchK = inputNumber(raw, "hallPetchK");
    const grainSizeUm = inputNumber(raw, "grainSizeUm");
    requirePositive(grainSizeUm);
    // 霍尔-佩奇关系：σ_y = σ₀ + k·d^(−1/2)，d 换算为米
    const yieldStrengthMpa = sigma0Mpa + hallPetchK / Math.sqrt(grainSizeUm * 1e-6);
    ensureFinite(yieldStrengthMpa);
    return { yieldStrengthMpa };
  },
};

export const LEVER_RULE_SPEC: FormulaSpec = {
  id: "lever-rule",
  fields: [
    { key: "c0", defaultValue: "0.4" },
    { key: "cAlpha", defaultValue: "0.1" },
    { key: "cBeta", defaultValue: "0.8" },
  ],
  outputs: [
    { key: "fractionAlphaPercent", unit: "%" },
    { key: "fractionBetaPercent", unit: "%" },
  ],
  compute: (raw) => {
    const c0 = inputNumber(raw, "c0");
    const cAlpha = inputNumber(raw, "cAlpha");
    const cBeta = inputNumber(raw, "cBeta");
    if (cAlpha >= cBeta) throw new Error("input");
    if (c0 < cAlpha || c0 > cBeta) throw new Error("input");
    // 杠杆定律：f_α = (C_β − C₀)/(C_β − C_α)，f_β = 1 − f_α
    const fractionAlphaPercent = ((cBeta - c0) / (cBeta - cAlpha)) * 100;
    const fractionBetaPercent = 100 - fractionAlphaPercent;
    ensureFinite(fractionAlphaPercent, fractionBetaPercent);
    return { fractionAlphaPercent, fractionBetaPercent };
  },
};

export const SHEET_RESISTANCE_SPEC: FormulaSpec = {
  id: "sheet-resistance",
  fields: [
    { key: "resistivityOhmCm", defaultValue: "1.7e-6" },
    { key: "thicknessUm", defaultValue: "35" },
  ],
  outputs: [
    { key: "sheetResistanceOhm", unit: "Ω/□" },
    { key: "sheetResistanceMilliOhm", unit: "mΩ/□" },
  ],
  compute: (raw) => {
    const resistivityOhmCm = inputNumber(raw, "resistivityOhmCm");
    const thicknessUm = inputNumber(raw, "thicknessUm");
    requirePositive(resistivityOhmCm, thicknessUm);
    // 方块电阻 R□ = ρ/t（Ω·cm 转 Ω·m，μm 转 m）
    const sheetResistanceOhm = (resistivityOhmCm * 1e-2) / (thicknessUm * 1e-6);
    const sheetResistanceMilliOhm = sheetResistanceOhm * 1000;
    ensureFinite(sheetResistanceOhm, sheetResistanceMilliOhm);
    return { sheetResistanceOhm, sheetResistanceMilliOhm };
  },
};

export const DIFFUSION_LENGTH_SPEC: FormulaSpec = {
  id: "diffusion-length",
  fields: [
    { key: "diffusivityM2S", defaultValue: "1e-12" },
    { key: "timeS", defaultValue: "3600" },
  ],
  outputs: [
    { key: "lengthM", unit: "m" },
    { key: "lengthUm", unit: "μm" },
  ],
  compute: (raw) => {
    const diffusivityM2S = inputNumber(raw, "diffusivityM2S");
    const timeS = inputNumber(raw, "timeS");
    requirePositive(diffusivityM2S);
    requireNonNegative(timeS);
    // 特征扩散长度 L = √(D·t)
    const lengthM = Math.sqrt(diffusivityM2S * timeS);
    const lengthUm = lengthM * 1e6;
    ensureFinite(lengthM, lengthUm);
    return { lengthM, lengthUm };
  },
};
