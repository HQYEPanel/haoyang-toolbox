/** 生物化学类公式计算器（自由能与平衡常数、Hill 配体结合、稀溶液渗透压）。 */

import { ensureFinite, inputNumber, requireNonNegative, requirePositive, type FormulaSpec } from "./formula-core";

/** 摩尔气体常数（J·mol⁻¹·K⁻¹） */
const R_GAS = 8.314462618;
/** 1 标准大气压（kPa） */
const ATM_KPA = 101.325;

export const GIBBS_EQUILIBRIUM_SPEC: FormulaSpec = {
  id: "gibbs-equilibrium",
  fields: [
    { key: "deltaG", defaultValue: "-5.708" },
    { key: "tempK", defaultValue: "298.15" },
  ],
  outputs: [{ key: "k" }],
  compute: (raw) => {
    const deltaG = inputNumber(raw, "deltaG");
    const tempK = inputNumber(raw, "tempK");
    requirePositive(tempK);
    const exponent = -deltaG / ((R_GAS / 1000) * tempK);
    const k = Math.exp(exponent);
    // 指数上溢得到 Infinity、下溢得到 0 时均无法可靠显示
    if (!Number.isFinite(k) || k <= 0) throw new Error("toolarge");
    return { k };
  },
};

export const HILL_BINDING_SPEC: FormulaSpec = {
  id: "hill-binding",
  fields: [
    { key: "bmax", defaultValue: "100" },
    { key: "kd", defaultValue: "10" },
    { key: "hill", defaultValue: "2" },
    { key: "ligand", defaultValue: "20" },
  ],
  outputs: [
    { key: "bound", unit: "nmol/L" },
    { key: "occupancyPercent", unit: "%" },
  ],
  compute: (raw) => {
    const bmax = inputNumber(raw, "bmax");
    const kd = inputNumber(raw, "kd");
    const hill = inputNumber(raw, "hill");
    const ligand = inputNumber(raw, "ligand");
    requirePositive(bmax, kd, hill);
    requireNonNegative(ligand);
    let theta = 0;
    if (ligand > 0) {
      const ratio = ligand / kd;
      const powered = Math.pow(ratio, hill);
      if (Number.isFinite(powered)) theta = powered / (1 + powered);
      else theta = ratio > 1 ? 1 : 0;
    }
    const bound = bmax * theta;
    const occupancyPercent = theta * 100;
    ensureFinite(bound, occupancyPercent);
    return { bound, occupancyPercent };
  },
};

export const OSMOTIC_PRESSURE_SPEC: FormulaSpec = {
  id: "osmotic-pressure",
  fields: [
    { key: "i", defaultValue: "1" },
    { key: "molarity", defaultValue: "0.1" },
    { key: "tempK", defaultValue: "298.15" },
  ],
  outputs: [
    { key: "kpa", unit: "kPa" },
    { key: "atm", unit: "atm" },
  ],
  compute: (raw) => {
    const i = inputNumber(raw, "i");
    const molarity = inputNumber(raw, "molarity");
    const tempK = inputNumber(raw, "tempK");
    requirePositive(i, molarity, tempK);
    const kpa = i * molarity * R_GAS * tempK;
    const atm = kpa / ATM_KPA;
    ensureFinite(kpa, atm);
    return { kpa, atm };
  },
};
