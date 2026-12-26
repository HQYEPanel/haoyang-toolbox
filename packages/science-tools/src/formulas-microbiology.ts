/** 微生物学类公式计算器（热灭活 D/z、对数减少、Monod 生长）。 */

import {
  ensureFinite,
  inputNumber,
  requireNonNegative,
  requirePositive,
  type FormulaSpec,
} from "./formula-core";

export const THERMAL_INACTIVATION_SPEC: FormulaSpec = {
  id: "thermal-inactivation",
  fields: [
    { key: "dRef", defaultValue: "5" },
    { key: "tRef", defaultValue: "121" },
    { key: "temp", defaultValue: "115" },
    { key: "z", defaultValue: "10" },
    { key: "time", defaultValue: "10" },
  ],
  outputs: [
    { key: "dValue", unit: "min" },
    { key: "logReduction" },
    { key: "survivalPercent", unit: "%" },
  ],
  compute: (raw) => {
    const dRef = inputNumber(raw, "dRef");
    const tRef = inputNumber(raw, "tRef");
    const temp = inputNumber(raw, "temp");
    const z = inputNumber(raw, "z");
    const time = inputNumber(raw, "time");
    requirePositive(dRef, z);
    requireNonNegative(time);
    const factor = Math.pow(10, (tRef - temp) / z);
    const dValue = dRef * factor;
    if (!Number.isFinite(dValue) || dValue <= 0) throw new Error("toolarge");
    const logReduction = time / dValue;
    ensureFinite(logReduction);
    const survivalPercent = Math.pow(10, -logReduction) * 100;
    ensureFinite(survivalPercent);
    return { dValue, logReduction, survivalPercent };
  },
};

export const LOG_REDUCTION_SPEC: FormulaSpec = {
  id: "log-reduction",
  fields: [
    { key: "n0", defaultValue: "1000000" },
    { key: "n", defaultValue: "100" },
  ],
  outputs: [{ key: "logReduction" }, { key: "reductionPercent", unit: "%" }],
  compute: (raw) => {
    const n0 = inputNumber(raw, "n0");
    const n = inputNumber(raw, "n");
    requirePositive(n0, n);
    if (n > n0) throw new Error("input");
    const logReduction = Math.log10(n0 / n);
    const reductionPercent = (1 - n / n0) * 100;
    ensureFinite(logReduction, reductionPercent);
    return { logReduction, reductionPercent };
  },
};

export const MONOD_GROWTH_SPEC: FormulaSpec = {
  id: "monod-growth",
  fields: [
    { key: "muMax", defaultValue: "0.5" },
    { key: "substrate", defaultValue: "20" },
    { key: "ks", defaultValue: "10" },
  ],
  outputs: [
    { key: "mu", unit: "h⁻¹" },
    { key: "doublingH", unit: "h" },
  ],
  compute: (raw) => {
    const muMax = inputNumber(raw, "muMax");
    const substrate = inputNumber(raw, "substrate");
    const ks = inputNumber(raw, "ks");
    requirePositive(muMax, substrate, ks);
    const mu = (muMax * substrate) / (ks + substrate);
    if (!Number.isFinite(mu) || mu <= 0) throw new Error("toolarge");
    const doublingH = Math.LN2 / mu;
    ensureFinite(mu, doublingH);
    return { mu, doublingH };
  },
};

export const CHEMOSTAT_DILUTION_SPEC: FormulaSpec = {
  id: "chemostat-dilution",
  fields: [
    { key: "flow", defaultValue: "5" },
    { key: "volume", defaultValue: "10" },
  ],
  outputs: [
    { key: "dilutionRate", unit: "h⁻¹" },
    { key: "doublingH", unit: "h" },
  ],
  compute: (raw) => {
    const flow = inputNumber(raw, "flow");
    const volume = inputNumber(raw, "volume");
    requirePositive(flow, volume);
    // 恒化器稀释率 D = F/V；稳态时 μ = D，倍增时间 = ln2/D
    const dilutionRate = flow / volume;
    const doublingH = Math.LN2 / dilutionRate;
    ensureFinite(dilutionRate, doublingH);
    return { dilutionRate, doublingH };
  },
};

