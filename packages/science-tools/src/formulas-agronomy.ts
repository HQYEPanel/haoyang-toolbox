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
