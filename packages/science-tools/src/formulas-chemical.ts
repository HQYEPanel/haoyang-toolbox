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

export const HEAT_TRANSFER_AREA_SPEC: FormulaSpec = {
  id: "heat-transfer-area",
  fields: [
    { key: "dutyKw", defaultValue: "100" },
    { key: "uValue", defaultValue: "500" },
    { key: "lmtdK", defaultValue: "40" },
  ],
  outputs: [{ key: "area", unit: "m²" }],
  compute: (raw) => {
    const dutyKw = inputNumber(raw, "dutyKw");
    const uValue = inputNumber(raw, "uValue");
    const lmtdK = inputNumber(raw, "lmtdK");
    requirePositive(dutyKw, uValue, lmtdK);
    // Q(kW)×1000 = U(W/(m²·K))·A(m²)·ΔT(K)
    const area = (dutyKw * 1000) / (uValue * lmtdK);
    ensureFinite(area);
    return { area };
  },
};

export const FENSKE_MINIMUM_STAGES_SPEC: FormulaSpec = {
  id: "fenske-minimum-stages",
  fields: [
    { key: "xLkD", defaultValue: "0.95" },
    { key: "xHkD", defaultValue: "0.05" },
    { key: "xLkB", defaultValue: "0.05" },
    { key: "xHkB", defaultValue: "0.95" },
    { key: "alphaAvg", defaultValue: "2.5" },
  ],
  outputs: [{ key: "minStages" }],
  compute: (raw) => {
    const xLkD = inputNumber(raw, "xLkD");
    const xHkD = inputNumber(raw, "xHkD");
    const xLkB = inputNumber(raw, "xLkB");
    const xHkB = inputNumber(raw, "xHkB");
    const alphaAvg = inputNumber(raw, "alphaAvg");
    requirePositive(xLkD, xHkD, xLkB, xHkB);
    if (alphaAvg <= 1) throw new Error("input");
    // Fenske：N_min = ln[(x_LK/x_HK)_D × (x_HK/x_LK)_B] / ln α_avg
    const ratio = (xLkD / xHkD) * (xHkB / xLkB);
    const minStages = Math.log(ratio) / Math.log(alphaAvg);
    ensureFinite(minStages);
    return { minStages };
  },
};

export const RAOULT_BUBBLE_SPEC: FormulaSpec = {
  id: "raoult-bubble",
  fields: [
    { key: "x1", defaultValue: "0.4" },
    { key: "p1Sat", defaultValue: "100" },
    { key: "p2Sat", defaultValue: "40" },
  ],
  outputs: [
    { key: "bubblePressure", unit: "kPa" },
    { key: "y1Percent", unit: "%" },
  ],
  compute: (raw) => {
    const x1 = inputNumber(raw, "x1");
    const p1Sat = inputNumber(raw, "p1Sat");
    const p2Sat = inputNumber(raw, "p2Sat");
    requirePositive(p1Sat, p2Sat);
    if (x1 < 0 || x1 > 1) throw new Error("input");
    const bubblePressure = x1 * p1Sat + (1 - x1) * p2Sat;
    const y1Percent = ((x1 * p1Sat) / bubblePressure) * 100;
    ensureFinite(bubblePressure, y1Percent);
    return { bubblePressure, y1Percent };
  },
};

export const RESIDENCE_TIME_SPEC: FormulaSpec = {
  id: "residence-time",
  fields: [
    { key: "volume", defaultValue: "1000" },
    { key: "flow", defaultValue: "50" },
  ],
  outputs: [
    { key: "tauMin", unit: "min" },
    { key: "tauS", unit: "s" },
  ],
  compute: (raw) => {
    const volume = inputNumber(raw, "volume");
    const flow = inputNumber(raw, "flow");
    requirePositive(volume, flow);
    const tauMin = volume / flow;
    const tauS = tauMin * 60;
    ensureFinite(tauMin, tauS);
    return { tauMin, tauS };
  },
};

