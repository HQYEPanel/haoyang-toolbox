/**
 * 湿空气焓湿图实验室（标准大气压近似）。
 * 饱和蒸汽压采用 ASHRAE 分段拟合式；含湿量、焓、比容采用 ASHRAE Handbook—Fundamentals 常用近似。
 */

export interface PsychroInput {
  /** 干球温度（°C） */
  dryBulbC: number;
  /** 相对湿度（0–1） */
  relativeHumidity: number;
  /** 大气压力（kPa），默认 101.325 */
  pressureKpa?: number;
}

export interface PsychroResult {
  input: Required<PsychroInput>;
  saturationPressurePa: number;
  vaporPressureKpa: number;
  /** 含湿量 kg/kg(干空气) */
  humidityRatio: number;
  humidityRatioGkg: number;
  /** 饱和含湿量 kg/kg(干空气) */
  saturationHumidityRatio: number;
  /** 饱和度 μ = W / W_s */
  degreeOfSaturation: number;
  relativeHumidity: number;
  enthalpyKjKg: number;
  specificVolumeM3Kg: number;
  /** 湿空气密度 kg/m³ */
  densityKgM3: number;
  dewPointC: number;
  wetBulbC: number;
}

export interface PsychroCurvePoint {
  dryBulbC: number;
  humidityGkg: number;
}

export interface PsychroChart {
  pressureKpa: number;
  tMin: number;
  tMax: number;
  wMax: number;
  saturation: PsychroCurvePoint[];
  rhCurves: { rh: number; points: PsychroCurvePoint[] }[];
  enthalpyLines: { h: number; points: PsychroCurvePoint[] }[];
}

export const PSYCHRO_DEFAULT_PRESSURE = 101.325;

/** 饱和水蒸气分压（Pa），-100 °C 到 200 °C。 */
export function saturationPressurePa(tempC: number): number {
  if (!Number.isFinite(tempC) || tempC < -100 || tempC > 200) throw new Error("input");
  const T = tempC + 273.15;
  let lnP: number;
  if (tempC >= 0) {
    lnP =
      -5.8002206e3 / T +
      1.3914993 -
      4.8640239e-2 * T +
      4.1764768e-5 * T * T -
      1.4452093e-8 * T * T * T +
      6.5459673 * Math.log(T);
  } else {
    lnP =
      -5.6745359e3 / T +
      6.3925247 -
      9.677843e-3 * T +
      6.2215701e-7 * T * T +
      2.0747825e-9 * T * T * T -
      9.484024e-13 * T * T * T * T +
      4.1635019 * Math.log(T);
  }
  return Math.exp(lnP);
}

function humidityFromVapor(vaporPa: number, pressurePa: number): number {
  return (0.621945 * vaporPa) / (pressurePa - vaporPa);
}