export const PIRT_MAINTENANCE_SPEC: FormulaSpec = {
  id: "pirt-maintenance",
  fields: [
    { key: "mu", defaultValue: "0.2" },
    { key: "yxs", defaultValue: "0.5" },
    { key: "maintenance", defaultValue: "0.05" },
  ],
  outputs: [{ key: "qs", unit: "g/(g·h)" }],
  compute: (raw) => {
    const mu = inputNumber(raw, "mu");
    const yxs = inputNumber(raw, "yxs");
    const maintenance = inputNumber(raw, "maintenance");
    requireNonNegative(mu, maintenance);
    requirePositive(yxs);
    // Pirt 维持方程：q_S = μ/Y_xs + m
    const qs = mu / yxs + maintenance;
    ensureFinite(qs);
    return { qs };
  },
};

export const COLONY_COUNT_SPEC: FormulaSpec = {
  id: "colony-count",
  fields: [
    { key: "colonies", defaultValue: "150" },
    { key: "dilution", defaultValue: "1000000" },
    { key: "platedVolume", defaultValue: "0.1" },
  ],
  outputs: [
    { key: "cfuPerMl", unit: "CFU/mL" },
    { key: "logCfu" },
  ],
  compute: (raw) => {
    const colonies = inputNumber(raw, "colonies");
    const dilution = inputNumber(raw, "dilution");
    const platedVolume = inputNumber(raw, "platedVolume");
    requirePositive(colonies, dilution, platedVolume);
    // 菌落形成单位浓度 = 菌落数 × 稀释倍数 / 涂布体积(mL)
    const cfuPerMl = (colonies * dilution) / platedVolume;
    const logCfu = Math.log10(cfuPerMl);
    ensureFinite(cfuPerMl, logCfu);
    return { cfuPerMl, logCfu };
  },
};

export const OXYGEN_TRANSFER_SPEC: FormulaSpec = {
  id: "oxygen-transfer",
  fields: [
    { key: "kla", defaultValue: "200" },
    { key: "cStar", defaultValue: "8" },
    { key: "cL", defaultValue: "2" },
  ],
  outputs: [
    { key: "otr", unit: "mg/(L·h)" },
    { key: "drivingForce", unit: "mg/L" },
  ],
  compute: (raw) => {
    const kla = inputNumber(raw, "kla");
    const cStar = inputNumber(raw, "cStar");
    const cL = inputNumber(raw, "cL");
    requirePositive(kla, cStar);
    requireNonNegative(cL);
    if (cL > cStar) throw new Error("input");
    const drivingForce = cStar - cL;
    const otr = kla * drivingForce;
    ensureFinite(drivingForce, otr);
    return { otr, drivingForce };
  },
};

export const GROWTH_LOGISTIC_SPEC: FormulaSpec = {
  id: "growth-logistic",
  fields: [
    { key: "initialPopulation", defaultValue: "100000" },
    { key: "carryingCapacity", defaultValue: "1000000000" },
    { key: "growthRatePerH", defaultValue: "0.8" },
    { key: "timeH", defaultValue: "24" },
  ],
  outputs: [
    { key: "population" },
    { key: "fractionOfCapacity" },
  ],
  compute: (raw) => {
    const initialPopulation = inputNumber(raw, "initialPopulation");
    const carryingCapacity = inputNumber(raw, "carryingCapacity");
    const growthRatePerH = inputNumber(raw, "growthRatePerH");
    const timeH = inputNumber(raw, "timeH");
    requirePositive(initialPopulation, carryingCapacity, growthRatePerH);
    requireNonNegative(timeH);
    if (carryingCapacity <= initialPopulation) throw new Error("input");
    // 逻辑斯谛增长：N(t) = K/[1 + ((K − N₀)/N₀)·e^(−rt)]
    const exponent = -growthRatePerH * timeH;
    const denominator = 1 + ((carryingCapacity - initialPopulation) / initialPopulation) * Math.exp(exponent);
    const population = carryingCapacity / denominator;
    const fractionOfCapacity = population / carryingCapacity;
    ensureFinite(population, fractionOfCapacity);
    return { population, fractionOfCapacity };
  },
};

