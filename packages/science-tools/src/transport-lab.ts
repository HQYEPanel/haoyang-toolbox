/**
 * 运输问题实验室：产销不平衡时自动增设虚拟产地/销地（运价 0），
 * 用 Vogel 近似法给出初始基可行解，若基变量不足 m+n−1 则补零基变量，
 * 再用位势法（MODI）与闭回路调整迭代至最优，输出调运方案、总运费、位势与检验数。
 */

export interface TransportInput {
  /** 各产地供应量 */
  supply: number[];
  /** 各销地需求量 */
  demand: number[];
  /** 单位运价矩阵（行=产地，列=销地） */
  cost: number[][];
}

export interface TransportAllocation {
  from: number;
  to: number;
  amount: number;
  unitCost: number;
  dummy: boolean;
}

export interface TransportResult {
  input: TransportInput;
  origRows: number;
  origCols: number;
  balanced: boolean;
  dummyRow: boolean;
  dummyCol: boolean;
  totalSupply: number;
  totalDemand: number;
  supplyAug: number[];
  demandAug: number[];
  costAug: number[][];
  /** 增广后的调运量矩阵 */
  matrix: number[][];
  /** 基变量标记（增广后） */
  basic: boolean[][];
  allocations: TransportAllocation[];
  totalCost: number;
  vogelCost: number;
  iterations: number;
  basicCount: number;
  dualU: number[];
  dualV: number[];
  reducedCost: number[][];
  optimal: boolean;
  rowTotals: number[];
  colTotals: number[];
}

function validateTransport(input: TransportInput): void {
  const { supply, demand, cost } = input;
  if (!Array.isArray(supply) || !Array.isArray(demand) || !Array.isArray(cost)) throw new Error("input");
  const m = supply.length;
  const n = demand.length;
  if (m < 2 || m > 6 || n < 2 || n > 6) throw new Error("input");
  if (cost.length !== m) throw new Error("input");
  for (const s of supply) if (!Number.isFinite(s) || s <= 0 || s > 1e9) throw new Error("input");
  for (const d of demand) if (!Number.isFinite(d) || d <= 0 || d > 1e9) throw new Error("input");
  for (const row of cost) {
    if (!Array.isArray(row) || row.length !== n) throw new Error("input");
    for (const c of row) if (!Number.isFinite(c) || c < 0 || c > 1e9) throw new Error("input");
  }
}

function computePotentials(
  m: number,
  n: number,
  basic: boolean[][],
  cost: number[][],
): { u: number[]; v: number[] } {
  const u = new Array<number>(m).fill(Number.NaN);
  const v = new Array<number>(n).fill(Number.NaN);
  u[0] = 0;
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < m; i += 1) {
      for (let j = 0; j < n; j += 1) {
        if (!basic[i]![j]) continue;
        const ui = u[i]!;
        const vj = v[j]!;
        if (!Number.isNaN(ui) && Number.isNaN(vj)) {
          v[j] = cost[i]![j]! - ui;
          changed = true;
        } else if (!Number.isNaN(vj) && Number.isNaN(ui)) {
          u[i] = cost[i]![j]! - vj;
          changed = true;
        }
      }
    }
  }
  for (let i = 0; i < m; i += 1) if (Number.isNaN(u[i]!)) u[i] = 0;
  for (let j = 0; j < n; j += 1) if (Number.isNaN(v[j]!)) v[j] = 0;
  return { u, v };
}

