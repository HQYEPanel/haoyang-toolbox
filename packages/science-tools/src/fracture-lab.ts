/**
 * 断裂力学与 Paris 裂纹扩展实验室：有限宽度修正应力强度因子、临界裂纹尺寸、
 * 临界应力与 Paris 公式疲劳裂纹扩展寿命。
 */

export const FRACTURE_GEOMETRIES = ["center", "edge"] as const;
export type FractureGeometry = (typeof FRACTURE_GEOMETRIES)[number];

export interface FractureInput {
  /** center = 中心穿透裂纹（a 为半裂纹长度）；edge = 单边裂纹（a 为裂纹长度） */
  geometry: FractureGeometry;
  /** 裂纹尺寸 a（mm） */
  crackMm: number;
  /** 板宽 W（mm） */
  widthMm: number;
  /** 工作应力（MPa） */
  stressMpa: number;
  /** 断裂韧度 K_IC（MPa·√m） */
  toughness: number;
  /** 疲劳应力范围 Δσ（MPa） */
  stressRangeMpa: number;
  /** Paris 系数 C（mm/cycle/(MPa·√m)^m） */
  parisC: number;
  /** Paris 指数 m */
  parisM: number;
  /** 裂纹扩展曲线点数，默认 41 */
  points?: number;
}

export interface FractureCurvePoint {
  crackMm: number;
  cycles: number;
  deltaK: number;
}

export interface FractureResult {
  geometry: FractureGeometry;
  crackMm: number;
  widthMm: number;
  stressMpa: number;
  toughness: number;
  stressRangeMpa: number;
  parisC: number;
  parisM: number;
  /** 几何修正因子 Y */
  geometryFactor: number;
  /** 当前应力强度因子 K_I（MPa·√m） */
  kI: number;
  /** 安全系数 K_IC / K_I */
  safetyFactor: number;
  safe: boolean;
  /** 临界裂纹尺寸（mm），超出公式有效范围时为 null */
  criticalCrackMm: number | null;
  /** 当前裂纹下的临界应力（MPa） */
  criticalStressMpa: number;
  /** 临界裂纹是否落在公式有效范围内（中心 2a<W、单边 a/W≤0.6） */
  criticalWithinRange: boolean;
  /** 当前裂纹处应力强度因子幅度 ΔK（MPa·√m） */
  deltaK: number;
  /** 当前裂纹扩展速率 da/dN（mm/cycle） */
  dadnMmPerCycle: number;
  /** Paris 疲劳扩展寿命（循环数），a ≥ a_c 时为 0，无法确定 a_c 时为 null */
  cyclesToFailure: number | null;
  /** 裂纹扩展曲线（a 从初始到临界） */
  growthCurve: FractureCurvePoint[];
}

const CENTER_MAX_RATIO = 0.499999;
const EDGE_MAX_RATIO = 0.6;

function validateInput(input: FractureInput): void {
  if (!FRACTURE_GEOMETRIES.includes(input.geometry)) throw new Error("input");
  const nums = [
    input.crackMm,
    input.widthMm,
    input.stressMpa,
    input.toughness,
    input.stressRangeMpa,
    input.parisC,
    input.parisM,
  ];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (input.crackMm < 0.1 || input.crackMm > 200) throw new Error("input");
  if (input.widthMm < 5 || input.widthMm > 5000) throw new Error("input");
  if (input.stressMpa < 1 || input.stressMpa > 3000) throw new Error("input");
  if (input.toughness < 5 || input.toughness > 500) throw new Error("input");
  if (input.stressRangeMpa < 1 || input.stressRangeMpa > 3000) throw new Error("input");
  if (input.parisC < 1e-15 || input.parisC > 1e-3) throw new Error("input");
  if (input.parisM < 1.5 || input.parisM > 6) throw new Error("input");
  const ratio = input.crackMm / input.widthMm;
  if (input.geometry === "center" && ratio >= CENTER_MAX_RATIO + 0.000001) {
    throw new Error("input");
  }
  if (input.geometry === "edge" && ratio > EDGE_MAX_RATIO) throw new Error("input");
  const points = input.points ?? 41;
  if (!Number.isInteger(points) || points < 11 || points > 201) throw new Error("input");
}

/** 有限宽度板几何修正因子 Y：中心裂纹 Y = √sec(πa/W)，单边裂纹采用五次多项式。 */
export function geometryFactor(
  geometry: FractureGeometry,
  crackMm: number,
  widthMm: number,
): number {
  if (geometry !== "center" && geometry !== "edge") throw new Error("input");
  if (!Number.isFinite(crackMm) || !Number.isFinite(widthMm) || crackMm <= 0 || widthMm <= 0) {
    throw new Error("input");
  }
  const r = crackMm / widthMm;
  if (geometry === "center") {
    if (r >= 0.5) throw new Error("input");
    const arg = Math.cos(Math.PI * r);
    if (arg <= 1e-12) throw new Error("input");
    return Math.sqrt(1 / arg);
  }
  if (r > EDGE_MAX_RATIO) throw new Error("input");
  return (
    1.12 - 0.231 * r + 10.55 * r * r - 21.72 * r * r * r + 30.39 * r * r * r * r
  );
}

