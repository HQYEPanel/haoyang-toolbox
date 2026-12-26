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

export const PK_DOSE_AUC_SPEC: FormulaSpec = {
  id: "pk-dose-auc",
  fields: [
    { key: "dose", defaultValue: "100" },
    { key: "clearance", defaultValue: "5" },
  ],
  outputs: [{ key: "auc", unit: "mg·h/L" }],
  compute: (raw) => {
    const dose = inputNumber(raw, "dose");
    const clearance = inputNumber(raw, "clearance");
    requirePositive(dose, clearance);
    // 线性药代：AUC₀→∞ = Dose / CL
    const auc = dose / clearance;
    ensureFinite(auc);
    return { auc };
  },
};

export const PK_TIME_TARGET_SPEC: FormulaSpec = {
  id: "pk-time-target",
  fields: [
    { key: "c0", defaultValue: "10" },
    { key: "cTarget", defaultValue: "2" },
    { key: "halfLife", defaultValue: "8" },
  ],
  outputs: [{ key: "timeH", unit: "h" }],
  compute: (raw) => {
    const c0 = inputNumber(raw, "c0");
    const cTarget = inputNumber(raw, "cTarget");
    const halfLife = inputNumber(raw, "halfLife");
    requirePositive(c0, cTarget, halfLife);
    if (c0 < cTarget) throw new Error("input");
    const k = Math.LN2 / halfLife;
    // C(t) = C0·e^(−kt) → t = ln(C0/C_target)/k
    const timeH = Math.log(c0 / cTarget) / k;
    ensureFinite(k, timeH);
    return { timeH };
  },
};

export const CONSTANT_INFUSION_SPEC: FormulaSpec = {
  id: "constant-infusion",
  fields: [
    { key: "rate", defaultValue: "10" },
    { key: "clearance", defaultValue: "5" },
    { key: "halfLife", defaultValue: "8" },
    { key: "time", defaultValue: "4" },
  ],
  outputs: [
    { key: "css", unit: "mg/L" },
    { key: "concentration", unit: "mg/L" },
    { key: "percentSteady", unit: "%" },
  ],
  compute: (raw) => {
    const rate = inputNumber(raw, "rate");
    const clearance = inputNumber(raw, "clearance");
    const halfLife = inputNumber(raw, "halfLife");
    const time = inputNumber(raw, "time");
    requirePositive(rate, clearance, halfLife);
    requireNonNegative(time);
    const k = Math.LN2 / halfLife;
    const css = rate / clearance;
    // C(t) = Css·(1 − e^(−kt))；用 expm1 保持小时间精度
    const fraction = -Math.expm1(-k * time);
    const concentration = css * fraction;
    const percentSteady = fraction * 100;
    ensureFinite(k, css, concentration, percentSteady);
    return { css, concentration, percentSteady };
  },
};

export const EXTRACTION_CLEARANCE_SPEC: FormulaSpec = {
  id: "extraction-clearance",
  fields: [
    { key: "bloodFlow", defaultValue: "90" },
    { key: "arterialConc", defaultValue: "10" },
    { key: "venousConc", defaultValue: "4" },
  ],
  outputs: [
    { key: "extractionPercent", unit: "%" },
    { key: "organClearance", unit: "L/h" },
  ],
  compute: (raw) => {
    const bloodFlow = inputNumber(raw, "bloodFlow");
    const arterialConc = inputNumber(raw, "arterialConc");
    const venousConc = inputNumber(raw, "venousConc");
    requirePositive(bloodFlow, arterialConc);
    requireNonNegative(venousConc);
    if (venousConc > arterialConc) throw new Error("input");
    const extraction = (arterialConc - venousConc) / arterialConc;
    const organClearance = bloodFlow * extraction;
    ensureFinite(extraction, organClearance);
    return { extractionPercent: extraction * 100, organClearance };
  },
};