export const DILUTION_FACTOR_SPEC: FormulaSpec = {
  id: "dilution-factor",
  fields: [
    { key: "dilutionPerStep", defaultValue: "10" },
    { key: "steps", defaultValue: "6" },
  ],
  outputs: [
    { key: "totalDilutionFactor" },
    { key: "log10Dilution" },
  ],
  compute: (raw) => {
    const dilutionPerStep = inputNumber(raw, "dilutionPerStep");
    const steps = inputNumber(raw, "steps");
    if (dilutionPerStep <= 1) throw new Error("input");
    if (!Number.isInteger(steps) || steps < 0 || steps > 15) throw new Error("input");
    // 逐级稀释总倍数 = 每级稀释倍数^级数
    const totalDilutionFactor = Math.pow(dilutionPerStep, steps);
    const log10Dilution = steps * Math.log10(dilutionPerStep);
    ensureFinite(totalDilutionFactor, log10Dilution);
    return { totalDilutionFactor, log10Dilution };
  },
};

export const OD_BIOMASS_SPEC: FormulaSpec = {
  id: "od-biomass",
  fields: [
    { key: "od600", defaultValue: "2.5" },
    { key: "factorGPerLPerOd", defaultValue: "0.35" },
  ],
  outputs: [
    { key: "biomassGPerL", unit: "g/L" },
    { key: "biomassMgPerL", unit: "mg/L" },
  ],
  compute: (raw) => {
    const od600 = inputNumber(raw, "od600");
    const factorGPerLPerOd = inputNumber(raw, "factorGPerLPerOd");
    requireNonNegative(od600);
    requirePositive(factorGPerLPerOd);
    // OD600 换算细胞干重：DCW = OD600 × 换算系数（如大肠杆菌约 0.35 g/(L·OD)）
    const biomassGPerL = od600 * factorGPerLPerOd;
    const biomassMgPerL = biomassGPerL * 1000;
    ensureFinite(biomassGPerL, biomassMgPerL);
    return { biomassGPerL, biomassMgPerL };
  },
};

export const SURVIVAL_FRACTION_SPEC: FormulaSpec = {
  id: "survival-fraction",
  fields: [
    { key: "dValueMin", defaultValue: "4" },
    { key: "timeMin", defaultValue: "8" },
  ],
  outputs: [
    { key: "survivalFraction" },
    { key: "survivalPercent", unit: "%" },
    { key: "logReduction" },
  ],
  compute: (raw) => {
    const dValueMin = inputNumber(raw, "dValueMin");
    const timeMin = inputNumber(raw, "timeMin");
    requirePositive(dValueMin);
    requireNonNegative(timeMin);
    // 热灭活动力学：S = N/N₀ = 10^(−t/D)，对数减少 = t/D
    const logReduction = timeMin / dValueMin;
    const survivalFraction = Math.pow(10, -logReduction);
    const survivalPercent = survivalFraction * 100;
    ensureFinite(survivalFraction, survivalPercent, logReduction);
    return { survivalFraction, survivalPercent, logReduction };
  },
};

export const DECIMAL_REDUCTION_TIME_SPEC: FormulaSpec = {
  id: "decimal-reduction-time",
  fields: [
    { key: "timeMin", defaultValue: "4" },
    { key: "initialCount", defaultValue: "1000000" },
    { key: "finalCount", defaultValue: "10000" },
  ],
  outputs: [
    { key: "dValueMin", unit: "min" },
    { key: "logReduction" },
  ],
  compute: (raw) => {
    const timeMin = inputNumber(raw, "timeMin");
    const initialCount = inputNumber(raw, "initialCount");
    const finalCount = inputNumber(raw, "finalCount");
    requirePositive(timeMin, initialCount, finalCount);
    if (initialCount <= finalCount) throw new Error("input");
    // D 值 = 处理时间 / 对数下降值：D = t/(lg N₀ − lg N)
    const logReduction = Math.log10(initialCount) - Math.log10(finalCount);
    const dValueMin = timeMin / logReduction;
    ensureFinite(dValueMin, logReduction);
    return { dValueMin, logReduction };
  },
};

