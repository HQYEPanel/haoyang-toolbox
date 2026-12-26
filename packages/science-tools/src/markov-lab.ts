/**
 * 马尔可夫链实验室：状态分布演化、平稳分布、不可约性与周期性判定。
 */

export interface MarkovInput {
  /** 转移矩阵 P[i][j] = P(X_{t+1}=j | X_t=i) */
  matrix: number[][];
  /** 初始分布 */
  initial: number[];
  steps: number;
}

export interface MarkovPoint {
  step: number;
  distribution: number[];
}

export interface MarkovResult {
  states: number;
  steps: number;
  history: MarkovPoint[];
  final: number[];
  /** 唯一平稳分布（不唯一时为 null） */
  stationary: number[] | null;
  /** 平稳分布是否唯一 */
  uniqueStationary: boolean;
  irreducible: boolean;
  periodic: boolean;
  /** 既约链的周期（可约时为 null） */
  period: number | null;
  /** 首次满足总变差距离 < 1e-4 的步数（未收敛为 null） */
  convergedAt: number | null;
  /** 平均返回时间 1/π_i（仅既约且平稳唯一时） */
  returnTimes: number[] | null;
}

function cloneDistribution(d: number[]): number[] {
  return d.slice();
}

/** 单步状态转移：p' = p P。 */
export function applyTransition(matrix: number[][], distribution: number[]): number[] {
  const n = matrix.length;
  const out = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i += 1) {
    const pi = distribution[i]!;
    if (pi === 0) continue;
    const row = matrix[i]!;
    for (let j = 0; j < n; j += 1) {
      out[j] = out[j]! + pi * row[j]!;
    }
  }
  return out;
}

/** 高斯–约旦消元求解超定/方阵线性方程组（vars 个未知量）；无解或欠定时返回 null。 */
function solveLinear(rows: number[][], rhs: number[], vars: number): number[] | null {
  const m = rows.map((row, i) => [...row, rhs[i]!]);
  let r = 0;
  for (let col = 0; col < vars && r < m.length; col += 1) {
    let pivot = r;
    for (let i = r + 1; i < m.length; i += 1) {
      if (Math.abs(m[i]![col]!) > Math.abs(m[pivot]![col]!)) pivot = i;
    }
    if (Math.abs(m[pivot]![col]!) < 1e-10) continue;
    const tmp = m[r]!;
    m[r] = m[pivot]!;
    m[pivot] = tmp;
    const pivotRow = m[r]!;
    const pv = pivotRow[col]!;
    for (let k = col; k <= vars; k += 1) pivotRow[k] = pivotRow[k]! / pv;
    for (let i = 0; i < m.length; i += 1) {
      if (i === r) continue;
      const row = m[i]!;
      const factor = row[col]!;
      if (Math.abs(factor) < 1e-15) continue;
      for (let k = col; k <= vars; k += 1) row[k] = row[k]! - factor * pivotRow[k]!;
    }
    r += 1;
  }
  if (r < vars) return null;
  for (let i = r; i < m.length; i += 1) {
    if (Math.abs(m[i]![vars]!) > 1e-7) return null;
  }
  const x = new Array<number>(vars).fill(0);
  for (let i = 0; i < vars; i += 1) x[i] = m[i]![vars]!;
  return x;
}

function nullity(matrix: number[][]): number {
  // 对 P^T - I 做消元求秩（原地副本）
  const n = matrix.length;
  const a = matrix.map((row, i) => row.map((v, j) => (i === j ? v - 1 : v)));
  const m = a.map((row) => [...row]);
  let rank = 0;
  for (let col = 0; col < n && rank < n; col += 1) {
    let pivot = rank;
    for (let i = rank + 1; i < n; i += 1) {
      if (Math.abs(m[i]![col]!) > Math.abs(m[pivot]![col]!)) pivot = i;
    }
    if (Math.abs(m[pivot]![col]!) < 1e-9) continue;
    const tmp = m[rank]!;
    m[rank] = m[pivot]!;
    m[pivot] = tmp;
    const pr = m[rank]!;
    for (let i = rank + 1; i < n; i += 1) {
      const factor = m[i]![col]! / pr[col]!;
      if (Math.abs(factor) < 1e-15) continue;
      for (let k = col; k < n; k += 1) m[i]![k] = m[i]![k]! - factor * pr[k]!;
    }
    rank += 1;
  }
  return n - rank;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y > 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x;
}

