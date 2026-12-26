/**
 * 酸碱滴定曲线实验室（纯函数，电荷平衡数值求解）：
 * - 用强碱滴定强酸、一元弱酸或二元弱酸；温度 25 ℃，Kw = 1.0×10⁻¹⁴，忽略活度系数；
 * - 设加入碱体积为 Vb，混合后总酸浓度 C_A = Ca·Va/(Va+Vb)，总钠离子浓度 C_B = Cb·Vb/(Va+Vb)；
 * - 电荷平衡：h + C_B = Kw/h + C_A·q̄(h)，其中 q̄(h) 为酸的平均负电荷数：
 *   强酸 q̄ = 1；一元弱酸 q̄ = Ka/(h+Ka)；二元弱酸按 Ka1、Ka2 分布分数计算 q̄ = α₁ + 2α₂；
 * - 方程左端关于 h 严格单调递增，在 pH 0–15 范围内用二分法求解；
 * - 化学计量点体积 V_eq1 = Ca·Va/Cb（二元弱酸第二计量点 V_eq2 = 2·V_eq1），
 *   曲线在计量点附近加密采样以保留陡峭突跃；导数 dpH/dV 由相邻点差商给出。
 */

export const KW = 1e-14;
export const TITRATION_KINDS = ["strong", "monoprotic", "diprotic"] as const;
export type TitrationKind = (typeof TITRATION_KINDS)[number];

export const INDICATOR_KEYS = [
  "phenolphthalein",
  "methyl-orange",
  "bromothymol-blue",
  "none",
] as const;
export type IndicatorKey = (typeof INDICATOR_KEYS)[number];
export type ActiveIndicatorKey = Exclude<IndicatorKey, "none">;

export interface IndicatorDef {
  lowPh: number;
  highPh: number;
  lowColor: [number, number, number];
  highColor: [number, number, number];
}

export const INDICATOR_DEFS: Record<ActiveIndicatorKey, IndicatorDef> = {
  phenolphthalein: { lowPh: 8.2, highPh: 10.0, lowColor: [248, 250, 252], highColor: [225, 29, 72] },
  "methyl-orange": { lowPh: 3.1, highPh: 4.4, lowColor: [220, 38, 38], highColor: [245, 158, 11] },
  "bromothymol-blue": { lowPh: 6.0, highPh: 7.6, lowColor: [234, 179, 8], highColor: [37, 99, 235] },
};

export interface TitrationSpec {
  kind: TitrationKind;
  /** 酸的初始浓度 Ca（mol/L，0.0005–2） */
  acidConc: number;
  /** 酸的初始体积 Va（mL，1–200） */
  acidVolumeMl: number;
  /** 强碱浓度 Cb（mol/L，0.0005–5） */
  baseConc: number;
  /** 第一级 pKa（一元弱酸与二元弱酸使用，0.5–13） */
  pKa1: number;
  /** 第二级 pKa（二元弱酸使用，须大于 pKa1 + 0.2，且不超过 14） */
  pKa2: number;
}

export interface SpeciesFractions {
  /** 二元酸 H2A 分数（一元酸与强酸为 0） */
  h2a: number;
  /** 一元酸 HA 或二元酸 HA⁻ 分数 */
  ha: number;
  /** 共轭碱 A⁻ 或 A²⁻ 的总分数；强酸视为完全解离，取 1 */
  a: number;
}

export interface TitrationPoint {
  baseVolumeMl: number;
  /** 已加入碱的物质的量 / 初始酸的物质的量 */
  equivalents: number;
  pH: number;
  /** 氢离子浓度（mol/L） */
  h: number;
  /** 氢氧根浓度（mol/L） */
  oh: number;
  fractions: SpeciesFractions;
  /** 数值导数 dpH/dV（每 mL） */
  dpHdv: number;
}

export interface TitrationEquivalence {
  volumeMl: number;
  pH: number;
}

export interface TitrationCurveResult {
  spec: TitrationSpec;
  veq1: number;
  veq2: number | null;
  maxVolumeMl: number;
  points: TitrationPoint[];
  firstEquivalence: TitrationEquivalence;
  secondEquivalence: TitrationEquivalence | null;
  /** 第一半计量点（V_eq1/2） */
  halfEquivalence: TitrationEquivalence;
  maxSlope: { volumeMl: number; pH: number; dpHdv: number };
}

