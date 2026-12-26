/** 材料与晶体类公式计算器（热膨胀、晶胞理论密度、混合法则、立方晶面间距）。 */

import { ensureFinite, inputNumber, requireNonNegative, requirePositive, type FormulaSpec } from "./formula-core";

const AVOGADRO = 6.02214076e23;

export const THERMAL_EXPANSION_SPEC: FormulaSpec = {
  id: "thermal-expansion",
  fields: [
    { key: "alpha", defaultValue: "0.000012" },
    { key: "lengthMm", defaultValue: "1000" },
    { key: "deltaT", defaultValue: "100" },
  ],
  outputs: [
    { key: "expansionMm", unit: "mm" },
    { key: "microstrain", unit: "µε" },
  ],
  compute: (raw) => {
    const alpha = inputNumber(raw, "alpha");
    const lengthMm = inputNumber(raw, "lengthMm");
    const deltaT = inputNumber(raw, "deltaT");
    requirePositive(lengthMm);
    const expansionMm = alpha * lengthMm * deltaT;
    const microstrain = alpha * deltaT * 1e6;
    ensureFinite(expansionMm, microstrain);
    return { expansionMm, microstrain };
  },
};

export const CRYSTAL_DENSITY_SPEC: FormulaSpec = {
  id: "crystal-density",
  fields: [
    { key: "atomsPerCell", defaultValue: "4" },
    { key: "molarMass", defaultValue: "58.44" },
    { key: "latticeA", defaultValue: "5.64" },
  ],
  outputs: [{ key: "densityGcm3", unit: "g/cm³" }],
  compute: (raw) => {
    const atomsPerCell = inputNumber(raw, "atomsPerCell");
    const molarMass = inputNumber(raw, "molarMass");
    const latticeA = inputNumber(raw, "latticeA");
    requirePositive(atomsPerCell, molarMass, latticeA);
    // ρ = Z·M/(N_A·a³)，a 由 Å 换算为 cm
    const cellCm = latticeA * 1e-8;
    const densityGcm3 = (atomsPerCell * molarMass) / (AVOGADRO * cellCm * cellCm * cellCm);
    ensureFinite(densityGcm3);
    return { densityGcm3 };
  },
};

export const RULE_MIXTURES_SPEC: FormulaSpec = {
  id: "rule-mixtures",
  fields: [
    { key: "e1", defaultValue: "200" },
    { key: "e2", defaultValue: "3" },
    { key: "f1", defaultValue: "0.6" },
  ],
  outputs: [
    { key: "upperGpa", unit: "GPa" },
    { key: "lowerGpa", unit: "GPa" },
  ],
  compute: (raw) => {
    const e1 = inputNumber(raw, "e1");
    const e2 = inputNumber(raw, "e2");
    const f1 = inputNumber(raw, "f1");
    requirePositive(e1, e2);
    if (f1 < 0 || f1 > 1) throw new Error("input");
    const upperGpa = f1 * e1 + (1 - f1) * e2;
    const lowerGpa = 1 / (f1 / e1 + (1 - f1) / e2);
    ensureFinite(upperGpa, lowerGpa);
    return { upperGpa, lowerGpa };
  },
};

export const CUBIC_SPACING_SPEC: FormulaSpec = {
  id: "cubic-spacing",
  fields: [
    { key: "latticeA", defaultValue: "5.64" },
    { key: "h", defaultValue: "1" },
    { key: "k", defaultValue: "1" },
    { key: "l", defaultValue: "1" },
  ],
  outputs: [
    { key: "spacingA", unit: "Å" },
    { key: "spacingNm", unit: "nm" },
  ],
  compute: (raw) => {
    const latticeA = inputNumber(raw, "latticeA");
    const h = inputNumber(raw, "h");
    const k = inputNumber(raw, "k");
    const l = inputNumber(raw, "l");
    requirePositive(latticeA);
    if (!Number.isInteger(h) || !Number.isInteger(k) || !Number.isInteger(l) || h < 0 || k < 0 || l < 0 || h + k + l === 0) {
      throw new Error("input");
    }
    const spacingA = latticeA / Math.sqrt(h * h + k * k + l * l);
    const spacingNm = spacingA / 10;
    ensureFinite(spacingA, spacingNm);
    return { spacingA, spacingNm };
  },
};

