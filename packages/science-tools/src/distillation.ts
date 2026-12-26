/**
 * McCabe–Thiele 二元精馏理论板数计算（纯函数，恒摩尔流假设）：
 * - 相对挥发度 α 恒定的平衡线 y* = αx / (1 + (α−1)x)；
 * - q 线：y = q/(q−1)·x − xF/(q−1)（q = 1 时为竖直线 x = xF，q = 0 时为水平线 y = xF）；
 * - 精馏段操作线：y = R/(R+1)·x + xD/(R+1)；提馏段操作线：过 (xW, xW) 与两操作线交点；
 * - 最小回流比 Rmin 由 q 线与平衡线交点 (xq, yq) 给出：Rmin = (xD − yq)/(yq − xq)；
 * - 梯级从 (xD, xD) 起在平衡线与操作线之间逐级跨步，直到 x ≤ xW（末级计为再沸器）。
 */

export interface DistillationInput {
  /** 相对挥发度 α（> 1） */
  alpha: number;
  xF: number;
  xD: number;
  xW: number;
  /** 进料热状况 q（饱和液体 1，饱和蒸汽 0） */
  q: number;
  /** 实际回流比 R */
  reflux: number;
  /** 最大跨步级数上限（默认 200） */
  maxStages?: number;
}

export interface StageSegment {
  /** 该段所属的级数（1 起） */
  stage: number;
  /** horizontal = 平衡线（水平跨步），vertical = 操作线（竖直跨步） */
  kind: "horizontal" | "vertical";
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** 该级所在操作区：rectifying 精馏段，stripping 提馏段 */
  section: "rectifying" | "stripping";
}

export interface DistillationResult {
  alpha: number;
  xF: number;
  xD: number;
  xW: number;
  q: number;
  reflux: number;
  /** 最小回流比 Rmin */
  rMin: number;
  /** 回流比与最小回流比之比 R/Rmin */
  refluxRatio: number;
  /** q 线与平衡线交点 */
  xq: number;
  yq: number;
  /** 两操作线与 q 线交点 */
  xi: number;
  yi: number;
  /** 精馏段操作线 y = mR·x + bR */
  rectifyingSlope: number;
  rectifyingIntercept: number;
  /** 提馏段操作线 y = mS·x + bS */
  strippingSlope: number;
  strippingIntercept: number;
  /** 理论级数（含再沸器） */
  stages: number;
  /** 进料级（1 起，第一级进入提馏段的级） */
  feedStage: number;
  segments: StageSegment[];
}

/** 平衡线 y*(x)，要求 0 < x < 1 且 α > 1。 */
export function equilibriumY(x: number, alpha: number): number {
  return (alpha * x) / (1 + (alpha - 1) * x);
}

/** 平衡线反函数 x*(y)，要求 0 < y < 1 且 α > 1。 */
export function equilibriumX(y: number, alpha: number): number {
  return y / (alpha - (alpha - 1) * y);
}

/** 校验输入范围，并在非法时抛出对应错误码：input / belowMin / maxStages。 */
function validate(input: DistillationInput): Required<DistillationInput> {
  const { alpha, xF, xD, xW, q, reflux } = input;
  const maxStages = input.maxStages ?? 200;
  const finite = [alpha, xF, xD, xW, q, reflux, maxStages].every((value) => Number.isFinite(value));
  if (!finite) throw new Error("input");
  if (!(alpha > 1 && alpha <= 20)) throw new Error("input");
  if (!(xW > 0 && xW < xF && xF < xD && xD < 1)) throw new Error("input");
  if (!(q >= -1 && q <= 2)) throw new Error("input");
  if (!(reflux > 0 && reflux <= 100)) throw new Error("input");
  if (!Number.isInteger(maxStages) || maxStages < 1 || maxStages > 2000) throw new Error("input");
  return { alpha, xF, xD, xW, q, reflux, maxStages };
}