function dewPointC(vaporPa: number): number {
  // 饱和蒸汽压随温度单调递增，二分求 pws(T) = pv
  let lo = -95;
  let hi = 90;
  for (let i = 0; i < 90; i += 1) {
    const mid = (lo + hi) / 2;
    if (saturationPressurePa(mid) < vaporPa) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

function wetBulbC(dryBulbC: number, ratio: number, pressurePa: number): number {
  // ASHRAE 绝热饱和（湿球）方程数值求根
  const f = (twb: number): number => {
    const ws = humidityFromVapor(saturationPressurePa(twb), pressurePa);
    const rhs = ((2501 - 2.326 * twb) * ws - 1.006 * (dryBulbC - twb)) / (2501 + 1.86 * dryBulbC - 4.186 * twb);
    return rhs - ratio;
  };
  let lo = -90;
  let hi = dryBulbC;
  // f(hi) ≥ 0（饱和时等于 0），f(lo) < 0
  if (f(lo) > 0) return lo;
  for (let i = 0; i < 90; i += 1) {
    const mid = (lo + hi) / 2;
    if (f(mid) < 0) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export function solvePsychro(input: PsychroInput): PsychroResult {
  const pressureKpa = input.pressureKpa ?? PSYCHRO_DEFAULT_PRESSURE;
  const tdb = input.dryBulbC;
  const rh = input.relativeHumidity;
  if (!Number.isFinite(tdb) || tdb < -20 || tdb > 60) throw new Error("input");
  if (!Number.isFinite(rh) || rh < 0.01 || rh > 1) throw new Error("input");
  if (!Number.isFinite(pressureKpa) || pressureKpa < 20 || pressureKpa > 120) throw new Error("input");
  const pPa = pressureKpa * 1000;
  const pws = saturationPressurePa(tdb);
  const pv = rh * pws;
  if (!(pPa > pws)) throw new Error("input");
  const W = humidityFromVapor(pv, pPa);
  const Ws = humidityFromVapor(pws, pPa);
  const enthalpy = 1.006 * tdb + W * (2501 + 1.86 * tdb);
  const volume = (0.287042 * (tdb + 273.15) * (1 + 1.607858 * W)) / pressureKpa;
  return {
    input: { dryBulbC: tdb, relativeHumidity: rh, pressureKpa },
    saturationPressurePa: pws,
    vaporPressureKpa: pv / 1000,
    humidityRatio: W,
    humidityRatioGkg: W * 1000,
    saturationHumidityRatio: Ws,
    degreeOfSaturation: W / Ws,
    relativeHumidity: rh,
    enthalpyKjKg: enthalpy,
    specificVolumeM3Kg: volume,
    densityKgM3: (1 + W) / volume,
    dewPointC: dewPointC(pv),
    wetBulbC: wetBulbC(tdb, W, pPa),
  };
}

/** 生成焓湿图曲线：饱和线、相对湿度曲线族（10%–90%）与等焓线。 */
export function psychroChart(
  pressureKpa = PSYCHRO_DEFAULT_PRESSURE,
  tMin = -10,
  tMax = 50,
  wMax = 30,
): PsychroChart {
  if (!Number.isFinite(pressureKpa) || pressureKpa < 20 || pressureKpa > 120) throw new Error("input");
  if (!Number.isFinite(tMin) || !Number.isFinite(tMax) || tMin < -20 || tMax > 60 || !(tMin < tMax)) {
    throw new Error("input");
  }
  if (!Number.isFinite(wMax) || wMax < 5 || wMax > 60) throw new Error("input");
  const pPa = pressureKpa * 1000;
  const wLimit = wMax / 1000;
  const sample = (rh: number): PsychroCurvePoint[] => {
    const pts: PsychroCurvePoint[] = [];
    const steps = Math.round((tMax - tMin) * 2);
    for (let i = 0; i <= steps; i += 1) {
      const t = tMin + (tMax - tMin) * (i / steps);
      const pws = saturationPressurePa(t);
      const pv = rh * pws;
      if (!(pPa > pv)) break;
      const w = humidityFromVapor(pv, pPa);
      if (w > wLimit) {
        if (pts.length >= 2) break;
        continue;
      }
      pts.push({ dryBulbC: t, humidityGkg: w * 1000 });
    }
    return pts;
  };
  const saturation = sample(1);
  const rhCurves: PsychroChart["rhCurves"] = [];
  for (let pct = 10; pct <= 90; pct += 10) {
    rhCurves.push({ rh: pct / 100, points: sample(pct / 100) });
  }
  const hMax = 1.006 * tMax + wLimit * (2501 + 1.86 * tMax);
  const hMin = Math.max(0, 1.006 * tMin);
  const stepH = hMax - hMin > 160 ? 40 : 20;
  const startH = Math.ceil(hMin / stepH) * stepH;
  const enthalpyLines: PsychroChart["enthalpyLines"] = [];
  for (let h = startH; h <= hMax; h += stepH) {
    const pts: PsychroCurvePoint[] = [];
    const steps = Math.round((tMax - tMin) * 2);
    for (let i = 0; i <= steps; i += 1) {
      const t = tMin + (tMax - tMin) * (i / steps);
      const w = (h - 1.006 * t) / (2501 + 1.86 * t);
      if (w < -1e-9 || w > wLimit) continue;
      pts.push({ dryBulbC: t, humidityGkg: Math.max(0, w) * 1000 });
    }
    if (pts.length >= 2) enthalpyLines.push({ h, points: pts });
  }
  return { pressureKpa, tMin, tMax, wMax, saturation, rhCurves, enthalpyLines };
}