export const THERMAL_Z_CORRECTION_SPEC: FormulaSpec = {
  id: "thermal-z-correction",
  fields: [
    { key: "dRefMin", defaultValue: "1" },
    { key: "tRefC", defaultValue: "121" },
    { key: "tempC", defaultValue: "115" },
    { key: "zC", defaultValue: "10" },
  ],
  outputs: [
    { key: "dValueMin", unit: "min" },
    { key: "factor" },
  ],
  compute: (raw) => {
    const dRefMin = inputNumber(raw, "dRefMin");
    const tRefC = inputNumber(raw, "tRefC");
    const tempC = inputNumber(raw, "tempC");
    const zC = inputNumber(raw, "zC");
    requirePositive(dRefMin, zC);
    const exponent = (tRefC - tempC) / zC;
    if (exponent > 300 || exponent < -300) throw new Error("toolarge");
    // z 值修正：D_T = D_ref·10^((T_ref − T)/z)
    const factor = Math.pow(10, exponent);
    const dValueMin = dRefMin * factor;
    ensureFinite(dValueMin, factor);
    return { dValueMin, factor };
  },
};

export const MONOD_SUBSTRATE_SPEC: FormulaSpec = {
  id: "monod-substrate",
  fields: [
    { key: "growthRatePerH", defaultValue: "0.3" },
    { key: "muMaxPerH", defaultValue: "0.5" },
    { key: "ksMgL", defaultValue: "20" },
  ],
  outputs: [{ key: "substrateMgL", unit: "mg/L" }],
  compute: (raw) => {
    const growthRatePerH = inputNumber(raw, "growthRatePerH");
    const muMaxPerH = inputNumber(raw, "muMaxPerH");
    const ksMgL = inputNumber(raw, "ksMgL");
    requirePositive(muMaxPerH, ksMgL);
    requireNonNegative(growthRatePerH);
    if (growthRatePerH >= muMaxPerH) throw new Error("input");
    // Monod 反解底物浓度：S = K_s·μ/(μ_max − μ)
    const substrateMgL = (ksMgL * growthRatePerH) / (muMaxPerH - growthRatePerH);
    ensureFinite(substrateMgL);
    return { substrateMgL };
  },
};

export const OXYGEN_UPTAKE_SPEC: FormulaSpec = {
  id: "oxygen-uptake",
  fields: [
    { key: "specificOxygenUptake", defaultValue: "10" },
    { key: "biomassGPerL", defaultValue: "2" },
  ],
  outputs: [
    { key: "ourMmolLh", unit: "mmol/(L·h)" },
    { key: "ourMgLh", unit: "mg/(L·h)" },
  ],
  compute: (raw) => {
    const specificOxygenUptake = inputNumber(raw, "specificOxygenUptake");
    const biomassGPerL = inputNumber(raw, "biomassGPerL");
    requireNonNegative(specificOxygenUptake);
    requirePositive(biomassGPerL);
    // 体积耗氧速率 OUR = qO₂·X；O₂ 摩尔质量按 32 g/mol 换算为 mg/(L·h)
    const ourMmolLh = specificOxygenUptake * biomassGPerL;
    const ourMgLh = ourMmolLh * 32;
    ensureFinite(ourMmolLh, ourMgLh);
    return { ourMmolLh, ourMgLh };
  },
};

export const CELL_PRODUCTIVITY_SPEC: FormulaSpec = {
  id: "cell-productivity",
  fields: [
    { key: "initialBiomassGPerL", defaultValue: "0.5" },
    { key: "finalBiomassGPerL", defaultValue: "12.5" },
    { key: "timeH", defaultValue: "24" },
  ],
  outputs: [{ key: "productivityGPerLh", unit: "g/(L·h)" }],
  compute: (raw) => {
    const initialBiomassGPerL = inputNumber(raw, "initialBiomassGPerL");
    const finalBiomassGPerL = inputNumber(raw, "finalBiomassGPerL");
    const timeH = inputNumber(raw, "timeH");
    requireNonNegative(initialBiomassGPerL);
    requirePositive(timeH);
    if (finalBiomassGPerL < initialBiomassGPerL) throw new Error("input");
    // 体积生产率 P = (X_f − X₀)/t
    const productivityGPerLh = (finalBiomassGPerL - initialBiomassGPerL) / timeH;
    ensureFinite(productivityGPerLh);
    return { productivityGPerLh };
  },
};

