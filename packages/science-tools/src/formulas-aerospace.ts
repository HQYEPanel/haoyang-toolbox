/** 航空航天类公式计算器（圆轨道速度、轨道周期、齐奥尔科夫斯基公式、活力公式）。 */

import { ensureFinite, inputNumber, requireNonNegative, requirePositive, type FormulaSpec } from "./formula-core";

const EARTH_MU = "398600.4418";
/** 标准重力加速度（m/s²） */
const G0 = 9.80665;

export const ESCAPE_SPEED_SPEC: FormulaSpec = {
  id: "escape-speed",
  fields: [
    { key: "mu", defaultValue: EARTH_MU },
    { key: "radius", defaultValue: "6771" },
  ],
  outputs: [
    { key: "vCirc", unit: "km/s" },
    { key: "vEsc", unit: "km/s" },
  ],
  compute: (raw) => {
    const mu = inputNumber(raw, "mu");
    const radius = inputNumber(raw, "radius");
    requirePositive(mu, radius);
    const vCirc = Math.sqrt(mu / radius);
    const vEsc = Math.sqrt((2 * mu) / radius);
    ensureFinite(vCirc, vEsc);
    return { vCirc, vEsc };
  },
};

export const ORBITAL_PERIOD_SPEC: FormulaSpec = {
  id: "orbital-period",
  fields: [
    { key: "mu", defaultValue: EARTH_MU },
    { key: "semiMajor", defaultValue: "42164" },
  ],
  outputs: [
    { key: "periodH", unit: "h" },
    { key: "revPerDay" },
  ],
  compute: (raw) => {
    const mu = inputNumber(raw, "mu");
    const semiMajor = inputNumber(raw, "semiMajor");
    requirePositive(mu, semiMajor);
    const periodS = 2 * Math.PI * Math.sqrt((semiMajor * semiMajor * semiMajor) / mu);
    const periodH = periodS / 3600;
    const revPerDay = 86400 / periodS;
    ensureFinite(periodS, periodH, revPerDay);
    return { periodH, revPerDay };
  },
};

export const ROCKET_DELTA_V_SPEC: FormulaSpec = {
  id: "rocket-delta-v",
  fields: [
    { key: "isp", defaultValue: "300" },
    { key: "m0", defaultValue: "1000" },
    { key: "mf", defaultValue: "100" },
  ],
  outputs: [
    { key: "exhaustVelocity", unit: "m/s" },
    { key: "massRatio" },
    { key: "deltaVKmS", unit: "km/s" },
  ],
  compute: (raw) => {
    const isp = inputNumber(raw, "isp");
    const m0 = inputNumber(raw, "m0");
    const mf = inputNumber(raw, "mf");
    requirePositive(isp, m0, mf);
    if (m0 < mf) throw new Error("input");
    const exhaustVelocity = isp * G0;
    const massRatio = m0 / mf;
    const deltaVKmS = (exhaustVelocity * Math.log(massRatio)) / 1000;
    ensureFinite(exhaustVelocity, massRatio, deltaVKmS);
    return { exhaustVelocity, massRatio, deltaVKmS };
  },
};

export const VIS_VIVA_SPEC: FormulaSpec = {
  id: "vis-viva",
  fields: [
    { key: "mu", defaultValue: EARTH_MU },
    { key: "radius", defaultValue: "7000" },
    { key: "semiMajor", defaultValue: "10000" },
  ],
  outputs: [
    { key: "speedKmS", unit: "km/s" },
    { key: "specificEnergy", unit: "km²/s²" },
  ],
  compute: (raw) => {
    const mu = inputNumber(raw, "mu");
    const radius = inputNumber(raw, "radius");
    const semiMajor = inputNumber(raw, "semiMajor");
    requirePositive(mu, radius, semiMajor);
    const term = 2 / radius - 1 / semiMajor;
    if (term <= 0) throw new Error("input");
    const speedKmS = Math.sqrt(mu * term);
    const specificEnergy = -mu / (2 * semiMajor);
    ensureFinite(speedKmS, specificEnergy);
    return { speedKmS, specificEnergy };
  },
};

