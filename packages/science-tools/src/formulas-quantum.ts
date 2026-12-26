/** 量子与原子物理类公式计算器（光子能量、德布罗意波长、氢样能级、无限深势阱）。 */

import { ensureFinite, inputNumber, requireNonNegative, requirePositive, type FormulaSpec } from "./formula-core";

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

export const UNCERTAINTY_MOMENTUM_SPEC: FormulaSpec = {
  id: "uncertainty-momentum",
  fields: [{ key: "deltaX", defaultValue: "1e-10" }],
  outputs: [{ key: "minDeltaP", unit: "kg·m/s" }],
  compute: (raw) => {
    const deltaX = inputNumber(raw, "deltaX");
    requirePositive(deltaX);
    const hbar = PLANCK / (2 * Math.PI);
    const minDeltaP = hbar / (2 * deltaX);
    ensureFinite(minDeltaP);
    return { minDeltaP };
  },
};

export const BOHR_RADIUS_STATE_SPEC: FormulaSpec = {
  id: "bohr-radius-state",
  fields: [
    { key: "n", defaultValue: "1" },
    { key: "z", defaultValue: "1" },
  ],
  outputs: [
    { key: "radiusNm", unit: "nm" },
    { key: "radiusPm", unit: "pm" },
  ],
  compute: (raw) => {
    const n = inputNumber(raw, "n");
    const z = inputNumber(raw, "z");
    if (!Number.isInteger(n) || n < 1 || !Number.isInteger(z) || z < 1 || z > 137) throw new Error("input");
    // 玻尔半径 a0 = 0.0529177210903 nm；r_n = n²a0/Z
    const a0Nm = 0.0529177210903;
    const radiusNm = (n * n * a0Nm) / z;
    const radiusPm = radiusNm * 1000;
    ensureFinite(radiusNm, radiusPm);
    return { radiusNm, radiusPm };
  },
};

export const COMPTON_SHIFT_SPEC: FormulaSpec = {
  id: "compton-shift",
  fields: [
    { key: "wavelengthPm", defaultValue: "10" },
    { key: "angleDeg", defaultValue: "90" },
  ],
  outputs: [
    { key: "shiftPm", unit: "pm" },
    { key: "newWavelengthPm", unit: "pm" },
  ],
  compute: (raw) => {
    const wavelengthPm = inputNumber(raw, "wavelengthPm");
    const angleDeg = inputNumber(raw, "angleDeg");
    requirePositive(wavelengthPm);
    if (angleDeg < 0 || angleDeg > 180) throw new Error("input");
    const comptonPm = 2.42631023867;
    const shiftPm = comptonPm * (1 - Math.cos((angleDeg * Math.PI) / 180));
    const newWavelengthPm = wavelengthPm + shiftPm;
    ensureFinite(shiftPm, newWavelengthPm);
    return { shiftPm, newWavelengthPm };
  },
};

export const PHOTOELECTRIC_ENERGY_SPEC: FormulaSpec = {
  id: "photoelectric-energy",
  fields: [
    { key: "wavelengthNm", defaultValue: "200" },
    { key: "workFunctionEv", defaultValue: "4.7" },
  ],
  outputs: [
    { key: "photonEnergyEv", unit: "eV" },
    { key: "keMaxEv", unit: "eV" },
  ],
  compute: (raw) => {
    const wavelengthNm = inputNumber(raw, "wavelengthNm");
    const workFunctionEv = inputNumber(raw, "workFunctionEv");
    requirePositive(wavelengthNm);
    requireNonNegative(workFunctionEv);
    // hc ≈ 1239.841984 eV·nm
    const photonEnergyEv = (PLANCK * C_LIGHT / ELECTRON_CHARGE) * 1e9 / wavelengthNm;
    const keMaxEv = photonEnergyEv - workFunctionEv;
    if (keMaxEv < 0) throw new Error("input");
    ensureFinite(photonEnergyEv, keMaxEv);
    return { photonEnergyEv, keMaxEv };
  },
};