export const HALL_PETCH_SPEC: FormulaSpec = {
  id: "hall-petch",
  fields: [
    { key: "sigma0Mpa", defaultValue: "100" },
    { key: "hallPetchK", defaultValue: "0.5" },
    { key: "grainSizeUm", defaultValue: "10" },
  ],
  outputs: [{ key: "yieldStrengthMpa", unit: "MPa" }],
  compute: (raw) => {
    const sigma0Mpa = inputNumber(raw, "sigma0Mpa");
    const hallPetchK = inputNumber(raw, "hallPetchK");
    const grainSizeUm = inputNumber(raw, "grainSizeUm");
    requirePositive(grainSizeUm);
    // 霍尔-佩奇关系：σ_y = σ₀ + k·d^(−1/2)，d 换算为米
    const yieldStrengthMpa = sigma0Mpa + hallPetchK / Math.sqrt(grainSizeUm * 1e-6);
    ensureFinite(yieldStrengthMpa);
    return { yieldStrengthMpa };
  },
};

export const LEVER_RULE_SPEC: FormulaSpec = {
  id: "lever-rule",
  fields: [
    { key: "c0", defaultValue: "0.4" },
    { key: "cAlpha", defaultValue: "0.1" },
    { key: "cBeta", defaultValue: "0.8" },
  ],
  outputs: [
    { key: "fractionAlphaPercent", unit: "%" },
    { key: "fractionBetaPercent", unit: "%" },
  ],
  compute: (raw) => {
    const c0 = inputNumber(raw, "c0");
    const cAlpha = inputNumber(raw, "cAlpha");
    const cBeta = inputNumber(raw, "cBeta");
    if (cAlpha >= cBeta) throw new Error("input");
    if (c0 < cAlpha || c0 > cBeta) throw new Error("input");
    // 杠杆定律：f_α = (C_β − C₀)/(C_β − C_α)，f_β = 1 − f_α
    const fractionAlphaPercent = ((cBeta - c0) / (cBeta - cAlpha)) * 100;
    const fractionBetaPercent = 100 - fractionAlphaPercent;
    ensureFinite(fractionAlphaPercent, fractionBetaPercent);
    return { fractionAlphaPercent, fractionBetaPercent };
  },
};

export const SHEET_RESISTANCE_SPEC: FormulaSpec = {
  id: "sheet-resistance",
  fields: [
    { key: "resistivityOhmCm", defaultValue: "1.7e-6" },
    { key: "thicknessUm", defaultValue: "35" },
  ],
  outputs: [
    { key: "sheetResistanceOhm", unit: "Ω/□" },
    { key: "sheetResistanceMilliOhm", unit: "mΩ/□" },
  ],
  compute: (raw) => {
    const resistivityOhmCm = inputNumber(raw, "resistivityOhmCm");
    const thicknessUm = inputNumber(raw, "thicknessUm");
    requirePositive(resistivityOhmCm, thicknessUm);
    // 方块电阻 R□ = ρ/t（Ω·cm 转 Ω·m，μm 转 m）
    const sheetResistanceOhm = (resistivityOhmCm * 1e-2) / (thicknessUm * 1e-6);
    const sheetResistanceMilliOhm = sheetResistanceOhm * 1000;
    ensureFinite(sheetResistanceOhm, sheetResistanceMilliOhm);
    return { sheetResistanceOhm, sheetResistanceMilliOhm };
  },
};

