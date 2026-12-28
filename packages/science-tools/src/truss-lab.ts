/**
 * 平面桁架有限元实验室（纯函数，直接刚度法）：
 * - 节点坐标单位 m，杆件截面 A 单位 cm²，弹性模量 E 单位 GPa，荷载与杆件轴力单位 kN；
 * - 单元刚度矩阵 k = (EA/L)·[c², cs; cs, s²] 对称展开到 4×4 全局自由度；
 * - EA = E(GPa)·1e6 kN/m² × A(cm²)·1e-4 m² = 100·E·A kN；
 * - 支座：pin（固定铰，约束 ux、uy）、rollerY（可水平滚动，约束 uy）、rollerX（可竖向滚动，约束 ux）；
 * - 高斯消元（列主元）求解自由自由度位移，再回代求杆件轴力（拉为正）、应力与支座反力；
 * - 刚度矩阵奇异时抛出 "singular"（机构或约束不足），参数非法抛出 "input"。
 */

export type SupportType = "pin" | "rollerY" | "rollerX";

export interface TrussNode {
  id: string;
  x: number;
  y: number;
}

export interface TrussMember {
  a: string;
  b: string;
}

export interface TrussSupport {
  node: string;
  type: SupportType;
}

export interface TrussLoad {
  node: string;
  /** 水平荷载（kN，向右为正） */
  fx: number;
  /** 竖向荷载（kN，向上为正） */
  fy: number;
}

export interface TrussInput {
  nodes: TrussNode[];
  members: TrussMember[];
  supports: TrussSupport[];
  loads: TrussLoad[];
  /** 弹性模量 E（GPa） */
  e: number;
  /** 截面面积 A（cm²） */
  area: number;
  /** 荷载缩放系数，缺省 1 */
  loadFactor?: number;
}

export interface TrussNodeResult {
  id: string;
  ux: number;
  uy: number;
  uxMm: number;
  uyMm: number;
}

export interface TrussMemberResult {
  a: string;
  b: string;
  length: number;
  /** 轴力（kN），拉为正、压为负 */
  force: number;
  /** 轴向应力（MPa），拉为正 */
  stress: number;
  /** 轴向伸长量（mm） */
  elongationMm: number;
  state: "tension" | "compression" | "zero";
}

export interface TrussReaction {
  node: string;
  fx: number;
  fy: number;
}

export interface TrussResult {
  displacements: TrussNodeResult[];
  memberResults: TrussMemberResult[];
  reactions: TrussReaction[];
  maxDisplacementMm: number;
  /** 最大拉力（kN，非负） */
  maxTension: number;
  /** 最大压力绝对值（kN，非负） */
  maxCompression: number;
  maxAbsStressMpa: number;
}

export interface TrussPreset {
  nodes: TrussNode[];
  members: TrussMember[];
  supports: TrussSupport[];
  loads: TrussLoad[];
}

export const TRUSS_PRESET_KEYS = ["simple", "warren", "cantilever"] as const;
export type TrussPresetKey = (typeof TRUSS_PRESET_KEYS)[number];

export const DEFAULT_TRUSS = { preset: "warren" as TrussPresetKey, e: 200, area: 20, loadFactor: 1 };

export const TRUSS_PRESETS: Record<TrussPresetKey, TrussPreset> = {
  simple: {
    nodes: [
      { id: "A", x: 0, y: 0 },
      { id: "B", x: 4, y: 0 },
      { id: "C", x: 2, y: 3 },
    ],
    members: [
      { a: "A", b: "B" },
      { a: "A", b: "C" },
      { a: "B", b: "C" },
    ],
    supports: [
      { node: "A", type: "pin" },
      { node: "B", type: "rollerY" },
    ],
    loads: [{ node: "C", fx: 0, fy: -10 }],
  },
  warren: {
    nodes: [
      { id: "B0", x: 0, y: 0 },
      { id: "B1", x: 2, y: 0 },
      { id: "B2", x: 4, y: 0 },
      { id: "B3", x: 6, y: 0 },
      { id: "B4", x: 8, y: 0 },
      { id: "T1", x: 1, y: 3 },
      { id: "T2", x: 3, y: 3 },
      { id: "T3", x: 5, y: 3 },
      { id: "T4", x: 7, y: 3 },
    ],
    members: [
      { a: "B0", b: "B1" },
      { a: "B1", b: "B2" },
      { a: "B2", b: "B3" },
      { a: "B3", b: "B4" },
      { a: "T1", b: "T2" },
      { a: "T2", b: "T3" },
      { a: "T3", b: "T4" },
      { a: "B0", b: "T1" },
      { a: "T1", b: "B1" },
      { a: "B1", b: "T2" },
      { a: "T2", b: "B2" },
      { a: "B2", b: "T3" },
      { a: "T3", b: "B3" },
      { a: "B3", b: "T4" },
      { a: "T4", b: "B4" },
    ],
    supports: [
      { node: "B0", type: "pin" },
      { node: "B4", type: "rollerY" },
    ],
    loads: [
      { node: "B1", fx: 0, fy: -10 },
      { node: "B2", fx: 0, fy: -10 },
      { node: "B3", fx: 0, fy: -10 },
    ],
  },
  cantilever: {
    nodes: [
      { id: "A", x: 0, y: 0 },
      { id: "B", x: 0, y: 2 },
      { id: "C", x: 2, y: 0 },
      { id: "D", x: 2, y: 2 },
      { id: "E", x: 4, y: 1 },
    ],
    members: [
      { a: "A", b: "C" },
      { a: "B", b: "D" },
      { a: "C", b: "D" },
      { a: "B", b: "C" },
      { a: "C", b: "E" },
      { a: "D", b: "E" },
    ],
    supports: [
      { node: "A", type: "pin" },
      { node: "B", type: "pin" },
    ],
    loads: [{ node: "E", fx: 0, fy: -10 }],
  },
};

