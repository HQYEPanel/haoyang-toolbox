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
