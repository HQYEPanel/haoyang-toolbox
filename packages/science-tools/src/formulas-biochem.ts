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

export const BINDING_FREE_ENERGY_SPEC: FormulaSpec = {
  id: "binding-free-energy",
  fields: [
    { key: "kdNm", defaultValue: "10" },
    { key: "tempK", defaultValue: "298.15" },
  ],
  outputs: [{ key: "deltaG", unit: "kJ/mol" }],
  compute: (raw) => {
    const kdNm = inputNumber(raw, "kdNm");
    const tempK = inputNumber(raw, "tempK");
    requirePositive(kdNm, tempK);
    // ΔG° = RT·ln(Kd)，Kd 由 nM 换算为 mol/L
    const kdM = kdNm * 1e-9;
    const deltaG = (R_GAS * tempK * Math.log(kdM)) / 1000;
    ensureFinite(deltaG);
    return { deltaG };
  },
};

export const WEAK_ACID_IONIZATION_SPEC: FormulaSpec = {
  id: "weak-acid-ionization",
  fields: [
    { key: "ka", defaultValue: "0.000018" },
    { key: "concentration", defaultValue: "0.1" },
  ],
  outputs: [
    { key: "alphaPercent", unit: "%" },
    { key: "ph" },
  ],
  compute: (raw) => {
    const ka = inputNumber(raw, "ka");
    const concentration = inputNumber(raw, "concentration");
    requirePositive(ka, concentration);
    // 弱酸解离平衡精确解：[H+] = (−Ka + √(Ka² + 4KaC))/2
    const discriminant = ka * ka + 4 * ka * concentration;
    const hydrogen = (-ka + Math.sqrt(discriminant)) / 2;
    if (!Number.isFinite(hydrogen) || hydrogen <= 0) throw new Error("toolarge");
    const alphaPercent = (hydrogen / concentration) * 100;
    const ph = -Math.log10(hydrogen);
    ensureFinite(alphaPercent, ph);
    return { alphaPercent, ph };
  },
};

export const BUFFER_CAPACITY_SPEC: FormulaSpec = {
  id: "buffer-capacity",
  fields: [
    { key: "concentration", defaultValue: "0.1" },
    { key: "pka", defaultValue: "4.76" },
    { key: "ph", defaultValue: "4.76" },
  ],
  outputs: [{ key: "beta", unit: "mol/(L·pH)" }],
  compute: (raw) => {
    const concentration = inputNumber(raw, "concentration");
    const pka = inputNumber(raw, "pka");
    const ph = inputNumber(raw, "ph");
    requirePositive(concentration);
    // 单质子缓冲对 β = ln10 · C · f(1−f)，f = 1/(1 + 10^(pH − pKa))
    const fraction = 1 / (1 + Math.pow(10, ph - pka));
    const beta = Math.LN10 * concentration * fraction * (1 - fraction);
    ensureFinite(beta);
    return { beta };
  },
};

export const VANTHOFF_TEMPERATURE_SPEC: FormulaSpec = {
  id: "vanthoff-temperature",
  fields: [
    { key: "k1", defaultValue: "1" },
    { key: "deltaH", defaultValue: "-50" },
    { key: "temp1K", defaultValue: "298.15" },
    { key: "temp2K", defaultValue: "308.15" },
  ],
  outputs: [
    { key: "ratio" },
    { key: "k2" },
  ],
  compute: (raw) => {
    const k1 = inputNumber(raw, "k1");
    const deltaH = inputNumber(raw, "deltaH");
    const temp1K = inputNumber(raw, "temp1K");
    const temp2K = inputNumber(raw, "temp2K");
    requirePositive(k1, temp1K, temp2K);
    // ln(K2/K1) = −(ΔH/R)·(1/T2 − 1/T1)，R = 8.314462618 J/(mol·K)
    const ratio = Math.exp(-(deltaH / (R_GAS / 1000)) * (1 / temp2K - 1 / temp1K));
    if (!Number.isFinite(ratio) || ratio <= 0) throw new Error("toolarge");
    const k2 = k1 * ratio;
    ensureFinite(ratio, k2);
    return { ratio, k2 };
  },
};

export const CHENG_PRUSOFF_SPEC: FormulaSpec = {
  id: "cheng-prusoff",
  fields: [
    { key: "ic50Um", defaultValue: "50" },
    { key: "substrateUm", defaultValue: "100" },
    { key: "kmUm", defaultValue: "200" },
  ],
  outputs: [
    { key: "kiUm", unit: "µM" },
    { key: "denominator" },
  ],
  compute: (raw) => {
    const ic50Um = inputNumber(raw, "ic50Um");
    const substrateUm = inputNumber(raw, "substrateUm");
    const kmUm = inputNumber(raw, "kmUm");
    requirePositive(ic50Um, kmUm);
    requireNonNegative(substrateUm);
    // Cheng–Prusoff：K_i = IC50/(1 + [S]/K_m)
    const denominator = 1 + substrateUm / kmUm;
    const kiUm = ic50Um / denominator;
    ensureFinite(kiUm, denominator);
    return { kiUm, denominator };
  },
};

export const PURIFICATION_FOLD_SPEC: FormulaSpec = {
  id: "purification-fold",
  fields: [
    { key: "specificActivityInitial", defaultValue: "2" },
    { key: "specificActivityFinal", defaultValue: "40" },
  ],
  outputs: [{ key: "fold" }],
  compute: (raw) => {
    const specificActivityInitial = inputNumber(raw, "specificActivityInitial");
    const specificActivityFinal = inputNumber(raw, "specificActivityFinal");
    requirePositive(specificActivityInitial, specificActivityFinal);
    // 纯化倍数 = 终比活力/初比活力（单位保持一致即可）
    const fold = specificActivityFinal / specificActivityInitial;
    ensureFinite(fold);
    return { fold };
  },
};
