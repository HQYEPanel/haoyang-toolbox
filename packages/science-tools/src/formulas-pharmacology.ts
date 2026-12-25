/** 药代动力学类公式计算器（推注衰减、负荷/维持剂量、蓄积、受体占有率）。 */

import {
  ensureFinite,
  inputNumber,
  requireNonNegative,
  requirePositive,
  type FormulaSpec,
} from "./formula-core";

export const PK_BOLUS_DECAY_SPEC: FormulaSpec = {
  id: "pk-bolus-decay",
  fields: [
    { key: "dose", defaultValue: "100" },
    { key: "vd", defaultValue: "50" },
    { key: "halfLife", defaultValue: "8" },
    { key: "time", defaultValue: "4" },
  ],
  outputs: [
    { key: "c0", unit: "mg/L" },
    { key: "concentration", unit: "mg/L" },
  ],
  compute: (raw) => {
    const dose = inputNumber(raw, "dose");
    const vd = inputNumber(raw, "vd");
    const halfLife = inputNumber(raw, "halfLife");
    const time = inputNumber(raw, "time");
    requirePositive(dose, vd, halfLife);
    requireNonNegative(time);
    const k = Math.LN2 / halfLife;
    const c0 = dose / vd;
    const concentration = c0 * Math.exp(-k * time);
    ensureFinite(k, c0, concentration);
    return { c0, concentration };
  },
};

export const PK_LOADING_MAINTENANCE_SPEC: FormulaSpec = {
  id: "pk-loading-maintenance",
  fields: [
    { key: "vd", defaultValue: "50" },
    { key: "css", defaultValue: "2" },
    { key: "clearance", defaultValue: "5" },
    { key: "tau", defaultValue: "12" },
    { key: "bioavailability", defaultValue: "1" },
  ],
  outputs: [
    { key: "loadingDose", unit: "mg" },
    { key: "maintenanceDose", unit: "mg" },
  ],
  compute: (raw) => {
    const vd = inputNumber(raw, "vd");
    const css = inputNumber(raw, "css");
    const clearance = inputNumber(raw, "clearance");
    const tau = inputNumber(raw, "tau");
    const bioavailability = inputNumber(raw, "bioavailability");
    requirePositive(vd, css, clearance, tau);
    if (bioavailability <= 0 || bioavailability > 1) throw new Error("input");
    const loadingDose = (css * vd) / bioavailability;
    const maintenanceDose = (css * clearance * tau) / bioavailability;
    ensureFinite(loadingDose, maintenanceDose);
    return { loadingDose, maintenanceDose };
  },
};

export const PK_ACCUMULATION_SPEC: FormulaSpec = {
  id: "pk-accumulation",
  fields: [
    { key: "halfLife", defaultValue: "8" },
    { key: "tau", defaultValue: "12" },
  ],
  outputs: [
    { key: "accumulationRatio" },
    { key: "troughPeakRatio" },
    { key: "timeTo95", unit: "h" },
  ],
  compute: (raw) => {
    const halfLife = inputNumber(raw, "halfLife");
    const tau = inputNumber(raw, "tau");
    requirePositive(halfLife, tau);
    const k = Math.LN2 / halfLife;
    const decay = Math.exp(-k * tau);
    const denominator = 1 - decay;
    if (denominator <= 0) throw new Error("input");
    const accumulationRatio = 1 / denominator;
    const timeTo95 = -Math.log(0.05) / k;
    ensureFinite(k, decay, accumulationRatio, timeTo95);
    return { accumulationRatio, troughPeakRatio: decay, timeTo95 };
  },
};

export const PK_RECEPTOR_OCCUPANCY_SPEC: FormulaSpec = {
  id: "pk-receptor-occupancy",
  fields: [
    { key: "concentration", defaultValue: "10" },
    { key: "kd", defaultValue: "10" },
    { key: "emax", defaultValue: "100" },
    { key: "ec50", defaultValue: "10" },
  ],
  outputs: [
    { key: "occupancyPercent", unit: "%" },
    { key: "effect" },
  ],
  compute: (raw) => {
    const concentration = inputNumber(raw, "concentration");
    const kd = inputNumber(raw, "kd");
    const emax = inputNumber(raw, "emax");
    const ec50 = inputNumber(raw, "ec50");
    requireNonNegative(concentration, emax);
    requirePositive(kd, ec50);
    const occupancyPercent = (concentration / (concentration + kd)) * 100;
    const effect = (emax * concentration) / (ec50 + concentration);
    ensureFinite(occupancyPercent, effect);
    return { occupancyPercent, effect };
  },
};