export const HARMONIC_OSCILLATOR_SPEC: FormulaSpec = {
  id: "harmonic-oscillator",
  fields: [
    { key: "n", defaultValue: "1" },
    { key: "frequencyThz", defaultValue: "100" },
  ],
  outputs: [
    { key: "energyJ", unit: "J" },
    { key: "energyEv", unit: "eV" },
  ],
  compute: (raw) => {
    const n = inputNumber(raw, "n");
    const frequencyThz = inputNumber(raw, "frequencyThz");
    requirePositive(frequencyThz);
    if (!Number.isInteger(n) || n < 0) throw new Error("input");
    // 谐振子能级：E_n = (n + 1/2)·h·f
    const energyJ = (n + 0.5) * PLANCK * frequencyThz * 1e12;
    const energyEv = energyJ / ELECTRON_CHARGE;
    ensureFinite(energyJ, energyEv);
    return { energyJ, energyEv };
  },
};

export const SQUARE_WELL_TRANSITION_SPEC: FormulaSpec = {
  id: "square-well-transition",
  fields: [
    { key: "lengthNm", defaultValue: "1" },
    { key: "nFrom", defaultValue: "1" },
    { key: "nTo", defaultValue: "2" },
  ],
  outputs: [
    { key: "energyGapEv", unit: "eV" },
    { key: "wavelengthNm", unit: "nm" },
  ],
  compute: (raw) => {
    const lengthNm = inputNumber(raw, "lengthNm");
    const nFrom = inputNumber(raw, "nFrom");
    const nTo = inputNumber(raw, "nTo");
    requirePositive(lengthNm);
    if (!Number.isInteger(nFrom) || !Number.isInteger(nTo) || nFrom < 1 || nTo <= nFrom) throw new Error("input");
    const massElectron = 9.1093837e-31;
    const lengthM = lengthNm * 1e-9;
    // 无限深势阱：E_n = n²h²/(8mL²)
    const unitEnergy = (PLANCK * PLANCK) / (8 * massElectron * lengthM * lengthM);
    const gapJ = (nTo * nTo - nFrom * nFrom) * unitEnergy;
    const energyGapEv = gapJ / ELECTRON_CHARGE;
    const wavelengthNm = ((PLANCK * C_LIGHT) / gapJ) * 1e9;
    ensureFinite(energyGapEv, wavelengthNm);
    return { energyGapEv, wavelengthNm };
  },
};

export const RABI_OSCILLATION_SPEC: FormulaSpec = {
  id: "rabi-oscillation",
  fields: [
    { key: "rabiMhz", defaultValue: "10" },
    { key: "detuningMhz", defaultValue: "0" },
    { key: "timeUs", defaultValue: "0.025" },
  ],
  outputs: [
    { key: "effectiveRabiMhz", unit: "MHz" },
    { key: "probability" },
  ],
  compute: (raw) => {
    const rabiMhz = inputNumber(raw, "rabiMhz");
    const detuningMhz = inputNumber(raw, "detuningMhz");
    const timeUs = inputNumber(raw, "timeUs");
    requirePositive(rabiMhz);
    requireNonNegative(timeUs);
    // 有效拉比频率 f_eff = √(f₀² + Δf²)；跃迁概率 P = (f₀/f_eff)²·sin²(π·f_eff·t)
    const effective = Math.hypot(rabiMhz, detuningMhz);
    const probability = Math.pow(rabiMhz / effective, 2) * Math.pow(Math.sin(Math.PI * effective * timeUs), 2);
    ensureFinite(effective, probability);
    return { effectiveRabiMhz: effective, probability };
  },
};

export const LARMOR_FREQUENCY_SPEC: FormulaSpec = {
  id: "larmor-frequency",
  fields: [
    { key: "fieldT", defaultValue: "3" },
    { key: "gyromagneticMhzPerT", defaultValue: "42.577478518" },
  ],
  outputs: [
    { key: "frequencyMhz", unit: "MHz" },
    { key: "angularRadS", unit: "rad/s" },
  ],
  compute: (raw) => {
    const fieldT = inputNumber(raw, "fieldT");
    const gyromagneticMhzPerT = inputNumber(raw, "gyromagneticMhzPerT");
    requirePositive(fieldT, gyromagneticMhzPerT);
    // 拉莫尔频率 f = (γ/2π)·B；默认 γ/2π 为 ¹H 的 42.577478518 MHz/T
    const frequencyMhz = gyromagneticMhzPerT * fieldT;
    const angularRadS = 2 * Math.PI * frequencyMhz * 1e6;
    ensureFinite(frequencyMhz, angularRadS);
    return { frequencyMhz, angularRadS };
  },
};

