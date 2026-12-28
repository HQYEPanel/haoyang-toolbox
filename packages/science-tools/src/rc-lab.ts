/**
 * 钢筋混凝土单筋矩形截面受弯设计实验室：
 * 按等效矩形应力块与平截面假定计算界限相对受压区高度 ξb、最小/最大配筋率，
 * 由弯矩设计值 M 反求所需受拉钢筋面积 As、受压区高度 x、内力臂 z 与正截面受弯承载力 Mu，
 * 并判定适筋、低于最小配筋率或超筋；输出 M–ρ 关系曲线供配筋率选择。
 */

export const RC_STATUSES = ["ok", "min", "over"] as const;
export type RcStatus = (typeof RC_STATUSES)[number];

export interface RcInput {
  /** 混凝土轴心抗压强度设计值 fc（N/mm²，C20–C60 约 9.6–27.5） */
  fcNmm2: number;
  /** 钢筋抗拉强度设计值 fy（N/mm²） */
  fyNmm2: number;
  /** 截面宽度 b（mm） */
  widthMm: number;
  /** 截面高度 h（mm） */
  heightMm: number;
  /** 受拉钢筋合力点至截面受拉边缘距离 as（mm） */
  coverMm: number;
  /** 弯矩设计值 M（kN·m） */
  momentKnM: number;
}

export interface RcMuPoint {
  rhoPct: number;
  muKnM: number;
}

export interface RcResult {
  input: RcInput;
  alpha1: number;
  beta1: number;
  ecU: number;
  esNmm2: number;
  h0Mm: number;
  /** 界限相对受压区高度 ξb */
  xiB: number;
  rhoMin: number;
  rhoMax: number;
  asMinMm2: number;
  asMaxMm2: number;
  /** 截面抵抗矩系数 αs = M/(α1·fc·b·h0²) */
  alphaS: number;
  /** 相对受压区高度 ξ（超筋且 αs≥0.5 时为 null） */
  xi: number | null;
  xMm: number | null;
  leverArmMm: number | null;
  asReqMm2: number | null;
  rhoReqPct: number | null;
  /** 按所需配筋计算的受弯承载力（kN·m） */
  muKnM: number;
  /** 适筋界限最大受弯承载力（kN·m） */
  muMaxKnM: number;
  utilizationPct: number;
  status: RcStatus;
  /** M–ρ 曲线（61 点，ρ 单位 %） */
  muCurve: RcMuPoint[];
  rhoCurveMaxPct: number;
}

const ALPHA1 = 1.0;
const BETA1 = 0.8;
const EC_U = 0.0033;
const ES = 200000;

/** GB 50010 混凝土轴心抗压强度设计值 fc 与轴心抗拉强度设计值 ft 对应表（N/mm²，C15–C80）。 */
const CONCRETE_FT_TABLE: readonly [number, number][] = [
  [7.2, 0.91],
  [9.6, 1.1],
  [11.9, 1.27],
  [14.3, 1.43],
  [16.7, 1.57],
  [19.1, 1.71],
  [21.1, 1.8],
  [23.1, 1.89],
  [25.3, 1.96],
  [27.5, 2.04],
  [29.7, 2.09],
  [31.8, 2.14],
  [33.8, 2.18],
  [35.9, 2.22],
];

/** 由 fc 线性插值取混凝土轴心抗拉强度设计值 ft（N/mm²）。 */
function concreteFt(fc: number): number {
  const t = CONCRETE_FT_TABLE;
  const last = t.length - 1;
  if (fc <= t[0]![0]) {
    const slope = (t[1]![1] - t[0]![1]) / (t[1]![0] - t[0]![0]);
    return t[0]![1] + slope * (fc - t[0]![0]);
  }
  if (fc >= t[last]![0]) {
    const slope = (t[last]![1] - t[last - 1]![1]) / (t[last]![0] - t[last - 1]![0]);
    return t[last]![1] + slope * (fc - t[last]![0]);
  }
  for (let i = 1; i <= last; i += 1) {
    const [fc1, ft1] = t[i]!;
    if (fc <= fc1) {
      const [fc0, ft0] = t[i - 1]!;
      return ft0 + ((ft1 - ft0) * (fc - fc0)) / (fc1 - fc0);
    }
  }
  return t[last]![1];
}

