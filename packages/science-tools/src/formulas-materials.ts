/** 材料与晶体类公式计算器（热膨胀、晶胞理论密度、混合法则、立方晶面间距）。 */

import { ensureFinite, inputNumber, requirePositive, type FormulaSpec } from "./formula-core";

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