export const PRANDTL_NUMBER_SPEC: FormulaSpec = {
  id: "prandtl-number",
  fields: [
    { key: "viscosity", defaultValue: "0.001" },
    { key: "cp", defaultValue: "4180" },
    { key: "conductivity", defaultValue: "0.6" },
  ],
  outputs: [{ key: "prandtl" }],
  compute: (raw) => {
    const viscosity = inputNumber(raw, "viscosity");
    const cp = inputNumber(raw, "cp");
    const conductivity = inputNumber(raw, "conductivity");
    requirePositive(viscosity, cp, conductivity);
    // Pr = μ·c_p / k
    const prandtl = (viscosity * cp) / conductivity;
    ensureFinite(prandtl);
    return { prandtl };
  },
};

export const EFFECTIVENESS_NTU_SPEC: FormulaSpec = {
  id: "effectiveness-ntu",
  fields: [
    { key: "ntu", defaultValue: "2.5" },
    { key: "capacityRatio", defaultValue: "0.5" },
  ],
  outputs: [{ key: "effectiveness" }],
  compute: (raw) => {
    const ntu = inputNumber(raw, "ntu");
    const capacityRatio = inputNumber(raw, "capacityRatio");
    requirePositive(ntu);
    if (capacityRatio < 0 || capacityRatio > 1) throw new Error("input");
    // 逆流换热器 ε-NTU；Cr = 1 时取极限 NTU/(1 + NTU)
    let effectiveness: number;
    if (Math.abs(1 - capacityRatio) < 1e-9) {
      effectiveness = ntu / (1 + ntu);
    } else {
      const expTerm = Math.exp(-ntu * (1 - capacityRatio));
      effectiveness = (1 - expTerm) / (1 - capacityRatio * expTerm);
    }
    ensureFinite(effectiveness);
    return { effectiveness };
  },
};

export const DEW_PRESSURE_SPEC: FormulaSpec = {
  id: "dew-pressure",
  fields: [
    { key: "y1", defaultValue: "0.4" },
    { key: "p1SatKpa", defaultValue: "100" },
    { key: "p2SatKpa", defaultValue: "40" },
  ],
  outputs: [
    { key: "dewPressureKpa", unit: "kPa" },
    { key: "liquidX1Percent", unit: "%" },
  ],
  compute: (raw) => {
    const y1 = inputNumber(raw, "y1");
    const p1SatKpa = inputNumber(raw, "p1SatKpa");
    const p2SatKpa = inputNumber(raw, "p2SatKpa");
    requirePositive(p1SatKpa, p2SatKpa);
    if (y1 <= 0 || y1 >= 1) throw new Error("input");
    // 理想溶液露点：1/P = y₁/P₁ˢᵃᵗ + y₂/P₂ˢᵃᵗ，液相 x₁ = y₁·P/P₁ˢᵃᵗ
    const dewPressureKpa = 1 / (y1 / p1SatKpa + (1 - y1) / p2SatKpa);
    const liquidX1Percent = ((y1 * dewPressureKpa) / p1SatKpa) * 100;
    ensureFinite(dewPressureKpa, liquidX1Percent);
    return { dewPressureKpa, liquidX1Percent };
  },
};

export const LANGMUIR_ADSORPTION_SPEC: FormulaSpec = {
  id: "langmuir-adsorption",
  fields: [
    { key: "qMax", defaultValue: "100" },
    { key: "kLangmuir", defaultValue: "0.5" },
    { key: "concentration", defaultValue: "10" },
  ],
  outputs: [
    { key: "qeMgPerG", unit: "mg/g" },
    { key: "coveragePercent", unit: "%" },
  ],
  compute: (raw) => {
    const qMax = inputNumber(raw, "qMax");
    const kLangmuir = inputNumber(raw, "kLangmuir");
    const concentration = inputNumber(raw, "concentration");
    requirePositive(qMax);
    requireNonNegative(kLangmuir, concentration);
    // Langmuir 等温式：q_e = q_max·K·C/(1 + K·C)
    const kc = kLangmuir * concentration;
    const qeMgPerG = (qMax * kc) / (1 + kc);
    const coveragePercent = (kc / (1 + kc)) * 100;
    ensureFinite(qeMgPerG, coveragePercent);
    return { qeMgPerG, coveragePercent };
  },
};

