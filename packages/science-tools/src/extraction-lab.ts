/**
 * 液液萃取实验室（稀溶液线性平衡 y = K·x）：
 * 逆流多级用 Kremser 方程、错流多级用逐级萃取因子递推，输出各级萃余/萃取浓度、
 * 总萃取率、萃取液组成与溶质提取量；逆流模式附 McCabe–Thiele 阶梯图坐标。
 */

export const EXTRACTION_MODES = ["countercurrent", "crosscurrent"] as const;
export type ExtractionMode = (typeof EXTRACTION_MODES)[number];

export interface ExtractionInput {
  mode: ExtractionMode;
  /** 料液中溶质摩尔分数 xF */
  feedConc: number;
  /** 新鲜溶剂中溶质摩尔分数 yS */
  solventConc: number;
  /** 分配系数 K = y/x */
  distributionK: number;
  /** 溶剂比 S/F */
  solventRatio: number;
  /** 料液流量 F（kmol/h） */
  feedFlowKmolH: number;
  /** 理论级数 N（1–8 整数） */
  stages: number;
}

export interface ExtractionStagePoint {
  stage: number;
  /** 离开该级的萃余相浓度 x */
  x: number;
  /** 离开该级的萃取相浓度 y */
  y: number;
}

export interface ExtractionMccabePoint {
  x: number;
  y: number;
}

export interface ExtractionResult {
  input: ExtractionInput;
  /** 总萃取因子 K·S/F */
  totalFactor: number;
  /** 每级萃取因子（逆流即 K·S/F；错流为 K·S/(F·N)） */
  stageFactor: number;
  /** 与新鲜溶剂平衡的萃余相浓度 yS/K */
  xStar: number;
  /** 最终萃余相浓度 xN */
  xOut: number;
  /** 合并萃取相浓度 y1（逆流）或合并萃取液浓度（错流） */
  yOut: number;
  /** 相对新鲜溶剂平衡极限的萃取率（%） */
  recoveryPct: number;
  /** 相对进料溶质的脱除率（%） */
  removalPct: number;
  /** 每小时提取的溶质（kmol/h） */
  extractedKmolH: number;
  /** 进料溶质流量 F·xF（kmol/h） */
  soluteInKmolH: number;
  /** 总萃取液流量 S（kmol/h） */
  solventFlowKmolH: number;
  /** 各级出口浓度（1..N） */
  stagePoints: ExtractionStagePoint[];
  /** 逆流操作线端点（xN,yS）→（xF,y1）；错流为 null */
  opLine: { x1: number; y1: number; x2: number; y2: number } | null;
  /** 逆流 McCabe–Thiele 阶梯折线；错流为空 */
  mccabePath: ExtractionMccabePoint[];
  /** 错流各级萃余相浓度 x0..xN（含进料） */
  cascadeX: number[];
  /** 错流各级离开萃取相浓度 y_i（i = 1..N 对应 stagePoints） */
  cascadeY: number[];
}

function validateExtraction(input: ExtractionInput): void {
  if (input.mode !== "countercurrent" && input.mode !== "crosscurrent") throw new Error("input");
  const nums = [
    input.feedConc,
    input.solventConc,
    input.distributionK,
    input.solventRatio,
    input.feedFlowKmolH,
    input.stages,
  ];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (input.feedConc < 0.001 || input.feedConc > 0.5) throw new Error("input");
  if (input.solventConc < 0 || input.solventConc > 0.2) throw new Error("input");
  if (input.distributionK < 0.1 || input.distributionK > 20) throw new Error("input");
  if (input.solventRatio < 0.1 || input.solventRatio > 10) throw new Error("input");
  if (input.feedFlowKmolH < 1 || input.feedFlowKmolH > 1e6) throw new Error("input");
  if (!Number.isInteger(input.stages) || input.stages < 1 || input.stages > 8) throw new Error("input");
  const xStar = input.solventConc / input.distributionK;
  if (input.feedConc <= xStar * 1.05) throw new Error("input");
}