export const PERIAPSIS_APOAPSIS_SPEC: FormulaSpec = {
  id: "periapsis-apoapsis",
  fields: [
    { key: "semiMajor", defaultValue: "7000" },
    { key: "eccentricity", defaultValue: "0.1" },
  ],
  outputs: [
    { key: "periapsis", unit: "km" },
    { key: "apoapsis", unit: "km" },
  ],
  compute: (raw) => {
    const semiMajor = inputNumber(raw, "semiMajor");
    const eccentricity = inputNumber(raw, "eccentricity");
    requirePositive(semiMajor);
    if (eccentricity < 0 || eccentricity >= 1) throw new Error("input");
    const periapsis = semiMajor * (1 - eccentricity);
    const apoapsis = semiMajor * (1 + eccentricity);
    ensureFinite(periapsis, apoapsis);
    return { periapsis, apoapsis };
  },
};

export const SYNODIC_PERIOD_SPEC: FormulaSpec = {
  id: "synodic-period",
  fields: [
    { key: "period1", defaultValue: "365.25" },
    { key: "period2", defaultValue: "686.98" },
  ],
  outputs: [{ key: "synodicPeriod", unit: "d" }],
  compute: (raw) => {
    const period1 = inputNumber(raw, "period1");
    const period2 = inputNumber(raw, "period2");
    requirePositive(period1, period2);
    const diff = Math.abs(1 / period1 - 1 / period2);
    if (diff === 0) throw new Error("input");
    const synodicPeriod = 1 / diff;
    ensureFinite(synodicPeriod);
    return { synodicPeriod };
  },
};

export const HILL_RADIUS_SPEC: FormulaSpec = {
  id: "hill-radius",
  fields: [
    { key: "semiMajor", defaultValue: "149600000" },
    { key: "bodyMass", defaultValue: "5.972e24" },
    { key: "primaryMass", defaultValue: "1.989e30" },
  ],
  outputs: [{ key: "hillRadius", unit: "km" }],
  compute: (raw) => {
    const semiMajor = inputNumber(raw, "semiMajor");
    const bodyMass = inputNumber(raw, "bodyMass");
    const primaryMass = inputNumber(raw, "primaryMass");
    requirePositive(semiMajor, bodyMass, primaryMass);
    const hillRadius = semiMajor * Math.cbrt(bodyMass / (3 * primaryMass));
    ensureFinite(hillRadius);
    return { hillRadius };
  },
};

export const PLANE_CHANGE_SPEC: FormulaSpec = {
  id: "plane-change",
  fields: [
    { key: "speed", defaultValue: "7.7" },
    { key: "angleDeg", defaultValue: "30" },
  ],
  outputs: [{ key: "deltaV", unit: "km/s" }],
  compute: (raw) => {
    const speed = inputNumber(raw, "speed");
    const angleDeg = inputNumber(raw, "angleDeg");
    requirePositive(speed);
    if (angleDeg <= 0 || angleDeg > 180) throw new Error("input");
    // 纯轨道平面改变（速度大小不变）：Δv = 2v·sin(Δi/2)
    const deltaV = 2 * speed * Math.sin((angleDeg * Math.PI) / 360);
    ensureFinite(deltaV);
    return { deltaV };
  },
};

export const DYNAMIC_PRESSURE_SPEC: FormulaSpec = {
  id: "dynamic-pressure",
  fields: [
    { key: "velocityMs", defaultValue: "250" },
    { key: "densityKgM3", defaultValue: "1.225" },
  ],
  outputs: [
    { key: "qPa", unit: "Pa" },
    { key: "qKpa", unit: "kPa" },
  ],
  compute: (raw) => {
    const velocityMs = inputNumber(raw, "velocityMs");
    const densityKgM3 = inputNumber(raw, "densityKgM3");
    requirePositive(velocityMs, densityKgM3);
    // 动压 q = ½ρv²
    const qPa = 0.5 * densityKgM3 * velocityMs * velocityMs;
    const qKpa = qPa / 1000;
    ensureFinite(qPa, qKpa);
    return { qPa, qKpa };
  },
};

export const MACH_NUMBER_SPEC: FormulaSpec = {
  id: "mach-number",
  fields: [
    { key: "velocityMs", defaultValue: "250" },
    { key: "tempK", defaultValue: "288.15" },
    { key: "gamma", defaultValue: "1.4" },
  ],
  outputs: [
    { key: "speedOfSoundMs", unit: "m/s" },
    { key: "mach" },
  ],
  compute: (raw) => {
    const velocityMs = inputNumber(raw, "velocityMs");
    const tempK = inputNumber(raw, "tempK");
    const gamma = inputNumber(raw, "gamma");
    requirePositive(velocityMs, tempK);
    if (gamma <= 1 || gamma > 2) throw new Error("input");
    // 理想气体声速 a = √(γRT)，空气 R = 287.05 J/(kg·K)
    const speedOfSoundMs = Math.sqrt(gamma * 287.05 * tempK);
    const mach = velocityMs / speedOfSoundMs;
    ensureFinite(speedOfSoundMs, mach);
    return { speedOfSoundMs, mach };
  },
};

