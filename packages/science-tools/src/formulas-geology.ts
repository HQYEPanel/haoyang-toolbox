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

const GRAV = 6.6743e-11;

export const BOUGUER_SLAB_SPEC: FormulaSpec = {
  id: "bouguer-slab",
  fields: [
    { key: "densityKgM3", defaultValue: "2670" },
    { key: "thicknessM", defaultValue: "100" },
  ],
  outputs: [{ key: "slabCorrectionMgal", unit: "mGal" }],
  compute: (raw) => {
    const densityKgM3 = inputNumber(raw, "densityKgM3");
    const thicknessM = inputNumber(raw, "thicknessM");
    requirePositive(densityKgM3, thicknessM);
    // 无限大水平板重力校正：Δg = 2π·G·ρ·t（m/s² 换算为 mGal：×10⁵）
    const slabCorrectionMgal = 2 * Math.PI * GRAV * densityKgM3 * thicknessM * 1e5;
    ensureFinite(slabCorrectionMgal);
    return { slabCorrectionMgal };
  },
};

export const POROSITY_DENSITY_SPEC: FormulaSpec = {
  id: "porosity-density",
  fields: [
    { key: "bulkDensity", defaultValue: "2.35" },
    { key: "matrixDensity", defaultValue: "2.65" },
  ],
  outputs: [{ key: "porosityPercent", unit: "%" }],
  compute: (raw) => {
    const bulkDensity = inputNumber(raw, "bulkDensity");
    const matrixDensity = inputNumber(raw, "matrixDensity");
    requirePositive(bulkDensity, matrixDensity);
    if (bulkDensity > matrixDensity) throw new Error("input");
    // 密度孔隙度：φ = 1 − ρ_b/ρ_m
    const porosityPercent = (1 - bulkDensity / matrixDensity) * 100;
    ensureFinite(porosityPercent);
    return { porosityPercent };
  },
};

export const DARCY_VELOCITY_SPEC: FormulaSpec = {
  id: "darcy-velocity",
  fields: [
    { key: "hydraulicConductivity", defaultValue: "1e-5" },
    { key: "headDifference", defaultValue: "2" },
    { key: "lengthM", defaultValue: "100" },
    { key: "effectivePorosity", defaultValue: "0.2" },
  ],
  outputs: [
    { key: "hydraulicGradient" },
    { key: "darcyVelocityMs", unit: "m/s" },
    { key: "seepageVelocityMs", unit: "m/s" },
  ],
  compute: (raw) => {
    const k = inputNumber(raw, "hydraulicConductivity");
    const headDifference = inputNumber(raw, "headDifference");
    const lengthM = inputNumber(raw, "lengthM");
    const effectivePorosity = inputNumber(raw, "effectivePorosity");
    requirePositive(k, lengthM);
    if (effectivePorosity <= 0 || effectivePorosity > 1) throw new Error("input");
    // 达西定律：q = K·i，i = Δh/L；实际渗流速度 v = q/n_e
    const hydraulicGradient = headDifference / lengthM;
    const darcyVelocityMs = k * hydraulicGradient;
    const seepageVelocityMs = darcyVelocityMs / effectivePorosity;
    ensureFinite(hydraulicGradient, darcyVelocityMs, seepageVelocityMs);
    return { hydraulicGradient, darcyVelocityMs, seepageVelocityMs };
  },
};

export const SLOPE_FACTOR_SPEC: FormulaSpec = {
  id: "slope-factor",
  fields: [
    { key: "cohesionKpa", defaultValue: "10" },
    { key: "unitWeightKnM3", defaultValue: "18" },
    { key: "depthM", defaultValue: "5" },
    { key: "slopeAngleDeg", defaultValue: "30" },
    { key: "frictionAngleDeg", defaultValue: "30" },
  ],
  outputs: [{ key: "factorOfSafety" }],
  compute: (raw) => {
    const cohesionKpa = inputNumber(raw, "cohesionKpa");
    const unitWeightKnM3 = inputNumber(raw, "unitWeightKnM3");
    const depthM = inputNumber(raw, "depthM");
    const slopeAngleDeg = inputNumber(raw, "slopeAngleDeg");
    const frictionAngleDeg = inputNumber(raw, "frictionAngleDeg");
    requireNonNegative(cohesionKpa);
    requirePositive(unitWeightKnM3, depthM);
    if (slopeAngleDeg <= 0 || slopeAngleDeg >= 90) throw new Error("input");
    if (frictionAngleDeg < 0 || frictionAngleDeg >= 90) throw new Error("input");
    const beta = (slopeAngleDeg * Math.PI) / 180;
    const phi = (frictionAngleDeg * Math.PI) / 180;
    // 无限边坡（干燥、无地下水）：FS = c/(γ·z·sinβ·cosβ) + tanφ/tanβ
    const cohesiveTerm = cohesionKpa / (unitWeightKnM3 * depthM * Math.sin(beta) * Math.cos(beta));
    const frictionTerm = Math.tan(phi) / Math.tan(beta);
    const factorOfSafety = cohesiveTerm + frictionTerm;
    ensureFinite(factorOfSafety);
    return { factorOfSafety };
  },
};