export const PK_RENAL_FILTRATION_SPEC: FormulaSpec = {
  id: "pk-renal-filtration",
  fields: [
    { key: "fu", defaultValue: "0.6" },
    { key: "gfr", defaultValue: "120" },
  ],
  outputs: [
    { key: "clearanceMlMin", unit: "mL/min" },
    { key: "clearanceLh", unit: "L/h" },
  ],
  compute: (raw) => {
    const fu = inputNumber(raw, "fu");
    const gfr = inputNumber(raw, "gfr");
    requirePositive(gfr);
    if (fu <= 0 || fu > 1) throw new Error("input");
    // 仅肾小球滤过：CL_r = f_u × GFR
    const clearanceMlMin = fu * gfr;
    const clearanceLh = clearanceMlMin * 0.06;
    ensureFinite(clearanceMlMin, clearanceLh);
    return { clearanceMlMin, clearanceLh };
  },
};

export const ORAL_TMAX_SPEC: FormulaSpec = {
  id: "oral-tmax",
  fields: [
    { key: "ka", defaultValue: "1.5" },
    { key: "ke", defaultValue: "0.2" },
  ],
  outputs: [{ key: "tmaxH", unit: "h" }],
  compute: (raw) => {
    const ka = inputNumber(raw, "ka");
    const ke = inputNumber(raw, "ke");
    requirePositive(ka, ke);
    // 一室一级吸收：T_max = ln(k_a/k_e)/(k_a − k_e)；两速率相等时取极限 1/k_e
    const diff = ka - ke;
    const tmaxH = Math.abs(diff) < 1e-12 ? 1 / ke : Math.log(ka / ke) / diff;
    if (!Number.isFinite(tmaxH) || tmaxH < 0) throw new Error("input");
    return { tmaxH };
  },
};

export const PK_BIOAVAILABILITY_SPEC: FormulaSpec = {
  id: "pk-bioavailability",
  fields: [
    { key: "aucOral", defaultValue: "40" },
    { key: "aucIv", defaultValue: "100" },
    { key: "doseOral", defaultValue: "200" },
    { key: "doseIv", defaultValue: "100" },
  ],
  outputs: [
    { key: "bioavailabilityPercent", unit: "%" },
    { key: "bioavailabilityFraction" },
  ],
  compute: (raw) => {
    const aucOral = inputNumber(raw, "aucOral");
    const aucIv = inputNumber(raw, "aucIv");
    const doseOral = inputNumber(raw, "doseOral");
    const doseIv = inputNumber(raw, "doseIv");
    requirePositive(aucOral, aucIv, doseOral, doseIv);
    // 绝对生物利用度：F = (AUC_oral·Dose_iv)/(AUC_iv·Dose_oral)
    const bioavailabilityFraction = (aucOral * doseIv) / (aucIv * doseOral);
    const bioavailabilityPercent = bioavailabilityFraction * 100;
    ensureFinite(bioavailabilityFraction, bioavailabilityPercent);
    return { bioavailabilityPercent, bioavailabilityFraction };
  },
};

export const PK_MRT_SPEC: FormulaSpec = {
  id: "pk-mrt",
  fields: [{ key: "halfLifeH", defaultValue: "8" }],
  outputs: [
    { key: "eliminationRate", unit: "h⁻¹" },
    { key: "mrtH", unit: "h" },
  ],
  compute: (raw) => {
    const halfLifeH = inputNumber(raw, "halfLifeH");
    requirePositive(halfLifeH);
    const eliminationRate = Math.LN2 / halfLifeH;
    // 一室模型静注：MRT = 1/k
    const mrtH = 1 / eliminationRate;
    ensureFinite(eliminationRate, mrtH);
    return { eliminationRate, mrtH };
  },
};

export const PK_AVERAGE_CONCENTRATION_SPEC: FormulaSpec = {
  id: "pk-average-concentration",
  fields: [
    { key: "doseMg", defaultValue: "100" },
    { key: "bioavailabilityPercent", defaultValue: "50" },
    { key: "clearanceLPerH", defaultValue: "5" },
    { key: "intervalH", defaultValue: "12" },
  ],
  outputs: [
    { key: "averageConcMgL", unit: "mg/L" },
    { key: "dosingRateMgPerH", unit: "mg/h" },
  ],
  compute: (raw) => {
    const doseMg = inputNumber(raw, "doseMg");
    const bioavailabilityPercent = inputNumber(raw, "bioavailabilityPercent");
    const clearanceLPerH = inputNumber(raw, "clearanceLPerH");
    const intervalH = inputNumber(raw, "intervalH");
    requirePositive(doseMg, clearanceLPerH, intervalH);
    if (bioavailabilityPercent <= 0 || bioavailabilityPercent > 100) throw new Error("input");
    const fraction = bioavailabilityPercent / 100;
    // 稳态平均浓度 C_avg = F·Dose/(CL·τ)
    const dosingRateMgPerH = (fraction * doseMg) / intervalH;
    const averageConcMgL = dosingRateMgPerH / clearanceLPerH;
    ensureFinite(averageConcMgL, dosingRateMgPerH);
    return { averageConcMgL, dosingRateMgPerH };
  },
};