function solveGaussian(matrix: number[][], rhs: number[]): number[] | null {
  const n = rhs.length;
  if (n === 0) return [];
  let maxDiag = 0;
  for (let i = 0; i < n; i += 1) maxDiag = Math.max(maxDiag, Math.abs(matrix[i]![i]!));
  // 相对容差：避免极小刚度模型（EA 很小时）被绝对下限误判为奇异
  const tol = maxDiag > 0 ? maxDiag * 1e-11 : 0;
  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    for (let row = col + 1; row < n; row += 1) {
      if (Math.abs(matrix[row]![col]!) > Math.abs(matrix[pivot]![col]!)) pivot = row;
    }
    if (Math.abs(matrix[pivot]![col]!) < tol) return null;
    if (pivot !== col) {
      const tmp = matrix[col]!;
      matrix[col] = matrix[pivot]!;
      matrix[pivot] = tmp;
      const t = rhs[col]!;
      rhs[col] = rhs[pivot]!;
      rhs[pivot] = t;
    }
    const diag = matrix[col]![col]!;
    for (let row = col + 1; row < n; row += 1) {
      const factor = matrix[row]![col]! / diag;
      if (factor === 0) continue;
      const rowArr = matrix[row]!;
      const colArr = matrix[col]!;
      for (let k = col; k < n; k += 1) {
        rowArr[k] = rowArr[k]! - factor * colArr[k]!;
      }
      rhs[row] = rhs[row]! - factor * rhs[col]!;
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let row = n - 1; row >= 0; row -= 1) {
    let sum = rhs[row]!;
    for (let k = row + 1; k < n; k += 1) sum -= matrix[row]![k]! * x[k]!;
    x[row] = sum / matrix[row]![row]!;
  }
  return x;
}