export const HYDRAULIC_CONDUCTIVITY_SPEC: FormulaSpec = {
  id: "hydraulic-conductivity",
  fields: [
    { key: "conductivityMs", defaultValue: "1e-5" },
    { key: "thicknessM", defaultValue: "20" },
  ],
  outputs: [
    { key: "transmissivityM2S", unit: "m²/s" },
    { key: "transmissivityM2Day", unit: "m²/d" },
  ],
  compute: (raw) => {
    const conductivityMs = inputNumber(raw, "conductivityMs");
    const thicknessM = inputNumber(raw, "thicknessM");
    requirePositive(conductivityMs, thicknessM);
    // 导水系数 T = K·b
    const transmissivityM2S = conductivityMs * thicknessM;
    const transmissivityM2Day = transmissivityM2S * 86400;
    ensureFinite(transmissivityM2S, transmissivityM2Day);
    return { transmissivityM2S, transmissivityM2Day };
  },
};

export const REFRACTION_DEPTH_SPEC: FormulaSpec = {
  id: "refraction-depth",
  fields: [
    { key: "upperVelocity", defaultValue: "2" },
    { key: "lowerVelocity", defaultValue: "4" },
    { key: "interceptTimeMs", defaultValue: "200" },
  ],
  outputs: [
    { key: "depthM", unit: "m" },
    { key: "criticalAngleDeg", unit: "°" },
  ],
  compute: (raw) => {
    const upperVelocity = inputNumber(raw, "upperVelocity");
    const lowerVelocity = inputNumber(raw, "lowerVelocity");
    const interceptTimeMs = inputNumber(raw, "interceptTimeMs");
    requirePositive(upperVelocity, lowerVelocity);
    requireNonNegative(interceptTimeMs);
    if (upperVelocity >= lowerVelocity) throw new Error("input");
    // 折射法：t_i = 2h·cosθ_c/v₁ → h = t_i·v₁/(2·cosθ_c)，θ_c = asin(v₁/v₂)
    const sinCritical = upperVelocity / lowerVelocity;
    const criticalAngleDeg = (Math.asin(sinCritical) * 180) / Math.PI;
    const cosCritical = Math.sqrt(1 - sinCritical * sinCritical);
    const depthM = ((interceptTimeMs / 1000) * upperVelocity * 1000) / (2 * cosCritical);
    ensureFinite(depthM, criticalAngleDeg);
    return { depthM, criticalAngleDeg };
  },
};

export const PWAVE_VELOCITY_SPEC: FormulaSpec = {
  id: "pwave-velocity",
  fields: [
    { key: "bulkModulusGpa", defaultValue: "45" },
    { key: "shearModulusGpa", defaultValue: "30" },
    { key: "densityKgM3", defaultValue: "2700" },
  ],
  outputs: [
    { key: "vpMs", unit: "m/s" },
    { key: "vsMs", unit: "m/s" },
    { key: "poissonRatio" },
  ],
  compute: (raw) => {
    const bulkModulusGpa = inputNumber(raw, "bulkModulusGpa");
    const shearModulusGpa = inputNumber(raw, "shearModulusGpa");
    const densityKgM3 = inputNumber(raw, "densityKgM3");
    requirePositive(bulkModulusGpa, shearModulusGpa, densityKgM3);
    const k = bulkModulusGpa * 1e9;
    const g = shearModulusGpa * 1e9;
    // 各向同性弹性体：V_p = √((K + 4G/3)/ρ)，V_s = √(G/ρ)，ν = (V_p² − 2V_s²)/(2(V_p² − V_s²))
    const vpMs = Math.sqrt((k + (4 * g) / 3) / densityKgM3);
    const vsMs = Math.sqrt(g / densityKgM3);
    const vp2 = vpMs * vpMs;
    const vs2 = vsMs * vsMs;
    const poissonRatio = (vp2 - 2 * vs2) / (2 * (vp2 - vs2));
    ensureFinite(vpMs, vsMs, poissonRatio);
    return { vpMs, vsMs, poissonRatio };
  },
};