export const PK_VSS_SPEC: FormulaSpec = {
  id: "pk-vss",
  fields: [
    { key: "clearanceLPerH", defaultValue: "5" },
    { key: "mrtH", defaultValue: "11.5416" },
  ],
  outputs: [{ key: "vssL", unit: "L" }],
  compute: (raw) => {
    const clearanceLPerH = inputNumber(raw, "clearanceLPerH");
    const mrtH = inputNumber(raw, "mrtH");
    requirePositive(clearanceLPerH, mrtH);
    // 稳态分布容积 V_ss = CL·MRT
    const vssL = clearanceLPerH * mrtH;
    ensureFinite(vssL);
    return { vssL };
  },
};

export const PK_AUC_EXTRAPOLATED_SPEC: FormulaSpec = {
  id: "pk-auc-extrapolated",
  fields: [
    { key: "aucObs", defaultValue: "80" },
    { key: "lastConcentration", defaultValue: "2" },
    { key: "halfLifeH", defaultValue: "8" },
  ],
  outputs: [
    { key: "extrapolatedAuc", unit: "mg·h/L" },
    { key: "tailAuc", unit: "mg·h/L" },
    { key: "tailPercent", unit: "%" },
  ],
  compute: (raw) => {
    const aucObs = inputNumber(raw, "aucObs");
    const lastConcentration = inputNumber(raw, "lastConcentration");
    const halfLifeH = inputNumber(raw, "halfLifeH");
    requirePositive(aucObs, lastConcentration, halfLifeH);
    // 末端外推：AUC_0→∞ = AUC_0→t + C_last/k，k = ln2/t½
    const k = Math.LN2 / halfLifeH;
    const tailAuc = lastConcentration / k;
    const extrapolatedAuc = aucObs + tailAuc;
    const tailPercent = (tailAuc / extrapolatedAuc) * 100;
    ensureFinite(extrapolatedAuc, tailAuc, tailPercent);
    return { extrapolatedAuc, tailAuc, tailPercent };
  },
};

export const PK_RELATIVE_BIOAVAILABILITY_SPEC: FormulaSpec = {
  id: "pk-relative-bioavailability",
  fields: [
    { key: "aucTest", defaultValue: "80" },
    { key: "doseTest", defaultValue: "100" },
    { key: "aucRef", defaultValue: "100" },
    { key: "doseRef", defaultValue: "100" },
  ],
  outputs: [{ key: "relativePercent", unit: "%" }],
  compute: (raw) => {
    const aucTest = inputNumber(raw, "aucTest");
    const doseTest = inputNumber(raw, "doseTest");
    const aucRef = inputNumber(raw, "aucRef");
    const doseRef = inputNumber(raw, "doseRef");
    requirePositive(aucTest, doseTest, aucRef, doseRef);
    // 相对生物利用度：F_rel = (AUC_test·Dose_ref)/(AUC_ref·Dose_test) × 100%
    const relativePercent = ((aucTest * doseRef) / (aucRef * doseTest)) * 100;
    ensureFinite(relativePercent);
    return { relativePercent };
  },
};

/** 清除率与分布容积的异速缩放指数（CL ∝ 体重^0.75，V ∝ 体重^1.0） */
const ALLOMETRIC_CL_EXP = 0.75;
const ALLOMETRIC_V_EXP = 1.0;