export const STAGNATION_TEMPERATURE_SPEC: FormulaSpec = {
  id: "stagnation-temperature",
  fields: [
    { key: "tempK", defaultValue: "250" },
    { key: "mach", defaultValue: "2" },
    { key: "gamma", defaultValue: "1.4" },
  ],
  outputs: [
    { key: "stagnationK", unit: "K" },
    { key: "stagnationC", unit: "°C" },
  ],
  compute: (raw) => {
    const tempK = inputNumber(raw, "tempK");
    const mach = inputNumber(raw, "mach");
    const gamma = inputNumber(raw, "gamma");
    requirePositive(tempK);
    requireNonNegative(mach);
    if (gamma <= 1 || gamma > 2) throw new Error("input");
    // 等熵滞止温度：T₀ = T·(1 + (γ − 1)/2·M²)
    const stagnationK = tempK * (1 + ((gamma - 1) / 2) * mach * mach);
    const stagnationC = stagnationK - 273.15;
    ensureFinite(stagnationK, stagnationC);
    return { stagnationK, stagnationC };
  },
};

/** 真空光速（m/s），链路预算用 */
const C_LIGHT_FS = 299792458;

export const ORBITAL_ENERGY_SPEC: FormulaSpec = {
  id: "orbital-energy",
  fields: [
    { key: "mu", defaultValue: EARTH_MU },
    { key: "semiMajorAxisKm", defaultValue: "7000" },
    { key: "radiusKm", defaultValue: "7000" },
  ],
  outputs: [
    { key: "specificEnergyKm2S2", unit: "km²/s²" },
    { key: "speedKmS", unit: "km/s" },
  ],
  compute: (raw) => {
    const mu = inputNumber(raw, "mu");
    const semiMajorAxisKm = inputNumber(raw, "semiMajorAxisKm");
    const radiusKm = inputNumber(raw, "radiusKm");
    requirePositive(mu, semiMajorAxisKm, radiusKm);
    // 轨道比机械能 ε = −μ/(2a)；活力公式 v = √(μ·(2/r − 1/a))
    const specificEnergyKm2S2 = -mu / (2 * semiMajorAxisKm);
    const term = 2 / radiusKm - 1 / semiMajorAxisKm;
    if (term < 0) throw new Error("input");
    const speedKmS = Math.sqrt(mu * term);
    ensureFinite(specificEnergyKm2S2, speedKmS);
    return { specificEnergyKm2S2, speedKmS };
  },
};

export const ORBITAL_ANGULAR_MOMENTUM_SPEC: FormulaSpec = {
  id: "orbital-angular-momentum",
  fields: [
    { key: "radiusKm", defaultValue: "7000" },
    { key: "speedKmS", defaultValue: "7.5" },
    { key: "flightPathAngleDeg", defaultValue: "0" },
  ],
  outputs: [
    { key: "specificAngularMomentumKm2S", unit: "km²/s" },
    { key: "radialSpeedKmS", unit: "km/s" },
    { key: "transverseSpeedKmS", unit: "km/s" },
  ],
  compute: (raw) => {
    const radiusKm = inputNumber(raw, "radiusKm");
    const speedKmS = inputNumber(raw, "speedKmS");
    const flightPathAngleDeg = inputNumber(raw, "flightPathAngleDeg");
    requirePositive(radiusKm, speedKmS);
    if (flightPathAngleDeg < -90 || flightPathAngleDeg > 90) throw new Error("input");
    // 比角动量 h = r·v·cosγ，径向/横向速度分量 v_r = v·sinγ、v_t = v·cosγ
    const gamma = (flightPathAngleDeg * Math.PI) / 180;
    const transverseSpeedKmS = speedKmS * Math.cos(gamma);
    const radialSpeedKmS = speedKmS * Math.sin(gamma);
    const specificAngularMomentumKm2S = radiusKm * transverseSpeedKmS;
    ensureFinite(radialSpeedKmS, transverseSpeedKmS, specificAngularMomentumKm2S);
    return { specificAngularMomentumKm2S, radialSpeedKmS, transverseSpeedKmS };
  },
};