export const GEOTHERM_TEMPERATURE_SPEC: FormulaSpec = {
  id: "geotherm-temperature",
  fields: [
    { key: "surfaceTempC", defaultValue: "15" },
    { key: "gradientCPerKm", defaultValue: "25" },
    { key: "depthM", defaultValue: "2000" },
  ],
  outputs: [
    { key: "temperatureC", unit: "°C" },
    { key: "temperatureK", unit: "K" },
  ],
  compute: (raw) => {
    const surfaceTempC = inputNumber(raw, "surfaceTempC");
    const gradientCPerKm = inputNumber(raw, "gradientCPerKm");
    const depthM = inputNumber(raw, "depthM");
    requireNonNegative(depthM);
    // 线性地温曲线：T(z) = T₀ + G·z
    const temperatureC = surfaceTempC + (gradientCPerKm * depthM) / 1000;
    const temperatureK = temperatureC + 273.15;
    ensureFinite(temperatureC, temperatureK);
    return { temperatureC, temperatureK };
  },
};

export const KOZENY_PERMEABILITY_SPEC: FormulaSpec = {
  id: "kozeny-permeability",
  fields: [
    { key: "grainDiameterMm", defaultValue: "0.2" },
    { key: "porosity", defaultValue: "0.3" },
  ],
  outputs: [
    { key: "permeabilityM2", unit: "m²" },
    { key: "permeabilityDarcy", unit: "D" },
  ],
  compute: (raw) => {
    const grainDiameterMm = inputNumber(raw, "grainDiameterMm");
    const porosity = inputNumber(raw, "porosity");
    requirePositive(grainDiameterMm);
    if (porosity <= 0 || porosity >= 1) throw new Error("input");
    // Kozeny-Carman：k = d²·φ³/[180(1 − φ)²]，1 D = 9.869233×10⁻¹³ m²
    const d = grainDiameterMm * 1e-3;
    const permeabilityM2 = (d * d * Math.pow(porosity, 3)) / (180 * Math.pow(1 - porosity, 2));
    const permeabilityDarcy = permeabilityM2 / 9.869233e-13;
    ensureFinite(permeabilityM2, permeabilityDarcy);
    return { permeabilityM2, permeabilityDarcy };
  },
};

export const SEISMIC_MOMENT_SPEC: FormulaSpec = {
  id: "seismic-moment",
  fields: [
    { key: "shearModulusGpa", defaultValue: "30" },
    { key: "areaKm2", defaultValue: "100" },
    { key: "slipM", defaultValue: "2" },
  ],
  outputs: [
    { key: "seismicMomentNm", unit: "N·m" },
    { key: "momentMagnitude" },
  ],
  compute: (raw) => {
    const shearModulusGpa = inputNumber(raw, "shearModulusGpa");
    const areaKm2 = inputNumber(raw, "areaKm2");
    const slipM = inputNumber(raw, "slipM");
    requirePositive(shearModulusGpa, areaKm2, slipM);
    // M₀ = μ·A·D；矩震级 M_w = (2/3)·(log₁₀M₀ − 9.1)（M₀ 单位 N·m）
    const seismicMomentNm = shearModulusGpa * 1e9 * (areaKm2 * 1e6) * slipM;
    const momentMagnitude = (2 / 3) * (Math.log10(seismicMomentNm) - 9.1);
    ensureFinite(seismicMomentNm, momentMagnitude);
    return { seismicMomentNm, momentMagnitude };
  },
};

