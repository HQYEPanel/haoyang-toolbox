/** 农业与微气候类公式计算器（VPD、有效积温、土壤含水量、灌溉需水、DLI、露点、风寒、SCS-CN 径流）。 */

import { ensureFinite, inputNumber, requireNonNegative, requirePositive, type FormulaSpec } from "./formula-core";

export const VPD_SPEC: FormulaSpec = {
  id: "vpd",
  fields: [
    { key: "airTempC", defaultValue: "25" },
    { key: "relativeHumidityPercent", defaultValue: "60" },
  ],
  outputs: [
    { key: "esKpa", unit: "kPa" },
    { key: "eaKpa", unit: "kPa" },
    { key: "vpdKpa", unit: "kPa" },
  ],
  compute: (raw) => {
    const airTempC = inputNumber(raw, "airTempC");
    const rh = inputNumber(raw, "relativeHumidityPercent");
    if (airTempC <= -100) throw new Error("input");
    if (rh <= 0 || rh > 100) throw new Error("input");
    // Tetens 公式：e_s = 0.6108·exp(17.27T/(T + 237.3))（kPa）
    const esKpa = 0.6108 * Math.exp((17.27 * airTempC) / (airTempC + 237.3));
    const eaKpa = (esKpa * rh) / 100;
    const vpdKpa = esKpa - eaKpa;
    ensureFinite(esKpa, eaKpa, vpdKpa);
    return { esKpa, eaKpa, vpdKpa };
  },
};

export const GDD_SPEC: FormulaSpec = {
  id: "gdd",
  fields: [
    { key: "tMax", defaultValue: "30" },
    { key: "tMin", defaultValue: "18" },
    { key: "tBase", defaultValue: "10" },
  ],
  outputs: [
    { key: "gdd", unit: "°C·d" },
    { key: "meanTempC", unit: "°C" },
  ],
  compute: (raw) => {
    const tMax = inputNumber(raw, "tMax");
    const tMin = inputNumber(raw, "tMin");
    const tBase = inputNumber(raw, "tBase");
    if (tMax < tMin) throw new Error("input");
    const meanTempC = (tMax + tMin) / 2;
    // 单日有效积温：max(0, T_mean − T_base)
    const gdd = Math.max(0, meanTempC - tBase);
    ensureFinite(gdd, meanTempC);
    return { gdd, meanTempC };
  },
};

export const SOIL_MOISTURE_SPEC: FormulaSpec = {
  id: "soil-moisture",
  fields: [
    { key: "gravimetric", defaultValue: "0.2" },
    { key: "bulkDensity", defaultValue: "1.4" },
    { key: "particleDensity", defaultValue: "2.65" },
  ],
  outputs: [
    { key: "volumetric" },
    { key: "porosity" },
    { key: "saturationPercent", unit: "%" },
  ],
  compute: (raw) => {
    const gravimetric = inputNumber(raw, "gravimetric");
    const bulkDensity = inputNumber(raw, "bulkDensity");
    const particleDensity = inputNumber(raw, "particleDensity");
    requireNonNegative(gravimetric);
    requirePositive(bulkDensity, particleDensity);
    if (bulkDensity >= particleDensity) throw new Error("input");
    // 体积含水率 θ_v = θ_g·ρ_b/ρ_w（水的密度取 1 g/cm³）
    const volumetric = gravimetric * bulkDensity;
    const porosity = 1 - bulkDensity / particleDensity;
    const saturationPercent = (volumetric / porosity) * 100;
    ensureFinite(volumetric, porosity, saturationPercent);
    return { volumetric, porosity, saturationPercent };
  },
};

