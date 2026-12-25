/** 机械工程类公式计算器（圆截面扭转、弹簧组合、带传动欧拉公式、飞轮储能）。 */

import {
  ensureFinite,
  inputNumber,
  requireNonNegative,
  requirePositive,
  type FormulaSpec,
} from "./formula-core";

export const CIRCULAR_SECTION_SPEC: FormulaSpec = {
  id: "circular-section",
  fields: [
    { key: "diameter", defaultValue: "40" },
    { key: "torque", defaultValue: "500" },
  ],
  outputs: [
    { key: "inertiaMm4", unit: "mm⁴" },
    { key: "polarMm4", unit: "mm⁴" },
    { key: "torsionStressMpa", unit: "MPa" },
  ],
  compute: (raw) => {
    const diameter = inputNumber(raw, "diameter");
    const torque = inputNumber(raw, "torque");
    requirePositive(diameter);
    requireNonNegative(torque);
    const d2 = diameter * diameter;
    const inertiaMm4 = (Math.PI * d2 * d2) / 64;
    const polarMm4 = (Math.PI * d2 * d2) / 32;
    ensureFinite(inertiaMm4, polarMm4);
    if (polarMm4 <= 0) throw new Error("toolarge");
    // T（N·m）× 1000 = N·mm，乘半径后除以极惯性矩得 MPa
    const torsionStressMpa = (torque * 1000 * (diameter / 2)) / polarMm4;
    ensureFinite(torsionStressMpa);
    return { inertiaMm4, polarMm4, torsionStressMpa };
  },
};

export const SPRING_COMBINATION_SPEC: FormulaSpec = {
  id: "spring-combination",
  fields: [
    { key: "k1", defaultValue: "10" },
    { key: "k2", defaultValue: "20" },
    { key: "displacement", defaultValue: "5" },
  ],
  outputs: [
    { key: "kSeries", unit: "N/mm" },
    { key: "kParallel", unit: "N/mm" },
    { key: "forceParallel", unit: "N" },
  ],
  compute: (raw) => {
    const k1 = inputNumber(raw, "k1");
    const k2 = inputNumber(raw, "k2");
    const displacement = inputNumber(raw, "displacement");
    requirePositive(k1, k2);
    requireNonNegative(displacement);
    const kSeries = (k1 * k2) / (k1 + k2);
    const kParallel = k1 + k2;
    const forceParallel = kParallel * displacement;
    ensureFinite(kSeries, kParallel, forceParallel);
    return { kSeries, kParallel, forceParallel };
  },
};

export const BELT_CAPSTAN_SPEC: FormulaSpec = {
  id: "belt-capstan",
  fields: [
    { key: "t1", defaultValue: "100" },
    { key: "mu", defaultValue: "0.3" },
    { key: "wrapDeg", defaultValue: "180" },
  ],
  outputs: [
    { key: "t2", unit: "N" },
    { key: "ratio" },
  ],
  compute: (raw) => {
    const t1 = inputNumber(raw, "t1");
    const mu = inputNumber(raw, "mu");
    const wrapDeg = inputNumber(raw, "wrapDeg");
    requirePositive(t1, wrapDeg);
    requireNonNegative(mu);
    const ratio = Math.exp((mu * wrapDeg * Math.PI) / 180);
    if (!Number.isFinite(ratio)) throw new Error("toolarge");
    const t2 = t1 * ratio;
    ensureFinite(ratio, t2);
    return { t2, ratio };
  },
};

export const FLYWHEEL_ENERGY_SPEC: FormulaSpec = {
  id: "flywheel-energy",
  fields: [
    { key: "mass", defaultValue: "10" },
    { key: "radius", defaultValue: "0.5" },
    { key: "rpm", defaultValue: "3000" },
  ],
  outputs: [
    { key: "inertia", unit: "kg·m²" },
    { key: "energyJ", unit: "J" },
    { key: "energyWh", unit: "Wh" },
  ],
  compute: (raw) => {
    const mass = inputNumber(raw, "mass");
    const radius = inputNumber(raw, "radius");
    const rpm = inputNumber(raw, "rpm");
    requirePositive(mass, radius);
    requireNonNegative(rpm);
    const inertia = 0.5 * mass * radius * radius;
    const omega = (2 * Math.PI * rpm) / 60;
    const energyJ = 0.5 * inertia * omega * omega;
    const energyWh = energyJ / 3600;
    ensureFinite(inertia, omega, energyJ, energyWh);
    return { inertia, energyJ, energyWh };
  },
};