export const MIXING_STREAMS_SPEC: FormulaSpec = {
  id: "mixing-streams",
  fields: [
    { key: "flow1", defaultValue: "100" },
    { key: "fraction1", defaultValue: "0.2" },
    { key: "temp1C", defaultValue: "80" },
    { key: "flow2", defaultValue: "50" },
    { key: "fraction2", defaultValue: "0.5" },
    { key: "temp2C", defaultValue: "20" },
  ],
  outputs: [
    { key: "totalFlow", unit: "kg/s" },
    { key: "mixedFraction" },
    { key: "mixedTempC", unit: "°C" },
  ],
  compute: (raw) => {
    const flow1 = inputNumber(raw, "flow1");
    const fraction1 = inputNumber(raw, "fraction1");
    const temp1C = inputNumber(raw, "temp1C");
    const flow2 = inputNumber(raw, "flow2");
    const fraction2 = inputNumber(raw, "fraction2");
    const temp2C = inputNumber(raw, "temp2C");
    requireNonNegative(flow1, flow2);
    const totalFlow = flow1 + flow2;
    if (totalFlow <= 0) throw new Error("input");
    if (fraction1 < 0 || fraction1 > 1 || fraction2 < 0 || fraction2 > 1) throw new Error("input");
    // 绝热混合：按流量加权求组成与温度
    const mixedFraction = (flow1 * fraction1 + flow2 * fraction2) / totalFlow;
    const mixedTempC = (flow1 * temp1C + flow2 * temp2C) / totalFlow;
    ensureFinite(mixedFraction, mixedTempC);
    return { totalFlow, mixedFraction, mixedTempC };
  },
};

export const SCHMIDT_NUMBER_SPEC: FormulaSpec = {
  id: "schmidt-number",
  fields: [
    { key: "dynamicViscosityPaS", defaultValue: "0.001" },
    { key: "densityKgM3", defaultValue: "1000" },
    { key: "massDiffusivityM2S", defaultValue: "1e-9" },
  ],
  outputs: [{ key: "schmidt" }],
  compute: (raw) => {
    const dynamicViscosityPaS = inputNumber(raw, "dynamicViscosityPaS");
    const densityKgM3 = inputNumber(raw, "densityKgM3");
    const massDiffusivityM2S = inputNumber(raw, "massDiffusivityM2S");
    requirePositive(dynamicViscosityPaS, densityKgM3, massDiffusivityM2S);
    // 施密特数 Sc = μ/(ρ·D)
    const schmidt = dynamicViscosityPaS / (densityKgM3 * massDiffusivityM2S);
    ensureFinite(schmidt);
    return { schmidt };
  },
};

export const PECLET_NUMBER_SPEC: FormulaSpec = {
  id: "peclet-number",
  fields: [
    { key: "velocityMs", defaultValue: "0.001" },
    { key: "lengthM", defaultValue: "0.01" },
    { key: "diffusivityM2S", defaultValue: "1e-9" },
  ],
  outputs: [{ key: "peclet" }],
  compute: (raw) => {
    const velocityMs = inputNumber(raw, "velocityMs");
    const lengthM = inputNumber(raw, "lengthM");
    const diffusivityM2S = inputNumber(raw, "diffusivityM2S");
    requireNonNegative(velocityMs);
    requirePositive(lengthM, diffusivityM2S);
    // 佩克莱数 Pe = v·L/D（对流与扩散之比）
    const peclet = (velocityMs * lengthM) / diffusivityM2S;
    ensureFinite(peclet);
    return { peclet };
  },
};

export const DAMKOHLER_NUMBER_SPEC: FormulaSpec = {
  id: "damkohler-number",
  fields: [
    { key: "rateConstant", defaultValue: "0.5" },
    { key: "reactorVolumeL", defaultValue: "1000" },
    { key: "flowLPerH", defaultValue: "100" },
  ],
  outputs: [
    { key: "damkohler" },
    { key: "conversionPercent", unit: "%" },
  ],
  compute: (raw) => {
    const rateConstant = inputNumber(raw, "rateConstant");
    const reactorVolumeL = inputNumber(raw, "reactorVolumeL");
    const flowLPerH = inputNumber(raw, "flowLPerH");
    requireNonNegative(rateConstant);
    requirePositive(reactorVolumeL, flowLPerH);
    // 连续搅拌釜（CSTR）一级反应：Da = k·V/Q，转化率 X = Da/(1 + Da)
    const damkohler = (rateConstant * reactorVolumeL) / flowLPerH;
    const conversionPercent = (damkohler / (1 + damkohler)) * 100;
    ensureFinite(damkohler, conversionPercent);
    return { damkohler, conversionPercent };
  },
};