function stressIntensity(input: FractureInput, crackMm: number, stressMpa: number): number {
  const y = geometryFactor(input.geometry, crackMm, input.widthMm);
  return y * stressMpa * Math.sqrt((Math.PI * crackMm) / 1000);
}

/** 求解应力强度因子、临界裂纹/应力与 Paris 裂纹扩展寿命。 */
export function solveFracture(input: FractureInput): FractureResult {
  validateInput(input);
  const points = input.points ?? 41;
  const y0 = geometryFactor(input.geometry, input.crackMm, input.widthMm);
  const kI = y0 * input.stressMpa * Math.sqrt((Math.PI * input.crackMm) / 1000);
  const safetyFactor = input.toughness / kI;
  const safe = kI < input.toughness;
  const criticalStressMpa =
    input.toughness / (y0 * Math.sqrt((Math.PI * input.crackMm) / 1000));

  // 临界裂纹尺寸：在 [tiny, limit] 上二分求 K(a) = K_IC
  const limit =
    input.geometry === "center"
      ? CENTER_MAX_RATIO * input.widthMm
      : EDGE_MAX_RATIO * input.widthMm;
  let criticalCrackMm: number | null = null;
  let criticalWithinRange = false;
  const f = (a: number): number => stressIntensity(input, a, input.stressMpa) - input.toughness;
  const fLow = f(1e-6);
  const fHigh = f(limit);
  if (fLow >= 0) {
    criticalCrackMm = 0;
    criticalWithinRange = true;
  } else if (fHigh >= 0) {
    let lo = 1e-6;
    let hi = limit;
    for (let i = 0; i < 100; i += 1) {
      const mid = (lo + hi) / 2;
      if (f(mid) >= 0) hi = mid;
      else lo = mid;
    }
    criticalCrackMm = (lo + hi) / 2;
    criticalWithinRange = true;
  } else {
    criticalCrackMm = null;
    criticalWithinRange = false;
  }

  const deltaK =
    y0 * input.stressRangeMpa * Math.sqrt((Math.PI * input.crackMm) / 1000);
  const dadnMmPerCycle = input.parisC * Math.pow(deltaK, input.parisM);

  let cyclesToFailure: number | null = null;
  const growthCurve: FractureCurvePoint[] = [];
  if (criticalCrackMm !== null) {
    if (criticalCrackMm <= input.crackMm) {
      cyclesToFailure = 0;
      growthCurve.push({
        crackMm: input.crackMm,
        cycles: 0,
        deltaK,
      });
    } else {
      const grid = 1200;
      const aStart = input.crackMm;
      const aEnd = criticalCrackMm;
      const h = (aEnd - aStart) / grid;
      const rateAt = (a: number): number => {
        const dk =
          geometryFactor(input.geometry, a, input.widthMm) *
          input.stressRangeMpa *
          Math.sqrt((Math.PI * a) / 1000);
        return 1 / (input.parisC * Math.pow(dk, input.parisM));
      };
      let cycles = 0;
      let prev = rateAt(aStart);
      const sampled: { a: number; cycles: number }[] = [{ a: aStart, cycles: 0 }];
      for (let i = 1; i <= grid; i += 1) {
        const a = aStart + i * h;
        const cur = rateAt(a);
        cycles += 0.5 * (prev + cur) * h;
        prev = cur;
        if (i % Math.max(1, Math.round(grid / (points - 1))) === 0 || i === grid) {
          sampled.push({ a, cycles });
        }
      }
      cyclesToFailure = cycles;
      for (const item of sampled) {
        growthCurve.push({
          crackMm: item.a,
          cycles: item.cycles,
          deltaK:
            geometryFactor(input.geometry, item.a, input.widthMm) *
            input.stressRangeMpa *
            Math.sqrt((Math.PI * item.a) / 1000),
        });
      }
      if (growthCurve.length > points) growthCurve.length = points;
      const last = growthCurve[growthCurve.length - 1]!;
      if (Math.abs(last.crackMm - aEnd) > 1e-9) {
        growthCurve[growthCurve.length - 1] = {
          crackMm: aEnd,
          cycles,
          deltaK:
            geometryFactor(input.geometry, aEnd, input.widthMm) *
            input.stressRangeMpa *
            Math.sqrt((Math.PI * aEnd) / 1000),
        };
      }
    }
  }

  return {
    geometry: input.geometry,
    crackMm: input.crackMm,
    widthMm: input.widthMm,
    stressMpa: input.stressMpa,
    toughness: input.toughness,
    stressRangeMpa: input.stressRangeMpa,
    parisC: input.parisC,
    parisM: input.parisM,
    geometryFactor: y0,
    kI,
    safetyFactor,
    safe,
    criticalCrackMm,
    criticalStressMpa,
    criticalWithinRange,
    deltaK,
    dadnMmPerCycle,
    cyclesToFailure,
    growthCurve,
  };
}