/** 计算 q 线与平衡线的交点（xq, yq）。 */
function feedEquilibriumIntersection(alpha: number, xF: number, q: number): { xq: number; yq: number } {
  if (Math.abs(q - 1) < 1e-12) return { xq: xF, yq: equilibriumY(xF, alpha) };
  if (Math.abs(q) < 1e-12) return { xq: equilibriumX(xF, alpha), yq: xF };
  const mq = q / (q - 1);
  const bq = -xF / (q - 1);
  // (1 + (α−1)x)(mq·x + bq) = αx  →  A x² + B x + C = 0
  const A = (alpha - 1) * mq;
  const B = (alpha - 1) * bq + mq - alpha;
  const C = bq;
  const disc = B * B - 4 * A * C;
  if (!(disc >= 0)) throw new Error("input");
  const sqrtDisc = Math.sqrt(disc);
  const roots = [(-B + sqrtDisc) / (2 * A), (-B - sqrtDisc) / (2 * A)].filter((x) => x > 0 && x < 1);
  if (roots.length === 0) throw new Error("input");
  const xq = Math.min(...roots);
  return { xq, yq: equilibriumY(xq, alpha) };
}

/** 两操作线与 q 线的交点 (xi, yi)。 */
function operatingIntersection(xF: number, xD: number, q: number, reflux: number): { xi: number; yi: number } {
  const mR = reflux / (reflux + 1);
  const bR = xD / (reflux + 1);
  if (Math.abs(q - 1) < 1e-12) return { xi: xF, yi: mR * xF + bR };
  if (Math.abs(q) < 1e-12) {
    const yi = xF;
    const xi = (yi - bR) / mR;
    return { xi, yi };
  }
  const mq = q / (q - 1);
  const bq = -xF / (q - 1);
  const xi = (bR - bq) / (mq - mR);
  return { xi, yi: mR * xi + bR };
}

/**
 * 执行 McCabe–Thiele 图解计算。
 * 抛错：input（参数越界）、belowMin（回流比不大于最小回流比）、maxStages（级数超上限）。
 */
export function mccabeThiele(input: DistillationInput): DistillationResult {
  const { alpha, xF, xD, xW, q, reflux, maxStages } = validate(input);
  const mR = reflux / (reflux + 1);
  const bR = xD / (reflux + 1);
  const rect = (x: number): number => mR * x + bR;

  const { xq, yq } = feedEquilibriumIntersection(alpha, xF, q);
  const rMin = (xD - yq) / (yq - xq);
  if (!Number.isFinite(rMin) || rMin <= 0) throw new Error("input");
  if (reflux <= rMin) throw new Error("belowMin");

  const { xi, yi } = operatingIntersection(xF, xD, q, reflux);
  if (!(xi > xW && xi < xD) || !(yi > 0 && yi < 1)) throw new Error("input");
  if (Math.abs(xi - xW) < 1e-12) throw new Error("belowMin");
  const mS = (yi - xW) / (xi - xW);
  const bS = xW - mS * xW;
  const strip = (x: number): number => mS * x + bS;

  const segments: StageSegment[] = [];
  let stages = 0;
  let feedStage = 0;
  let y = xD;
  let prevX = xD;
  for (;;) {
    if (stages >= maxStages) throw new Error("maxStages");
    const xEq = equilibriumX(y, alpha);
    stages += 1;
    segments.push({
      stage: stages,
      kind: "horizontal",
      x1: prevX,
      y1: y,
      x2: xEq,
      y2: y,
      section: xEq >= xi ? "rectifying" : "stripping",
    });
    if (xEq <= xW) break;
    let yNext: number;
    let section: "rectifying" | "stripping";
    if (xEq >= xi) {
      yNext = rect(xEq);
      section = "rectifying";
    } else {
      if (feedStage === 0) feedStage = stages;
      yNext = strip(xEq);
      section = "stripping";
    }
    segments.push({ stage: stages, kind: "vertical", x1: xEq, y1: y, x2: xEq, y2: yNext, section });
    if (!(yNext < y) || yNext <= 0) throw new Error("maxStages");
    prevX = xEq;
    y = yNext;
  }
  if (feedStage === 0) feedStage = stages;

  return {
    alpha,
    xF,
    xD,
    xW,
    q,
    reflux,
    rMin,
    refluxRatio: reflux / rMin,
    xq,
    yq,
    xi,
    yi,
    rectifyingSlope: mR,
    rectifyingIntercept: bR,
    strippingSlope: mS,
    strippingIntercept: bS,
    stages,
    feedStage,
    segments,
  };
}
