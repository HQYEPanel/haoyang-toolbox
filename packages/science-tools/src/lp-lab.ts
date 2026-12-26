/**
 * 线性规划二维图解法实验室：变量非负（x ≥ 0，y ≥ 0）隐含加入，
 * 通过枚举约束交点、筛选可行顶点并检测无界方向求最优解。
 */

export const LP_OPS = ["<=", ">=", "="] as const;
export type LpOp = (typeof LP_OPS)[number];
export const LP_MAX_CONSTRAINTS = 12;

export interface LpConstraint {
  a: number;
  b: number;
  op: LpOp;
  rhs: number;
}

export interface LpInput {
  sense: "max" | "min";
  /** 目标函数系数 [c1, c2]，z = c1 x + c2 y */
  objective: [number, number];
  constraints: LpConstraint[];
}

export interface LpPoint {
  x: number;
  y: number;
}

export interface LpVertex extends LpPoint {
  value: number;
  /** 在该点取等号的约束序号（0..n-1 为用户约束，n 为 x≥0，n+1 为 y≥0） */
  active: number[];
}

export interface LpResult {
  status: "optimal" | "infeasible" | "unbounded";
  vertices: LpVertex[];
  feasiblePolygon: LpPoint[];
  optimum: LpVertex | null;
  bounds: { xMax: number; yMax: number };
  userConstraints: number;
}

interface InternalConstraint extends LpConstraint {
  index: number;
}

function validateConstraint(c: LpConstraint, index: number): InternalConstraint {
  if (!c || !LP_OPS.includes(c.op)) throw new Error("input");
  if (![c.a, c.b, c.rhs].every((v) => Number.isFinite(v))) throw new Error("input");
  if (Math.abs(c.a) > 1e5 || Math.abs(c.b) > 1e5 || Math.abs(c.rhs) > 1e6) throw new Error("input");
  if (Math.abs(c.a) < 1e-12 && Math.abs(c.b) < 1e-12) throw new Error("input");
  return { ...c, index };
}

function satisfiesAll(cs: InternalConstraint[], x: number, y: number, scale = 1): boolean {
  const tol = 1e-7 * Math.max(1, scale, Math.abs(x), Math.abs(y));
  for (const c of cs) {
    const lhs = c.a * x + c.b * y;
    const t = tol * Math.max(1, Math.abs(c.a), Math.abs(c.b));
    if (c.op === "<=" && lhs > c.rhs + t) return false;
    if (c.op === ">=" && lhs < c.rhs - t) return false;
    if (c.op === "=" && Math.abs(lhs - c.rhs) > t * 4) return false;
  }
  return true;
}

function convexHull(points: LpPoint[]): LpPoint[] {
  const pts = [...points].sort((p, q) => (p.x === q.x ? p.y - q.y : p.x - q.x));
  if (pts.length <= 2) return pts;
  const cross = (o: LpPoint, a: LpPoint, b: LpPoint): number =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: LpPoint[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 1e-12) lower.pop();
    lower.push(p);
  }
  const upper: LpPoint[] = [];
  for (let i = pts.length - 1; i >= 0; i -= 1) {
    const p = pts[i]!;
    while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, p) <= 1e-12) upper.pop();
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

