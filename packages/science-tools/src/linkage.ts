/**
 * 平面四连杆机构运动学（纯函数）：
 * - 杆长：曲柄 a（连架杆 1）、连杆 b、摇杆 c（连架杆 2）、机架 d；
 * - 以机架左铰点 O2 = (0, 0)、右铰点 O4 = (d, 0)，A = a·(cosθ, sinθ)，
 *   B 为圆 (A, b) 与圆 (O4, c) 的交点（open / crossed 两种装配支路）；
 * - 连杆点 P = A + b·[px, py] 在连杆局部坐标系（沿 AB 方向为 u 轴）中的位置；
 * - Grashof 判据：s + l ≤ p + q 时至少一个杆可整周回转，按最短杆位置分类。
 */

export interface Point2 {
  x: number;
  y: number;
}

export type Branch = "open" | "crossed";

export type GrashofType =
  | "crank-rocker"
  | "double-crank"
  | "double-rocker"
  | "non-grashof"
  | "change-point";

export interface FourBarInput {
  /** 曲柄（主动杆）长度 a */
  crank: number;
  /** 连杆长度 b */
  coupler: number;
  /** 摇杆（从动杆）长度 c */
  rocker: number;
  /** 机架长度 d */
  ground: number;
  /** 曲柄转角 θ（度），从 +x 轴逆时针计 */
  theta: number;
  /** 装配支路，默认 open */
  branch?: Branch;
  /** 连杆点局部坐标（以连杆长度归一化），默认 (0.5, 0.3) */
  pointX?: number;
  pointY?: number;
}

export interface FourBarPosition {
  theta: number;
  branch: Branch;
  /** 曲柄铰点 A */
  A: Point2;
  /** 连杆-摇杆铰点 B */
  B: Point2;
  /** 连杆点 P */
  P: Point2;
  /** 连杆 AB 与 +x 轴夹角（度） */
  couplerAngle: number;
  /** 摇杆 O4B 与 +x 轴夹角（度，随装配支路可能为负） */
  rockerAngle: number;
  /** 传动角：连杆 BA 与摇杆 BO4 在 B 点的夹角（度，0–180） */
  transmissionAngle: number;
}

export const DEFAULT_FOURBAR = {
  crank: 1,
  coupler: 2.5,
  rocker: 2,
  ground: 2.5,
  theta: 60,
  branch: "open" as Branch,
  pointX: 0.5,
  pointY: 0.3,
};

function validateLengths(crank: number, coupler: number, rocker: number, ground: number): void {
  const values = [crank, coupler, rocker, ground];
  if (values.some((value) => !Number.isFinite(value) || value <= 0)) throw new Error("input");
  if (values.some((value) => value > 1000)) throw new Error("input");
}

/** 按 Grashof 判据分类：最短杆为连架杆且为曲柄 → crank-rocker；最短杆为机架 → double-crank；最短杆为连杆 → double-rocker。 */
export function classifyFourBar(crank: number, coupler: number, rocker: number, ground: number): GrashofType {
  validateLengths(crank, coupler, rocker, ground);
  const links = [
    { role: "crank" as const, length: crank },
    { role: "coupler" as const, length: coupler },
    { role: "rocker" as const, length: rocker },
    { role: "ground" as const, length: ground },
  ];
  links.sort((a, b) => a.length - b.length);
  const shortest = links[0]!.length;
  const longest = links[3]!.length;
  const others = links[1]!.length + links[2]!.length;
  const lhs = shortest + longest;
  const eps = 1e-9 * Math.max(1, longest);
  if (lhs > others + eps) return "non-grashof";
  if (Math.abs(lhs - others) <= eps) return "change-point";
  const role = links[0]!.role;
  if (role === "crank" || role === "rocker") return "crank-rocker";
  if (role === "ground") return "double-crank";
  return "double-rocker";
}