export const ALLOMETRIC_PK_SPEC: FormulaSpec = {
  id: "allometric-pk",
  fields: [
    { key: "clearanceMlMin", defaultValue: "100" },
    { key: "volumeL", defaultValue: "50" },
    { key: "weight1Kg", defaultValue: "70" },
    { key: "weight2Kg", defaultValue: "20" },
  ],
  outputs: [
    { key: "scaledClearanceMlMin", unit: "mL/min" },
    { key: "scaledVolumeL", unit: "L" },
    { key: "halfLifeRatio" },
  ],
  compute: (raw) => {
    const clearanceMlMin = inputNumber(raw, "clearanceMlMin");
    const volumeL = inputNumber(raw, "volumeL");
    const weight1Kg = inputNumber(raw, "weight1Kg");
    const weight2Kg = inputNumber(raw, "weight2Kg");
    requirePositive(clearanceMlMin, volumeL, weight1Kg, weight2Kg);
    // 异速缩放：CL₂ = CL₁·(W₂/W₁)^0.75，V₂ = V₁·(W₂/W₁)；半衰期比 = (W₂/W₁)^(1.0−0.75)
    const ratio = weight2Kg / weight1Kg;
    const scaledClearanceMlMin = clearanceMlMin * Math.pow(ratio, ALLOMETRIC_CL_EXP);
    const scaledVolumeL = volumeL * Math.pow(ratio, ALLOMETRIC_V_EXP);
    const halfLifeRatio = Math.pow(ratio, ALLOMETRIC_V_EXP - ALLOMETRIC_CL_EXP);
    ensureFinite(scaledClearanceMlMin, scaledVolumeL, halfLifeRatio);
    return { scaledClearanceMlMin, scaledVolumeL, halfLifeRatio };
  },
};

export const PK_UNBOUND_CONCENTRATION_SPEC: FormulaSpec = {
  id: "pk-unbound-concentration",
  fields: [
    { key: "totalConcentrationMgL", defaultValue: "10" },
    { key: "proteinBindingPercent", defaultValue: "90" },
  ],
  outputs: [
    { key: "unboundConcentrationMgL", unit: "mg/L" },
    { key: "unboundFraction" },
  ],
  compute: (raw) => {
    const totalConcentrationMgL = inputNumber(raw, "totalConcentrationMgL");
    const proteinBindingPercent = inputNumber(raw, "proteinBindingPercent");
    requirePositive(totalConcentrationMgL);
    if (proteinBindingPercent < 0 || proteinBindingPercent >= 100) throw new Error("input");
    // 游离分数 f_u = 1 − 蛋白结合率，游离浓度 C_u = C_total·f_u
    const unboundFraction = 1 - proteinBindingPercent / 100;
    const unboundConcentrationMgL = totalConcentrationMgL * unboundFraction;
    ensureFinite(unboundFraction, unboundConcentrationMgL);
    return { unboundConcentrationMgL, unboundFraction };
  },
};

export const PK_TROUGH_RATIO_SPEC: FormulaSpec = {
  id: "pk-trough-ratio",
  fields: [
    { key: "halfLifeH", defaultValue: "8" },
    { key: "intervalH", defaultValue: "12" },
  ],
  outputs: [
    { key: "troughRatio" },
    { key: "accumulationFactor" },
  ],
  compute: (raw) => {
    const halfLifeH = inputNumber(raw, "halfLifeH");
    const intervalH = inputNumber(raw, "intervalH");
    requirePositive(halfLifeH, intervalH);
    // 一室线性动力学稳态谷峰比 R = exp(−k_e·τ)，k_e = ln2/t½；蓄积因子 R_acc = 1/(1 − R)
    const troughRatio = Math.exp((-Math.LN2 * intervalH) / halfLifeH);
    const accumulationFactor = 1 / (1 - troughRatio);
    ensureFinite(troughRatio, accumulationFactor);
    return { troughRatio, accumulationFactor };
  },
};

