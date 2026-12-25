/** 量子与原子物理类公式计算器（光子能量、德布罗意波长、氢样能级、无限深势阱）。 */

import { ensureFinite, inputNumber, requirePositive, type FormulaSpec } from "./formula-core";

/** 普朗克常数（J·s） */
const PLANCK = 6.62607015e-34;
/** 真空光速（m/s） */
const C_LIGHT = 299792458;
/** 元电荷（C） */
const ELECTRON_CHARGE = 1.602176634e-19;
/** 氢的里德伯常数（m⁻¹，对类氢离子近似） */
const RYDBERG_H = 1.09677583e7;
/** 氢基态能量绝对值（eV） */
const RYDBERG_EV = 13.605693122994;
/** 电子质量（kg），默认粒子质量输入 */
const ELECTRON_MASS = "9.1093837e-31";

export const PHOTON_ENERGY_SPEC: FormulaSpec = {
  id: "photon-energy",
  fields: [{ key: "wavelength", defaultValue: "532" }],
  outputs: [
    { key: "energyEv", unit: "eV" },
    { key: "frequencyThz", unit: "THz" },
  ],
  compute: (raw) => {
    const wavelength = inputNumber(raw, "wavelength");
    requirePositive(wavelength);
    // hc = 1239.841984 eV·nm
    const energyEv = (PLANCK * C_LIGHT / ELECTRON_CHARGE) * 1e9 / wavelength;
    const frequencyThz = (C_LIGHT / (wavelength * 1e-9)) / 1e12;
    ensureFinite(energyEv, frequencyThz);
    return { energyEv, frequencyThz };
  },
};

export const DEBROGLIE_WAVELENGTH_SPEC: FormulaSpec = {
  id: "debroglie-wavelength",
  fields: [
    { key: "mass", defaultValue: ELECTRON_MASS },
    { key: "velocity", defaultValue: "1000000" },
  ],
  outputs: [
    { key: "wavelengthNm", unit: "nm" },
    { key: "wavelengthA", unit: "Å" },
  ],
  compute: (raw) => {
    const mass = inputNumber(raw, "mass");
    const velocity = inputNumber(raw, "velocity");
    requirePositive(mass, velocity);
    const momentum = mass * velocity;
    const wavelengthM = PLANCK / momentum;
    if (!Number.isFinite(wavelengthM) || wavelengthM <= 0) throw new Error("toolarge");
    const wavelengthNm = wavelengthM * 1e9;
    const wavelengthA = wavelengthM * 1e10;
    ensureFinite(wavelengthNm, wavelengthA);
    return { wavelengthNm, wavelengthA };
  },
};

export const HYDROGEN_ENERGY_SPEC: FormulaSpec = {
  id: "hydrogen-energy",
  fields: [
    { key: "z", defaultValue: "1" },
    { key: "n1", defaultValue: "2" },
    { key: "n2", defaultValue: "3" },
  ],
  outputs: [
    { key: "energyEv", unit: "eV" },
    { key: "wavelengthNm", unit: "nm" },
  ],
  compute: (raw) => {
    const z = inputNumber(raw, "z");
    const n1 = inputNumber(raw, "n1");
    const n2 = inputNumber(raw, "n2");
    if (!Number.isInteger(z) || z < 1 || z > 137 || !Number.isInteger(n1) || !Number.isInteger(n2) || n1 < 1 || n2 <= n1) {
      throw new Error("input");
    }
    const energyEv = (-RYDBERG_EV * z * z) / (n1 * n1);
    const inverseLambda = RYDBERG_H * z * z * (1 / (n1 * n1) - 1 / (n2 * n2));
    if (!Number.isFinite(inverseLambda) || inverseLambda <= 0) throw new Error("toolarge");
    const wavelengthNm = (1 / inverseLambda) * 1e9;
    ensureFinite(energyEv, wavelengthNm);
    return { energyEv, wavelengthNm };
  },
};

export const PARTICLE_BOX_ENERGY_SPEC: FormulaSpec = {
  id: "particle-box-energy",
  fields: [
    { key: "n", defaultValue: "1" },
    { key: "lengthNm", defaultValue: "1" },
    { key: "mass", defaultValue: ELECTRON_MASS },
  ],
  outputs: [
    { key: "energyEv", unit: "eV" },
    { key: "energyJ", unit: "J" },
  ],
  compute: (raw) => {
    const n = inputNumber(raw, "n");
    const lengthNm = inputNumber(raw, "lengthNm");
    const mass = inputNumber(raw, "mass");
    if (!Number.isInteger(n) || n < 1) throw new Error("input");
    requirePositive(lengthNm, mass);
    const lengthM = lengthNm * 1e-9;
    const energyJ = (n * n * PLANCK * PLANCK) / (8 * mass * lengthM * lengthM);
    const energyEv = energyJ / ELECTRON_CHARGE;
    ensureFinite(energyJ, energyEv);
    return { energyEv, energyJ };
  },
};
