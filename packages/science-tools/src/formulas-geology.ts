/** 地球与地质类公式计算器（阿尔奇公式、放射性定年、地温梯度、静岩压力、有效应力、折射临界角、趋肤深度、温纳电阻率、斯托克斯沉降、震级能量）。 */

import { ensureFinite, inputNumber, requireNonNegative, requirePositive, type FormulaSpec } from "./formula-core";

const G0 = 9.80665;
const MU0 = 4 * Math.PI * 1e-7;

export const ARCHIE_WATER_SATURATION_SPEC: FormulaSpec = {
  id: "archie-water-saturation",
  fields: [
    { key: "a", defaultValue: "1" },
    { key: "m", defaultValue: "2" },
    { key: "rw", defaultValue: "0.2" },
    { key: "phi", defaultValue: "0.25" },
    { key: "rt", defaultValue: "10" },
    { key: "n", defaultValue: "2" },
  ],
  outputs: [
    { key: "sw" },
    { key: "swPercent", unit: "%" },
  ],
  compute: (raw) => {
    const a = inputNumber(raw, "a");
    const m = inputNumber(raw, "m");
    const rw = inputNumber(raw, "rw");
    const phi = inputNumber(raw, "phi");
    const rt = inputNumber(raw, "rt");
    const n = inputNumber(raw, "n");
    requirePositive(a, m, rw, rt, n);
    if (phi <= 0 || phi >= 1) throw new Error("input");
    // 阿尔奇公式：S_w = [(a·R_w)/(φ^m·R_t)]^(1/n)
    const sw = Math.pow((a * rw) / (Math.pow(phi, m) * rt), 1 / n);
    ensureFinite(sw);
    return { sw, swPercent: sw * 100 };
  },
};

export const DECAY_AGE_SPEC: FormulaSpec = {
  id: "decay-age",
  fields: [
    { key: "halfLifeYears", defaultValue: "1.25e9" },
    { key: "daughterToParent", defaultValue: "0.5" },
  ],
  outputs: [
    { key: "ageYears", unit: "a" },
    { key: "ageMa", unit: "Ma" },
    { key: "decayConstantPerYear", unit: "a⁻¹" },
  ],
  compute: (raw) => {
    const halfLifeYears = inputNumber(raw, "halfLifeYears");
    const daughterToParent = inputNumber(raw, "daughterToParent");
    requirePositive(halfLifeYears);
    requireNonNegative(daughterToParent);
    // t = t½·ln(1 + D/P)/ln2
    const ageYears = (halfLifeYears / Math.LN2) * Math.log(1 + daughterToParent);
    const decayConstantPerYear = Math.LN2 / halfLifeYears;
    ensureFinite(ageYears, decayConstantPerYear);
    return { ageYears, ageMa: ageYears / 1e6, decayConstantPerYear };
  },
};

export const GEOTHERMAL_GRADIENT_SPEC: FormulaSpec = {
  id: "geothermal-gradient",
  fields: [
    { key: "topTempC", defaultValue: "10" },
    { key: "bottomTempC", defaultValue: "40" },
    { key: "depthM", defaultValue: "1000" },
    { key: "conductivity", defaultValue: "2.5" },
  ],
  outputs: [
    { key: "gradientCPerKm", unit: "°C/km" },
    { key: "heatFlowMwM2", unit: "mW/m²" },
  ],
  compute: (raw) => {
    const topTempC = inputNumber(raw, "topTempC");
    const bottomTempC = inputNumber(raw, "bottomTempC");
    const depthM = inputNumber(raw, "depthM");
    const conductivity = inputNumber(raw, "conductivity");
    requirePositive(depthM, conductivity);
    const gradientCPerKm = ((bottomTempC - topTempC) / depthM) * 1000;
    // 一维稳态热传导：q = k·(dT/dz)
    const heatFlowMwM2 = conductivity * (gradientCPerKm / 1000) * 1000;
    ensureFinite(gradientCPerKm, heatFlowMwM2);
    return { gradientCPerKm, heatFlowMwM2 };
  },
};

export const LITHOSTATIC_PRESSURE_SPEC: FormulaSpec = {
  id: "lithostatic-pressure",
  fields: [
    { key: "depthM", defaultValue: "1000" },
    { key: "rockDensity", defaultValue: "2500" },
    { key: "waterDensity", defaultValue: "1000" },
  ],
  outputs: [
    { key: "lithostaticMpa", unit: "MPa" },
    { key: "hydrostaticMpa", unit: "MPa" },
  ],
  compute: (raw) => {
    const depthM = inputNumber(raw, "depthM");
    const rockDensity = inputNumber(raw, "rockDensity");
    const waterDensity = inputNumber(raw, "waterDensity");
    requireNonNegative(depthM);
    requirePositive(rockDensity, waterDensity);
    // σ_v = ρ·g·h；上覆岩石压力与孔隙水静水压力
    const lithostaticMpa = (rockDensity * G0 * depthM) / 1e6;
    const hydrostaticMpa = (waterDensity * G0 * depthM) / 1e6;
    ensureFinite(lithostaticMpa, hydrostaticMpa);
    return { lithostaticMpa, hydrostaticMpa };
  },
};