export const SENSIBLE_HEAT_SPEC: FormulaSpec = {
  id: "sensible-heat",
  fields: [
    { key: "massFlowKgPerH", defaultValue: "1000" },
    { key: "specificHeatKjKgK", defaultValue: "4.18" },
    { key: "deltaTK", defaultValue: "20" },
  ],
  outputs: [
    { key: "dutyKw", unit: "kW" },
    { key: "dutyKjPerH", unit: "kJ/h" },
  ],
  compute: (raw) => {
    const massFlowKgPerH = inputNumber(raw, "massFlowKgPerH");
    const specificHeatKjKgK = inputNumber(raw, "specificHeatKjKgK");
    const deltaTK = inputNumber(raw, "deltaTK");
    requireNonNegative(massFlowKgPerH);
    requirePositive(specificHeatKjKgK);
    // 显热负荷：Q = ṁ·c_p·ΔT（ΔT 为负表示放热）
    const dutyKjPerH = massFlowKgPerH * specificHeatKjKgK * deltaTK;
    const dutyKw = dutyKjPerH / 3600;
    ensureFinite(dutyKjPerH, dutyKw);
    return { dutyKw, dutyKjPerH };
  },
};

export const CSTR_FIRST_ORDER_SPEC: FormulaSpec = {
  id: "cstr-first-order",
  fields: [
    { key: "rateConstantPerS", defaultValue: "0.1" },
    { key: "residenceTimeS", defaultValue: "30" },
  ],
  outputs: [
    { key: "damkohler" },
    { key: "conversionPercent", unit: "%" },
  ],
  compute: (raw) => {
    const rateConstantPerS = inputNumber(raw, "rateConstantPerS");
    const residenceTimeS = inputNumber(raw, "residenceTimeS");
    requirePositive(rateConstantPerS, residenceTimeS);
    // 一级反应 CSTR：Da = k·τ，转化率 X = Da/(1 + Da)
    const damkohler = rateConstantPerS * residenceTimeS;
    const conversionPercent = (damkohler / (1 + damkohler)) * 100;
    ensureFinite(damkohler, conversionPercent);
    return { damkohler, conversionPercent };
  },
};

export const PFR_FIRST_ORDER_SPEC: FormulaSpec = {
  id: "pfr-first-order",
  fields: [
    { key: "rateConstantPerS", defaultValue: "0.1" },
    { key: "residenceTimeS", defaultValue: "30" },
  ],
  outputs: [
    { key: "damkohler" },
    { key: "conversionPercent", unit: "%" },
  ],
  compute: (raw) => {
    const rateConstantPerS = inputNumber(raw, "rateConstantPerS");
    const residenceTimeS = inputNumber(raw, "residenceTimeS");
    requirePositive(rateConstantPerS, residenceTimeS);
    // 一级反应 PFR：Da = k·τ，转化率 X = 1 − exp(−Da)
    const damkohler = rateConstantPerS * residenceTimeS;
    const conversionPercent = (1 - Math.exp(-damkohler)) * 100;
    ensureFinite(damkohler, conversionPercent);
    return { damkohler, conversionPercent };
  },
};

export const LATENT_HEAT_SPEC: FormulaSpec = {
  id: "latent-heat",
  fields: [
    { key: "massFlowKgH", defaultValue: "1000" },
    { key: "latentHeatKjKg", defaultValue: "2257" },
  ],
  outputs: [
    { key: "dutyKw", unit: "kW" },
    { key: "dutyKjPerH", unit: "kJ/h" },
  ],
  compute: (raw) => {
    const massFlowKgH = inputNumber(raw, "massFlowKgH");
    const latentHeatKjKg = inputNumber(raw, "latentHeatKjKg");
    requireNonNegative(massFlowKgH);
    requirePositive(latentHeatKjKg);
    // 相变潜热负荷：Q = ṁ·L；默认 2257 kJ/kg 为 100°C 水汽化潜热
    const dutyKjPerH = massFlowKgH * latentHeatKjKg;
    const dutyKw = dutyKjPerH / 3600;
    ensureFinite(dutyKjPerH, dutyKw);
    return { dutyKw, dutyKjPerH };
  },
};