/** 求解逆流或错流多级液液萃取。 */
export function solveExtraction(input: ExtractionInput): ExtractionResult {
  validateExtraction(input);
  const N = input.stages;
  const xF = input.feedConc;
  const yS = input.solventConc;
  const K = input.distributionK;
  const F = input.feedFlowKmolH;
  const S = input.solventRatio * F;
  const xStar = yS / K;
  const totalFactor = (K * S) / F;

  let xOut: number;
  let stageFactor: number;
  const stagePoints: ExtractionStagePoint[] = [];
  const cascadeX: number[] = [xF];
  const mccabePath: ExtractionMccabePoint[] = [];
  let opLine: ExtractionResult["opLine"] = null;

  if (input.mode === "countercurrent") {
    const E = totalFactor;
    stageFactor = E;
    let frac: number;
    if (Math.abs(E - 1) < 1e-9) {
      frac = 1 / (N + 1);
    } else {
      frac = (E - 1) / (Math.pow(E, N + 1) - 1);
    }
    xOut = xStar + (xF - xStar) * frac;
    for (let i = 1; i <= N; i += 1) {
      let xi: number;
      if (Math.abs(E - 1) < 1e-9) {
        xi = xStar + (xF - xStar) * ((N + 1 - i) / (N + 1));
      } else {
        xi = xStar + (xF - xStar) * ((Math.pow(E, N + 1 - i) - 1) / (Math.pow(E, N + 1) - 1));
      }
      cascadeX.push(xi);
      stagePoints.push({ stage: i, x: xi, y: K * xi });
    }
    const y1 = yS + ((xF - xOut) / input.solventRatio);
    opLine = { x1: xOut, y1: yS, x2: xF, y2: y1 };
    mccabePath.push({ x: xF, y: y1 });
    for (let i = 1; i <= N; i += 1) {
      const xi = cascadeX[i]!;
      const yi = K * xi;
      mccabePath.push({ x: xi, y: yi });
      if (i < N) {
        const yNext = yS + (xi - xOut) / input.solventRatio;
        mccabePath.push({ x: xi, y: yNext });
      }
    }
    mccabePath.push({ x: xOut, y: yS });
    return finalize(input, totalFactor, stageFactor, xStar, xOut, y1, stagePoints, opLine, mccabePath, cascadeX);
  }

  // 错流：每级使用等量新鲜溶剂 S/N
  const s = input.solventRatio / N;
  const eStage = K * s;
  stageFactor = eStage;
  for (let i = 1; i <= N; i += 1) {
    const xi = xStar + (xF - xStar) / Math.pow(1 + eStage, i);
    cascadeX.push(xi);
    stagePoints.push({ stage: i, x: xi, y: K * xi });
  }
  xOut = xStar + (xF - xStar) / Math.pow(1 + eStage, N);
  const yOut = yS + (xF - xOut) / input.solventRatio;
  return finalize(input, totalFactor, stageFactor, xStar, xOut, yOut, stagePoints, null, [], cascadeX);
}

function finalize(
  input: ExtractionInput,
  totalFactor: number,
  stageFactor: number,
  xStar: number,
  xOut: number,
  yOut: number,
  stagePoints: ExtractionStagePoint[],
  opLine: ExtractionResult["opLine"],
  mccabePath: ExtractionMccabePoint[],
  cascadeX: number[],
): ExtractionResult {
  const F = input.feedFlowKmolH;
  const xF = input.feedConc;
  const S = input.solventRatio * F;
  const extracted = F * (xF - xOut);
  return {
    input,
    totalFactor,
    stageFactor,
    xStar,
    xOut,
    yOut,
    recoveryPct: ((xF - xOut) / (xF - xStar)) * 100,
    removalPct: ((xF - xOut) / xF) * 100,
    extractedKmolH: extracted,
    soluteInKmolH: F * xF,
    solventFlowKmolH: S,
    stagePoints,
    opLine,
    mccabePath,
    cascadeX,
    cascadeY: stagePoints.map((p) => p.y),
  };
}
