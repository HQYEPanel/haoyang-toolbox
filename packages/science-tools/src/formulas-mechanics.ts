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