export const BIOMASS_YIELD_SPEC: FormulaSpec = {
  id: "biomass-yield",
  fields: [
    { key: "biomassGPerL", defaultValue: "6" },
    { key: "substrateGPerL", defaultValue: "12" },
  ],
  outputs: [
    { key: "yieldGG", unit: "g/g" },
    { key: "yieldPercent", unit: "%" },
  ],
  compute: (raw) => {
    const biomassGPerL = inputNumber(raw, "biomassGPerL");
    const substrateGPerL = inputNumber(raw, "substrateGPerL");
    requireNonNegative(biomassGPerL);
    requirePositive(substrateGPerL);
    // 生物量产率系数 Y = ΔX/ΔS
    const yieldGG = biomassGPerL / substrateGPerL;
    const yieldPercent = yieldGG * 100;
    ensureFinite(yieldGG, yieldPercent);
    return { yieldGG: yieldGG, yieldPercent };
  },
};

/** 微生物追加公式（批次 34：世代数、比生长速率、指数预测、等效致死与泊松零检出）。 */

export const GROWTH_GENERATIONS_SPEC: FormulaSpec = {
  id: "growth-generations",
  fields: [
    { key: "initialCount", defaultValue: "1000" },
    { key: "finalCount", defaultValue: "64000" },
    { key: "timeH", defaultValue: "5" },
  ],
  outputs: [
    { key: "generations" },
    { key: "doublingTimeH", unit: "h" },
  ],
  compute: (raw) => {
    const initialCount = inputNumber(raw, "initialCount");
    const finalCount = inputNumber(raw, "finalCount");
    const timeH = inputNumber(raw, "timeH");
    requirePositive(initialCount, finalCount, timeH);
    if (finalCount <= initialCount) throw new Error("input");
    // 世代数 n = log₂(N_t/N_0)，倍增时间 g = t/n
    const generations = Math.log2(finalCount / initialCount);
    const doublingTimeH = timeH / generations;
    ensureFinite(generations, doublingTimeH);
    return { generations, doublingTimeH };
  },
};

export const GROWTH_SPECIFIC_RATE_SPEC: FormulaSpec = {
  id: "growth-specific-rate",
  fields: [
    { key: "count1", defaultValue: "1000" },
    { key: "count2", defaultValue: "64000" },
    { key: "intervalH", defaultValue: "5" },
  ],
  outputs: [
    { key: "specificRatePerH", unit: "h⁻¹" },
    { key: "doublingTimeH", unit: "h" },
  ],
  compute: (raw) => {
    const count1 = inputNumber(raw, "count1");
    const count2 = inputNumber(raw, "count2");
    const intervalH = inputNumber(raw, "intervalH");
    requirePositive(count1, count2, intervalH);
    if (count2 <= count1) throw new Error("input");
    // 两点比生长速率 μ = ln(N₂/N₁)/Δt，倍增时间 t_d = ln2/μ
    const specificRatePerH = Math.log(count2 / count1) / intervalH;
    const doublingTimeH = Math.LN2 / specificRatePerH;
    ensureFinite(specificRatePerH, doublingTimeH);
    return { specificRatePerH, doublingTimeH };
  },
};

export const GROWTH_EXPONENTIAL_SPEC: FormulaSpec = {
  id: "growth-exponential",
  fields: [
    { key: "initialCount", defaultValue: "1000" },
    { key: "specificRatePerH", defaultValue: "0.5" },
    { key: "timeH", defaultValue: "6" },
  ],
  outputs: [
    { key: "finalCount" },
    { key: "foldIncrease" },
    { key: "generations" },
  ],
  compute: (raw) => {
    const initialCount = inputNumber(raw, "initialCount");
    const specificRatePerH = inputNumber(raw, "specificRatePerH");
    const timeH = inputNumber(raw, "timeH");
    requirePositive(initialCount);
    requireNonNegative(specificRatePerH, timeH);
    // 指数期 N(t) = N₀·exp(μt)，世代数 = μt/ln2
    const foldIncrease = Math.exp(specificRatePerH * timeH);
    const finalCount = initialCount * foldIncrease;
    const generations = (specificRatePerH * timeH) / Math.LN2;
    ensureFinite(finalCount, foldIncrease, generations);
    return { finalCount, foldIncrease, generations };
  },
};