function validateSpec(spec: TitrationSpec): void {
  const { kind, acidConc, acidVolumeMl, baseConc, pKa1, pKa2 } = spec;
  if (kind !== "strong" && kind !== "monoprotic" && kind !== "diprotic") throw new Error("input");
  if (![acidConc, acidVolumeMl, baseConc, pKa1, pKa2].every((v) => Number.isFinite(v))) throw new Error("input");
  if (!(acidConc >= 0.0005 && acidConc <= 2)) throw new Error("input");
  if (!(acidVolumeMl >= 1 && acidVolumeMl <= 200)) throw new Error("input");
  if (!(baseConc >= 0.0005 && baseConc <= 5)) throw new Error("input");
  if (kind !== "strong" && !(pKa1 >= 0.5 && pKa1 <= 13)) throw new Error("input");
  if (kind === "diprotic") {
    if (!(pKa2 > pKa1 + 0.2 && pKa2 <= 14)) throw new Error("input");
  }
}

interface SpeciesResult {
  fractions: SpeciesFractions;
  avgCharge: number;
}

function speciesAt(spec: TitrationSpec, h: number): SpeciesResult {
  if (spec.kind === "strong") {
    return { fractions: { h2a: 0, ha: 0, a: 1 }, avgCharge: 1 };
  }
  if (spec.kind === "monoprotic") {
    const ka = Math.pow(10, -spec.pKa1);
    const denom = h + ka;
    const ha = h / denom;
    const a = ka / denom;
    return { fractions: { h2a: 0, ha, a }, avgCharge: a };
  }
  const ka1 = Math.pow(10, -spec.pKa1);
  const ka2 = Math.pow(10, -spec.pKa2);
  const denom = h * h + ka1 * h + ka1 * ka2;
  const h2a = (h * h) / denom;
  const ha = (ka1 * h) / denom;
  const a = (ka1 * ka2) / denom;
  return { fractions: { h2a, ha, a }, avgCharge: ha + 2 * a };
}

function solveConcentrations(spec: TitrationSpec, baseVolumeMl: number): {
  h: number;
  pH: number;
  oh: number;
  fractions: SpeciesFractions;
} {
  const totalVolume = spec.acidVolumeMl + baseVolumeMl;
  const cAcid = (spec.acidConc * spec.acidVolumeMl) / totalVolume;
  const cBase = (spec.baseConc * baseVolumeMl) / totalVolume;

  const charge = (logH: number): number => {
    const h = Math.pow(10, logH);
    const species = speciesAt(spec, h);
    return h + cBase - KW / h - cAcid * species.avgCharge;
  };

  let lo = -15;
  let hi = 1;
  let flo = charge(lo);
  let fhi = charge(hi);
  if (flo > 0 || fhi < 0) throw new Error("input");
  for (let iter = 0; iter < 100; iter += 1) {
    const mid = (lo + hi) / 2;
    const fm = charge(mid);
    if (fm > 0) hi = mid;
    else {
      lo = mid;
      flo = fm;
    }
    if (hi - lo < 1e-13) break;
  }
  void flo;
  const logH = (lo + hi) / 2;
  const h = Math.pow(10, logH);
  const species = speciesAt(spec, h);
  return { h, pH: -logH, oh: KW / h, fractions: species.fractions };
}

function validateVolume(volume: number): void {
  if (!Number.isFinite(volume) || volume < 0 || volume > 1e7) throw new Error("input");
}

export function indicatorProgress(indicator: IndicatorKey, pH: number): number | null {
  if (indicator === "none") return null;
  if (!Object.hasOwn(INDICATOR_DEFS, indicator)) throw new Error("input");
  if (!Number.isFinite(pH)) throw new Error("input");
  const def = INDICATOR_DEFS[indicator];
  if (pH <= def.lowPh) return 0;
  if (pH >= def.highPh) return 1;
  return (pH - def.lowPh) / (def.highPh - def.lowPh);
}

/** 指示剂在某 pH 下的颜色（rgb 字符串；none 返回 null）。 */
export function indicatorColor(indicator: IndicatorKey, pH: number): string | null {
  const progress = indicatorProgress(indicator, pH);
  if (progress === null) return null;
  const def = INDICATOR_DEFS[indicator as ActiveIndicatorKey];
  const mix = (i: number): number => Math.round(def.lowColor[i]! + (def.highColor[i]! - def.lowColor[i]!) * progress);
  return `rgb(${mix(0)}, ${mix(1)}, ${mix(2)})`;
}

