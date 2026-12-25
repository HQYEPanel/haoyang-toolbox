/** 航空航天类公式计算器（圆轨道速度、轨道周期、齐奥尔科夫斯基公式、活力公式）。 */

import { ensureFinite, inputNumber, requirePositive, type FormulaSpec } from "./formula-core";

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
