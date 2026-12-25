/** 微生物学类公式计算器（热灭活 D/z、对数减少、Monod 生长）。 */

import {
  ensureFinite,
  inputNumber,
  requireNonNegative,
  requirePositive,
  type FormulaSpec,
} from "./formula-core";

export const THERMAL_INACTIVATION_SPEC: FormulaSpec = {
  id: "thermal-inactivation",
  fields: [
    { key: "dRef", defaultValue: "5" },
    { key: "tRef", defaultValue: "121" },
    { key: "temp", defaultValue: "115" },
    { key: "z", defaultValue: "10" },
    { key: "time", defaultValue: "10" },
  ],
  outputs: [
    { key: "dValue", unit: "min" },
    { key: "logReduction" },
    { key: "survivalPercent", unit: "%" },
  ],
  compute: (raw) => {
    const dRef = inputNumber(raw, "dRef");
    const tRef = inputNumber(raw, "tRef");
    const temp = inputNumber(raw, "temp");
    const z = inputNumber(raw, "z");
    const time = inputNumber(raw, "time");
    requirePositive(dRef, z);
    requireNonNegative(time);
    const factor = Math.pow(10, (tRef - temp) / z);
    const dValue = dRef * factor;
    if (!Number.isFinite(dValue) || dValue <= 0) throw new Error("toolarge");
    const logReduction = time / dValue;
    ensureFinite(logReduction);
    const survivalPercent = Math.pow(10, -logReduction) * 100;
    ensureFinite(survivalPercent);
    return { dValue, logReduction, survivalPercent };
  },
};

export const LOG_REDUCTION_SPEC: FormulaSpec = {
  id: "log-reduction",
  fields: [
    { key: "n0", defaultValue: "1000000" },
    { key: "n", defaultValue: "100" },
  ],
  outputs: [{ key: "logReduction" }, { key: "reductionPercent", unit: "%" }],
  compute: (raw) => {
    const n0 = inputNumber(raw, "n0");
    const n = inputNumber(raw, "n");
    requirePositive(n0, n);
    if (n > n0) throw new Error("input");
    const logReduction = Math.log10(n0 / n);
    const reductionPercent = (1 - n / n0) * 100;
    ensureFinite(logReduction, reductionPercent);
    return { logReduction, reductionPercent };
  },
};

export const MONOD_GROWTH_SPEC: FormulaSpec = {
  id: "monod-growth",
  fields: [
    { key: "muMax", defaultValue: "0.5" },
    { key: "substrate", defaultValue: "20" },
    { key: "ks", defaultValue: "10" },
  ],
  outputs: [
    { key: "mu", unit: "h⁻¹" },
    { key: "doublingH", unit: "h" },
  ],
  compute: (raw) => {
    const muMax = inputNumber(raw, "muMax");
    const substrate = inputNumber(raw, "substrate");
    const ks = inputNumber(raw, "ks");
    requirePositive(muMax, substrate, ks);
    const mu = (muMax * substrate) / (ks + substrate);
    if (!Number.isFinite(mu) || mu <= 0) throw new Error("toolarge");
    const doublingH = Math.LN2 / mu;
    ensureFinite(mu, doublingH);
    return { mu, doublingH };
  },
};
