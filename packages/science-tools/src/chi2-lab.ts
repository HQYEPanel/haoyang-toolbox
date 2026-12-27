/**
 * 卡方检验实验室：拟合优度检验（观测频数 + 等权或指定比例期望）与
 * 列联表独立性检验（2–4 行 × 2–4 列），计算期望频数、卡方统计量、自由度、
 * 上尾 p 值、临界值、Cramér's V、2×2 连续性校正卡方与低于 5 的期望频数提醒。
 */
import { chiSquareCritical, chiSquarePValue } from "./inference";

export const CHI2_MODES = ["goodness", "independence"] as const;
export type Chi2Mode = (typeof CHI2_MODES)[number];

export interface Chi2GoodnessInput {
  mode: "goodness";
  /** 观测频数（至少 2 类） */
  observed: number[];
  /** 期望比例权重（留空表示等权） */
  expectedWeights?: number[];
  /** 显著性水平 α */
  alpha: number;
}

export interface Chi2IndependenceInput {
  mode: "independence";
  /** 列联表原始频数（至少 2 行 2 列） */
  table: number[][];
  /** 显著性水平 α */
  alpha: number;
}

export type Chi2Input = Chi2GoodnessInput | Chi2IndependenceInput;

export interface Chi2Cell {
  row: number;
  col: number;
  observed: number;
  expected: number;
  contribution: number;
}

export interface Chi2Result {
  mode: Chi2Mode;
  alpha: number;
  chi2: number;
  df: number;
  pValue: number;
  critical: number;
  reject: boolean;
  total: number;
  rows: number;
  cols: number;
  expected: number[][];
  contributions: number[][];
  cells: Chi2Cell[];
  rowTotals: number[];
  colTotals: number[];
  minExpected: number;
  expectedBelowFive: number;
  smallExpected: boolean;
  cramersV: number | null;
  yatesChi2: number | null;
  yatesP: number | null;
}

function validateAlpha(alpha: number): void {
  if (!Number.isFinite(alpha) || alpha < 0.001 || alpha > 0.25) throw new Error("input");
}

function finish(
  mode: Chi2Mode,
  alpha: number,
  observedMatrix: number[][],
  expected: number[][],
  rowTotals: number[],
  colTotals: number[],
  total: number,
): Chi2Result {
  const rows = observedMatrix.length;
  const cols = observedMatrix[0]!.length;
  const cells: Chi2Cell[] = [];
  const contributions: number[][] = [];
  let chi2 = 0;
  let minExpected = Infinity;
  let expectedBelowFive = 0;
  for (let i = 0; i < rows; i += 1) {
    const row: number[] = [];
    for (let j = 0; j < cols; j += 1) {
      const o = observedMatrix[i]![j]!;
      const e = expected[i]![j]!;
      const c = (o - e) * (o - e) / e;
      chi2 += c;
      row.push(c);
      cells.push({ row: i, col: j, observed: o, expected: e, contribution: c });
      if (e < minExpected) minExpected = e;
      if (e < 5) expectedBelowFive += 1;
    }
    contributions.push(row);
  }
  const df = mode === "goodness" ? cols - 1 : (rows - 1) * (cols - 1);
  if (df < 1) throw new Error("input");
  const pValue = chiSquarePValue(chi2, df);
  const critical = chiSquareCritical(alpha, df);
  let cramersV: number | null = null;
  if (mode === "independence") {
    cramersV = Math.sqrt(chi2 / (total * Math.min(rows - 1, cols - 1)));
  }
  let yatesChi2: number | null = null;
  let yatesP: number | null = null;
  if (rows === 2 && cols === 2) {
    let y = 0;
    for (let i = 0; i < 2; i += 1) {
      for (let j = 0; j < 2; j += 1) {
        const diff = Math.max(0, Math.abs(observedMatrix[i]![j]! - expected[i]![j]!) - 0.5);
        y += (diff * diff) / expected[i]![j]!;
      }
    }
    yatesChi2 = y;
    yatesP = chiSquarePValue(y, 1);
  }
  return {
    mode,
    alpha,
    chi2,
    df,
    pValue,
    critical,
    reject: pValue < alpha,
    total,
    rows,
    cols,
    expected,
    contributions,
    cells,
    rowTotals,
    colTotals,
    minExpected,
    expectedBelowFive,
    smallExpected: expectedBelowFive > 0,
    cramersV,
    yatesChi2,
    yatesP,
  };
}

/** 执行拟合优度或独立性卡方检验。 */
export function solveChi2(input: Chi2Input): Chi2Result {
  if (!(CHI2_MODES as readonly string[]).includes(input.mode)) throw new Error("input");
  validateAlpha(input.alpha);
  if (input.mode === "goodness") {
    const observed = input.observed;
    if (!Array.isArray(observed) || observed.length < 2 || observed.length > 30) throw new Error("input");
    if (observed.some((v) => !Number.isFinite(v) || v < 0)) throw new Error("input");
    const total = observed.reduce((a, b) => a + b, 0);
    if (!(total > 0)) throw new Error("input");
    const weights = input.expectedWeights && input.expectedWeights.length > 0 ? input.expectedWeights : observed.map(() => 1);
    if (weights.length !== observed.length) throw new Error("input");
    if (weights.some((v) => !Number.isFinite(v) || v <= 0)) throw new Error("input");
    const weightSum = weights.reduce((a, b) => a + b, 0);
    const expected = [weights.map((w) => (total * w) / weightSum)];
    return finish("goodness", input.alpha, [observed.slice()], expected, [total], observed.slice(), total);
  }
  const table = input.table;
  if (!Array.isArray(table) || table.length < 2 || table.length > 6) throw new Error("input");
  const cols = table[0]?.length ?? 0;
  if (cols < 2 || cols > 6) throw new Error("input");
  for (const row of table) {
    if (!Array.isArray(row) || row.length !== cols) throw new Error("input");
    if (row.some((v) => !Number.isFinite(v) || v < 0)) throw new Error("input");
  }
  const rowTotals = table.map((row) => row.reduce((a, b) => a + b, 0));
  const colTotals = Array.from({ length: cols }, (_, j) => table.reduce((a, row) => a + row[j]!, 0));
  const total = rowTotals.reduce((a, b) => a + b, 0);
  if (!(total > 0) || rowTotals.some((v) => v <= 0) || colTotals.some((v) => v <= 0)) throw new Error("input");
  const expected = table.map((_, i) => colTotals.map((c) => (rowTotals[i]! * c) / total));
  return finish("independence", input.alpha, table, expected, rowTotals, colTotals, total);
}