export function solveLp(input: LpInput): LpResult {
  if (input.sense !== "max" && input.sense !== "min") throw new Error("input");
  const [c1, c2] = input.objective;
  if (!Number.isFinite(c1) || !Number.isFinite(c2)) throw new Error("input");
  if (Math.abs(c1) > 1e5 || Math.abs(c2) > 1e5) throw new Error("input");
  if (!Array.isArray(input.constraints) || input.constraints.length < 1 || input.constraints.length > LP_MAX_CONSTRAINTS) {
    throw new Error("input");
  }
  const n = input.constraints.length;
  const cs: InternalConstraint[] = input.constraints.map((c, i) => validateConstraint(c, i));
  // 隐含非负约束
  cs.push({ a: 1, b: 0, op: ">=", rhs: 0, index: n });
  cs.push({ a: 0, b: 1, op: ">=", rhs: 0, index: n + 1 });

  const rawVertices: { x: number; y: number }[] = [];
  for (let i = 0; i < cs.length; i += 1) {
    for (let j = i + 1; j < cs.length; j += 1) {
      const A = cs[i]!;
      const B = cs[j]!;
      const det = A.a * B.b - A.b * B.a;
      if (Math.abs(det) < 1e-10) continue;
      const x = (A.rhs * B.b - A.b * B.rhs) / det;
      const y = (A.a * B.rhs - A.rhs * B.a) / det;
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      if (Math.abs(x) > 1e7 || Math.abs(y) > 1e7) continue;
      if (!satisfiesAll(cs, x, y)) continue;
      rawVertices.push({ x: Math.abs(x) < 1e-10 ? 0 : x, y: Math.abs(y) < 1e-10 ? 0 : y });
    }
  }

  // 去重并记录取等约束
  const verts: LpVertex[] = [];
  for (const p of rawVertices) {
    if (verts.some((v) => Math.hypot(v.x - p.x, v.y - p.y) < 1e-6)) continue;
    const active: number[] = [];
    for (const c of cs) {
      const lhs = c.a * p.x + c.b * p.y;
      const t = 1e-6 * Math.max(1, Math.abs(c.rhs), Math.abs(c.a), Math.abs(c.b));
      if (Math.abs(lhs - c.rhs) <= t) active.push(c.index);
    }
    verts.push({ x: p.x, y: p.y, value: c1 * p.x + c2 * p.y, active });
  }

  const makeBounds = (): { xMax: number; yMax: number } => {
    let maxX = 0;
    let maxY = 0;
    for (const v of verts) {
      maxX = Math.max(maxX, v.x);
      maxY = Math.max(maxY, v.y);
    }
    const clamp = (v: number): number => Math.min(40, Math.max(4, Math.ceil(v * 1.2)));
    return { xMax: clamp(maxX), yMax: clamp(maxY) };
  };

  if (verts.length === 0) {
    return {
      status: "infeasible",
      vertices: [],
      feasiblePolygon: [],
      optimum: null,
      bounds: { xMax: 10, yMax: 10 },
      userConstraints: n,
    };
  }

  const polygon = convexHull(verts);
  // 无界检测：存在可行方向 d 使目标改善
  const directions: [number, number][] = [
    [c1, c2],
    [-c1, -c2],
    [1, 0],
    [0, 1],
  ];
  for (const c of cs) {
    directions.push([c.b, -c.a], [-c.b, c.a], [c.b + c.a, -c.a + c.b], [c.b - c.a, -c.a - c.b]);
  }
  let unbounded = false;
  for (const [dx0, dy0] of directions) {
    const norm = Math.hypot(dx0, dy0);
    if (norm < 1e-12) continue;
    const dx = dx0 / norm;
    const dy = dy0 / norm;
    let ok = true;
    for (const c of cs) {
      const dot = c.a * dx + c.b * dy;
      const t = 1e-9 * Math.max(1, Math.abs(c.a), Math.abs(c.b));
      if (c.op === "<=" && dot > t) {
        ok = false;
        break;
      }
      if (c.op === ">=" && dot < -t) {
        ok = false;
        break;
      }
      if (c.op === "=" && Math.abs(dot) > t * 10) {
        ok = false;
        break;
      }
    }
    const gain = input.sense === "max" ? c1 * dx + c2 * dy : -(c1 * dx + c2 * dy);
    if (ok && gain > 1e-9) {
      unbounded = true;
      break;
    }
  }

  // 排序顶点：最优在前
  const sign = input.sense === "max" ? -1 : 1;
  verts.sort((a, b) => sign * (a.value - b.value));
  const best = verts[0]!;
  const tolerance = 1e-7 * Math.max(1, Math.abs(best.value));
  const tied = verts.filter((v) => Math.abs(v.value - best.value) <= tolerance);

  if (unbounded) {
    return {
      status: "unbounded",
      vertices: verts,
      feasiblePolygon: polygon,
      optimum: null,
      bounds: makeBounds(),
      userConstraints: n,
    };
  }
  return {
    status: "optimal",
    vertices: verts,
    feasiblePolygon: polygon,
    optimum: tied[0]!,
    bounds: makeBounds(),
    userConstraints: n,
  };
}

/** 解析约束文本：每行 "a, b, op, rhs"，op 为 <=、>= 或 =。 */
export function parseLpConstraints(text: string): LpConstraint[] {
  const lines = text
    .replace(/[；;]/g, "\n")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length === 0 || lines.length > LP_MAX_CONSTRAINTS) throw new Error("input");
  const out: LpConstraint[] = [];
  for (const line of lines) {
    const parts = line
      .replace(/[，、]/g, ",")
      .split(/[\s,]+/)
      .filter((s) => s.length > 0);
    if (parts.length !== 4) throw new Error("input");
    const a = Number(parts[0]);
    const b = Number(parts[1]);
    const opRaw = parts[2]!;
    const op: LpOp = opRaw === "<=" || opRaw === "≤" ? "<=" : opRaw === ">=" || opRaw === "≥" ? ">=" : opRaw === "=" ? "=" : ("" as LpOp);
    const rhs = Number(parts[3]);
    if (!LP_OPS.includes(op)) throw new Error("input");
    const checked = validateConstraint({ a, b, op, rhs }, out.length);
    out.push({ a: checked.a, b: checked.b, op: checked.op, rhs: checked.rhs });
  }
  return out;
}