export const SEISMIC_REFLECTION_SPEC: FormulaSpec = {
  id: "seismic-reflection",
  fields: [
    { key: "vp1", defaultValue: "2500" },
    { key: "rho1", defaultValue: "2.2" },
    { key: "vp2", defaultValue: "3500" },
    { key: "rho2", defaultValue: "2.5" },
  ],
  outputs: [
    { key: "impedance1Mrayl", unit: "MRayl" },
    { key: "impedance2Mrayl", unit: "MRayl" },
    { key: "reflectionCoeff" },
    { key: "transmissionCoeff" },
  ],
  compute: (raw) => {
    const vp1 = inputNumber(raw, "vp1");
    const rho1 = inputNumber(raw, "rho1");
    const vp2 = inputNumber(raw, "vp2");
    const rho2 = inputNumber(raw, "rho2");
    requirePositive(vp1, rho1, vp2, rho2);
    // 波阻抗 Z = ρ·v；ρ 取 g/cm³、v 取 km/s（vp/1000）时单位为 MRayl（10⁶ kg/(m²·s)）
    const impedance1Mrayl = rho1 * (vp1 / 1000);
    const impedance2Mrayl = rho2 * (vp2 / 1000);
    // 法向入射振幅反射系数 R = (Z₂ − Z₁)/(Z₂ + Z₁)，振幅透射系数 T = 2Z₂/(Z₁ + Z₂)
    const reflectionCoeff = (impedance2Mrayl - impedance1Mrayl) / (impedance2Mrayl + impedance1Mrayl);
    const transmissionCoeff = (2 * impedance2Mrayl) / (impedance1Mrayl + impedance2Mrayl);
    ensureFinite(impedance1Mrayl, impedance2Mrayl, reflectionCoeff, transmissionCoeff);
    return { impedance1Mrayl, impedance2Mrayl, reflectionCoeff, transmissionCoeff };
  },
};

export const GPR_DEPTH_SPEC: FormulaSpec = {
  id: "gpr-depth",
  fields: [
    { key: "timeNs", defaultValue: "20" },
    { key: "relPermittivity", defaultValue: "9" },
  ],
  outputs: [
    { key: "velocityMPerNs", unit: "m/ns" },
    { key: "depthM", unit: "m" },
  ],
  compute: (raw) => {
    const timeNs = inputNumber(raw, "timeNs");
    const relPermittivity = inputNumber(raw, "relPermittivity");
    requirePositive(timeNs, relPermittivity);
    if (relPermittivity < 1) throw new Error("input");
    // 电磁波在介质中的速度 v = c/√εr，双程走时 t 对应深度 d = v·t/2
    const velocityMPerNs = 0.299792458 / Math.sqrt(relPermittivity);
    const depthM = (velocityMPerNs * timeNs) / 2;
    ensureFinite(velocityMPerNs, depthM);
    return { velocityMPerNs, depthM };
  },
};

export const MOHR_COULOMB_STRENGTH_SPEC: FormulaSpec = {
  id: "mohr-coulomb-strength",
  fields: [
    { key: "cohesionKpa", defaultValue: "20" },
    { key: "normalStressKpa", defaultValue: "100" },
    { key: "frictionAngleDeg", defaultValue: "30" },
  ],
  outputs: [
    { key: "shearStrengthKpa", unit: "kPa" },
    { key: "frictionCoeff" },
  ],
  compute: (raw) => {
    const cohesionKpa = inputNumber(raw, "cohesionKpa");
    const normalStressKpa = inputNumber(raw, "normalStressKpa");
    const frictionAngleDeg = inputNumber(raw, "frictionAngleDeg");
    requireNonNegative(cohesionKpa, normalStressKpa);
    if (frictionAngleDeg < 0 || frictionAngleDeg >= 90) throw new Error("input");
    // 摩尔-库仑准则：τ_f = c + σ_n·tanφ
    const frictionCoeff = Math.tan((frictionAngleDeg * Math.PI) / 180);
    const shearStrengthKpa = cohesionKpa + normalStressKpa * frictionCoeff;
    ensureFinite(frictionCoeff, shearStrengthKpa);
    return { shearStrengthKpa, frictionCoeff };
  },
};

export const RANKINE_ACTIVE_SPEC: FormulaSpec = {
  id: "rankine-active",
  fields: [{ key: "frictionAngleDeg", defaultValue: "30" }],
  outputs: [
    { key: "activeCoeff" },
    { key: "sqrtActiveCoeff" },
  ],
  compute: (raw) => {
    const frictionAngleDeg = inputNumber(raw, "frictionAngleDeg");
    if (frictionAngleDeg < 0 || frictionAngleDeg >= 90) throw new Error("input");
    // 朗肯主动土压力系数：K_a = tan²(45° − φ/2)
    const sqrtActiveCoeff = Math.tan(Math.PI / 4 - ((frictionAngleDeg * Math.PI) / 180) / 2);
    const activeCoeff = sqrtActiveCoeff * sqrtActiveCoeff;
    ensureFinite(activeCoeff, sqrtActiveCoeff);
    return { activeCoeff, sqrtActiveCoeff };
  },
};