export const DIFFUSION_LENGTH_SPEC: FormulaSpec = {
  id: "diffusion-length",
  fields: [
    { key: "diffusivityM2S", defaultValue: "1e-12" },
    { key: "timeS", defaultValue: "3600" },
  ],
  outputs: [
    { key: "lengthM", unit: "m" },
    { key: "lengthUm", unit: "μm" },
  ],
  compute: (raw) => {
    const diffusivityM2S = inputNumber(raw, "diffusivityM2S");
    const timeS = inputNumber(raw, "timeS");
    requirePositive(diffusivityM2S);
    requireNonNegative(timeS);
    // 特征扩散长度 L = √(D·t)
    const lengthM = Math.sqrt(diffusivityM2S * timeS);
    const lengthUm = lengthM * 1e6;
    ensureFinite(lengthM, lengthUm);
    return { lengthM, lengthUm };
  },
};

export const AVRAMI_FRACTION_SPEC: FormulaSpec = {
  id: "avrami-fraction",
  fields: [
    { key: "rateConstant", defaultValue: "0.001" },
    { key: "exponent", defaultValue: "2" },
    { key: "timeS", defaultValue: "10" },
  ],
  outputs: [
    { key: "fraction" },
    { key: "percent", unit: "%" },
  ],
  compute: (raw) => {
    const rateConstant = inputNumber(raw, "rateConstant");
    const exponent = inputNumber(raw, "exponent");
    const timeS = inputNumber(raw, "timeS");
    requireNonNegative(rateConstant);
    requirePositive(exponent);
    requireNonNegative(timeS);
    // Avrami 相变动力学：X = 1 − exp(−K·tⁿ)
    const exponentTerm = rateConstant * Math.pow(timeS, exponent);
    if (!Number.isFinite(exponentTerm)) throw new Error("toolarge");
    const fraction = 1 - Math.exp(-exponentTerm);
    ensureFinite(fraction);
    return { fraction, percent: fraction * 100 };
  },
};

export const DRUDE_CONDUCTIVITY_SPEC: FormulaSpec = {
  id: "drude-conductivity",
  fields: [
    { key: "carrierDensityM3", defaultValue: "1e28" },
    { key: "relaxationTimeFs", defaultValue: "10" },
  ],
  outputs: [
    { key: "conductivitySm", unit: "S/m" },
    { key: "resistivityOhmM", unit: "Ω·m" },
  ],
  compute: (raw) => {
    const carrierDensityM3 = inputNumber(raw, "carrierDensityM3");
    const relaxationTimeFs = inputNumber(raw, "relaxationTimeFs");
    requirePositive(carrierDensityM3, relaxationTimeFs);
    // Drude 模型：σ = n·e²·τ/m_e（τ 由 fs 换算为 s）
    const electronMass = 9.1093837e-31;
    const electronCharge = 1.602176634e-19;
    const tau = relaxationTimeFs * 1e-15;
    const conductivitySm = (carrierDensityM3 * electronCharge * electronCharge * tau) / electronMass;
    const resistivityOhmM = 1 / conductivitySm;
    ensureFinite(conductivitySm, resistivityOhmM);
    return { conductivitySm, resistivityOhmM };
  },
};

export const HALL_CARRIER_DENSITY_SPEC: FormulaSpec = {
  id: "hall-carrier-density",
  fields: [
    { key: "hallVoltageV", defaultValue: "0.001" },
    { key: "thicknessM", defaultValue: "0.001" },
    { key: "currentA", defaultValue: "0.001" },
    { key: "bFieldT", defaultValue: "0.5" },
  ],
  outputs: [
    { key: "hallCoefficient", unit: "m³/C" },
    { key: "carrierDensityM3", unit: "m⁻³" },
  ],
  compute: (raw) => {
    const hallVoltageV = inputNumber(raw, "hallVoltageV");
    const thicknessM = inputNumber(raw, "thicknessM");
    const currentA = inputNumber(raw, "currentA");
    const bFieldT = inputNumber(raw, "bFieldT");
    requirePositive(hallVoltageV, thicknessM, currentA, bFieldT);
    // 霍尔系数 R_H = V_H·d/(I·B)；载流子浓度 n = 1/(q·R_H)（单载流子近似）
    const hallCoefficient = (hallVoltageV * thicknessM) / (currentA * bFieldT);
    const carrierDensityM3 = 1 / (1.602176634e-19 * hallCoefficient);
    ensureFinite(hallCoefficient, carrierDensityM3);
    return { hallCoefficient, carrierDensityM3 };
  },
};