export const AXIAL_STRESS_SPEC: FormulaSpec = {
  id: "axial-stress",
  fields: [
    { key: "force", defaultValue: "10000" },
    { key: "area", defaultValue: "200" },
  ],
  outputs: [{ key: "stress", unit: "MPa" }],
  compute: (raw) => {
    const force = inputNumber(raw, "force");
    const area = inputNumber(raw, "area");
    requirePositive(area);
    // σ = F/A；N 除以 mm² 即 MPa（拉力为正、压力为负）
    const stress = force / area;
    ensureFinite(stress);
    return { stress };
  },
};

export const AXIAL_EXTENSION_SPEC: FormulaSpec = {
  id: "axial-extension",
  fields: [
    { key: "force", defaultValue: "10000" },
    { key: "lengthMm", defaultValue: "1000" },
    { key: "area", defaultValue: "200" },
    { key: "modulusGpa", defaultValue: "210" },
  ],
  outputs: [
    { key: "extensionMm", unit: "mm" },
    { key: "strainPercent", unit: "%" },
  ],
  compute: (raw) => {
    const force = inputNumber(raw, "force");
    const lengthMm = inputNumber(raw, "lengthMm");
    const area = inputNumber(raw, "area");
    const modulusGpa = inputNumber(raw, "modulusGpa");
    requirePositive(lengthMm, area, modulusGpa);
    // 1 GPa = 1000 N/mm²；ΔL = FL/(AE)
    const modulusMpa = modulusGpa * 1000;
    const extensionMm = (force * lengthMm) / (area * modulusMpa);
    const strainPercent = (extensionMm / lengthMm) * 100;
    ensureFinite(extensionMm, strainPercent);
    return { extensionMm, strainPercent };
  },
};

export const MOHR_CIRCLE_SPEC: FormulaSpec = {
  id: "mohr-circle",
  fields: [
    { key: "sigmaX", defaultValue: "80" },
    { key: "sigmaY", defaultValue: "20" },
    { key: "tauXY", defaultValue: "30" },
  ],
  outputs: [
    { key: "sigma1", unit: "MPa" },
    { key: "sigma2", unit: "MPa" },
    { key: "tauMax", unit: "MPa" },
    { key: "thetaP", unit: "°" },
  ],
  compute: (raw) => {
    const sigmaX = inputNumber(raw, "sigmaX");
    const sigmaY = inputNumber(raw, "sigmaY");
    const tauXY = inputNumber(raw, "tauXY");
    const center = (sigmaX + sigmaY) / 2;
    const halfDiff = (sigmaX - sigmaY) / 2;
    const radius = Math.hypot(halfDiff, tauXY);
    const sigma1 = center + radius;
    const sigma2 = center - radius;
    const thetaP = (0.5 * Math.atan2(2 * tauXY, sigmaX - sigmaY) * 180) / Math.PI;
    ensureFinite(center, radius, sigma1, sigma2, thetaP);
    return { sigma1, sigma2, tauMax: radius, thetaP };
  },
};

export const BEARING_LIFE_SPEC: FormulaSpec = {
  id: "bearing-life",
  fields: [
    { key: "cKn", defaultValue: "50" },
    { key: "pKn", defaultValue: "10" },
    { key: "speedRpm", defaultValue: "1500" },
    { key: "exponentP", defaultValue: "3" },
  ],
  outputs: [
    { key: "l10Mrev" },
    { key: "l10H", unit: "h" },
  ],
  compute: (raw) => {
    const cKn = inputNumber(raw, "cKn");
    const pKn = inputNumber(raw, "pKn");
    const speedRpm = inputNumber(raw, "speedRpm");
    const exponentP = inputNumber(raw, "exponentP");
    requirePositive(cKn, pKn, speedRpm, exponentP);
    // 基本额定寿命 L10 = (C/P)^p（百万转），小时数 = L10×1e6/(60n)
    const l10Mrev = Math.pow(cKn / pKn, exponentP);
    if (!Number.isFinite(l10Mrev)) throw new Error("toolarge");
    const l10H = (l10Mrev * 1e6) / (60 * speedRpm);
    ensureFinite(l10Mrev, l10H);
    return { l10Mrev, l10H };
  },
};