export const IRRIGATION_WATER_SPEC: FormulaSpec = {
  id: "irrigation-water",
  fields: [
    { key: "et0MmPerDay", defaultValue: "5" },
    { key: "kc", defaultValue: "0.8" },
    { key: "areaHa", defaultValue: "1" },
    { key: "efficiencyPercent", defaultValue: "85" },
  ],
  outputs: [
    { key: "etcMmPerDay", unit: "mm/d" },
    { key: "netM3PerDay", unit: "m³/d" },
    { key: "grossM3PerDay", unit: "m³/d" },
  ],
  compute: (raw) => {
    const et0 = inputNumber(raw, "et0MmPerDay");
    const kc = inputNumber(raw, "kc");
    const areaHa = inputNumber(raw, "areaHa");
    const efficiency = inputNumber(raw, "efficiencyPercent");
    requirePositive(et0, kc, areaHa);
    if (efficiency <= 0 || efficiency > 100) throw new Error("input");
    // 作物需水量 ETc = ET0·Kc；1 ha × 1 mm = 10 m³
    const etcMmPerDay = et0 * kc;
    const netM3PerDay = etcMmPerDay * areaHa * 10;
    const grossM3PerDay = netM3PerDay / (efficiency / 100);
    ensureFinite(etcMmPerDay, netM3PerDay, grossM3PerDay);
    return { etcMmPerDay, netM3PerDay, grossM3PerDay };
  },
};

export const PAR_DLI_SPEC: FormulaSpec = {
  id: "par-dli",
  fields: [
    { key: "ppfd", defaultValue: "800" },
    { key: "lightHours", defaultValue: "12" },
  ],
  outputs: [
    { key: "dli", unit: "mol/(m²·d)" },
    { key: "parWm2", unit: "W/m²" },
  ],
  compute: (raw) => {
    const ppfd = inputNumber(raw, "ppfd");
    const lightHours = inputNumber(raw, "lightHours");
    requireNonNegative(ppfd);
    if (lightHours <= 0 || lightHours > 24) throw new Error("input");
    // DLI = PPFD × 光照秒数 / 1e6；按 4.57 μmol/J 折算 PAR 辐照度
    const dli = (ppfd * lightHours * 3600) / 1e6;
    const parWm2 = ppfd / 4.57;
    ensureFinite(dli, parWm2);
    return { dli, parWm2 };
  },
};

export const DEW_POINT_SPEC: FormulaSpec = {
  id: "dew-point",
  fields: [
    { key: "airTempC", defaultValue: "25" },
    { key: "relativeHumidityPercent", defaultValue: "60" },
  ],
  outputs: [{ key: "dewPointC", unit: "°C" }],
  compute: (raw) => {
    const airTempC = inputNumber(raw, "airTempC");
    const rh = inputNumber(raw, "relativeHumidityPercent");
    if (airTempC <= -100) throw new Error("input");
    if (rh <= 0 || rh > 100) throw new Error("input");
    // Magnus 公式反解露点
    const gamma = Math.log(rh / 100) + (17.27 * airTempC) / (airTempC + 237.3);
    const denominator = 17.27 - gamma;
    if (denominator <= 0) throw new Error("input");
    const dewPointC = (237.3 * gamma) / denominator;
    ensureFinite(dewPointC);
    return { dewPointC };
  },
};

export const WIND_CHILL_SPEC: FormulaSpec = {
  id: "wind-chill",
  fields: [
    { key: "airTempC", defaultValue: "-10" },
    { key: "windKmh", defaultValue: "30" },
  ],
  outputs: [{ key: "windChillC", unit: "°C" }],
  compute: (raw) => {
    const airTempC = inputNumber(raw, "airTempC");
    const windKmh = inputNumber(raw, "windKmh");
    if (windKmh <= 0) throw new Error("input");
    // 加拿大风寒指数：T_wc = 13.12 + 0.6215T − 11.37v^0.16 + 0.3965T·v^0.16（v 单位 km/h）
    const v = Math.pow(windKmh, 0.16);
    const windChillC = 13.12 + 0.6215 * airTempC - 11.37 * v + 0.3965 * airTempC * v;
    ensureFinite(v, windChillC);
    return { windChillC };
  },
};