export const THERMAL_DIFFUSIVITY_SPEC: FormulaSpec = {
  id: "thermal-diffusivity",
  fields: [
    { key: "conductivity", defaultValue: "50" },
    { key: "density", defaultValue: "7800" },
    { key: "specificHeat", defaultValue: "500" },
  ],
  outputs: [
    { key: "diffusivityM2S", unit: "m²/s" },
    { key: "diffusivityMm2S", unit: "mm²/s" },
  ],
  compute: (raw) => {
    const conductivity = inputNumber(raw, "conductivity");
    const density = inputNumber(raw, "density");
    const specificHeat = inputNumber(raw, "specificHeat");
    requirePositive(conductivity, density, specificHeat);
    // 热扩散率 α = k/(ρ·c_p)
    const diffusivityM2S = conductivity / (density * specificHeat);
    const diffusivityMm2S = diffusivityM2S * 1e6;
    ensureFinite(diffusivityM2S, diffusivityMm2S);
    return { diffusivityM2S, diffusivityMm2S };
  },
};

export const GRIFFITH_STRESS_SPEC: FormulaSpec = {
  id: "griffith-stress",
  fields: [
    { key: "youngModulusGpa", defaultValue: "70" },
    { key: "surfaceEnergyJm2", defaultValue: "1" },
    { key: "flawSizeUm", defaultValue: "10" },
  ],
  outputs: [{ key: "fractureStressMpa", unit: "MPa" }],
  compute: (raw) => {
    const youngModulusGpa = inputNumber(raw, "youngModulusGpa");
    const surfaceEnergyJm2 = inputNumber(raw, "surfaceEnergyJm2");
    const flawSizeUm = inputNumber(raw, "flawSizeUm");
    requirePositive(youngModulusGpa, surfaceEnergyJm2, flawSizeUm);
    // Griffith 断裂应力：σ_f = √(2Eγ/(πa))，a 为裂纹半长
    const fractureStressPa = Math.sqrt((2 * youngModulusGpa * 1e9 * surfaceEnergyJm2) / (Math.PI * flawSizeUm * 1e-6));
    const fractureStressMpa = fractureStressPa / 1e6;
    ensureFinite(fractureStressMpa);
    return { fractureStressMpa };
  },
};

export const RESOLVED_SHEAR_STRESS_SPEC: FormulaSpec = {
  id: "resolved-shear-stress",
  fields: [
    { key: "sigmaMpa", defaultValue: "100" },
    { key: "phiDeg", defaultValue: "30" },
    { key: "lambdaDeg", defaultValue: "60" },
  ],
  outputs: [
    { key: "schmidFactor" },
    { key: "resolvedShearMpa", unit: "MPa" },
  ],
  compute: (raw) => {
    const sigmaMpa = inputNumber(raw, "sigmaMpa");
    const phiDeg = inputNumber(raw, "phiDeg");
    const lambdaDeg = inputNumber(raw, "lambdaDeg");
    requirePositive(sigmaMpa);
    if (phiDeg <= 0 || phiDeg > 90 || lambdaDeg <= 0 || lambdaDeg > 90) throw new Error("input");
    // Schmid 定律：τ = σ·cosφ·cosλ
    const schmidFactor = Math.cos((phiDeg * Math.PI) / 180) * Math.cos((lambdaDeg * Math.PI) / 180);
    const resolvedShearMpa = sigmaMpa * schmidFactor;
    ensureFinite(schmidFactor, resolvedShearMpa);
    return { schmidFactor, resolvedShearMpa };
  },
};

/** 玻尔兹曼常数（eV/K） */
const KB_EV = 8.617333262e-5;
/** 摩尔气体常数（J/(mol·K)） */
const R_GAS_DIFF = 8.314462618;
/** 标准重力加速度（m/s²），布氏硬度 kgf/mm² 转 MPa 用 */
const G0_MAT = 9.80665;