export const EQUIVALENT_LETHALITY_SPEC: FormulaSpec = {
  id: "equivalent-lethality",
  fields: [
    { key: "actualTempC", defaultValue: "115" },
    { key: "referenceTempC", defaultValue: "121" },
    { key: "zValueC", defaultValue: "10" },
    { key: "timeMin", defaultValue: "1" },
  ],
  outputs: [
    { key: "lethalFactor" },
    { key: "equivalentTimeMin", unit: "min" },
  ],
  compute: (raw) => {
    const actualTempC = inputNumber(raw, "actualTempC");
    const referenceTempC = inputNumber(raw, "referenceTempC");
    const zValueC = inputNumber(raw, "zValueC");
    const timeMin = inputNumber(raw, "timeMin");
    requirePositive(zValueC, timeMin);
    // 等效致死因子 = 10^((T − T_ref)/z)，等效时间 F = t·因子
    const lethalFactor = Math.pow(10, (actualTempC - referenceTempC) / zValueC);
    const equivalentTimeMin = timeMin * lethalFactor;
    ensureFinite(lethalFactor, equivalentTimeMin);
    return { lethalFactor, equivalentTimeMin };
  },
};

export const POISSON_ZERO_SPEC: FormulaSpec = {
  id: "poisson-zero",
  fields: [{ key: "meanCount", defaultValue: "2" }],
  outputs: [
    { key: "zeroProbability" },
    { key: "atLeastOneProbability" },
  ],
  compute: (raw) => {
    const meanCount = inputNumber(raw, "meanCount");
    requireNonNegative(meanCount);
    // 泊松分布 P(X = 0) = e^(−λ)，至少一个 P(X ≥ 1) = 1 − e^(−λ) = −expm1(−λ)
    const zeroProbability = Math.exp(-meanCount);
    const atLeastOneProbability = -Math.expm1(-meanCount);
    ensureFinite(zeroProbability, atLeastOneProbability);
    return { zeroProbability, atLeastOneProbability };
  },
};

/** 微生物追加公式（批次 35：接种体积衡算、取样检出概率）。 */

export const INOCULUM_BALANCE_SPEC: FormulaSpec = {
  id: "inoculum-balance",
  fields: [
    { key: "stockConc", defaultValue: "1e9" },
    { key: "targetConc", defaultValue: "1e6" },
    { key: "finalVolumeMl", defaultValue: "100" },
  ],
  outputs: [
    { key: "inoculumVolumeMl", unit: "mL" },
    { key: "dilutionFactor" },
  ],
  compute: (raw) => {
    const stockConc = inputNumber(raw, "stockConc");
    const targetConc = inputNumber(raw, "targetConc");
    const finalVolumeMl = inputNumber(raw, "finalVolumeMl");
    requirePositive(stockConc, targetConc, finalVolumeMl);
    if (targetConc > stockConc) throw new Error("input");
    // 物料衡算：C_stock·V_in = C_target·V_final
    const inoculumVolumeMl = (targetConc * finalVolumeMl) / stockConc;
    const dilutionFactor = stockConc / targetConc;
    ensureFinite(inoculumVolumeMl, dilutionFactor);
    return { inoculumVolumeMl, dilutionFactor };
  },
};

export const SAMPLING_DETECTION_SPEC: FormulaSpec = {
  id: "sampling-detection",
  fields: [
    { key: "detectionProbability", defaultValue: "0.01" },
    { key: "sampleCount", defaultValue: "10" },
  ],
  outputs: [
    { key: "atLeastOneProbability" },
    { key: "noneProbability" },
    { key: "expectedDetections" },
  ],
  compute: (raw) => {
    const detectionProbability = inputNumber(raw, "detectionProbability");
    const sampleCount = inputNumber(raw, "sampleCount");
    if (!(detectionProbability >= 0 && detectionProbability <= 1)) throw new Error("input");
    if (!Number.isInteger(sampleCount) || sampleCount < 1 || sampleCount > 100000) throw new Error("input");
    // 独立取样 n 次，至少一次检出 = 1 − (1 − p)^n
    const noneProbability = detectionProbability === 1 ? 0 : Math.pow(1 - detectionProbability, sampleCount);
    const atLeastOneProbability =
      detectionProbability === 1 ? 1 : -Math.expm1(sampleCount * Math.log1p(-detectionProbability));
    const expectedDetections = sampleCount * detectionProbability;
    ensureFinite(atLeastOneProbability, noneProbability, expectedDetections);
    return { atLeastOneProbability, noneProbability, expectedDetections };
  },
};