export const RUNOFF_CN_SPEC: FormulaSpec = {
  id: "runoff-cn",
  fields: [
    { key: "curveNumber", defaultValue: "75" },
    { key: "rainfallMm", defaultValue: "50" },
  ],
  outputs: [
    { key: "storageMm", unit: "mm" },
    { key: "runoffMm", unit: "mm" },
  ],
  compute: (raw) => {
    const curveNumber = inputNumber(raw, "curveNumber");
    const rainfallMm = inputNumber(raw, "rainfallMm");
    requireNonNegative(rainfallMm);
    if (curveNumber <= 0 || curveNumber > 100) throw new Error("input");
    // SCS 曲线数法：S = 25400/CN − 254（mm）；初损 Ia = 0.2S；Q = (P − Ia)²/(P + 0.8S)
    const storageMm = 25400 / curveNumber - 254;
    const initialLoss = 0.2 * storageMm;
    const runoffMm = rainfallMm > initialLoss ? Math.pow(rainfallMm - initialLoss, 2) / (rainfallMm + 0.8 * storageMm) : 0;
    ensureFinite(storageMm, runoffMm);
    return { storageMm, runoffMm };
  },
};

export const ABSOLUTE_HUMIDITY_SPEC: FormulaSpec = {
  id: "absolute-humidity",
  fields: [
    { key: "airTempC", defaultValue: "25" },
    { key: "relativeHumidityPercent", defaultValue: "60" },
  ],
  outputs: [{ key: "absoluteHumidityGm3", unit: "g/m³" }],
  compute: (raw) => {
    const airTempC = inputNumber(raw, "airTempC");
    const rh = inputNumber(raw, "relativeHumidityPercent");
    if (airTempC <= -100) throw new Error("input");
    if (rh <= 0 || rh > 100) throw new Error("input");
    const esKpa = 0.6108 * Math.exp((17.27 * airTempC) / (airTempC + 237.3));
    const eaKpa = (esKpa * rh) / 100;
    // 理想气体：ρ_v = 216.7·e(hPa)/T(K) = 2167·e(kPa)/T(K)（g/m³）
    const absoluteHumidityGm3 = (2167 * eaKpa) / (airTempC + 273.15);
    ensureFinite(absoluteHumidityGm3);
    return { absoluteHumidityGm3 };
  },
};

export const PLANT_DENSITY_SPEC: FormulaSpec = {
  id: "plant-density",
  fields: [
    { key: "rowSpacingCm", defaultValue: "50" },
    { key: "plantSpacingCm", defaultValue: "25" },
  ],
  outputs: [
    { key: "plantsPerHa", format: "integer" },
    { key: "plantsPerMu", format: "integer" },
  ],
  compute: (raw) => {
    const rowSpacingCm = inputNumber(raw, "rowSpacingCm");
    const plantSpacingCm = inputNumber(raw, "plantSpacingCm");
    requirePositive(rowSpacingCm, plantSpacingCm);
    // 1 ha = 10⁸ cm²；株距×行距为一个株位；1 ha = 15 亩
    const plantsPerHa = 1e8 / (rowSpacingCm * plantSpacingCm);
    const plantsPerMu = plantsPerHa / 15;
    if (!Number.isFinite(plantsPerHa)) throw new Error("input");
    return { plantsPerHa, plantsPerMu };
  },
};

export const SEED_RATE_SPEC: FormulaSpec = {
  id: "seed-rate",
  fields: [
    { key: "targetPlantsPerHa", defaultValue: "80000" },
    { key: "thousandKernelWeightG", defaultValue: "40" },
    { key: "germinationPercent", defaultValue: "90" },
    { key: "purityPercent", defaultValue: "98" },
  ],
  outputs: [
    { key: "seedRateKgHa", unit: "kg/ha" },
    { key: "seedRateKgMu", unit: "kg/亩" },
  ],
  compute: (raw) => {
    const targetPlantsPerHa = inputNumber(raw, "targetPlantsPerHa");
    const thousandKernelWeightG = inputNumber(raw, "thousandKernelWeightG");
    const germinationPercent = inputNumber(raw, "germinationPercent");
    const purityPercent = inputNumber(raw, "purityPercent");
    requirePositive(targetPlantsPerHa, thousandKernelWeightG);
    if (germinationPercent <= 0 || germinationPercent > 100) throw new Error("input");
    if (purityPercent <= 0 || purityPercent > 100) throw new Error("input");
    // 播种量(kg/ha) = 目标株数 × 千粒重(g) / [10⁶ × 发芽率 × 净度]
    const seedRateKgHa =
      (targetPlantsPerHa * thousandKernelWeightG) / (1e6 * (germinationPercent / 100) * (purityPercent / 100));
    const seedRateKgMu = seedRateKgHa / 15;
    ensureFinite(seedRateKgHa, seedRateKgMu);
    return { seedRateKgHa, seedRateKgMu };
  },
};