export const GIBBS_THOMSON_SPEC: FormulaSpec = {
  id: "gibbs-thomson",
  fields: [
    { key: "surfaceEnergyJm2", defaultValue: "0.5" },
    { key: "meltingTempK", defaultValue: "1000" },
    { key: "densityKgM3", defaultValue: "7000" },
    { key: "latentHeatJg", defaultValue: "300" },
    { key: "particleRadiusNm", defaultValue: "10" },
  ],
  outputs: [
    { key: "depressionK", unit: "K" },
    { key: "meltingPointK", unit: "K" },
  ],
  compute: (raw) => {
    const surfaceEnergyJm2 = inputNumber(raw, "surfaceEnergyJm2");
    const meltingTempK = inputNumber(raw, "meltingTempK");
    const densityKgM3 = inputNumber(raw, "densityKgM3");
    const latentHeatJg = inputNumber(raw, "latentHeatJg");
    const particleRadiusNm = inputNumber(raw, "particleRadiusNm");
    requirePositive(surfaceEnergyJm2, meltingTempK, densityKgM3, latentHeatJg, particleRadiusNm);
    // 吉布斯-汤姆孙：ΔT = 2·γ·T_m/(ρ·L·r)，L 由 J/g 换算为 J/kg，半径由 nm 换算为 m
    const latentJkg = latentHeatJg * 1000;
    const radiusM = particleRadiusNm * 1e-9;
    const depressionK = (2 * surfaceEnergyJm2 * meltingTempK) / (densityKgM3 * latentJkg * radiusM);
    // 尺寸极小时熔点降幅不能超过体相熔点
    const meltingPointK = meltingTempK - depressionK;
    if (meltingPointK <= 0) throw new Error("input");
    ensureFinite(depressionK, meltingPointK);
    return { depressionK, meltingPointK };
  },
};

export const VACANCY_FRACTION_SPEC: FormulaSpec = {
  id: "vacancy-fraction",
  fields: [
    { key: "formationEnergyEv", defaultValue: "1" },
    { key: "tempK", defaultValue: "1000" },
  ],
  outputs: [
    { key: "vacancyFraction" },
    { key: "vacancyPercent", unit: "%" },
  ],
  compute: (raw) => {
    const formationEnergyEv = inputNumber(raw, "formationEnergyEv");
    const tempK = inputNumber(raw, "tempK");
    requirePositive(formationEnergyEv, tempK);
    // 平衡空位分数（前因子取 1）：n_v/N = exp(−Q_v/(k_B·T))
    const vacancyFraction = Math.exp(-formationEnergyEv / (KB_EV * tempK));
    const vacancyPercent = vacancyFraction * 100;
    ensureFinite(vacancyFraction, vacancyPercent);
    return { vacancyFraction, vacancyPercent };
  },
};

export const DIFFUSION_ARRHENIUS_SPEC: FormulaSpec = {
  id: "diffusion-arrhenius",
  fields: [
    { key: "d0M2S", defaultValue: "0.00001" },
    { key: "activationEnergyKjMol", defaultValue: "120" },
    { key: "tempK", defaultValue: "1000" },
  ],
  outputs: [
    { key: "diffusivityM2S", unit: "m²/s" },
    { key: "diffusivityUm2S", unit: "µm²/s" },
  ],
  compute: (raw) => {
    const d0M2S = inputNumber(raw, "d0M2S");
    const activationEnergyKjMol = inputNumber(raw, "activationEnergyKjMol");
    const tempK = inputNumber(raw, "tempK");
    requirePositive(d0M2S, tempK);
    requireNonNegative(activationEnergyKjMol);
    // 扩散系数阿伦尼乌斯关系：D = D₀·exp(−Q/(R·T))
    const diffusivityM2S = d0M2S * Math.exp(-(activationEnergyKjMol * 1000) / (R_GAS_DIFF * tempK));
    const diffusivityUm2S = diffusivityM2S * 1e12;
    if (!Number.isFinite(diffusivityM2S) || diffusivityM2S <= 0) throw new Error("toolarge");
    ensureFinite(diffusivityM2S, diffusivityUm2S);
    return { diffusivityM2S, diffusivityUm2S };
  },
};