export const PRESSURE_VESSEL_HOOP_SPEC: FormulaSpec = {
  id: "pressure-vessel-hoop",
  fields: [
    { key: "pressureMpa", defaultValue: "2" },
    { key: "diameterMm", defaultValue: "1000" },
    { key: "thicknessMm", defaultValue: "10" },
  ],
  outputs: [
    { key: "hoopStress", unit: "MPa" },
    { key: "axialStress", unit: "MPa" },
  ],
  compute: (raw) => {
    const pressureMpa = inputNumber(raw, "pressureMpa");
    const diameterMm = inputNumber(raw, "diameterMm");
    const thicknessMm = inputNumber(raw, "thicknessMm");
    requirePositive(pressureMpa, diameterMm, thicknessMm);
    // 薄壁圆筒：σ_θ = pD/(2t)，σ_z = pD/(4t)
    const hoopStress = (pressureMpa * diameterMm) / (2 * thicknessMm);
    const axialStress = (pressureMpa * diameterMm) / (4 * thicknessMm);
    ensureFinite(hoopStress, axialStress);
    return { hoopStress, axialStress };
  },
};

export const VIBRATION_DAMPING_SPEC: FormulaSpec = {
  id: "vibration-damping",
  fields: [
    { key: "massKg", defaultValue: "10" },
    { key: "stiffnessNm", defaultValue: "1000" },
    { key: "dampingRatio", defaultValue: "0.05" },
  ],
  outputs: [
    { key: "naturalHz", unit: "Hz" },
    { key: "dampedHz", unit: "Hz" },
    { key: "criticalDamping", unit: "N·s/m" },
  ],
  compute: (raw) => {
    const massKg = inputNumber(raw, "massKg");
    const stiffnessNm = inputNumber(raw, "stiffnessNm");
    const dampingRatio = inputNumber(raw, "dampingRatio");
    requirePositive(massKg, stiffnessNm);
    requireNonNegative(dampingRatio);
    const fnRad = Math.sqrt(stiffnessNm / massKg);
    const naturalHz = fnRad / (2 * Math.PI);
    // ζ ≥ 1（临界/过阻尼）时无振荡，阻尼固有频率按 0 显示
    const dampedHz = naturalHz * Math.sqrt(Math.max(0, 1 - dampingRatio * dampingRatio));
    const criticalDamping = 2 * Math.sqrt(stiffnessNm * massKg);
    ensureFinite(naturalHz, dampedHz, criticalDamping);
    return { naturalHz, dampedHz, criticalDamping };
  },
};

export const CENTRIFUGAL_FORCE_SPEC: FormulaSpec = {
  id: "centrifugal-force",
  fields: [
    { key: "massKg", defaultValue: "10" },
    { key: "radiusM", defaultValue: "0.5" },
    { key: "rpm", defaultValue: "3000" },
  ],
  outputs: [
    { key: "forceN", unit: "N" },
    { key: "omegaRadS", unit: "rad/s" },
  ],
  compute: (raw) => {
    const massKg = inputNumber(raw, "massKg");
    const radiusM = inputNumber(raw, "radiusM");
    const rpm = inputNumber(raw, "rpm");
    requirePositive(massKg, radiusM);
    requireNonNegative(rpm);
    const omegaRadS = (2 * Math.PI * rpm) / 60;
    const forceN = massKg * omegaRadS * omegaRadS * radiusM;
    ensureFinite(omegaRadS, forceN);
    return { forceN, omegaRadS };
  },
};