export const FERTILIZER_NPK_SPEC: FormulaSpec = {
  id: "fertilizer-npk",
  fields: [
    { key: "nKgPerHa", defaultValue: "120" },
    { key: "p2o5KgPerHa", defaultValue: "60" },
    { key: "k2oKgPerHa", defaultValue: "90" },
    { key: "blendNPercent", defaultValue: "15" },
    { key: "blendP2O5Percent", defaultValue: "15" },
    { key: "blendK2OPercent", defaultValue: "15" },
  ],
  outputs: [
    { key: "blendKgPerHa", unit: "kg/ha" },
    { key: "suppliedNKgPerHa", unit: "kg/ha" },
    { key: "suppliedP2O5KgPerHa", unit: "kg/ha" },
    { key: "suppliedK2OKgPerHa", unit: "kg/ha" },
  ],
  compute: (raw) => {
    const n = inputNumber(raw, "nKgPerHa");
    const p = inputNumber(raw, "p2o5KgPerHa");
    const k = inputNumber(raw, "k2oKgPerHa");
    const bN = inputNumber(raw, "blendNPercent");
    const bP = inputNumber(raw, "blendP2O5Percent");
    const bK = inputNumber(raw, "blendK2OPercent");
    requireNonNegative(n, p, k);
    if (n + p + k <= 0) throw new Error("input");
    if (bN < 0 || bP < 0 || bK < 0 || bN > 100 || bP > 100 || bK > 100) throw new Error("input");
    // 单一复合肥满足最缺的养分：用量 = max(各养分需求 / 该养分含量)
    const rates: number[] = [];
    if (n > 0) {
      if (bN <= 0) throw new Error("input");
      rates.push(n / (bN / 100));
    }
    if (p > 0) {
      if (bP <= 0) throw new Error("input");
      rates.push(p / (bP / 100));
    }
    if (k > 0) {
      if (bK <= 0) throw new Error("input");
      rates.push(k / (bK / 100));
    }
    const blendKgPerHa = Math.max(...rates);
    const suppliedNKgPerHa = blendKgPerHa * (bN / 100);
    const suppliedP2O5KgPerHa = blendKgPerHa * (bP / 100);
    const suppliedK2OKgPerHa = blendKgPerHa * (bK / 100);
    ensureFinite(blendKgPerHa, suppliedNKgPerHa, suppliedP2O5KgPerHa, suppliedK2OKgPerHa);
    return { blendKgPerHa, suppliedNKgPerHa, suppliedP2O5KgPerHa, suppliedK2OKgPerHa };
  },
};

export const EVAPORATION_PAN_SPEC: FormulaSpec = {
  id: "evaporation-pan",
  fields: [
    { key: "panEvaporationMm", defaultValue: "6" },
    { key: "panCoefficient", defaultValue: "0.8" },
  ],
  outputs: [{ key: "et0MmPerDay", unit: "mm/d" }],
  compute: (raw) => {
    const panEvaporationMm = inputNumber(raw, "panEvaporationMm");
    const panCoefficient = inputNumber(raw, "panCoefficient");
    requireNonNegative(panEvaporationMm);
    requirePositive(panCoefficient);
    // 蒸发皿换算：ET₀ = E_pan × K_p
    const et0MmPerDay = panEvaporationMm * panCoefficient;
    ensureFinite(et0MmPerDay);
    return { et0MmPerDay };
  },
};