export const BRINELL_HARDNESS_SPEC: FormulaSpec = {
  id: "brinell-hardness",
  fields: [
    { key: "forceKgf", defaultValue: "3000" },
    { key: "ballDiameterMm", defaultValue: "10" },
    { key: "indentationMm", defaultValue: "4" },
  ],
  outputs: [
    { key: "brinellHb", unit: "kgf/mm²" },
    { key: "hardnessMpa", unit: "MPa" },
  ],
  compute: (raw) => {
    const forceKgf = inputNumber(raw, "forceKgf");
    const ballDiameterMm = inputNumber(raw, "ballDiameterMm");
    const indentationMm = inputNumber(raw, "indentationMm");
    requirePositive(forceKgf, ballDiameterMm, indentationMm);
    if (indentationMm >= ballDiameterMm) throw new Error("input");
    // 布氏硬度 HB = 2F/(π·D·(D − √(D² − d²)))
    const dentArea = Math.PI * ballDiameterMm * (ballDiameterMm - Math.sqrt(ballDiameterMm * ballDiameterMm - indentationMm * indentationMm));
    const brinellHb = (2 * forceKgf) / dentArea;
    const hardnessMpa = brinellHb * G0_MAT;
    ensureFinite(brinellHb, hardnessMpa);
    return { brinellHb, hardnessMpa };
  },
};

export const THEORETICAL_POROSITY_SPEC: FormulaSpec = {
  id: "theoretical-porosity",
  fields: [
    { key: "bulkDensity", defaultValue: "7.2" },
    { key: "theoreticalDensity", defaultValue: "8" },
  ],
  outputs: [
    { key: "porosityPercent", unit: "%" },
    { key: "relativeDensityPercent", unit: "%" },
  ],
  compute: (raw) => {
    const bulkDensity = inputNumber(raw, "bulkDensity");
    const theoreticalDensity = inputNumber(raw, "theoreticalDensity");
    requirePositive(bulkDensity, theoreticalDensity);
    if (bulkDensity > theoreticalDensity) throw new Error("input");
    // 相对密度 ρ_rel = ρ_b/ρ_th，孔隙率 P = (1 − ρ_b/ρ_th)×100%
    const relativeDensityPercent = (bulkDensity / theoreticalDensity) * 100;
    const porosityPercent = (1 - bulkDensity / theoreticalDensity) * 100;
    ensureFinite(porosityPercent, relativeDensityPercent);
    return { porosityPercent, relativeDensityPercent };
  },
};

export const XRAY_PHOTON_ENERGY_SPEC: FormulaSpec = {
  id: "xray-photon-energy",
  fields: [{ key: "wavelengthPm", defaultValue: "154.06" }],
  outputs: [
    { key: "energyKev", unit: "keV" },
    { key: "frequencyPHz", unit: "PHz" },
  ],
  compute: (raw) => {
    const wavelengthPm = inputNumber(raw, "wavelengthPm");
    requirePositive(wavelengthPm);
    // E = hc/λ；hc = 1239.841984 eV·nm = 1.239841984 keV·nm；λ 由 pm 换算为 nm
    const energyKev = 1239.841984 / wavelengthPm;
    const frequencyPHz = 299792458 / (wavelengthPm * 1e-12) / 1e15;
    ensureFinite(energyKev, frequencyPHz);
    return { energyKev, frequencyPHz };
  },
};