export const LINK_BUDGET_SPEC: FormulaSpec = {
  id: "link-budget",
  fields: [
    { key: "txPowerDbm", defaultValue: "10" },
    { key: "txGainDbi", defaultValue: "30" },
    { key: "rxGainDbi", defaultValue: "25" },
    { key: "distanceKm", defaultValue: "500" },
    { key: "frequencyGhz", defaultValue: "12" },
  ],
  outputs: [
    { key: "pathLossDb", unit: "dB" },
    { key: "receivedPowerDbm", unit: "dBm" },
  ],
  compute: (raw) => {
    const txPowerDbm = inputNumber(raw, "txPowerDbm");
    const txGainDbi = inputNumber(raw, "txGainDbi");
    const rxGainDbi = inputNumber(raw, "rxGainDbi");
    const distanceKm = inputNumber(raw, "distanceKm");
    const frequencyGhz = inputNumber(raw, "frequencyGhz");
    requirePositive(distanceKm, frequencyGhz);
    // 自由空间路径损耗 FSPL = 20·lg(4π·d·f/c)，c = 299792458 m/s
    const dM = distanceKm * 1000;
    const fHz = frequencyGhz * 1e9;
    const pathLossDb = 20 * Math.log10((4 * Math.PI * dM * fHz) / C_LIGHT_FS);
    const receivedPowerDbm = txPowerDbm + txGainDbi + rxGainDbi - pathLossDb;
    ensureFinite(pathLossDb, receivedPowerDbm);
    return { pathLossDb, receivedPowerDbm };
  },
};

export const AERODYNAMIC_LIFT_SPEC: FormulaSpec = {
  id: "aerodynamic-lift",
  fields: [
    { key: "densityKgM3", defaultValue: "1.225" },
    { key: "speedMs", defaultValue: "60" },
    { key: "wingAreaM2", defaultValue: "20" },
    { key: "liftCoeff", defaultValue: "0.8" },
  ],
  outputs: [
    { key: "liftN", unit: "N" },
    { key: "liftKn", unit: "kN" },
  ],
  compute: (raw) => {
    const densityKgM3 = inputNumber(raw, "densityKgM3");
    const speedMs = inputNumber(raw, "speedMs");
    const wingAreaM2 = inputNumber(raw, "wingAreaM2");
    const liftCoeff = inputNumber(raw, "liftCoeff");
    requirePositive(densityKgM3, wingAreaM2);
    requireNonNegative(speedMs);
    // 升力 L = ½·ρ·v²·S·C_L（C_L 可为负表示向下）
    const liftN = 0.5 * densityKgM3 * speedMs * speedMs * wingAreaM2 * liftCoeff;
    const liftKn = liftN / 1000;
    ensureFinite(liftN, liftKn);
    return { liftN, liftKn };
  },
};

export const STALL_SPEED_SPEC: FormulaSpec = {
  id: "stall-speed",
  fields: [
    { key: "massKg", defaultValue: "1200" },
    { key: "densityKgM3", defaultValue: "1.225" },
    { key: "wingAreaM2", defaultValue: "16" },
    { key: "maxLiftCoeff", defaultValue: "1.5" },
  ],
  outputs: [
    { key: "stallSpeedMs", unit: "m/s" },
    { key: "stallSpeedKmh", unit: "km/h" },
  ],
  compute: (raw) => {
    const massKg = inputNumber(raw, "massKg");
    const densityKgM3 = inputNumber(raw, "densityKgM3");
    const wingAreaM2 = inputNumber(raw, "wingAreaM2");
    const maxLiftCoeff = inputNumber(raw, "maxLiftCoeff");
    requirePositive(massKg, densityKgM3, wingAreaM2, maxLiftCoeff);
    // 失速速度（平飞）：v = √(2·W/(ρ·S·C_Lmax))，W = m·g₀
    const weight = massKg * G0;
    const stallSpeedMs = Math.sqrt((2 * weight) / (densityKgM3 * wingAreaM2 * maxLiftCoeff));
    const stallSpeedKmh = stallSpeedMs * 3.6;
    ensureFinite(stallSpeedMs, stallSpeedKmh);
    return { stallSpeedMs, stallSpeedKmh };
  },
};