export const SOIL_WATER_DEFICIT_SPEC: FormulaSpec = {
  id: "soil-water-deficit",
  fields: [
    { key: "rootDepthCm", defaultValue: "40" },
    { key: "fieldCapacity", defaultValue: "0.3" },
    { key: "currentMoisture", defaultValue: "0.2" },
  ],
  outputs: [
    { key: "deficitMm", unit: "mm" },
    { key: "waterQuotaM3Ha", unit: "m³/ha" },
  ],
  compute: (raw) => {
    const rootDepthCm = inputNumber(raw, "rootDepthCm");
    const fieldCapacity = inputNumber(raw, "fieldCapacity");
    const currentMoisture = inputNumber(raw, "currentMoisture");
    requirePositive(rootDepthCm);
    if (fieldCapacity < 0 || fieldCapacity > 1 || currentMoisture < 0 || currentMoisture > 1) throw new Error("input");
    if (currentMoisture > fieldCapacity) throw new Error("input");
    // 水分亏缺（mm）= 根区深度(mm) × (田间持水量 − 当前含水率)；1 mm·ha = 10 m³
    const deficitMm = rootDepthCm * 10 * (fieldCapacity - currentMoisture);
    const waterQuotaM3Ha = deficitMm * 10;
    ensureFinite(deficitMm, waterQuotaM3Ha);
    return { deficitMm, waterQuotaM3Ha };
  },
};

export const RESPIRATION_Q10_SPEC: FormulaSpec = {
  id: "respiration-q10",
  fields: [
    { key: "referenceTempC", defaultValue: "20" },
    { key: "tempC", defaultValue: "30" },
    { key: "q10", defaultValue: "2" },
    { key: "referenceRate", defaultValue: "5" },
  ],
  outputs: [
    { key: "emissionRate" },
    { key: "temperatureFactor" },
  ],
  compute: (raw) => {
    const referenceTempC = inputNumber(raw, "referenceTempC");
    const tempC = inputNumber(raw, "tempC");
    const q10 = inputNumber(raw, "q10");
    const referenceRate = inputNumber(raw, "referenceRate");
    requirePositive(q10);
    requireNonNegative(referenceRate);
    // Q10 温度响应：R(T) = R_ref·Q10^((T − T_ref)/10)
    const temperatureFactor = Math.pow(q10, (tempC - referenceTempC) / 10);
    const emissionRate = referenceRate * temperatureFactor;
    ensureFinite(temperatureFactor, emissionRate);
    return { emissionRate, temperatureFactor };
  },
};

export const GDD_STAGE_DAYS_SPEC: FormulaSpec = {
  id: "gdd-stage-days",
  fields: [
    { key: "requiredGdd", defaultValue: "1200" },
    { key: "dailyGdd", defaultValue: "15" },
  ],
  outputs: [{ key: "daysToStage", unit: "d" }],
  compute: (raw) => {
    const requiredGdd = inputNumber(raw, "requiredGdd");
    const dailyGdd = inputNumber(raw, "dailyGdd");
    requirePositive(requiredGdd, dailyGdd);
    // 到期天数 = 阶段所需积温 / 日均有效积温
    const daysToStage = requiredGdd / dailyGdd;
    ensureFinite(daysToStage);
    return { daysToStage };
  },
};

/** 农业与微气候追加公式（批次 34：饱和/实际水汽压、气压、灌溉与土壤物理）。 */

export const SATURATION_VAPOR_PRESSURE_SPEC: FormulaSpec = {
  id: "saturation-vapor-pressure",
  fields: [{ key: "tempC", defaultValue: "25" }],
  outputs: [
    { key: "esKpa", unit: "kPa" },
    { key: "esHpa", unit: "hPa" },
  ],
  compute: (raw) => {
    const tempC = inputNumber(raw, "tempC");
    if (tempC <= -50 || tempC >= 100) throw new Error("input");
    // Tetens 公式（FAO-56）：es = 0.6108·exp(17.27T/(T + 237.3))
    const esKpa = 0.6108 * Math.exp((17.27 * tempC) / (tempC + 237.3));
    const esHpa = esKpa * 10;
    ensureFinite(esKpa, esHpa);
    return { esKpa, esHpa };
  },
};