export const COUNTERFLOW_EFFECTIVENESS_SPEC: FormulaSpec = {
  id: "counterflow-effectiveness",
  fields: [
    { key: "ntu", defaultValue: "2.5" },
    { key: "capacityRatio", defaultValue: "0.5" },
  ],
  outputs: [
    { key: "effectiveness" },
    { key: "effectivenessPercent", unit: "%" },
  ],
  compute: (raw) => {
    const ntu = inputNumber(raw, "ntu");
    const capacityRatio = inputNumber(raw, "capacityRatio");
    requirePositive(ntu);
    if (capacityRatio < 0 || capacityRatio > 1) throw new Error("input");
    let effectiveness: number;
    if (Math.abs(capacityRatio - 1) < 1e-12) {
      // Cr = 1 的极限形式：ε = NTU/(1 + NTU)
      effectiveness = ntu / (1 + ntu);
    } else {
      const expTerm = Math.exp(-ntu * (1 - capacityRatio));
      // 逆流换热器：ε = [1 − exp(−NTU(1 − Cr))]/[1 − Cr·exp(−NTU(1 − Cr))]
      effectiveness = (1 - expTerm) / (1 - capacityRatio * expTerm);
    }
    const effectivenessPercent = effectiveness * 100;
    ensureFinite(effectiveness, effectivenessPercent);
    return { effectiveness, effectivenessPercent };
  },
};

export const LAMINAR_PIPE_LOSS_SPEC: FormulaSpec = {
  id: "laminar-pipe-loss",
  fields: [
    { key: "viscosityPaS", defaultValue: "0.001" },
    { key: "lengthM", defaultValue: "10" },
    { key: "flowM3S", defaultValue: "0.0001" },
    { key: "diameterMm", defaultValue: "10" },
  ],
  outputs: [
    { key: "pressureDropPa", unit: "Pa" },
    { key: "pressureDropKpa", unit: "kPa" },
  ],
  compute: (raw) => {
    const viscosityPaS = inputNumber(raw, "viscosityPaS");
    const lengthM = inputNumber(raw, "lengthM");
    const flowM3S = inputNumber(raw, "flowM3S");
    const diameterMm = inputNumber(raw, "diameterMm");
    requirePositive(viscosityPaS, lengthM, flowM3S, diameterMm);
    const dM = diameterMm / 1000;
    // 圆管层流哈根-泊肃叶方程：ΔP = 128·μ·L·Q/(π·d⁴)
    const pressureDropPa = (128 * viscosityPaS * lengthM * flowM3S) / (Math.PI * Math.pow(dM, 4));
    const pressureDropKpa = pressureDropPa / 1000;
    ensureFinite(pressureDropPa, pressureDropKpa);
    return { pressureDropPa, pressureDropKpa };
  },
};

export const MASS_FRACTION_MIXING_SPEC: FormulaSpec = {
  id: "mass-fraction-mixing",
  fields: [
    { key: "massFlow1KgH", defaultValue: "100" },
    { key: "fraction1", defaultValue: "0.2" },
    { key: "massFlow2KgH", defaultValue: "300" },
    { key: "fraction2", defaultValue: "0.6" },
  ],
  outputs: [
    { key: "totalMassFlowKgH", unit: "kg/h" },
    { key: "mixedFraction" },
    { key: "mixedFractionPercent", unit: "%" },
  ],
  compute: (raw) => {
    const massFlow1KgH = inputNumber(raw, "massFlow1KgH");
    const fraction1 = inputNumber(raw, "fraction1");
    const massFlow2KgH = inputNumber(raw, "massFlow2KgH");
    const fraction2 = inputNumber(raw, "fraction2");
    requireNonNegative(massFlow1KgH, massFlow2KgH);
    if (fraction1 < 0 || fraction1 > 1 || fraction2 < 0 || fraction2 > 1) throw new Error("input");
    const totalMassFlowKgH = massFlow1KgH + massFlow2KgH;
    if (totalMassFlowKgH <= 0) throw new Error("input");
    // 两股物流混合：w = (ṁ₁w₁ + ṁ₂w₂)/(ṁ₁ + ṁ₂)
    const mixedFraction = (massFlow1KgH * fraction1 + massFlow2KgH * fraction2) / totalMassFlowKgH;
    const mixedFractionPercent = mixedFraction * 100;
    ensureFinite(totalMassFlowKgH, mixedFraction, mixedFractionPercent);
    return { totalMassFlowKgH, mixedFraction, mixedFractionPercent };
  },
};