export const THERMAL_WAVELENGTH_SPEC: FormulaSpec = {
  id: "thermal-wavelength",
  fields: [
    { key: "tempK", defaultValue: "300" },
    { key: "massKg", defaultValue: "9.1093837e-31" },
  ],
  outputs: [
    { key: "wavelengthM", unit: "m" },
    { key: "wavelengthNm", unit: "nm" },
  ],
  compute: (raw) => {
    const tempK = inputNumber(raw, "tempK");
    const massKg = inputNumber(raw, "massKg");
    requirePositive(tempK, massKg);
    const kB = 1.380649e-23;
    // 热德布罗意波长：λ = h/√(2π·m·k_B·T)
    const wavelengthM = PLANCK / Math.sqrt(2 * Math.PI * massKg * kB * tempK);
    const wavelengthNm = wavelengthM * 1e9;
    ensureFinite(wavelengthM, wavelengthNm);
    return { wavelengthM, wavelengthNm };
  },
};

export const TUNNELING_TRANSMISSION_SPEC: FormulaSpec = {
  id: "tunneling-transmission",
  fields: [
    { key: "barrierEv", defaultValue: "1" },
    { key: "energyEv", defaultValue: "0.5" },
    { key: "widthNm", defaultValue: "1" },
    { key: "massKg", defaultValue: "9.1093837e-31" },
  ],
  outputs: [{ key: "transmission" }],
  compute: (raw) => {
    const barrierEv = inputNumber(raw, "barrierEv");
    const energyEv = inputNumber(raw, "energyEv");
    const widthNm = inputNumber(raw, "widthNm");
    const massKg = inputNumber(raw, "massKg");
    requirePositive(barrierEv, widthNm, massKg);
    requireNonNegative(energyEv);
    if (energyEv >= barrierEv) throw new Error("input");
    const hbar = PLANCK / (2 * Math.PI);
    // 矩形势垒 WKB 近似：T ≈ exp(−2κL)，κ = √(2m(V − E))/ħ
    const deltaJ = (barrierEv - energyEv) * ELECTRON_CHARGE;
    const kappa = Math.sqrt(2 * massKg * deltaJ) / hbar;
    const transmission = Math.exp(-2 * kappa * widthNm * 1e-9);
    ensureFinite(transmission);
    return { transmission };
  },
};

export const FERMI_ENERGY_SPEC: FormulaSpec = {
  id: "fermi-energy",
  fields: [{ key: "densityM3", defaultValue: "8.5e28" }],
  outputs: [
    { key: "fermiEnergyEv", unit: "eV" },
    { key: "fermiTemperatureK", unit: "K" },
  ],
  compute: (raw) => {
    const densityM3 = inputNumber(raw, "densityM3");
    requirePositive(densityM3);
    const hbar = PLANCK / (2 * Math.PI);
    const massElectron = 9.1093837e-31;
    const kB = 1.380649e-23;
    // 自由电子气：E_F = ħ²(3π²n)^(2/3)/(2m)，T_F = E_F/k_B
    const kf = Math.pow(3 * Math.PI * Math.PI * densityM3, 1 / 3);
    const fermiEnergyJ = (hbar * hbar * kf * kf) / (2 * massElectron);
    const fermiEnergyEv = fermiEnergyJ / ELECTRON_CHARGE;
    const fermiTemperatureK = fermiEnergyJ / kB;
    ensureFinite(fermiEnergyJ, fermiEnergyEv, fermiTemperatureK);
    return { fermiEnergyEv, fermiTemperatureK };
  },
};

export const QUBIT_ROTATION_SPEC: FormulaSpec = {
  id: "qubit-rotation",
  fields: [{ key: "thetaDeg", defaultValue: "90" }],
  outputs: [
    { key: "excitedProbability" },
    { key: "groundProbability" },
    { key: "thetaRad", unit: "rad" },
  ],
  compute: (raw) => {
    const thetaDeg = inputNumber(raw, "thetaDeg");
    const thetaRad = (thetaDeg * Math.PI) / 180;
    // 单比特绕 X/Y 轴旋转 θ：从基态出发 P₁ = sin²(θ/2)，P₀ = cos²(θ/2)
    const excitedProbability = Math.pow(Math.sin(thetaRad / 2), 2);
    const groundProbability = Math.pow(Math.cos(thetaRad / 2), 2);
    ensureFinite(excitedProbability, groundProbability, thetaRad);
    return { excitedProbability, groundProbability, thetaRad };
  },
};