function validateMatrix(matrix: number[][]): number {
  if (!Array.isArray(matrix) || matrix.length < 2 || matrix.length > 5) throw new Error("input");
  const n = matrix.length;
  for (const row of matrix) {
    if (!Array.isArray(row) || row.length !== n) throw new Error("input");
    let sum = 0;
    for (const v of row) {
      if (typeof v !== "number" || !Number.isFinite(v) || v < -1e-12) throw new Error("input");
      sum += v;
    }
    if (Math.abs(sum - 1) > 1e-6) throw new Error("input");
  }
  return n;
}

export function solveMarkov(input: MarkovInput): MarkovResult {
  const n = validateMatrix(input.matrix);
  const { initial, steps } = input;
  if (!Array.isArray(initial) || initial.length !== n) throw new Error("input");
  let total = 0;
  for (const v of initial) {
    if (typeof v !== "number" || !Number.isFinite(v) || v < -1e-12) throw new Error("input");
    total += v;
  }
  if (Math.abs(total - 1) > 1e-6) throw new Error("input");
  if (!Number.isInteger(steps) || steps < 1 || steps > 500) throw new Error("input");

  // 规范化数值误差（负的极小值置零）
  const matrix = input.matrix.map((row) => row.map((v) => (v < 0 ? 0 : v)));
  const start = initial.map((v) => (v < 0 ? 0 : v));

  const history: MarkovPoint[] = [{ step: 0, distribution: cloneDistribution(start) }];
  let dist = start.slice();
  for (let k = 1; k <= steps; k += 1) {
    dist = applyTransition(matrix, dist);
    history.push({ step: k, distribution: cloneDistribution(dist) });
  }

  // 平稳分布：P^T π = π 且 Σπ = 1
  const transposed = matrix[0]!.map((_, j) => matrix.map((row) => row[j]!));
  const nullDim = nullity(transposed);
  const uniqueStationary = nullDim === 1;

  let stationary: number[] | null = null;
  if (uniqueStationary) {
    const rows: number[][] = transposed.map((row, i) => row.map((v, j) => (i === j ? v - 1 : v)));
    rows.push(new Array<number>(n).fill(1));
    const rhs = [...new Array<number>(n).fill(0), 1];
    const solved = solveLinear(rows, rhs, n);
    if (solved) {
      const cleaned = solved.map((v) => (Math.abs(v) < 1e-10 ? 0 : v < 0 ? 0 : v));
      const s = cleaned.reduce((acc, v) => acc + v, 0);
      stationary = s > 0 ? cleaned.map((v) => v / s) : null;
    }
  }

  // 不可约性：传递闭包
  const reach = matrix.map((row) => row.map((v) => v > 1e-12));
  for (let k = 0; k < n; k += 1) {
    for (let i = 0; i < n; i += 1) {
      if (!reach[i]![k]) continue;
      for (let j = 0; j < n; j += 1) {
        if (reach[k]![j]) reach[i]![j] = true;
      }
    }
  }
  let irreducible = true;
  for (let i = 0; i < n && irreducible; i += 1) {
    for (let j = 0; j < n; j += 1) {
      if (!reach[i]![j]) {
        irreducible = false;
        break;
      }
    }
  }

  // 周期：既约链上边层级差的 gcd
  let period: number | null = null;
  let periodic = false;
  if (irreducible) {
    const level = new Array<number>(n).fill(-1);
    level[0] = 0;
    const queue = [0];
    let g = 0;
    for (let qi = 0; qi < queue.length; qi += 1) {
      const i = queue[qi]!;
      for (let j = 0; j < n; j += 1) {
        if (matrix[i]![j]! <= 1e-12) continue;
        if (level[j] === -1) {
          level[j] = level[i]! + 1;
          queue.push(j);
        } else {
          g = gcd(g, level[i]! + 1 - level[j]!);
        }
      }
    }
    period = g > 0 ? g : 1;
    periodic = period > 1;
  }

  // 收敛检测（总变差距离）
  let convergedAt: number | null = null;
  if (stationary && !periodic) {
    const target = stationary;
    for (const point of history) {
      let tv = 0;
      for (let j = 0; j < n; j += 1) tv += Math.abs(point.distribution[j]! - target[j]!);
      if (tv / 2 < 1e-4) {
        convergedAt = point.step;
        break;
      }
    }
  }

  return {
    states: n,
    steps,
    history,
    final: cloneDistribution(dist),
    stationary,
    uniqueStationary,
    irreducible,
    periodic,
    period,
    convergedAt,
    returnTimes: stationary && irreducible ? stationary.map((pi) => (pi > 0 ? 1 / pi : Infinity)) : null,
  };
}