export const EFFECTIVE_STRESS_SPEC: FormulaSpec = {
  id: "effective-stress",
  fields: [
    { key: "totalStressMpa", defaultValue: "30" },
    { key: "porePressureMpa", defaultValue: "10" },
  ],
  outputs: [{ key: "effectiveMpa", unit: "MPa" }],
  compute: (raw) => {
    const totalStressMpa = inputNumber(raw, "totalStressMpa");
    const porePressureMpa = inputNumber(raw, "porePressureMpa");
    requireNonNegative(totalStressMpa, porePressureMpa);
    // Terzaghi 有效应力：σ' = σ − u；孔隙压力大于总应力时无物理意义
    const effectiveMpa = totalStressMpa - porePressureMpa;
    if (effectiveMpa < 0) throw new Error("input");
    ensureFinite(effectiveMpa);
    return { effectiveMpa };
  },
};

export const CRITICAL_ANGLE_SPEC: FormulaSpec = {
  id: "critical-angle",
  fields: [
    { key: "upperVelocity", defaultValue: "2" },
    { key: "lowerVelocity", defaultValue: "4" },
  ],
  outputs: [
    { key: "criticalAngleDeg", unit: "°" },
    { key: "sinCritical" },
  ],
  compute: (raw) => {
    const upperVelocity = inputNumber(raw, "upperVelocity");
    const lowerVelocity = inputNumber(raw, "lowerVelocity");
    requirePositive(upperVelocity, lowerVelocity);
    // 临界角仅在由低速层射向高速层时存在（折射角 90°）
    if (upperVelocity > lowerVelocity) throw new Error("input");
    const sinCritical = upperVelocity / lowerVelocity;
    const criticalAngleDeg = (Math.asin(Math.min(1, sinCritical)) * 180) / Math.PI;
    ensureFinite(sinCritical, criticalAngleDeg);
    return { criticalAngleDeg, sinCritical };
  },
};

export const SEISMIC_SKIN_DEPTH_SPEC: FormulaSpec = {
  id: "seismic-skin-depth",
  fields: [
    { key: "resistivityOhmM", defaultValue: "100" },
    { key: "frequencyHz", defaultValue: "1" },
  ],
  outputs: [
    { key: "skinDepthM", unit: "m" },
    { key: "skinDepthKm", unit: "km" },
  ],
  compute: (raw) => {
    const resistivityOhmM = inputNumber(raw, "resistivityOhmM");
    const frequencyHz = inputNumber(raw, "frequencyHz");
    requirePositive(resistivityOhmM, frequencyHz);
    // 电磁法趋肤深度：δ = √(ρ/(π·f·μ₀))
    const skinDepthM = Math.sqrt(resistivityOhmM / (Math.PI * frequencyHz * MU0));
    ensureFinite(skinDepthM);
    return { skinDepthM, skinDepthKm: skinDepthM / 1000 };
  },
};

export const WENNER_RESISTIVITY_SPEC: FormulaSpec = {
  id: "wenner-resistivity",
  fields: [
    { key: "spacingM", defaultValue: "10" },
    { key: "resistanceOhm", defaultValue: "0.5" },
  ],
  outputs: [{ key: "apparentResistivityOhmM", unit: "Ω·m" }],
  compute: (raw) => {
    const spacingM = inputNumber(raw, "spacingM");
    const resistanceOhm = inputNumber(raw, "resistanceOhm");
    requirePositive(spacingM, resistanceOhm);
    // 温纳四极装置：ρ_a = 2π·a·R
    const apparentResistivityOhmM = 2 * Math.PI * spacingM * resistanceOhm;
    ensureFinite(apparentResistivityOhmM);
    return { apparentResistivityOhmM };
  },
};

export const STOKES_SETTLING_SPEC: FormulaSpec = {
  id: "stokes-settling",
  fields: [
    { key: "particleDensity", defaultValue: "2650" },
    { key: "fluidDensity", defaultValue: "1000" },
    { key: "diameterM", defaultValue: "0.0001" },
    { key: "viscosityPaS", defaultValue: "0.001" },
  ],
  outputs: [
    { key: "settlingVelocityMs", unit: "m/s" },
    { key: "settlingMmPerS", unit: "mm/s" },
    { key: "reynolds" },
  ],
  compute: (raw) => {
    const particleDensity = inputNumber(raw, "particleDensity");
    const fluidDensity = inputNumber(raw, "fluidDensity");
    const diameterM = inputNumber(raw, "diameterM");
    const viscosityPaS = inputNumber(raw, "viscosityPaS");
    requirePositive(fluidDensity, diameterM, viscosityPaS);
    if (particleDensity <= fluidDensity) throw new Error("input");
    // 斯托克斯沉降：v = (ρ_p − ρ_f)·g·d²/(18η)
    const settlingVelocityMs = ((particleDensity - fluidDensity) * G0 * diameterM * diameterM) / (18 * viscosityPaS);
    const reynolds = (fluidDensity * settlingVelocityMs * diameterM) / viscosityPaS;
    ensureFinite(settlingVelocityMs, reynolds);
    return { settlingVelocityMs, settlingMmPerS: settlingVelocityMs * 1000, reynolds };
  },
};

export const MAGNITUDE_ENERGY_SPEC: FormulaSpec = {
  id: "magnitude-energy",
  fields: [{ key: "magnitude", defaultValue: "5" }],
  outputs: [
    { key: "energyJ", unit: "J" },
    { key: "tntTons", unit: "t TNT" },
  ],
  compute: (raw) => {
    const magnitude = inputNumber(raw, "magnitude");
    if (magnitude < -2 || magnitude > 12) throw new Error("input");
    // 古登堡-里克特能量关系：log10 E = 4.8 + 1.5 M（E 单位 J）
    const energyJ = Math.pow(10, 4.8 + 1.5 * magnitude);
    const tntTons = energyJ / 4.184e9;
    ensureFinite(energyJ, tntTons);
    return { energyJ, tntTons };
  },
};