export const STRESS_INTENSITY_SPEC: FormulaSpec = {
  id: "stress-intensity",
  fields: [
    { key: "geometryFactor", defaultValue: "1.12" },
    { key: "stressMpa", defaultValue: "100" },
    { key: "crackSizeMm", defaultValue: "1" },
  ],
  outputs: [{ key: "stressIntensityMpaSqrtM", unit: "MPa·√m" }],
  compute: (raw) => {
    const geometryFactor = inputNumber(raw, "geometryFactor");
    const stressMpa = inputNumber(raw, "stressMpa");
    const crackSizeMm = inputNumber(raw, "crackSizeMm");
    requirePositive(geometryFactor, crackSizeMm);
    requireNonNegative(stressMpa);
    // 线弹性断裂力学：K_I = Y·σ·√(π·a)，a 为裂纹尺寸（m）
    const crackSizeM = crackSizeMm / 1000;
    const stressIntensityMpaSqrtM = geometryFactor * stressMpa * Math.sqrt(Math.PI * crackSizeM);
    ensureFinite(stressIntensityMpaSqrtM);
    return { stressIntensityMpaSqrtM };
  },
};

export const LINEAR_MICROSTRAIN_SPEC: FormulaSpec = {
  id: "linear-microstrain",
  fields: [
    { key: "changeMm", defaultValue: "0.012" },
    { key: "originalMm", defaultValue: "1000" },
  ],
  outputs: [
    { key: "strain" },
    { key: "microstrain", unit: "µε" },
  ],
  compute: (raw) => {
    const changeMm = inputNumber(raw, "changeMm");
    const originalMm = inputNumber(raw, "originalMm");
    requirePositive(originalMm);
    // 线应变 ε = ΔL/L，微应变 = ε×10⁶
    const strain = changeMm / originalMm;
    const microstrain = strain * 1e6;
    ensureFinite(strain, microstrain);
    return { strain, microstrain };
  },
};

export const THERMAL_RESISTANCE_SLAB_SPEC: FormulaSpec = {
  id: "thermal-resistance-slab",
  fields: [
    { key: "thicknessMm", defaultValue: "10" },
    { key: "conductivityWmK", defaultValue: "2.5" },
    { key: "areaM2", defaultValue: "1" },
  ],
  outputs: [
    { key: "thermalResistanceKW", unit: "K/W" },
    { key: "conductanceWK", unit: "W/K" },
  ],
  compute: (raw) => {
    const thicknessMm = inputNumber(raw, "thicknessMm");
    const conductivityWmK = inputNumber(raw, "conductivityWmK");
    const areaM2 = inputNumber(raw, "areaM2");
    requirePositive(thicknessMm, conductivityWmK, areaM2);
    // 平板导热热阻 R = L/(k·A)，热导 G = 1/R
    const thicknessM = thicknessMm / 1000;
    const thermalResistanceKW = thicknessM / (conductivityWmK * areaM2);
    const conductanceWK = 1 / thermalResistanceKW;
    ensureFinite(thermalResistanceKW, conductanceWK);
    return { thermalResistanceKW, conductanceWK };
  },
};

/** 材料追加公式（批次 35：衍射角、半无限体扩散剖面、双线性应力应变）。 */

/** Abramowitz–Stegun 7.1.26 近似（最大绝对误差约 1.5×10⁻⁷）。 */
function erfApprox(x: number): number {
  if (x === 0) return 0;
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const poly =
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t);
  return sign * (1 - poly * Math.exp(-ax * ax));
}

export const BRAGG_ANGLE_SPEC: FormulaSpec = {
  id: "bragg-angle",
  fields: [
    { key: "dSpacingAngstrom", defaultValue: "2.82" },
    { key: "wavelengthAngstrom", defaultValue: "1.5406" },
    { key: "order", defaultValue: "1" },
  ],
  outputs: [
    { key: "braggAngleDeg", unit: "°" },
    { key: "twoThetaDeg", unit: "°" },
    { key: "sinTheta" },
  ],
  compute: (raw) => {
    const dSpacingAngstrom = inputNumber(raw, "dSpacingAngstrom");
    const wavelengthAngstrom = inputNumber(raw, "wavelengthAngstrom");
    const order = inputNumber(raw, "order");
    requirePositive(dSpacingAngstrom, wavelengthAngstrom);
    if (!Number.isInteger(order) || order < 1 || order > 10) throw new Error("input");
    // nλ = 2d·sinθ
    const sinTheta = (order * wavelengthAngstrom) / (2 * dSpacingAngstrom);
    if (sinTheta > 1) throw new Error("input");
    const braggAngleDeg = (Math.asin(sinTheta) * 180) / Math.PI;
    const twoThetaDeg = braggAngleDeg * 2;
    ensureFinite(braggAngleDeg, twoThetaDeg, sinTheta);
    return { braggAngleDeg, twoThetaDeg, sinTheta };
  },
};