export const RANKINE_PASSIVE_SPEC: FormulaSpec = {
  id: "rankine-passive",
  fields: [{ key: "frictionAngleDeg", defaultValue: "30" }],
  outputs: [
    { key: "passiveCoeff" },
    { key: "sqrtPassiveCoeff" },
  ],
  compute: (raw) => {
    const frictionAngleDeg = inputNumber(raw, "frictionAngleDeg");
    if (frictionAngleDeg < 0 || frictionAngleDeg >= 90) throw new Error("input");
    // 朗肯被动土压力系数：K_p = tan²(45° + φ/2)
    const sqrtPassiveCoeff = Math.tan(Math.PI / 4 + ((frictionAngleDeg * Math.PI) / 180) / 2);
    const passiveCoeff = sqrtPassiveCoeff * sqrtPassiveCoeff;
    ensureFinite(passiveCoeff, sqrtPassiveCoeff);
    return { passiveCoeff, sqrtPassiveCoeff };
  },
};

export const GEOTHERMAL_FLUX_SPEC: FormulaSpec = {
  id: "geothermal-flux",
  fields: [
    { key: "conductivityWmK", defaultValue: "2.5" },
    { key: "gradientCPerKm", defaultValue: "25" },
  ],
  outputs: [
    { key: "heatFlowMwM2", unit: "mW/m²" },
    { key: "heatFlowWm2", unit: "W/m²" },
  ],
  compute: (raw) => {
    const conductivityWmK = inputNumber(raw, "conductivityWmK");
    const gradientCPerKm = inputNumber(raw, "gradientCPerKm");
    requirePositive(conductivityWmK);
    requireNonNegative(gradientCPerKm);
    // 一维稳态热传导：q = k·(dT/dz)，地温梯度单位换算为 K/m
    const heatFlowWm2 = (conductivityWmK * gradientCPerKm) / 1000;
    const heatFlowMwM2 = heatFlowWm2 * 1000;
    ensureFinite(heatFlowWm2, heatFlowMwM2);
    return { heatFlowMwM2, heatFlowWm2 };
  },
};

export const ISOTOPE_DELTA_SPEC: FormulaSpec = {
  id: "isotope-delta",
  fields: [
    { key: "sampleRatio", defaultValue: "0.0112" },
    { key: "standardRatio", defaultValue: "0.0112372" },
  ],
  outputs: [
    { key: "deltaPerMil", unit: "‰" },
    { key: "fractionationFactor" },
  ],
  compute: (raw) => {
    const sampleRatio = inputNumber(raw, "sampleRatio");
    const standardRatio = inputNumber(raw, "standardRatio");
    requirePositive(sampleRatio, standardRatio);
    // δ = (R_sample/R_standard − 1)×1000‰；分馏因子 α = R_sample/R_standard
    const fractionationFactor = sampleRatio / standardRatio;
    const deltaPerMil = (fractionationFactor - 1) * 1000;
    ensureFinite(deltaPerMil, fractionationFactor);
    return { deltaPerMil, fractionationFactor };
  },
};

/** 地质追加公式（批次 36：静水孔隙压力、含水层导水系数、泰斯降深）。 */

/** 指数积分 E1(x) = W(x)：x < 1 用级数，x ≥ 1 用 Lentz 连分式。 */
function expintE1(x: number): number {
  if (!(x > 0)) throw new Error("input");
  if (x < 1) {
    let sum = -0.5772156649015329 - Math.log(x);
    let term = 1;
    for (let k = 1; k <= 100; k += 1) {
      term *= -x / k;
      const add = -term / k;
      sum += add;
      if (Math.abs(add) < 1e-16 * Math.abs(sum)) break;
    }
    return sum;
  }
  const fpmin = 1e-300;
  let b = x + 1;
  let c = 1 / fpmin;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i <= 200; i += 1) {
    const a = -i * i;
    b += 2;
    d = 1 / (a * d + b);
    if (Math.abs(d) < fpmin) d = fpmin;
    c = b + a / c;
    if (Math.abs(c) < fpmin) c = fpmin;
    const del = c * d;
    h *= del;
    if (Math.abs(del - 1) < 1e-16) break;
  }
  return Math.exp(-x) * h;
}

