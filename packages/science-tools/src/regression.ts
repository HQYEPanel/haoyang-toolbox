/** 一元线性回归（纯函数）：最小二乘拟合斜率与截距、相关系数、决定系数、残差平方和与预测。 */

export interface Point {
  x: number;
  y: number;
}

export interface RegressionResult {
  n: number;
  /** 斜率 b */
  slope: number;
  /** 截距 a */
  intercept: number;
  /** 皮尔逊相关系数 r（所有 y 相同时为 0） */
  r: number;
  /** 决定系数 R² */
  r2: number;
  /** 残差平方和 Σ(y − ŷ)² */
  sse: number;
  meanX: number;
  meanY: number;
}

/**
 * 最小二乘线性回归 y = a + b·x。
 * 数据点少于 2 个抛 "sample"，含非有限数抛 "input"，所有 x 相同（无法拟合）抛 "degenerate"。
 */
export function linearRegression(points: Point[]): RegressionResult {
  const n = points.length;
  if (n < 2) throw new Error("sample");
  if (points.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y))) throw new Error("input");
  let sumX = 0;
  let sumY = 0;
  for (const p of points) {
    sumX += p.x;
    sumY += p.y;
  }
  const meanX = sumX / n;
  const meanY = sumY / n;
  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  for (const p of points) {
    const dx = p.x - meanX;
    const dy = p.y - meanY;
    sxx += dx * dx;
    sxy += dx * dy;
    syy += dy * dy;
  }
  if (sxx === 0) throw new Error("degenerate");
  const slope = sxy / sxx;
  const intercept = meanY - slope * meanX;
  let sse = 0;
  for (const p of points) {
    const residual = p.y - (intercept + slope * p.x);
    sse += residual * residual;
  }
  const r = syy > 0 ? sxy / Math.sqrt(sxx * syy) : 0;
  const values = [slope, intercept, sse, r];
  if (!values.every(Number.isFinite)) throw new Error("input");
  return { n, slope, intercept, r, r2: r * r, sse, meanX, meanY };
}

/** 用回归结果预测 ŷ = a + b·x；参数非法抛 "input"。 */
export function predictLinear(slope: number, intercept: number, x: number): number {
  if (!Number.isFinite(slope) || !Number.isFinite(intercept) || !Number.isFinite(x)) throw new Error("input");
  const value = intercept + slope * x;
  if (!Number.isFinite(value)) throw new Error("input");
  return value;
}

export interface PointParseResult {
  points: Point[];
  /** 无法解析为「x y 或 x,y」的行（保留原始文本） */
  invalid: string[];
}

/** 解析每行一对数值（分隔符：逗号、中文逗号、空白、分号或制表符）；空行与 # 开头的行忽略。 */
export function parsePointText(text: string): PointParseResult {
  const points: Point[] = [];
  const invalid: string[] = [];
  for (const rawLine of text.replace(/\r\n?/g, "\n").split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const tokens = line.split(/[,，;；\s]+/).filter(Boolean);
    if (tokens.length !== 2) {
      invalid.push(line);
      continue;
    }
    const x = Number(tokens[0]);
    const y = Number(tokens[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      invalid.push(line);
      continue;
    }
    points.push({ x, y });
  }
  return { points, invalid };
}