function validateRc(input: RcInput): void {
  const nums = [input.fcNmm2, input.fyNmm2, input.widthMm, input.heightMm, input.coverMm, input.momentKnM];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (input.fcNmm2 < 6 || input.fcNmm2 > 35) throw new Error("input");
  if (input.fyNmm2 < 200 || input.fyNmm2 > 500) throw new Error("input");
  if (input.widthMm < 100 || input.widthMm > 2000) throw new Error("input");
  if (input.heightMm < 200 || input.heightMm > 2500) throw new Error("input");
  if (input.coverMm < 20 || input.coverMm > 150) throw new Error("input");
  if (input.coverMm >= input.heightMm * 0.4) throw new Error("input");
  if (input.momentKnM < 0.1 || input.momentKnM > 1e6) throw new Error("input");
}

/** 求解单筋矩形截面受弯配筋与承载力校核。 */
export function solveRcSection(input: RcInput): RcResult {
  validateRc(input);
  const fc = input.fcNmm2;
  const fy = input.fyNmm2;
  const b = input.widthMm;
  const h = input.heightMm;
  const h0 = h - input.coverMm;
  const M = input.momentKnM;

  const xiB = BETA1 / (1 + fy / (ES * EC_U));
  const rhoMax = (xiB * ALPHA1 * fc) / fy;
  const ft = concreteFt(fc);
  const rhoMin = Math.max(0.002, (0.45 * ft) / fy);
  const asMin = rhoMin * b * h;
  const asMax = rhoMax * b * h0;
  const muMax = (ALPHA1 * fc * b * h0 * h0 * xiB * (1 - xiB / 2)) / 1e6;
  const alphaS = (M * 1e6) / (ALPHA1 * fc * b * h0 * h0);

  let status: RcStatus;
  let xi: number | null = null;
  let xMm: number | null = null;
  let leverArm: number | null = null;
  let asReq: number | null = null;
  let rhoReq: number | null = null;
  let mu: number;

  if (alphaS >= 0.5) {
    status = "over";
    mu = muMax;
  } else {
    const xiCalc = 1 - Math.sqrt(1 - 2 * alphaS);
    const xCalc = xiCalc * h0;
    const lever = h0 - xCalc / 2;
    const asCalc = (ALPHA1 * fc * b * xCalc) / fy;
    if (xiCalc > xiB) {
      status = "over";
      xi = xiCalc;
      xMm = xCalc;
      leverArm = lever;
      asReq = asCalc;
      rhoReq = (asCalc / (b * h)) * 100;
      mu = (fy * asCalc * lever) / 1e6;
    } else if (asCalc < asMin) {
      status = "min";
      const xiMin = (fy * asMin) / (ALPHA1 * fc * b * h0);
      const xMin = xiMin * h0;
      const leverMin = h0 - xMin / 2;
      xi = xiMin;
      xMm = xMin;
      leverArm = leverMin;
      asReq = asMin;
      rhoReq = (asMin / (b * h)) * 100;
      mu = (fy * asMin * leverMin) / 1e6;
    } else {
      status = "ok";
      xi = xiCalc;
      xMm = xCalc;
      leverArm = lever;
      asReq = asCalc;
      rhoReq = (asCalc / (b * h)) * 100;
      mu = (fy * asCalc * lever) / 1e6;
    }
  }

  const rhoCurveMax = rhoMax * 1.05;
  const rhoStart = rhoMin * 0.2;
  const muCurve: RcMuPoint[] = [];
  for (let i = 0; i <= 60; i += 1) {
    const rho = rhoStart + ((rhoCurveMax - rhoStart) * i) / 60;
    const as = rho * b * h;
    const x = (fy * as) / (ALPHA1 * fc * b);
    const lever = Math.max(h0 - x / 2, 0);
    muCurve.push({ rhoPct: rho * 100, muKnM: (fy * as * lever) / 1e6 });
  }

  return {
    input,
    alpha1: ALPHA1,
    beta1: BETA1,
    ecU: EC_U,
    esNmm2: ES,
    h0Mm: h0,
    xiB,
    rhoMin,
    rhoMax,
    asMinMm2: asMin,
    asMaxMm2: asMax,
    alphaS,
    xi,
    xMm,
    leverArmMm: leverArm,
    asReqMm2: asReq,
    rhoReqPct: rhoReq,
    muKnM: mu,
    muMaxKnM: muMax,
    utilizationPct: (M / mu) * 100,
    status,
    muCurve,
    rhoCurveMaxPct: rhoCurveMax * 100,
  };
}