export const QUANTUM_FIDELITY_SPEC: FormulaSpec = {
  id: "quantum-fidelity",
  fields: [
    { key: "polarAngleDeg", defaultValue: "30" },
    { key: "targetPolarAngleDeg", defaultValue: "60" },
  ],
  outputs: [
    { key: "fidelity" },
    { key: "angleDifferenceDeg", unit: "°" },
  ],
  compute: (raw) => {
    const polarAngleDeg = inputNumber(raw, "polarAngleDeg");
    const targetPolarAngleDeg = inputNumber(raw, "targetPolarAngleDeg");
    if (polarAngleDeg < 0 || polarAngleDeg > 180 || targetPolarAngleDeg < 0 || targetPolarAngleDeg > 180) {
      throw new Error("input");
    }
    // 纯态保真度（Bloch 球极角差 Δθ）：F = |⟨ψ|φ⟩|² = cos²(Δθ/2)
    const angleDifferenceDeg = Math.abs(polarAngleDeg - targetPolarAngleDeg);
    const fidelity = Math.pow(Math.cos(((angleDifferenceDeg * Math.PI) / 180) / 2), 2);
    ensureFinite(fidelity, angleDifferenceDeg);
    return { fidelity, angleDifferenceDeg };
  },
};

export const BELL_CHSH_SPEC: FormulaSpec = {
  id: "bell-chsh",
  fields: [
    { key: "aDeg", defaultValue: "0" },
    { key: "aPrimeDeg", defaultValue: "90" },
    { key: "bDeg", defaultValue: "45" },
    { key: "bPrimeDeg", defaultValue: "135" },
  ],
  outputs: [
    { key: "eAB" },
    { key: "eABPrime" },
    { key: "eAPrimeB" },
    { key: "eAPrimeBPrime" },
    { key: "sValue" },
    { key: "sMagnitude" },
  ],
  compute: (raw) => {
    const aDeg = inputNumber(raw, "aDeg");
    const aPrimeDeg = inputNumber(raw, "aPrimeDeg");
    const bDeg = inputNumber(raw, "bDeg");
    const bPrimeDeg = inputNumber(raw, "bPrimeDeg");
    // 单态关联 E(α,β) = −cos(α − β)；CHSH：S = E(a,b) − E(a,b') + E(a',b) + E(a',b')
    const corr = (x: number, y: number) => -Math.cos(((x - y) * Math.PI) / 180);
    const eAB = corr(aDeg, bDeg);
    const eABPrime = corr(aDeg, bPrimeDeg);
    const eAPrimeB = corr(aPrimeDeg, bDeg);
    const eAPrimeBPrime = corr(aPrimeDeg, bPrimeDeg);
    const sValue = eAB - eABPrime + eAPrimeB + eAPrimeBPrime;
    const sMagnitude = Math.abs(sValue);
    ensureFinite(eAB, eABPrime, eAPrimeB, eAPrimeBPrime, sValue, sMagnitude);
    return { eAB, eABPrime, eAPrimeB, eAPrimeBPrime, sValue, sMagnitude };
  },
};

export const OSCILLATOR_ZERO_POINT_SPEC: FormulaSpec = {
  id: "oscillator-zero-point",
  fields: [{ key: "frequencyThz", defaultValue: "10" }],
  outputs: [
    { key: "zeroPointEv", unit: "eV" },
    { key: "zeroPointJ", unit: "J" },
    { key: "photonEnergyEv", unit: "eV" },
  ],
  compute: (raw) => {
    const frequencyThz = inputNumber(raw, "frequencyThz");
    requirePositive(frequencyThz);
    // 谐振子零点能 E₀ = ½ħω = ½h·f；单量子能量 h·f
    const frequencyHz = frequencyThz * 1e12;
    const photonEnergyJ = PLANCK * frequencyHz;
    const zeroPointJ = photonEnergyJ / 2;
    const zeroPointEv = zeroPointJ / ELECTRON_CHARGE;
    const photonEnergyEv = photonEnergyJ / ELECTRON_CHARGE;
    ensureFinite(zeroPointEv, zeroPointJ, photonEnergyEv);
    return { zeroPointEv, zeroPointJ, photonEnergyEv };
  },
};

