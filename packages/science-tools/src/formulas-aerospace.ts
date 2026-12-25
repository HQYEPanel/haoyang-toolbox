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