export const PK_WELL_STIRRED_SPEC: FormulaSpec = {
  id: "pk-well-stirred",
  fields: [
    { key: "liverBloodFlowMlMin", defaultValue: "1500" },
    { key: "unboundFraction", defaultValue: "0.1" },
    { key: "intrinsicClearanceMlMin", defaultValue: "1000" },
  ],
  outputs: [
    { key: "hepaticClearanceMlMin", unit: "mL/min" },
    { key: "extractionRatio" },
    { key: "hepaticClearanceLh", unit: "L/h" },
  ],
  compute: (raw) => {
    const liverBloodFlowMlMin = inputNumber(raw, "liverBloodFlowMlMin");
    const unboundFraction = inputNumber(raw, "unboundFraction");
    const intrinsicClearanceMlMin = inputNumber(raw, "intrinsicClearanceMlMin");
    requirePositive(liverBloodFlowMlMin, unboundFraction);
    requireNonNegative(intrinsicClearanceMlMin);
    if (unboundFraction > 1) throw new Error("input");
    // 肝良搅拌模型：CL_h = Q·f_u·CL_int/(Q + f_u·CL_int)，提取率 E = CL_h/Q
    const hepaticClearanceMlMin =
      (liverBloodFlowMlMin * unboundFraction * intrinsicClearanceMlMin) /
      (liverBloodFlowMlMin + unboundFraction * intrinsicClearanceMlMin);
    const extractionRatio = hepaticClearanceMlMin / liverBloodFlowMlMin;
    const hepaticClearanceLh = (hepaticClearanceMlMin * 60) / 1000;
    ensureFinite(hepaticClearanceMlMin, extractionRatio, hepaticClearanceLh);
    return { hepaticClearanceMlMin, extractionRatio, hepaticClearanceLh };
  },
};

/** 药代动力学追加公式（批次 35：达稳态时间、停止输注后浓度）。 */

export const PK_STEADY_STATE_TIME_SPEC: FormulaSpec = {
  id: "pk-steady-state-time",
  fields: [
    { key: "halfLifeH", defaultValue: "8" },
    { key: "fractionOfSteadyState", defaultValue: "0.95" },
  ],
  outputs: [
    { key: "timeToFractionH", unit: "h" },
    { key: "halfLives", unit: "t½" },
    { key: "eliminationRatePerH", unit: "h⁻¹" },
  ],
  compute: (raw) => {
    const halfLifeH = inputNumber(raw, "halfLifeH");
    const fractionOfSteadyState = inputNumber(raw, "fractionOfSteadyState");
    requirePositive(halfLifeH);
    if (!(fractionOfSteadyState > 0 && fractionOfSteadyState < 1)) throw new Error("input");
    const eliminationRatePerH = Math.LN2 / halfLifeH;
    // 达稳态比例 f 所需时间 t = −ln(1 − f)/k
    const timeToFractionH = -Math.log(1 - fractionOfSteadyState) / eliminationRatePerH;
    const halfLives = timeToFractionH / halfLifeH;
    ensureFinite(timeToFractionH, halfLives, eliminationRatePerH);
    return { timeToFractionH, halfLives, eliminationRatePerH };
  },
};

export const PK_INFUSION_STOP_SPEC: FormulaSpec = {
  id: "pk-infusion-stop",
  fields: [
    { key: "steadyStateConcMgL", defaultValue: "20" },
    { key: "halfLifeH", defaultValue: "8" },
    { key: "stopTimeH", defaultValue: "4" },
  ],
  outputs: [
    { key: "concentrationMgL", unit: "mg/L" },
    { key: "remainingPercent", unit: "%" },
  ],
  compute: (raw) => {
    const steadyStateConcMgL = inputNumber(raw, "steadyStateConcMgL");
    const halfLifeH = inputNumber(raw, "halfLifeH");
    const stopTimeH = inputNumber(raw, "stopTimeH");
    requirePositive(steadyStateConcMgL, halfLifeH);
    requireNonNegative(stopTimeH);
    const eliminationRatePerH = Math.LN2 / halfLifeH;
    // 停止输注后按一级消除衰减：C(t) = C_ss·e^(−k·t)
    const remainingFraction = Math.exp(-eliminationRatePerH * stopTimeH);
    const concentrationMgL = steadyStateConcMgL * remainingFraction;
    const remainingPercent = remainingFraction * 100;
    ensureFinite(concentrationMgL, remainingPercent);
    return { concentrationMgL, remainingPercent };
  },
};