export const ROCKET_MASS_FLOW_SPEC: FormulaSpec = {
  id: "rocket-mass-flow",
  fields: [
    { key: "thrustKn", defaultValue: "100" },
    { key: "ispS", defaultValue: "300" },
  ],
  outputs: [
    { key: "massFlowKgS", unit: "kg/s" },
    { key: "massFlowKgPerMin", unit: "kg/min" },
  ],
  compute: (raw) => {
    const thrustKn = inputNumber(raw, "thrustKn");
    const ispS = inputNumber(raw, "ispS");
    requirePositive(thrustKn, ispS);
    // 火箭推进剂质量流率：ṁ = F/(I_sp·g₀)
    const massFlowKgS = (thrustKn * 1000) / (ispS * G0);
    const massFlowKgPerMin = massFlowKgS * 60;
    ensureFinite(massFlowKgS, massFlowKgPerMin);
    return { massFlowKgS, massFlowKgPerMin };
  },
};

/** 航空航天追加公式（批次 34：圆轨道、拱点半径、覆盖、声速、阻力与 J2 进动）。 */

const EARTH_RADIUS_KM = 6371;

export const CIRCULAR_SPEED_SPEC: FormulaSpec = {
  id: "circular-speed",
  fields: [
    { key: "altitudeKm", defaultValue: "400" },
    { key: "earthRadiusKm", defaultValue: "6371" },
    { key: "mu", defaultValue: EARTH_MU },
  ],
  outputs: [
    { key: "speedKms", unit: "km/s" },
    { key: "periodMin", unit: "min" },
  ],
  compute: (raw) => {
    const altitudeKm = inputNumber(raw, "altitudeKm");
    const earthRadiusKm = inputNumber(raw, "earthRadiusKm");
    const mu = inputNumber(raw, "mu");
    requireNonNegative(altitudeKm);
    requirePositive(earthRadiusKm, mu);
    const radius = earthRadiusKm + altitudeKm;
    const speedKms = Math.sqrt(mu / radius);
    const periodMin = (2 * Math.PI * Math.sqrt((radius * radius * radius) / mu)) / 60;
    ensureFinite(speedKms, periodMin);
    return { speedKms, periodMin };
  },
};

export const PERIAPSIS_RADIUS_SPEC: FormulaSpec = {
  id: "periapsis-radius",
  fields: [
    { key: "semiMajorAxisKm", defaultValue: "7000" },
    { key: "eccentricity", defaultValue: "0.1" },
  ],
  outputs: [
    { key: "periapsisKm", unit: "km" },
    { key: "periapsisAltitudeKm", unit: "km" },
  ],
  compute: (raw) => {
    const semiMajorAxisKm = inputNumber(raw, "semiMajorAxisKm");
    const eccentricity = inputNumber(raw, "eccentricity");
    requirePositive(semiMajorAxisKm);
    if (eccentricity < 0 || eccentricity >= 1) throw new Error("input");
    // 近拱点半径 r_p = a(1 − e)
    const periapsisKm = semiMajorAxisKm * (1 - eccentricity);
    const periapsisAltitudeKm = periapsisKm - EARTH_RADIUS_KM;
    ensureFinite(periapsisKm, periapsisAltitudeKm);
    return { periapsisKm, periapsisAltitudeKm };
  },
};

export const APOAPSIS_RADIUS_SPEC: FormulaSpec = {
  id: "apoapsis-radius",
  fields: [
    { key: "semiMajorAxisKm", defaultValue: "7000" },
    { key: "eccentricity", defaultValue: "0.1" },
  ],
  outputs: [
    { key: "apoapsisKm", unit: "km" },
    { key: "apoapsisAltitudeKm", unit: "km" },
  ],
  compute: (raw) => {
    const semiMajorAxisKm = inputNumber(raw, "semiMajorAxisKm");
    const eccentricity = inputNumber(raw, "eccentricity");
    requirePositive(semiMajorAxisKm);
    if (eccentricity < 0 || eccentricity >= 1) throw new Error("input");
    // 远拱点半径 r_a = a(1 + e)
    const apoapsisKm = semiMajorAxisKm * (1 + eccentricity);
    const apoapsisAltitudeKm = apoapsisKm - EARTH_RADIUS_KM;
    ensureFinite(apoapsisKm, apoapsisAltitudeKm);
    return { apoapsisKm, apoapsisAltitudeKm };
  },
};

