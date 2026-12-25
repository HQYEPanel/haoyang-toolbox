/** 化学工程类公式计算器（LMTD、理想气体状态、泵轴功率、CSTR/PFR 转化率）。 */

import {
  ensureFinite,
  inputNumber,
  requireNonNegative,
  requirePositive,
  type FormulaSpec,
} from "./formula-core";

/** 摩尔气体常数（kPa·L·mol⁻¹·K⁻¹） */
const R_KPA_L = 8.314462618;
const G0 = 9.80665;

export const LMTD_SPEC: FormulaSpec = {
  id: "lmtd",
  fields: [
    { key: "hotIn", defaultValue: "80" },
    { key: "hotOut", defaultValue: "50" },
    { key: "coldIn", defaultValue: "20" },
    { key: "coldOut", defaultValue: "40" },
  ],
  outputs: [{ key: "lmtd", unit: "°C" }],
  compute: (raw) => {
    const hotIn = inputNumber(raw, "hotIn");
    const hotOut = inputNumber(raw, "hotOut");
    const coldIn = inputNumber(raw, "coldIn");
    const coldOut = inputNumber(raw, "coldOut");
    // 逆流：一端为热进 − 冷出，另一端为热出 − 冷进，两端温差都必须为正
    const dt1 = hotIn - coldOut;
    const dt2 = hotOut - coldIn;
    requirePositive(dt1, dt2);
    // 用 ln(dt1) − ln(dt2) 代替 ln(dt1/dt2)，避免两端温差量级悬殊时比值上溢为 Infinity
    const lmtd = Math.abs(dt1 - dt2) < 1e-12 ? dt1 : (dt1 - dt2) / (Math.log(dt1) - Math.log(dt2));
    ensureFinite(lmtd);
    return { lmtd };
  },
};

export const IDEAL_GAS_STATE_SPEC: FormulaSpec = {
  id: "ideal-gas-state",
  fields: [
    { key: "pressure", defaultValue: "101.325" },
    { key: "volume", defaultValue: "22.414" },
    { key: "tempK", defaultValue: "273.15" },
  ],
  outputs: [{ key: "moles", unit: "mol" }],
  compute: (raw) => {
    const pressure = inputNumber(raw, "pressure");
    const volume = inputNumber(raw, "volume");
    const tempK = inputNumber(raw, "tempK");
    requirePositive(pressure, volume, tempK);
    const moles = (pressure * volume) / (R_KPA_L * tempK);
    ensureFinite(moles);
    return { moles };
  },
};

export const PUMP_POWER_SPEC: FormulaSpec = {
  id: "pump-power",
  fields: [
    { key: "density", defaultValue: "1000" },
    { key: "flow", defaultValue: "50" },
    { key: "head", defaultValue: "20" },
    { key: "efficiency", defaultValue: "0.75" },
  ],
  outputs: [
    { key: "hydraulicKw", unit: "kW" },
    { key: "shaftKw", unit: "kW" },
  ],
  compute: (raw) => {
    const density = inputNumber(raw, "density");
    const flow = inputNumber(raw, "flow");
    const head = inputNumber(raw, "head");
    const efficiency = inputNumber(raw, "efficiency");
    requirePositive(density, flow, head);
    if (efficiency <= 0 || efficiency > 1) throw new Error("input");
    const flowM3PerS = flow / 3600;
    const hydraulicKw = (density * G0 * flowM3PerS * head) / 1000;
    const shaftKw = hydraulicKw / efficiency;
    ensureFinite(hydraulicKw, shaftKw);
    return { hydraulicKw, shaftKw };
  },
};

export const CSTR_PFR_CONVERSION_SPEC: FormulaSpec = {
  id: "cstr-pfr-conversion",
  fields: [
    { key: "k", defaultValue: "0.1" },
    { key: "tau", defaultValue: "10" },
  ],
  outputs: [
    { key: "cstrPercent", unit: "%" },
    { key: "pfrPercent", unit: "%" },
  ],
  compute: (raw) => {
    const k = inputNumber(raw, "k");
    const tau = inputNumber(raw, "tau");
    requireNonNegative(k, tau);
    const kTau = k * tau;
    ensureFinite(kTau);
    const cstr = kTau / (1 + kTau);
    const pfr = -Math.expm1(-kTau);
    ensureFinite(cstr, pfr);
    return { cstrPercent: cstr * 100, pfrPercent: pfr * 100 };
  },
};