export const RAOULT_DEW_PRESSURE_SPEC: FormulaSpec = {
  id: "raoult-dew-pressure",
  fields: [
    { key: "vaporFrac1", defaultValue: "0.4" },
    { key: "psat1Kpa", defaultValue: "50" },
    { key: "psat2Kpa", defaultValue: "20" },
  ],
  outputs: [
    { key: "dewPressureKpa", unit: "kPa" },
    { key: "liquidFrac1" },
  ],
  compute: (raw) => {
    const vaporFrac1 = inputNumber(raw, "vaporFrac1");
    const psat1Kpa = inputNumber(raw, "psat1Kpa");
    const psat2Kpa = inputNumber(raw, "psat2Kpa");
    if (vaporFrac1 < 0 || vaporFrac1 > 1) throw new Error("input");
    requirePositive(psat1Kpa, psat2Kpa);
    const vaporFrac2 = 1 - vaporFrac1;
    // 理想二元溶液露点压力：P = 1/(y₁/P₁ˢᵃᵗ + y₂/P₂ˢᵃᵗ)，液相组成 x₁ = y₁·P/P₁ˢᵃᵗ
    const dewPressureKpa = 1 / (vaporFrac1 / psat1Kpa + vaporFrac2 / psat2Kpa);
    const liquidFrac1 = (vaporFrac1 * dewPressureKpa) / psat1Kpa;
    ensureFinite(dewPressureKpa, liquidFrac1);
    return { dewPressureKpa, liquidFrac1 };
  },
};

/** 水的 Antoine 常数（1–100 °C，mmHg）：log₁₀P = A − B/(C + T) */
const WATER_ANTOINE_A = 8.07131;
const WATER_ANTOINE_B = 1730.63;
const WATER_ANTOINE_C = 233.426;
/** mmHg 转 kPa */
const MMHG_TO_KPA = 0.133322368;

export const ANTOINE_WATER_SPEC: FormulaSpec = {
  id: "antoine-water",
  fields: [{ key: "tempC", defaultValue: "100" }],
  outputs: [
    { key: "pressureMmhg", unit: "mmHg" },
    { key: "pressureKpa", unit: "kPa" },
  ],
  compute: (raw) => {
    const tempC = inputNumber(raw, "tempC");
    if (tempC < -50 || tempC > 300) throw new Error("input");
    const denominator = WATER_ANTOINE_C + tempC;
    if (denominator <= 0) throw new Error("input");
    // Antoine 方程（水，1–100 °C 参数）：log₁₀(P/mmHg) = A − B/(C + T)
    const logP = WATER_ANTOINE_A - WATER_ANTOINE_B / denominator;
    const pressureMmhg = Math.pow(10, logP);
    const pressureKpa = pressureMmhg * MMHG_TO_KPA;
    ensureFinite(pressureMmhg, pressureKpa);
    return { pressureMmhg, pressureKpa };
  },
};

export const RELATIVE_VOLATILITY_Y_SPEC: FormulaSpec = {
  id: "relative-volatility-y",
  fields: [
    { key: "relativeVolatility", defaultValue: "2.5" },
    { key: "liquidFracX", defaultValue: "0.3" },
  ],
  outputs: [
    { key: "vaporFracY" },
    { key: "vaporFracPercent", unit: "%" },
  ],
  compute: (raw) => {
    const relativeVolatility = inputNumber(raw, "relativeVolatility");
    const liquidFracX = inputNumber(raw, "liquidFracX");
    requirePositive(relativeVolatility);
    if (liquidFracX < 0 || liquidFracX > 1) throw new Error("input");
    // 恒相对挥发度平衡曲线：y = αx/(1 + (α − 1)x)
    const vaporFracY = (relativeVolatility * liquidFracX) / (1 + (relativeVolatility - 1) * liquidFracX);
    const vaporFracPercent = vaporFracY * 100;
    ensureFinite(vaporFracY, vaporFracPercent);
    return { vaporFracY, vaporFracPercent };
  },
};