/** 求解运输问题最小总运费与最优调运方案。 */
export function solveTransport(input: TransportInput): TransportResult {
  validateTransport(input);
  const origM = input.supply.length;
  const origN = input.demand.length;
  const totalSupply = input.supply.reduce((a, b) => a + b, 0);
  const totalDemand = input.demand.reduce((a, b) => a + b, 0);
  const supplyAug = [...input.supply];
  const demandAug = [...input.demand];
  const costAug = input.cost.map((row) => [...row]);
  let dummyRow = false;
  let dummyCol = false;
  if (totalSupply > totalDemand + 1e-9) {
    demandAug.push(totalSupply - totalDemand);
    for (const row of costAug) row.push(0);
    dummyCol = true;
  } else if (totalDemand > totalSupply + 1e-9) {
    supplyAug.push(totalDemand - totalSupply);
    costAug.push(new Array<number>(costAug[0]!.length).fill(0));
    dummyRow = true;
  }
  const m = supplyAug.length;
  const n = demandAug.length;
  const EPS = 1e-9;

  // ---- Vogel 初始解 ----
  const s = [...supplyAug];
  const d = [...demandAug];
  const allocations = Array.from({ length: m }, () => new Array<number>(n).fill(0));
  const basic = Array.from({ length: m }, () => new Array<boolean>(n).fill(false));
  const rowActive = new Array<boolean>(m).fill(true);
  const colActive = new Array<boolean>(n).fill(true);
  const penalty = (vals: number[]): number => {
    if (vals.length < 2) return 0;
    let lo = Infinity;
    let second = Infinity;
    for (const val of vals) {
      if (val < lo) {
        second = lo;
        lo = val;
      } else if (val < second) {
        second = val;
      }
    }
    return second - lo;
  };

  for (let guard = 0; guard < m * n + 5; guard += 1) {
    const rows: number[] = [];
    const cols: number[] = [];
    for (let i = 0; i < m; i += 1) if (rowActive[i]) rows.push(i);
    for (let j = 0; j < n; j += 1) if (colActive[j]) cols.push(j);
    if (rows.length === 0 || cols.length === 0) break;
    let bestType: "row" | "col" = "row";
    let bestIdx = rows[0]!;
    let bestPen = -1;
    for (const i of rows) {
      const p = penalty(cols.map((j) => costAug[i]![j]!));
      if (p > bestPen) {
        bestPen = p;
        bestType = "row";
        bestIdx = i;
      }
    }
    for (const j of cols) {
      const p = penalty(rows.map((i) => costAug[i]![j]!));
      if (p > bestPen) {
        bestPen = p;
        bestType = "col";
        bestIdx = j;
      }
    }
    let bi = bestIdx;
    let bj = cols[0]!;
    if (bestType === "row") {
      let bestCost = Infinity;
      for (const j of cols) {
        const c = costAug[bestIdx]![j]!;
        if (c < bestCost) {
          bestCost = c;
          bj = j;
        }
      }
    } else {
      bi = rows[0]!;
      let bestCost = Infinity;
      for (const i of rows) {
        const c = costAug[i]![bestIdx]!;
        if (c < bestCost) {
          bestCost = c;
          bi = i;
        }
      }
    }
    const amount = Math.min(s[bi]!, d[bj]!);
    allocations[bi]![bj] = allocations[bi]![bj]! + amount;
    basic[bi]![bj] = true;
    s[bi] = s[bi]! - amount;
    d[bj] = d[bj]! - amount;
    if (s[bi]! <= EPS) {
      s[bi] = 0;
      rowActive[bi] = false;
    }
    if (d[bj]! <= EPS) {
      d[bj] = 0;
      colActive[bj] = false;
    }
  }
  const vogelCost = allocations.reduce(
    (sum, row, i) => sum + row.reduce((acc, val, j) => acc + val * costAug[i]![j]!, 0),
    0,
  );

  // ---- 补足基变量至 m+n−1（保持无环） ----
  const parent = Array.from({ length: m + n }, (_, i) => i);
  const find = (x: number): number => {
    let cur = x;
    while (parent[cur] !== cur) {
      parent[cur] = parent[parent[cur]!]!;
      cur = parent[cur]!;
    }
    return cur;
  };
  const unite = (a: number, b: number): void => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[ra] = rb;
  };
  let basicCount = 0;
  for (let i = 0; i < m; i += 1) {
    for (let j = 0; j < n; j += 1) {
      if (basic[i]![j]) {
        if (find(i) !== find(m + j)) {
          unite(i, m + j);
          basicCount += 1;
        } else {
          basic[i]![j] = false;
        }
      }
    }
  }
  for (let i = 0; i < m && basicCount < m + n - 1; i += 1) {
    for (let j = 0; j < n && basicCount < m + n - 1; j += 1) {
      if (basic[i]![j]) continue;
      if (find(i) !== find(m + j)) {
        basic[i]![j] = true;
        unite(i, m + j);
        basicCount += 1;
      }
    }
  }

  // ---- MODI 迭代 ----
  let iterations = 0;
  let optimal = false;
  for (let iter = 0; iter < 500; iter += 1) {
    const { u, v } = computePotentials(m, n, basic, costAug);
    let enterI = -1;
    let enterJ = -1;
    let mostNeg = -1e-7;
    for (let i = 0; i < m; i += 1) {
      for (let j = 0; j < n; j += 1) {
        const rc = costAug[i]![j]! - u[i]! - v[j]!;
        if (rc < mostNeg) {
          mostNeg = rc;
          enterI = i;
          enterJ = j;
        }
      }
    }
    if (enterI < 0) {
      optimal = true;
      break;
    }
    const startNode = m + enterJ;
    const target = enterI;
    const prevNode = new Array<number>(m + n).fill(-1);
    const prevEdge: ([number, number] | null)[] = new Array<([number, number] | null)>(m + n).fill(null);
    const queue: number[] = [startNode];
    prevNode[startNode] = startNode;
    while (queue.length > 0 && prevNode[target] === -1) {
      const node = queue.shift()!;
      if (node >= m) {
        const j = node - m;
        for (let i = 0; i < m; i += 1) {
          if (basic[i]![j] && prevNode[i] === -1) {
            prevNode[i] = node;
            prevEdge[i] = [i, j];
            queue.push(i);
          }
        }
      } else {
        for (let j = 0; j < n; j += 1) {
          if (basic[node]![j] && prevNode[m + j] === -1) {
            prevNode[m + j] = node;
            prevEdge[m + j] = [node, j];
            queue.push(m + j);
          }
        }
      }
    }
    if (prevNode[target] === -1) break;
    const pathEdges: [number, number][] = [];
    let cur = target;
    while (cur !== startNode) {
      pathEdges.push(prevEdge[cur]!);
      cur = prevNode[cur]!;
    }
    pathEdges.reverse();
    let theta = Infinity;
    for (let k = 0; k < pathEdges.length; k += 1) {
      if (k % 2 === 0) {
        const [i, j] = pathEdges[k]!;
        theta = Math.min(theta, allocations[i]![j]!);
      }
    }
    if (!Number.isFinite(theta)) break;
    allocations[enterI]![enterJ] = allocations[enterI]![enterJ]! + theta;
    basic[enterI]![enterJ] = true;
    let removed = false;
    for (let k = 0; k < pathEdges.length; k += 1) {
      const [i, j] = pathEdges[k]!;
      const sign = k % 2 === 0 ? -1 : 1;
      allocations[i]![j] = allocations[i]![j]! + sign * theta;
      if (sign < 0 && !removed && allocations[i]![j]! <= 1e-7) {
        allocations[i]![j] = 0;
        basic[i]![j] = false;
        removed = true;
      }
    }
    if (!removed) {
      for (let k = 0; k < pathEdges.length; k += 2) {
        const [i, j] = pathEdges[k]!;
        basic[i]![j] = false;
        break;
      }
    }
    iterations += 1;
  }

  const { u, v } = computePotentials(m, n, basic, costAug);
  const reducedCost = costAug.map((row, i) => row.map((c, j) => c - u[i]! - v[j]!));
  const totalCost = allocations.reduce(
    (sum, row, i) => sum + row.reduce((acc, val, j) => acc + val * costAug[i]![j]!, 0),
    0,
  );
  const list: TransportAllocation[] = [];
  for (let i = 0; i < m; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const amount = allocations[i]![j]!;
      if (amount > 1e-7) {
        list.push({
          from: i,
          to: j,
          amount,
          unitCost: costAug[i]![j]!,
          dummy: i >= origM || j >= origN,
        });
      }
    }
  }
  const rowTotals = allocations.map((row) => row.reduce((a, b) => a + b, 0));
  const colTotals = Array.from({ length: n }, (_, j) =>
    allocations.reduce((sum, row) => sum + row[j]!, 0),
  );
  let finalBasic = 0;
  for (let i = 0; i < m; i += 1) for (let j = 0; j < n; j += 1) if (basic[i]![j]) finalBasic += 1;

  return {
    input,
    origRows: origM,
    origCols: origN,
    balanced: !dummyRow && !dummyCol,
    dummyRow,
    dummyCol,
    totalSupply,
    totalDemand,
    supplyAug,
    demandAug,
    costAug,
    matrix: allocations,
    basic,
    allocations: list,
    totalCost,
    vogelCost,
    iterations,
    basicCount: finalBasic,
    dualU: u,
    dualV: v,
    reducedCost,
    optimal,
    rowTotals,
    colTotals,
  };
}