export const ACTUAL_VAPOR_PRESSURE_SPEC: FormulaSpec = {
  id: "actual-vapor-pressure",
  fields: [
    { key: "tempC", defaultValue: "25" },
    { key: "relativeHumidityPercent", defaultValue: "60" },
  ],
  outputs: [
    { key: "esKpa", unit: "kPa" },
    { key: "eaKpa", unit: "kPa" },
    { key: "dewPointC", unit: "°C" },
  ],
  compute: (raw) => {
    const tempC = inputNumber(raw, "tempC");
    const rh = inputNumber(raw, "relativeHumidityPercent");
    if (tempC <= -50 || tempC >= 100) throw new Error("input");
    if (rh <= 0 || rh > 100) throw new Error("input");
    const esKpa = 0.6108 * Math.exp((17.27 * tempC) / (tempC + 237.3));
    const eaKpa = (esKpa * rh) / 100;
    const ratio = eaKpa / 0.6108;
    if (!(ratio > 0)) throw new Error("toolarge");
    const lnRatio = Math.log(ratio);
    const dewPointC = (237.3 * lnRatio) / (17.27 - lnRatio);
    ensureFinite(esKpa, eaKpa, dewPointC);
    return { esKpa, eaKpa, dewPointC };
  },
};

export const SATURATION_SLOPE_SPEC: FormulaSpec = {
  id: "saturation-slope",
  fields: [{ key: "tempC", defaultValue: "25" }],
  outputs: [{ key: "slopeKpaPerC", unit: "kPa/°C" }],
  compute: (raw) => {
    const tempC = inputNumber(raw, "tempC");
    if (tempC <= -50 || tempC >= 100) throw new Error("input");
    const esKpa = 0.6108 * Math.exp((17.27 * tempC) / (tempC + 237.3));
    // Δ = 4098·es/(T + 237.3)²
    const slopeKpaPerC = (4098 * esKpa) / ((tempC + 237.3) * (tempC + 237.3));
    ensureFinite(slopeKpaPerC);
    return { slopeKpaPerC };
  },
};

export const ALTITUDE_AIR_PRESSURE_SPEC: FormulaSpec = {
  id: "altitude-air-pressure",
  fields: [{ key: "altitudeM", defaultValue: "1000" }],
  outputs: [
    { key: "pressureKpa", unit: "kPa" },
    { key: "ratioToSeaLevel" },
  ],
  compute: (raw) => {
    const altitudeM = inputNumber(raw, "altitudeM");
    if (altitudeM < -500 || altitudeM > 20000) throw new Error("input");
    // 国际标准大气对流层：P = 101.325·(1 − 2.25577×10⁻⁵·z)^5.25588
    const base = 1 - 2.25577e-5 * altitudeM;
    if (!(base > 0)) throw new Error("input");
    const ratioToSeaLevel = Math.pow(base, 5.25588);
    const pressureKpa = 101.325 * ratioToSeaLevel;
    ensureFinite(pressureKpa, ratioToSeaLevel);
    return { pressureKpa, ratioToSeaLevel };
  },
};

export const CROP_EVAPOTRANSPIRATION_SPEC: FormulaSpec = {
  id: "crop-evapotranspiration",
  fields: [
    { key: "etoMm", defaultValue: "5" },
    { key: "kc", defaultValue: "1.1" },
  ],
  outputs: [{ key: "etcMm", unit: "mm/d" }],
  compute: (raw) => {
    const etoMm = inputNumber(raw, "etoMm");
    const kc = inputNumber(raw, "kc");
    requireNonNegative(etoMm);
    requirePositive(kc);
    const etcMm = kc * etoMm;
    ensureFinite(etcMm);
    return { etcMm };
  },
};

export const NET_IRRIGATION_SPEC: FormulaSpec = {
  id: "net-irrigation",
  fields: [
    { key: "etcMm", defaultValue: "6" },
    { key: "effectiveRainMm", defaultValue: "2" },
  ],
  outputs: [
    { key: "netIrrigationMm", unit: "mm" },
    { key: "rainSharePercent", unit: "%" },
  ],
  compute: (raw) => {
    const etcMm = inputNumber(raw, "etcMm");
    const effectiveRainMm = inputNumber(raw, "effectiveRainMm");
    requirePositive(etcMm);
    requireNonNegative(effectiveRainMm);
    const netIrrigationMm = Math.max(0, etcMm - effectiveRainMm);
    const rainSharePercent = Math.min(100, (effectiveRainMm / etcMm) * 100);
    ensureFinite(netIrrigationMm, rainSharePercent);
    return { netIrrigationMm, rainSharePercent };
  },
};