export const QUBIT_PURITY_RADIUS_SPEC: FormulaSpec = {
  id: "qubit-purity-radius",
  fields: [
    { key: "bx", defaultValue: "0.6" },
    { key: "by", defaultValue: "0" },
    { key: "bz", defaultValue: "0.6" },
  ],
  outputs: [
    { key: "blochRadius" },
    { key: "purity" },
  ],
  compute: (raw) => {
    const bx = inputNumber(raw, "bx");
    const by = inputNumber(raw, "by");
    const bz = inputNumber(raw, "bz");
    if (Math.abs(bx) > 1 || Math.abs(by) > 1 || Math.abs(bz) > 1) throw new Error("input");
    // Bloch 向量长度 r = √(x² + y² + z²) 须不超过 1；纯度 Tr(ρ²) = (1 + r²)/2
    const blochRadius = Math.hypot(bx, by, bz);
    if (blochRadius > 1 + 1e-9) throw new Error("input");
    const purity = (1 + blochRadius * blochRadius) / 2;
    ensureFinite(blochRadius, purity);
    return { blochRadius, purity };
  },
};

export const QUBIT_ENTROPY_RADIUS_SPEC: FormulaSpec = {
  id: "qubit-entropy-radius",
  fields: [{ key: "blochRadius", defaultValue: "0.8" }],
  outputs: [
    { key: "entropyBits", unit: "bit" },
    { key: "excitedPopulation" },
    { key: "purity" },
  ],
  compute: (raw) => {
    const blochRadius = inputNumber(raw, "blochRadius");
    if (blochRadius < 0 || blochRadius > 1) throw new Error("input");
    // 本征值 λ± = (1 ± r)/2；冯·诺依曼熵 S = −Σ λ log₂λ
    const excitedPopulation = (1 + blochRadius) / 2;
    const pMinus = (1 - blochRadius) / 2;
    let entropyBits = 0;
    if (excitedPopulation > 0) entropyBits -= excitedPopulation * Math.log2(excitedPopulation);
    if (pMinus > 0) entropyBits -= pMinus * Math.log2(pMinus);
    const purity = (1 + blochRadius * blochRadius) / 2;
    ensureFinite(entropyBits, excitedPopulation, purity);
    return { entropyBits, excitedPopulation, purity };
  },
};

export const SPIN_THERMAL_POLARIZATION_SPEC: FormulaSpec = {
  id: "spin-thermal-polarization",
  fields: [
    { key: "levelGapEv", defaultValue: "0.0001" },
    { key: "tempK", defaultValue: "300" },
  ],
  outputs: [
    { key: "polarization" },
    { key: "populationRatio" },
  ],
  compute: (raw) => {
    const levelGapEv = inputNumber(raw, "levelGapEv");
    const tempK = inputNumber(raw, "tempK");
    requireNonNegative(levelGapEv);
    requirePositive(tempK);
    const kB = 8.617333262e-5;
    const x = levelGapEv / (kB * tempK);
    if (x > 700) throw new Error("toolarge");
    // 二能级热平衡极化 P = tanh(ΔE/(2k_B T))，布居比 n₂/n₁ = exp(−ΔE/(k_B T))
    const polarization = Math.tanh(x / 2);
    const populationRatio = Math.exp(-x);
    ensureFinite(polarization, populationRatio);
    return { polarization, populationRatio };
  },
};

export const DETUNED_RABI_SPEC: FormulaSpec = {
  id: "detuned-rabi",
  fields: [
    { key: "rabiMhz", defaultValue: "10" },
    { key: "detuningMhz", defaultValue: "5" },
  ],
  outputs: [
    { key: "maxProbability" },
    { key: "effectiveRabiMhz", unit: "MHz" },
  ],
  compute: (raw) => {
    const rabiMhz = inputNumber(raw, "rabiMhz");
    const detuningMhz = inputNumber(raw, "detuningMhz");
    requirePositive(rabiMhz);
    // 失谐驱动：有效拉比频率 Ω_eff = √(Ω² + Δ²)，可达最大跃迁概率 P_max = Ω²/Ω_eff²
    const effectiveRabiMhz = Math.hypot(rabiMhz, detuningMhz);
    const maxProbability = Math.pow(rabiMhz / effectiveRabiMhz, 2);
    ensureFinite(effectiveRabiMhz, maxProbability);
    return { maxProbability, effectiveRabiMhz };
  },
};

