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

export const CHEMOSTAT_DILUTION_SPEC: FormulaSpec = {
  id: "chemostat-dilution",
  fields: [
    { key: "flow", defaultValue: "5" },
    { key: "volume", defaultValue: "10" },
  ],
  outputs: [
    { key: "dilutionRate", unit: "h⁻¹" },
    { key: "doublingH", unit: "h" },
  ],
  compute: (raw) => {
    const flow = inputNumber(raw, "flow");
    const volume = inputNumber(raw, "volume");
    requirePositive(flow, volume);
    // 恒化器稀释率 D = F/V；稳态时 μ = D，倍增时间 = ln2/D
    const dilutionRate = flow / volume;
    const doublingH = Math.LN2 / dilutionRate;
    ensureFinite(dilutionRate, doublingH);
    return { dilutionRate, doublingH };
  },
};

export const PIRT_MAINTENANCE_SPEC: FormulaSpec = {
  id: "pirt-maintenance",
  fields: [
    { key: "mu", defaultValue: "0.2" },
    { key: "yxs", defaultValue: "0.5" },
    { key: "maintenance", defaultValue: "0.05" },
  ],
  outputs: [{ key: "qs", unit: "g/(g·h)" }],
  compute: (raw) => {
    const mu = inputNumber(raw, "mu");
    const yxs = inputNumber(raw, "yxs");
    const maintenance = inputNumber(raw, "maintenance");
    requireNonNegative(mu, maintenance);
    requirePositive(yxs);
    // Pirt 维持方程：q_S = μ/Y_xs + m
    const qs = mu / yxs + maintenance;
    ensureFinite(qs);
    return { qs };
  },
};

export const COLONY_COUNT_SPEC: FormulaSpec = {
  id: "colony-count",
  fields: [
    { key: "colonies", defaultValue: "150" },
    { key: "dilution", defaultValue: "1000000" },
    { key: "platedVolume", defaultValue: "0.1" },
  ],
  outputs: [
    { key: "cfuPerMl", unit: "CFU/mL" },
    { key: "logCfu" },
  ],
  compute: (raw) => {
    const colonies = inputNumber(raw, "colonies");
    const dilution = inputNumber(raw, "dilution");
    const platedVolume = inputNumber(raw, "platedVolume");
    requirePositive(colonies, dilution, platedVolume);
    // 菌落形成单位浓度 = 菌落数 × 稀释倍数 / 涂布体积(mL)
    const cfuPerMl = (colonies * dilution) / platedVolume;
    const logCfu = Math.log10(cfuPerMl);
    ensureFinite(cfuPerMl, logCfu);
    return { cfuPerMl, logCfu };
  },
};

export const OXYGEN_TRANSFER_SPEC: FormulaSpec = {
  id: "oxygen-transfer",
  fields: [
    { key: "kla", defaultValue: "200" },
    { key: "cStar", defaultValue: "8" },
    { key: "cL", defaultValue: "2" },
  ],
  outputs: [
    { key: "otr", unit: "mg/(L·h)" },
    { key: "drivingForce", unit: "mg/L" },
  ],
  compute: (raw) => {
    const kla = inputNumber(raw, "kla");
    const cStar = inputNumber(raw, "cStar");
    const cL = inputNumber(raw, "cL");
    requirePositive(kla, cStar);
    requireNonNegative(cL);
    if (cL > cStar) throw new Error("input");
    const drivingForce = cStar - cL;
    const otr = kla * drivingForce;
    ensureFinite(drivingForce, otr);
    return { otr, drivingForce };
  },
};