/** 两圆交点：分支 open 取逆时针侧（+h 方向），crossed 取另一侧；无交点返回 null。 */
export function circleIntersect(c1: Point2, r1: number, c2: Point2, r2: number, branch: Branch): Point2 | null {
  const dx = c2.x - c1.x;
  const dy = c2.y - c1.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-12) return null;
  const eps = 1e-9 * Math.max(1, r1 + r2, dist);
  if (dist > r1 + r2 + eps || dist < Math.abs(r1 - r2) - eps) return null;
  const along = (r1 * r1 - r2 * r2 + dist * dist) / (2 * dist);
  const hSquared = r1 * r1 - along * along;
  const h = Math.sqrt(Math.max(0, hSquared));
  const mx = c1.x + (along * dx) / dist;
  const my = c1.y + (along * dy) / dist;
  const ox = (-dy / dist) * h;
  const oy = (dx / dist) * h;
  return branch === "open" ? { x: mx + ox, y: my + oy } : { x: mx - ox, y: my - oy };
}

/** 求解给定曲柄转角下的机构位形；无法装配时返回 null，非法输入抛 "input"。 */
export function solveFourBar(input: FourBarInput): FourBarPosition | null {
  validateLengths(input.crank, input.coupler, input.rocker, input.ground);
  if (!Number.isFinite(input.theta)) throw new Error("input");
  const px = input.pointX ?? 0.5;
  const py = input.pointY ?? 0.3;
  if (!Number.isFinite(px) || !Number.isFinite(py)) throw new Error("input");
  const branch: Branch = input.branch ?? "open";
  const rad = (input.theta * Math.PI) / 180;
  const A: Point2 = { x: input.crank * Math.cos(rad), y: input.crank * Math.sin(rad) };
  const B = circleIntersect(A, input.coupler, { x: input.ground, y: 0 }, input.rocker, branch);
  if (!B) return null;
  const couplerAngle = Math.atan2(B.y - A.y, B.x - A.x);
  const rockerAngle = Math.atan2(B.y, B.x - input.ground);
  const P: Point2 = {
    x: A.x + input.coupler * (px * Math.cos(couplerAngle) - py * Math.sin(couplerAngle)),
    y: A.y + input.coupler * (px * Math.sin(couplerAngle) + py * Math.cos(couplerAngle)),
  };
  // 传动角：B 点处 BA 与 BO4 的夹角
  const v1x = A.x - B.x;
  const v1y = A.y - B.y;
  const v2x = input.ground - B.x;
  const v2y = -B.y;
  const dot = v1x * v2x + v1y * v2y;
  const denom = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
  const cosine = denom < 1e-12 ? 0 : Math.min(1, Math.max(-1, dot / denom));
  const transmissionAngle = (Math.acos(cosine) * 180) / Math.PI;
  return {
    theta: input.theta,
    branch,
    A,
    B,
    P,
    couplerAngle: (couplerAngle * 180) / Math.PI,
    rockerAngle: (rockerAngle * 180) / Math.PI,
    transmissionAngle,
  };
}

/** 采样一圈（0°–360°）的连杆点轨迹与摇杆摆角范围，跳过无法装配的角度。 */
export function couplerCurve(input: Omit<FourBarInput, "theta">, samples = 181): {
  points: Point2[];
  rockerMin: number | null;
  rockerMax: number | null;
  assembled: number;
} {
  const count = Math.max(2, Math.min(721, Math.floor(samples)));
  const points: Point2[] = [];
  let rockerMin = Infinity;
  let rockerMax = -Infinity;
  for (let i = 0; i < count; i += 1) {
    const theta = (360 * i) / (count - 1);
    const position = solveFourBar({ ...input, theta });
    if (!position) continue;
    // 轨迹按实际装配的连杆点画到 P（但 P 由 px、py 决定，通过 position.P 获取）
    points.push(position.P);
    rockerMin = Math.min(rockerMin, position.rockerAngle);
    rockerMax = Math.max(rockerMax, position.rockerAngle);
  }
  return {
    points,
    rockerMin: points.length ? rockerMin : null,
    rockerMax: points.length ? rockerMax : null,
    assembled: points.length,
  };
}