export const QUBIT_T1_SPEC: FormulaSpec = {
  id: "qubit-t1",
  fields: [
    { key: "t1Us", defaultValue: "50" },
    { key: "timeUs", defaultValue: "25" },
  ],
  outputs: [
    { key: "excitedPopulation" },
    { key: "decayRatePerUs", unit: "µs⁻¹" },
  ],
  compute: (raw) => {
    const t1Us = inputNumber(raw, "t1Us");
    const timeUs = inputNumber(raw, "timeUs");
    requirePositive(t1Us);
    requireNonNegative(timeUs);
    // 能量弛豫：激发态布居 P₁(t) = exp(−t/T₁)，衰减率 Γ₁ = 1/T₁
    const excitedPopulation = Math.exp(-timeUs / t1Us);
    const decayRatePerUs = 1 / t1Us;
    ensureFinite(excitedPopulation, decayRatePerUs);
    return { excitedPopulation, decayRatePerUs };
  },
};

export const QUBIT_T2_SPEC: FormulaSpec = {
  id: "qubit-t2",
  fields: [
    { key: "t2Us", defaultValue: "40" },
    { key: "timeUs", defaultValue: "20" },
  ],
  outputs: [
    { key: "coherence" },
    { key: "dephasingRatePerUs", unit: "µs⁻¹" },
  ],
  compute: (raw) => {
    const t2Us = inputNumber(raw, "t2Us");
    const timeUs = inputNumber(raw, "timeUs");
    requirePositive(t2Us);
    requireNonNegative(timeUs);
    // 退相干：横向相干幅度 C(t) = exp(−t/T₂)，退相干率 Γ₂ = 1/T₂
    const coherence = Math.exp(-timeUs / t2Us);
    const dephasingRatePerUs = 1 / t2Us;
    ensureFinite(coherence, dephasingRatePerUs);
    return { coherence, dephasingRatePerUs };
  },
};

export const PHOTON_FREQUENCY_SPEC: FormulaSpec = {
  id: "photon-frequency",
  fields: [{ key: "wavelengthNm", defaultValue: "532" }],
  outputs: [
    { key: "frequencyThz", unit: "THz" },
    { key: "angularRadS", unit: "rad/s" },
  ],
  compute: (raw) => {
    const wavelengthNm = inputNumber(raw, "wavelengthNm");
    requirePositive(wavelengthNm);
    // 频率 f = c/λ，角频率 ω = 2πf
    const frequencyHz = C_LIGHT / (wavelengthNm * 1e-9);
    const frequencyThz = frequencyHz / 1e12;
    const angularRadS = 2 * Math.PI * frequencyHz;
    ensureFinite(frequencyThz, angularRadS);
    return { frequencyThz, angularRadS };
  },
};

export const PHOTON_WAVELENGTH_SPEC: FormulaSpec = {
  id: "photon-wavelength",
  fields: [{ key: "frequencyThz", defaultValue: "500" }],
  outputs: [
    { key: "wavelengthNm", unit: "nm" },
    { key: "wavenumberPerCm", unit: "cm⁻¹" },
  ],
  compute: (raw) => {
    const frequencyThz = inputNumber(raw, "frequencyThz");
    requirePositive(frequencyThz);
    // 波长 λ = c/f，波数 = 1/λ（每厘米）
    const wavelengthNm = (C_LIGHT / (frequencyThz * 1e12)) * 1e9;
    const wavenumberPerCm = 1e7 / wavelengthNm;
    ensureFinite(wavelengthNm, wavenumberPerCm);
    return { wavelengthNm, wavenumberPerCm };
  },
};

export const ELECTRON_WAVELENGTH_SPEC: FormulaSpec = {
  id: "electron-wavelength",
  fields: [{ key: "accelerationVoltageKv", defaultValue: "10" }],
  outputs: [
    { key: "wavelengthPm", unit: "pm" },
    { key: "wavelengthNm", unit: "nm" },
  ],
  compute: (raw) => {
    const accelerationVoltageKv = inputNumber(raw, "accelerationVoltageKv");
    requirePositive(accelerationVoltageKv);
    // 非相对论电子德布罗意波长 λ = h/√(2meV)，V = 电压（V）
    const h = PLANCK;
    const m = 9.1093837e-31;
    const e = ELECTRON_CHARGE;
    const voltageV = accelerationVoltageKv * 1000;
    const wavelengthM = h / Math.sqrt(2 * m * e * voltageV);
    const wavelengthNm = wavelengthM * 1e9;
    const wavelengthPm = wavelengthM * 1e12;
    ensureFinite(wavelengthNm, wavelengthPm);
    return { wavelengthPm, wavelengthNm };
  },
};