export const HORIZON_FOOTPRINT_SPEC: FormulaSpec = {
  id: "horizon-footprint",
  fields: [
    { key: "altitudeKm", defaultValue: "500" },
    { key: "minElevationDeg", defaultValue: "0" },
  ],
  outputs: [
    { key: "groundRadiusKm", unit: "km" },
    { key: "centralAngleDeg", unit: "°" },
    { key: "footprintAreaKm2", unit: "km²" },
  ],
  compute: (raw) => {
    const altitudeKm = inputNumber(raw, "altitudeKm");
    const minElevationDeg = inputNumber(raw, "minElevationDeg");
    requireNonNegative(altitudeKm);
    if (minElevationDeg < 0 || minElevationDeg >= 90) throw new Error("input");
    // 地球中心角 ψ = acos(R·cosε/(R + h)) − ε
    const eps = (minElevationDeg * Math.PI) / 180;
    const ratio = (EARTH_RADIUS_KM * Math.cos(eps)) / (EARTH_RADIUS_KM + altitudeKm);
    if (ratio > 1) throw new Error("input");
    const psi = Math.acos(ratio) - eps;
    const groundRadiusKm = EARTH_RADIUS_KM * psi;
    const centralAngleDeg = (psi * 180) / Math.PI;
    const footprintAreaKm2 = 2 * Math.PI * EARTH_RADIUS_KM * EARTH_RADIUS_KM * (1 - Math.cos(psi));
    ensureFinite(groundRadiusKm, centralAngleDeg, footprintAreaKm2);
    return { groundRadiusKm, centralAngleDeg, footprintAreaKm2 };
  },
};

export const SPEED_OF_SOUND_SPEC: FormulaSpec = {
  id: "speed-of-sound",
  fields: [
    { key: "tempC", defaultValue: "20" },
    { key: "gamma", defaultValue: "1.4" },
    { key: "molarMassGmol", defaultValue: "28.97" },
  ],
  outputs: [
    { key: "speedMs", unit: "m/s" },
    { key: "speedKmh", unit: "km/h" },
  ],
  compute: (raw) => {
    const tempC = inputNumber(raw, "tempC");
    const gamma = inputNumber(raw, "gamma");
    const molarMassGmol = inputNumber(raw, "molarMassGmol");
    const tempK = tempC + 273.15;
    if (tempK <= 0 || gamma < 1) throw new Error("input");
    requirePositive(molarMassGmol);
    // c = √(γ·R·T/M)，R = 8.314462618 J/(mol·K)
    const speedMs = Math.sqrt((gamma * 8.314462618 * tempK) / (molarMassGmol / 1000));
    const speedKmh = speedMs * 3.6;
    ensureFinite(speedMs, speedKmh);
    return { speedMs, speedKmh };
  },
};

export const MACH_CONVERSION_SPEC: FormulaSpec = {
  id: "mach-conversion",
  fields: [
    { key: "speedMs", defaultValue: "300" },
    { key: "tempC", defaultValue: "15" },
    { key: "gamma", defaultValue: "1.4" },
    { key: "molarMassGmol", defaultValue: "28.97" },
  ],
  outputs: [
    { key: "mach" },
    { key: "soundSpeedMs", unit: "m/s" },
    { key: "speedKmh", unit: "km/h" },
  ],
  compute: (raw) => {
    const speedMs = inputNumber(raw, "speedMs");
    const tempC = inputNumber(raw, "tempC");
    const gamma = inputNumber(raw, "gamma");
    const molarMassGmol = inputNumber(raw, "molarMassGmol");
    requireNonNegative(speedMs);
    const tempK = tempC + 273.15;
    if (tempK <= 0 || gamma < 1) throw new Error("input");
    requirePositive(molarMassGmol);
    const soundSpeedMs = Math.sqrt((gamma * 8.314462618 * tempK) / (molarMassGmol / 1000));
    const mach = speedMs / soundSpeedMs;
    const speedKmh = speedMs * 3.6;
    ensureFinite(mach, soundSpeedMs, speedKmh);
    return { mach, soundSpeedMs, speedKmh };
  },
};

