/**
 * 双因素方差分析实验室：平衡（或单重复）两因素实验。
 * 计算 A 主效应、B 主效应、交互作用 AB 的平方和、自由度、均方、F 值、p 值
 * 与偏 η²，输出单元格均值、水平均值、交互作用序列与检验结论。
 */
import { fTailP } from "./inference";

export interface TwoWayInput {
  /** grid[a][b][k]：A 水平 a、B 水平 b 的第 k 次重复观测 */
  grid: number[][][];
  /** 显著性水平 */
  alpha: number;
}

export interface TwoWaySource {
  key: "A" | "B" | "AB" | "error";
  ss: number;
  df: number;
  ms: number;
  f: number | null;
  p: number | null;
  eta2: number | null;
}

export interface TwoWayResult {
  input: TwoWayInput;
  a: number;
  b: number;
  r: number;
  hasReplication: boolean;
  totalN: number;
  grandMean: number;
  cellMeans: number[][];
  aMeans: number[];
  bMeans: number[];
  ssA: number;
  ssB: number;
  ssAB: number;
  ssE: number;
  ssT: number;
  sources: TwoWaySource[];
  rejectA: boolean;
  rejectB: boolean;
  rejectAB: boolean | null;
  /** 交互作用图数据（每条线对应一个 B 水平） */
  interaction: { bLevel: number; values: { aLevel: number; mean: number }[] }[];
}

export function solveTwoWay(input: TwoWayInput): TwoWayResult {
  const { grid, alpha } = input;
  if (!Number.isFinite(alpha) || alpha < 0.001 || alpha > 0.2) throw new Error("input");
  if (!Array.isArray(grid) || grid.length < 2 || grid.length > 4) throw new Error("input");
  const a = grid.length;
  const b = grid[0]!.length;
  if (b < 2 || b > 4) throw new Error("input");
  const r = grid[0]![0]!.length;
  if (!Number.isInteger(r) || r < 1 || r > 6) throw new Error("input");
  let totalN = 0;
  for (const row of grid) {
    if (!Array.isArray(row) || row.length !== b) throw new Error("input");
    for (const cell of row) {
      if (!Array.isArray(cell) || cell.length !== r) throw new Error("input");
      for (const v of cell) {
        if (!Number.isFinite(v)) throw new Error("input");
        if (Math.abs(v) > 1e9) throw new Error("toolarge");
      }
      totalN += cell.length;
    }
  }
  if (totalN > 400) throw new Error("toolarge");

  const cellMeans: number[][] = [];
  const cellCounts: number[][] = [];
  let sumAll = 0;
  for (let i = 0; i < a; i += 1) {
    cellMeans.push([]);
    cellCounts.push([]);
    for (let j = 0; j < b; j += 1) {
      const cell = grid[i]![j]!;
      const mean = cell.reduce((s, v) => s + v, 0) / cell.length;
      cellMeans[i]!.push(mean);
      cellCounts[i]!.push(cell.length);
      sumAll += mean * cell.length;
    }
  }
  const grand = sumAll / totalN;
  // 每格重复数可能不等（仍按常规公式以平衡为主，校验重复数一致）
  for (let i = 0; i < a; i += 1) {
    for (let j = 0; j < b; j += 1) {
      if (cellCounts[i]![j] !== r) throw new Error("input");
    }
  }
  const aMeans = cellMeans.map((row) => row.reduce((s, v) => s + v, 0) / b);
  const bMeans: number[] = [];
  for (let j = 0; j < b; j += 1) {
    let sum = 0;
    for (let i = 0; i < a; i += 1) sum += cellMeans[i]![j]!;
    bMeans.push(sum / a);
  }

  let ssT = 0;
  for (let i = 0; i < a; i += 1) {
    for (let j = 0; j < b; j += 1) {
      for (const v of grid[i]![j]!) ssT += (v - grand) ** 2;
    }
  }
  const ssA = b * r * aMeans.reduce((s, m) => s + (m - grand) ** 2, 0);
  const ssB = a * r * bMeans.reduce((s, m) => s + (m - grand) ** 2, 0);
  let ssCells = 0;
  for (let i = 0; i < a; i += 1) {
    for (let j = 0; j < b; j += 1) ssCells += r * (cellMeans[i]![j]! - grand) ** 2;
  }
  const ssAB = Math.max(0, ssCells - ssA - ssB);
  let ssE = 0;
  for (let i = 0; i < a; i += 1) {
    for (let j = 0; j < b; j += 1) {
      const mean = cellMeans[i]![j]!;
      for (const v of grid[i]![j]!) ssE += (v - mean) ** 2;
    }
  }

  const hasReplication = r > 1;
  const dfA = a - 1;
  const dfB = b - 1;
  const dfAB = (a - 1) * (b - 1);
  const dfE = hasReplication ? a * b * (r - 1) : dfAB;
  const errorSS = hasReplication ? ssE : ssAB;
  const msA = ssA / dfA;
  const msB = ssB / dfB;
  const msE = errorSS / dfE;
  const msAB = ssAB / dfAB;

  const makeSource = (
    key: TwoWaySource["key"],
    ss: number,
    df: number,
    ms: number,
    f: number | null,
    p: number | null,
    eta2: number | null,
  ): TwoWaySource => ({ key, ss, df, ms, f, p, eta2 });

  const sources: TwoWaySource[] = [];
  let fA: number | null = null;
  let pA: number | null = null;
  let fB: number | null = null;
  let pB: number | null = null;
  let fAB: number | null = null;
  let pAB: number | null = null;
  if (msE > 1e-12) {
    fA = msA / msE;
    pA = fTailP(fA, dfA, dfE);
    fB = msB / msE;
    pB = fTailP(fB, dfB, dfE);
    if (hasReplication) {
      fAB = msAB / msE;
      pAB = fTailP(fAB, dfAB, dfE);
    }
  }
  const eta = (ss: number): number | null => (ss + errorSS > 0 ? ss / (ss + errorSS) : null);
  sources.push(makeSource("A", ssA, dfA, msA, fA, pA, eta(ssA)));
  sources.push(makeSource("B", ssB, dfB, msB, fB, pB, eta(ssB)));
  if (hasReplication) {
    sources.push(makeSource("AB", ssAB, dfAB, msAB, fAB, pAB, eta(ssAB)));
    sources.push(makeSource("error", ssE, dfE, msE, null, null, null));
  } else {
    sources.push(makeSource("error", errorSS, dfE, msE, null, null, null));
  }

  const interaction = bMeans.map((_, j) => ({
    bLevel: j,
    values: aMeans.map((_, i) => ({ aLevel: i, mean: cellMeans[i]![j]! })),
  }));

  return {
    input,
    a,
    b,
    r,
    hasReplication,
    totalN,
    grandMean: grand,
    cellMeans,
    aMeans,
    bMeans,
    ssA,
    ssB,
    ssAB,
    ssE,
    ssT,
    sources,
    rejectA: pA !== null && pA < alpha,
    rejectB: pB !== null && pB < alpha,
    rejectAB: pAB !== null ? pAB < alpha : null,
    interaction,
  };
}