export const DIFFUSION_PROFILE_SPEC: FormulaSpec = {
  id: "diffusion-profile",
  fields: [
    { key: "surfaceConc", defaultValue: "1" },
    { key: "initialConc", defaultValue: "0" },
    { key: "diffusivityM2S", defaultValue: "1e-12" },
    { key: "depthUm", defaultValue: "10" },
    { key: "timeH", defaultValue: "1" },
  ],
  outputs: [
    { key: "concentration" },
    { key: "erfArgument" },
    { key: "characteristicDepthUm", unit: "µm" },
  ],
  compute: (raw) => {
    const surfaceConc = inputNumber(raw, "surfaceConc");
    const initialConc = inputNumber(raw, "initialConc");
    const diffusivityM2S = inputNumber(raw, "diffusivityM2S");
    const depthUm = inputNumber(raw, "depthUm");
    const timeH = inputNumber(raw, "timeH");
    requirePositive(diffusivityM2S, timeH);
    requireNonNegative(depthUm);
    // 半无限体恒表面浓度：C(x,t) = Cs − (Cs − C0)·erf(x/(2√(Dt)))
    const depthM = depthUm * 1e-6;
    const timeS = timeH * 3600;
    const twoRootDt = 2 * Math.sqrt(diffusivityM2S * timeS);
    const erfArgument = depthM / twoRootDt;
    const concentration = surfaceConc - (surfaceConc - initialConc) * erfApprox(erfArgument);
    const characteristicDepthUm = twoRootDt * 1e6;
    ensureFinite(concentration, erfArgument, characteristicDepthUm);
    return { concentration, erfArgument, characteristicDepthUm };
  },
};

export const STRESS_STRAIN_SPEC: FormulaSpec = {
  id: "stress-strain",
  fields: [
    { key: "youngModulusGpa", defaultValue: "200" },
    { key: "yieldStrengthMpa", defaultValue: "250" },
    { key: "tangentModulusGpa", defaultValue: "20" },
    { key: "totalStrainPercent", defaultValue: "0.2" },
  ],
  outputs: [
    { key: "stressMpa", unit: "MPa" },
    { key: "plasticStrainPercent", unit: "%" },
    { key: "isPlastic", format: "integer" },
  ],
  compute: (raw) => {
    const youngModulusGpa = inputNumber(raw, "youngModulusGpa");
    const yieldStrengthMpa = inputNumber(raw, "yieldStrengthMpa");
    const tangentModulusGpa = inputNumber(raw, "tangentModulusGpa");
    const totalStrainPercent = inputNumber(raw, "totalStrainPercent");
    requirePositive(youngModulusGpa, yieldStrengthMpa);
    requireNonNegative(tangentModulusGpa, totalStrainPercent);
    const youngModulusMpa = youngModulusGpa * 1000;
    const tangentModulusMpa = tangentModulusGpa * 1000;
    const strain = totalStrainPercent / 100;
    const yieldStrain = yieldStrengthMpa / youngModulusMpa;
    let stressMpa: number;
    let plasticStrainPercent = 0;
    let isPlastic = 0;
    if (strain <= yieldStrain) {
      stressMpa = youngModulusMpa * strain;
    } else {
      stressMpa = yieldStrengthMpa + tangentModulusMpa * (strain - yieldStrain);
      plasticStrainPercent = (strain - yieldStrain) * 100;
      isPlastic = 1;
    }
    ensureFinite(stressMpa, plasticStrainPercent);
    return { stressMpa, plasticStrainPercent, isPlastic };
  },
};