export const AERODYNAMIC_DRAG_SPEC: FormulaSpec = {
  id: "aerodynamic-drag",
  fields: [
    { key: "densityKgM3", defaultValue: "1.225" },
    { key: "speedMs", defaultValue: "50" },
    { key: "dragCoeff", defaultValue: "0.3" },
    { key: "areaM2", defaultValue: "1" },
  ],
  outputs: [
    { key: "dragN", unit: "N" },
    { key: "dynamicPressurePa", unit: "Pa" },
  ],
  compute: (raw) => {
    const densityKgM3 = inputNumber(raw, "densityKgM3");
    const speedMs = inputNumber(raw, "speedMs");
    const dragCoeff = inputNumber(raw, "dragCoeff");
    const areaM2 = inputNumber(raw, "areaM2");
    requireNonNegative(densityKgM3, speedMs, dragCoeff, areaM2);
    // 动压 q = ½ρv²，阻力 D = q·C_D·A
    const dynamicPressurePa = 0.5 * densityKgM3 * speedMs * speedMs;
    const dragN = dynamicPressurePa * dragCoeff * areaM2;
    ensureFinite(dragN, dynamicPressurePa);
    return { dragN, dynamicPressurePa };
  },
};

export const BALLISTIC_COEFFICIENT_SPEC: FormulaSpec = {
  id: "ballistic-coefficient",
  fields: [
    { key: "massKg", defaultValue: "5" },
    { key: "dragCoeff", defaultValue: "0.3" },
    { key: "areaM2", defaultValue: "0.01" },
  ],
  outputs: [
    { key: "ballisticCoeffKgM2", unit: "kg/m²" },
    { key: "sectionalDensityKgM2", unit: "kg/m²" },
  ],
  compute: (raw) => {
    const massKg = inputNumber(raw, "massKg");
    const dragCoeff = inputNumber(raw, "dragCoeff");
    const areaM2 = inputNumber(raw, "areaM2");
    requirePositive(massKg, dragCoeff, areaM2);
    // 弹道系数 β = m/(C_D·A)，截面密度 m/A
    const ballisticCoeffKgM2 = massKg / (dragCoeff * areaM2);
    const sectionalDensityKgM2 = massKg / areaM2;
    ensureFinite(ballisticCoeffKgM2, sectionalDensityKgM2);
    return { ballisticCoeffKgM2, sectionalDensityKgM2 };
  },
};

export const J2_PRECESSION_SPEC: FormulaSpec = {
  id: "j2-precession",
  fields: [
    { key: "semiMajorAxisKm", defaultValue: "7000" },
    { key: "eccentricity", defaultValue: "0.001" },
    { key: "inclinationDeg", defaultValue: "98" },
  ],
  outputs: [
    { key: "raanRateDegDay", unit: "°/d" },
    { key: "argPerigeeRateDegDay", unit: "°/d" },
    { key: "periodMin", unit: "min" },
  ],
  compute: (raw) => {
    const semiMajorAxisKm = inputNumber(raw, "semiMajorAxisKm");
    const eccentricity = inputNumber(raw, "eccentricity");
    const inclinationDeg = inputNumber(raw, "inclinationDeg");
    if (!(semiMajorAxisKm > EARTH_RADIUS_KM)) throw new Error("input");
    if (eccentricity < 0 || eccentricity >= 1) throw new Error("input");
    if (inclinationDeg < 0 || inclinationDeg > 180) throw new Error("input");
    // 地球 J2 摄动：Ω̇ 与 ω̇ 的一阶长期项
    const j2 = 1.08263e-3;
    const mu = Number(EARTH_MU);
    const a = semiMajorAxisKm;
    const inc = (inclinationDeg * Math.PI) / 180;
    const n = Math.sqrt(mu / (a * a * a));
    const p = a * (1 - eccentricity * eccentricity);
    const ratio = (EARTH_RADIUS_KM / p) * (EARTH_RADIUS_KM / p);
    const cosI = Math.cos(inc);
    const toDegPerDay = (180 / Math.PI) * 86400;
    const raanRateDegDay = -1.5 * j2 * ratio * n * cosI * toDegPerDay;
    const argPerigeeRateDegDay = 0.75 * j2 * ratio * n * (5 * cosI * cosI - 1) * toDegPerDay;
    const periodMin = (2 * Math.PI) / n / 60;
    ensureFinite(raanRateDegDay, argPerigeeRateDegDay, periodMin);
    return { raanRateDegDay, argPerigeeRateDegDay, periodMin };
  },
};
