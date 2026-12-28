/**
 * 指派问题（匈牙利算法）实验室：n×n 成本/收益矩阵的最小化/最大化最优指派。
 */

export type AssignmentSense = "min" | "max";

export const ASSIGNMENT_SIZE_MIN = 3;
export const ASSIGNMENT_SIZE_MAX = 6;
export const ASSIGNMENT_SENSES: AssignmentSense[] = ["min", "max"];

export interface AssignmentInput {
  /** n×n 成本或收益矩阵（3–6 阶） */
  costs: number[][];
  /** min = 最小总成本；max = 最大总收益 */
  sense: AssignmentSense;
}

export interface AssignmentResult {
  size: number;
  sense: AssignmentSense;
  /** assignment[row] = 指派给第 row 行的列号 */
  assignment: number[];
  /** 实际目标值：min 为最小总成本，max 为最大总收益 */
  totalCost: number;
  /** 被选中元素数值 */
  selected: number[];
  /** 对偶变量（最小化问题的最优行/列势；最大化时为取相反数后矩阵的对偶势） */
  rowPotentials: number[];
  colPotentials: number[];
}

function validateInput(input: AssignmentInput): void {
  if (!Array.isArray(input.costs)) throw new Error("input");
  if (input.sense !== "min" && input.sense !== "max") throw new Error("input");
  const n = input.costs.length;
  if (!Number.isInteger(n) || n < ASSIGNMENT_SIZE_MIN || n > ASSIGNMENT_SIZE_MAX) {
    throw new Error("input");
  }
  for (const row of input.costs) {
    if (!Array.isArray(row) || row.length !== n) throw new Error("input");
    for (const v of row) {
      if (!Number.isFinite(v)) throw new Error("input");
      if (v < -1e6 || v > 1e6) throw new Error("input");
    }
  }
}

/**
 * 匈牙利算法（ potentials 版本，O(n³)）。
 * 输入最小化成本矩阵，返回每行对应的列号。
 */
function hungarian(matrix: number[][]): { assignment: number[]; u: number[]; v: number[] } {
  const n = matrix.length;
  const u = new Array<number>(n + 1).fill(0);
  const v = new Array<number>(n + 1).fill(0);
  const p = new Array<number>(n + 1).fill(0);
  const way = new Array<number>(n + 1).fill(0);
  for (let i = 1; i <= n; i += 1) {
    p[0] = i;
    let j0 = 0;
    const minv = new Array<number>(n + 1).fill(Infinity);
    const used = new Array<boolean>(n + 1).fill(false);
    do {
      used[j0] = true;
      const i0 = p[j0]!;
      const row = matrix[i0 - 1]!;
      let delta = Infinity;
      let j1 = 0;
      for (let j = 1; j <= n; j += 1) {
        if (used[j]) continue;
        const cur = row[j - 1]! - u[i0]! - v[j]!;
        if (cur < minv[j]!) {
          minv[j] = cur;
          way[j] = j0;
        }
        if (minv[j]! < delta) {
          delta = minv[j]!;
          j1 = j;
        }
      }
      for (let j = 0; j <= n; j += 1) {
        if (used[j]) {
          u[p[j]!] = u[p[j]!]! + delta;
          v[j] = v[j]! - delta;
        } else {
          minv[j] = minv[j]! - delta;
        }
      }
      j0 = j1;
    } while (p[j0] !== 0);
    do {
      const j1 = way[j0]!;
      p[j0] = p[j1]!;
      j0 = j1;
    } while (j0 !== 0);
  }
  const assignment = new Array<number>(n).fill(0);
  for (let j = 1; j <= n; j += 1) {
    if (p[j]! > 0) assignment[p[j]! - 1] = j - 1;
  }
  return { assignment, u: u.slice(1), v: v.slice(1) };
}

/** 求解最小成本或最大收益指派。 */
export function solveAssignment(input: AssignmentInput): AssignmentResult {
  validateInput(input);
  const n = input.costs.length;
  const work =
    input.sense === "max"
      ? input.costs.map((row) => row.map((v) => -v))
      : input.costs.map((row) => row.slice());
  const { assignment, u, v } = hungarian(work);
  const selected = assignment.map((col, row) => input.costs[row]![col]!);
  const totalCost = selected.reduce((sum, value) => sum + value, 0);
  return {
    size: n,
    sense: input.sense,
    assignment,
    totalCost,
    selected,
    rowPotentials: u,
    colPotentials: v,
  };
}