export const GROSS_IRRIGATION_SPEC: FormulaSpec = {
  id: "gross-irrigation",
  fields: [
    { key: "netMm", defaultValue: "4" },
    { key: "efficiencyPercent", defaultValue: "80" },
  ],
  outputs: [
    { key: "grossMm", unit: "mm" },
    { key: "lossMm", unit: "mm" },
  ],
  compute: (raw) => {
    const netMm = inputNumber(raw, "netMm");
    const efficiencyPercent = inputNumber(raw, "efficiencyPercent");
    requireNonNegative(netMm);
    if (efficiencyPercent <= 0 || efficiencyPercent > 100) throw new Error("input");
    const grossMm = netMm / (efficiencyPercent / 100);
    const lossMm = grossMm - netMm;
    ensureFinite(grossMm, lossMm);
    return { grossMm, lossMm };
  },
};

export const IRRIGATION_VOLUME_SPEC: FormulaSpec = {
  id: "irrigation-volume",
  fields: [
    { key: "areaHa", defaultValue: "1" },
    { key: "depthMm", defaultValue: "10" },
  ],
  outputs: [
    { key: "volumeM3", unit: "m³" },
    { key: "volumeLiters", unit: "L" },
  ],
  compute: (raw) => {
    const areaHa = inputNumber(raw, "areaHa");
    const depthMm = inputNumber(raw, "depthMm");
    requireNonNegative(areaHa, depthMm);
    // 1 公顷 × 1 mm = 10 m³
    const volumeM3 = areaHa * depthMm * 10;
    const volumeLiters = volumeM3 * 1000;
    ensureFinite(volumeM3, volumeLiters);
    return { volumeM3, volumeLiters };
  },
};

export const SOIL_POROSITY_SPEC: FormulaSpec = {
  id: "soil-porosity",
  fields: [
    { key: "bulkDensity", defaultValue: "1.3" },
    { key: "particleDensity", defaultValue: "2.65" },
  ],
  outputs: [
    { key: "porosity" },
    { key: "porosityPercent", unit: "%" },
  ],
  compute: (raw) => {
    const bulkDensity = inputNumber(raw, "bulkDensity");
    const particleDensity = inputNumber(raw, "particleDensity");
    requirePositive(bulkDensity, particleDensity);
    if (bulkDensity >= particleDensity) throw new Error("input");
    const porosity = 1 - bulkDensity / particleDensity;
    const porosityPercent = porosity * 100;
    ensureFinite(porosity, porosityPercent);
    return { porosity, porosityPercent };
  },
};

export const SOIL_WATER_FILLED_SPEC: FormulaSpec = {
  id: "soil-water-filled",
  fields: [
    { key: "volumetricWaterContent", defaultValue: "0.25" },
    { key: "porosity", defaultValue: "0.45" },
  ],
  outputs: [
    { key: "waterFilledPercent", unit: "%" },
    { key: "airFilledPercent", unit: "%" },
  ],
  compute: (raw) => {
    const volumetricWaterContent = inputNumber(raw, "volumetricWaterContent");
    const porosity = inputNumber(raw, "porosity");
    requireNonNegative(volumetricWaterContent);
    requirePositive(porosity);
    if (porosity > 1) throw new Error("input");
    if (volumetricWaterContent > porosity) throw new Error("input");
    const waterFilledPercent = (volumetricWaterContent / porosity) * 100;
    const airFilledPercent = 100 - waterFilledPercent;
    ensureFinite(waterFilledPercent, airFilledPercent);
    return { waterFilledPercent, airFilledPercent };
  },
};