/** 指定滴定体积下的 pH、物种分布与数值导数。 */
export function titrationPoint(spec: TitrationSpec, baseVolumeMl: number): TitrationPoint {
  validateSpec(spec);
  validateVolume(baseVolumeMl);
  const point = solveConcentrations(spec, baseVolumeMl);
  const delta = Math.max(1e-4, baseVolumeMl * 1e-4 + 1e-5);
  let derivative: number;
  if (baseVolumeMl <= delta) {
    const p1 = solveConcentrations(spec, 0).pH;
    const p2 = solveConcentrations(spec, delta).pH;
    derivative = (p2 - p1) / delta;
  } else {
    const p1 = solveConcentrations(spec, baseVolumeMl - delta).pH;
    const p2 = solveConcentrations(spec, baseVolumeMl + delta).pH;
    derivative = (p2 - p1) / (2 * delta);
  }
  const equivalents = (spec.baseConc * baseVolumeMl) / (spec.acidConc * spec.acidVolumeMl);
  return {
    baseVolumeMl,
    equivalents,
    pH: point.pH,
    h: point.h,
    oh: point.oh,
    fractions: point.fractions,
    dpHdv: derivative,
  };
}

/** 生成整条滴定曲线（含两处计量点附近的加密采样）。 */
export function titrationCurve(spec: TitrationSpec): TitrationCurveResult {
  validateSpec(spec);
  const veq1 = (spec.acidConc * spec.acidVolumeMl) / spec.baseConc;
  const diprotic = spec.kind === "diprotic";
  const veq2 = diprotic ? 2 * veq1 : null;
  const maxVolumeMl = diprotic ? 2.7 * veq1 : 2 * veq1;

  const candidates: number[] = [];
  const uniform = 340;
  for (let i = 0; i <= uniform; i += 1) candidates.push((maxVolumeMl * i) / uniform);
  candidates.push(veq1 / 2, veq1);
  if (veq2 !== null) candidates.push(veq2);
  const anchors = diprotic ? [veq1, veq2!] : [veq1];
  for (const anchor of anchors) {
    for (const offset of [-0.03, -0.015, -0.008, -0.004, -0.002, -0.001, -0.0005, 0, 0.0005, 0.001, 0.002, 0.004, 0.008, 0.015, 0.03]) {
      const v = anchor * (1 + offset);
      if (v >= 0 && v <= maxVolumeMl) candidates.push(v);
    }
  }
  candidates.sort((a, b) => a - b);
  const volumes: number[] = [];
  const tolerance = maxVolumeMl * 1e-10;
  for (const v of candidates) {
    if (volumes.length === 0 || v - volumes[volumes.length - 1]! > tolerance) volumes.push(v);
  }

  const solved = volumes.map((v) => ({
    v,
    ...solveConcentrations(spec, v),
  }));
  const totalMoles = spec.acidConc * spec.acidVolumeMl;
  const points: TitrationPoint[] = solved.map((item, i) => {
    let derivative: number;
    if (i === 0) {
      derivative = (solved[1]!.pH - item.pH) / (solved[1]!.v - item.v);
    } else if (i === solved.length - 1) {
      derivative = (item.pH - solved[i - 1]!.pH) / (item.v - solved[i - 1]!.v);
    } else {
      derivative = (solved[i + 1]!.pH - solved[i - 1]!.pH) / (solved[i + 1]!.v - solved[i - 1]!.v);
    }
    return {
      baseVolumeMl: item.v,
      equivalents: (spec.baseConc * item.v) / totalMoles,
      pH: item.pH,
      h: item.h,
      oh: item.oh,
      fractions: item.fractions,
      dpHdv: derivative,
    };
  });

  const first = solveConcentrations(spec, veq1);
  const half = solveConcentrations(spec, veq1 / 2);
  const second = veq2 === null ? null : solveConcentrations(spec, veq2);
  let maxSlope = { volumeMl: 0, pH: 0, dpHdv: 0 };
  for (const p of points) {
    if (p.dpHdv > maxSlope.dpHdv) maxSlope = { volumeMl: p.baseVolumeMl, pH: p.pH, dpHdv: p.dpHdv };
  }

  return {
    spec: { ...spec },
    veq1,
    veq2,
    maxVolumeMl,
    points,
    firstEquivalence: { volumeMl: veq1, pH: first.pH },
    secondEquivalence: second && veq2 !== null ? { volumeMl: veq2, pH: second.pH } : null,
    halfEquivalence: { volumeMl: veq1 / 2, pH: half.pH },
    maxSlope,
  };
}