export const HYDROSTATIC_PORE_PRESSURE_SPEC: FormulaSpec = {
  id: "hydrostatic-pore-pressure",
  fields: [
    { key: "depthM", defaultValue: "1000" },
    { key: "fluidDensityKgM3", defaultValue: "1025" },
    { key: "gravity", defaultValue: "9.80665" },
  ],
  outputs: [
    { key: "pressureKpa", unit: "kPa" },
    { key: "pressureMpa", unit: "MPa" },
    { key: "gradientKpaPerM", unit: "kPa/m" },
  ],
  compute: (raw) => {
    const depthM = inputNumber(raw, "depthM");
    const fluidDensityKgM3 = inputNumber(raw, "fluidDensityKgM3");
    const gravity = inputNumber(raw, "gravity");
    requireNonNegative(depthM);
    requirePositive(fluidDensityKgM3, gravity);
    // 静水压力 P = ρgh，压力梯度 = ρg
    const pressurePa = fluidDensityKgM3 * gravity * depthM;
    const pressureKpa = pressurePa / 1000;
    const pressureMpa = pressurePa / 1e6;
    const gradientKpaPerM = (fluidDensityKgM3 * gravity) / 1000;
    ensureFinite(pressureKpa, pressureMpa, gradientKpaPerM);
    return { pressureKpa, pressureMpa, gradientKpaPerM };
  },
};

export const HYDRAULIC_TRANSMISSIVITY_SPEC: FormulaSpec = {
  id: "hydraulic-transmissivity",
  fields: [
    { key: "hydraulicConductivityMPerS", defaultValue: "1e-4" },
    { key: "thicknessM", defaultValue: "20" },
  ],
  outputs: [
    { key: "transmissivityM2S", unit: "m²/s" },
    { key: "transmissivityM2Day", unit: "m²/d" },
  ],
  compute: (raw) => {
    const hydraulicConductivityMPerS = inputNumber(raw, "hydraulicConductivityMPerS");
    const thicknessM = inputNumber(raw, "thicknessM");
    requirePositive(hydraulicConductivityMPerS, thicknessM);
    // 导水系数 T = K·b
    const transmissivityM2S = hydraulicConductivityMPerS * thicknessM;
    const transmissivityM2Day = transmissivityM2S * 86400;
    ensureFinite(transmissivityM2S, transmissivityM2Day);
    return { transmissivityM2S, transmissivityM2Day };
  },
};

export const THEIS_DRAWDOWN_SPEC: FormulaSpec = {
  id: "theis-drawdown",
  fields: [
    { key: "pumpingRateM3Day", defaultValue: "1000" },
    { key: "transmissivityM2Day", defaultValue: "500" },
    { key: "storativity", defaultValue: "0.0001" },
    { key: "distanceM", defaultValue: "100" },
    { key: "timeDay", defaultValue: "10" },
  ],
  outputs: [
    { key: "drawdownM", unit: "m" },
    { key: "wellFunction" },
    { key: "u" },
  ],
  compute: (raw) => {
    const pumpingRateM3Day = inputNumber(raw, "pumpingRateM3Day");
    const transmissivityM2Day = inputNumber(raw, "transmissivityM2Day");
    const storativity = inputNumber(raw, "storativity");
    const distanceM = inputNumber(raw, "distanceM");
    const timeDay = inputNumber(raw, "timeDay");
    requirePositive(pumpingRateM3Day, transmissivityM2Day, storativity, distanceM, timeDay);
    if (storativity > 1) throw new Error("input");
    // 泰斯公式：s = Q·W(u)/(4πT)，u = r²S/(4Tt)
    const u = (distanceM * distanceM * storativity) / (4 * transmissivityM2Day * timeDay);
    if (!(u > 0)) throw new Error("toolarge");
    const wellFunction = expintE1(u);
    const drawdownM = (pumpingRateM3Day * wellFunction) / (4 * Math.PI * transmissivityM2Day);
    ensureFinite(drawdownM, wellFunction, u);
    return { drawdownM, wellFunction, u };
  },
};