export const LEAF_AREA_INDEX_SPEC: FormulaSpec = {
  id: "leaf-area-index",
  fields: [
    { key: "leafAreaM2", defaultValue: "4" },
    { key: "groundAreaM2", defaultValue: "1" },
  ],
  outputs: [
    { key: "lai" },
    { key: "interceptedPercent", unit: "%" },
  ],
  compute: (raw) => {
    const leafAreaM2 = inputNumber(raw, "leafAreaM2");
    const groundAreaM2 = inputNumber(raw, "groundAreaM2");
    requireNonNegative(leafAreaM2);
    requirePositive(groundAreaM2);
    const lai = leafAreaM2 / groundAreaM2;
    // Beer–Lambert 冠层截获（消光系数取 0.5）：1 − exp(−0.5·LAI)
    const interceptedPercent = (1 - Math.exp(-0.5 * lai)) * 100;
    ensureFinite(lai, interceptedPercent);
    return { lai, interceptedPercent };
  },
};

/** 农业追加公式（批次 35：干湿表常数）。 */

export const PSYCHROMETRIC_CONSTANT_SPEC: FormulaSpec = {
  id: "psychrometric-constant",
  fields: [{ key: "pressureKpa", defaultValue: "101.325" }],
  outputs: [{ key: "gammaKpaPerC", unit: "kPa/°C" }],
  compute: (raw) => {
    const pressureKpa = inputNumber(raw, "pressureKpa");
    requirePositive(pressureKpa);
    // FAO-56 干湿表常数 γ = 0.000665·P（P 为大气压，kPa）
    const gammaKpaPerC = 0.000665 * pressureKpa;
    ensureFinite(gammaKpaPerC);
    return { gammaKpaPerC };
  },
};

/** 农业追加公式（批次 36：根区土壤储水、根区可利用水量）。 */

export const SOIL_WATER_STORAGE_SPEC: FormulaSpec = {
  id: "soil-water-storage",
  fields: [
    { key: "volumetricWaterContent", defaultValue: "0.25" },
    { key: "rootDepthMm", defaultValue: "600" },
  ],
  outputs: [
    { key: "storageMm", unit: "mm" },
    { key: "storageM3PerHa", unit: "m³/ha" },
  ],
  compute: (raw) => {
    const volumetricWaterContent = inputNumber(raw, "volumetricWaterContent");
    const rootDepthMm = inputNumber(raw, "rootDepthMm");
    requireNonNegative(volumetricWaterContent);
    if (volumetricWaterContent > 1) throw new Error("input");
    requirePositive(rootDepthMm);
    // 根区储水 = 体积含水率 × 根深（1 mm 水深相当于每公顷 10 m³）
    const storageMm = volumetricWaterContent * rootDepthMm;
    const storageM3PerHa = storageMm * 10;
    ensureFinite(storageMm, storageM3PerHa);
    return { storageMm, storageM3PerHa };
  },
};

export const AVAILABLE_WATER_SPEC: FormulaSpec = {
  id: "available-water",
  fields: [
    { key: "fieldCapacity", defaultValue: "0.32" },
    { key: "wiltingPoint", defaultValue: "0.17" },
    { key: "rootDepthMm", defaultValue: "600" },
    { key: "depletionFraction", defaultValue: "0.5" },
  ],
  outputs: [
    { key: "totalAvailableWaterMm", unit: "mm" },
    { key: "readilyAvailableWaterMm", unit: "mm" },
  ],
  compute: (raw) => {
    const fieldCapacity = inputNumber(raw, "fieldCapacity");
    const wiltingPoint = inputNumber(raw, "wiltingPoint");
    const rootDepthMm = inputNumber(raw, "rootDepthMm");
    const depletionFraction = inputNumber(raw, "depletionFraction");
    requireNonNegative(fieldCapacity, wiltingPoint);
    if (fieldCapacity > 1) throw new Error("input");
    if (!(wiltingPoint < fieldCapacity)) throw new Error("input");
    requirePositive(rootDepthMm);
    if (!(depletionFraction > 0 && depletionFraction <= 1)) throw new Error("input");
    // 总可利用水 TAW = (θ_FC − θ_WP)·Zr，易利用水 RAW = p·TAW
    const totalAvailableWaterMm = (fieldCapacity - wiltingPoint) * rootDepthMm;
    const readilyAvailableWaterMm = depletionFraction * totalAvailableWaterMm;
    ensureFinite(totalAvailableWaterMm, readilyAvailableWaterMm);
    return { totalAvailableWaterMm, readilyAvailableWaterMm };
  },
};