/** 求解平面桁架位移、杆件轴力、应力与支座反力。 */
export function solveTruss(input: TrussInput): TrussResult {
  const { nodes, members, supports, loads } = input;
  const factor = input.loadFactor ?? 1;
  if (!Number.isFinite(input.e) || !Number.isFinite(input.area) || !Number.isFinite(factor)) throw new Error("input");
  if (!(input.e > 0 && input.e <= 1e4)) throw new Error("input");
  if (!(input.area > 0 && input.area <= 1e6)) throw new Error("input");
  if (!(factor >= 0 && factor <= 1e3)) throw new Error("input");
  if (!Array.isArray(nodes) || nodes.length < 2 || nodes.length > 30) throw new Error("input");
  if (!Array.isArray(members) || members.length < 1 || members.length > 80) throw new Error("input");
  if (!Array.isArray(supports) || supports.length < 1 || supports.length > 20) throw new Error("input");
  if (!Array.isArray(loads) || loads.length > 60) throw new Error("input");

  const index = new Map<string, number>();
  for (const node of nodes) {
    if (typeof node.id !== "string" || node.id.length === 0 || node.id.length > 12) throw new Error("input");
    if (index.has(node.id)) throw new Error("input");
    if (!Number.isFinite(node.x) || !Number.isFinite(node.y)) throw new Error("input");
    if (Math.abs(node.x) > 1e3 || Math.abs(node.y) > 1e3) throw new Error("input");
    index.set(node.id, index.size);
  }

  const seenMembers = new Set<string>();
  const memberPairs: { a: number; b: number; length: number; c: number; s: number }[] = [];
  for (const member of members) {
    const a = index.get(member.a);
    const b = index.get(member.b);
    if (a === undefined || b === undefined || a === b) throw new Error("input");
    const key = a < b ? `${a}:${b}` : `${b}:${a}`;
    if (seenMembers.has(key)) throw new Error("input");
    seenMembers.add(key);
    const dx = nodes[b]!.x - nodes[a]!.x;
    const dy = nodes[b]!.y - nodes[a]!.y;
    const length = Math.hypot(dx, dy);
    if (length < 1e-9) throw new Error("input");
    memberPairs.push({ a, b, length, c: dx / length, s: dy / length });
  }

  const nDof = nodes.length * 2;
  const fixed: boolean[] = new Array<boolean>(nDof).fill(false);
  for (const support of supports) {
    const i = index.get(support.node);
    if (i === undefined) throw new Error("input");
    if (support.type === "pin") {
      fixed[2 * i] = true;
      fixed[2 * i + 1] = true;
    } else if (support.type === "rollerY") {
      fixed[2 * i + 1] = true;
    } else if (support.type === "rollerX") {
      fixed[2 * i] = true;
    } else {
      throw new Error("input");
    }
  }

  const K: number[][] = Array.from({ length: nDof }, () => new Array<number>(nDof).fill(0));
  const EA = 100 * input.e * input.area;
  for (const m of memberPairs) {
    const { a, b, length, c, s } = m;
    const factorK = EA / length;
    const cc = c * c;
    const ss = s * s;
    const cs = c * s;
    const ke = [
      [cc, cs, -cc, -cs],
      [cs, ss, -cs, -ss],
      [-cc, -cs, cc, cs],
      [-cs, -ss, cs, ss],
    ];
    const dofs = [2 * a, 2 * a + 1, 2 * b, 2 * b + 1];
    for (let r = 0; r < 4; r += 1) {
      const globalRow = K[dofs[r]!]!;
      for (let col = 0; col < 4; col += 1) {
        const target = dofs[col]!;
        globalRow[target] = globalRow[target]! + factorK * ke[r]![col]!;
      }
    }
  }

  const F = new Array<number>(nDof).fill(0);
  for (const load of loads) {
    const i = index.get(load.node);
    if (i === undefined || !Number.isFinite(load.fx) || !Number.isFinite(load.fy)) throw new Error("input");
    if (Math.abs(load.fx) > 1e6 || Math.abs(load.fy) > 1e6) throw new Error("input");
    F[2 * i] = F[2 * i]! + load.fx * factor;
    F[2 * i + 1] = F[2 * i + 1]! + load.fy * factor;
  }

  const freeDofs: number[] = [];
  for (let i = 0; i < nDof; i += 1) if (!fixed[i]) freeDofs.push(i);
  const Kff = freeDofs.map((r) => freeDofs.map((c) => K[r]![c]!));
  const Ff = freeDofs.map((r) => F[r]!);
  const solution = solveGaussian(Kff, Ff);
  if (!solution) throw new Error("singular");

  const U = new Array<number>(nDof).fill(0);
  freeDofs.forEach((dof, i) => {
    U[dof] = solution[i]!;
  });
  if (U.some((value) => !Number.isFinite(value))) throw new Error("singular");

  // 杆件轴力与应力
  const memberResults: TrussMemberResult[] = memberPairs.map((m, i) => {
    const { a, b, length, c, s } = m;
    const elongation = c * (U[2 * b]! - U[2 * a]!) + s * (U[2 * b + 1]! - U[2 * a + 1]!);
    const force = (EA / length) * elongation;
    const stress = (force / input.area) * 10;
    const state: TrussMemberResult["state"] =
      Math.abs(force) < 1e-9 ? "zero" : force > 0 ? "tension" : "compression";
    return {
      a: members[i]!.a,
      b: members[i]!.b,
      length,
      force,
      stress,
      elongationMm: elongation * 1000,
      state,
    };
  });

  // 支座反力：R = K·U − F（仅约束自由度非零）
  const reactions: TrussReaction[] = nodes.map((node, i) => {
    const rx = 2 * i;
    const ry = 2 * i + 1;
    let fx = 0;
    let fy = 0;
    if (fixed[rx]) {
      let sum = 0;
      for (let c = 0; c < nDof; c += 1) sum += K[rx]![c]! * U[c]!;
      fx = sum - F[rx]!;
    }
    if (fixed[ry]) {
      let sum = 0;
      for (let c = 0; c < nDof; c += 1) sum += K[ry]![c]! * U[c]!;
      fy = sum - F[ry]!;
    }
    return { node: node.id, fx, fy };
  });

  const displacements: TrussNodeResult[] = nodes.map((node, i) => {
    const ux = U[2 * i]!;
    const uy = U[2 * i + 1]!;
    return { id: node.id, ux, uy, uxMm: ux * 1000, uyMm: uy * 1000 };
  });

  let maxDisplacementMm = 0;
  let maxTension = 0;
  let maxCompression = 0;
  let maxAbsStressMpa = 0;
  for (const d of displacements) maxDisplacementMm = Math.max(maxDisplacementMm, Math.hypot(d.uxMm, d.uyMm));
  for (const m of memberResults) {
    if (m.force > 0) maxTension = Math.max(maxTension, m.force);
    if (m.force < 0) maxCompression = Math.max(maxCompression, -m.force);
    maxAbsStressMpa = Math.max(maxAbsStressMpa, Math.abs(m.stress));
  }

  return {
    displacements,
    memberResults,
    reactions: reactions.filter((r) => {
      const idx = index.get(r.node);
      return idx !== undefined && (fixed[2 * idx] === true || fixed[2 * idx + 1] === true);
    }),
    maxDisplacementMm,
    maxTension,
    maxCompression,
    maxAbsStressMpa,
  };
}
