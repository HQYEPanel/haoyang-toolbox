/**
 * 椭圆曲线教学实验（纯函数）：
 * - 实数域 y² = x³ + ax + b 上的点加与倍点；
 * - 有限域 F_p 上的点枚举、点加、标量乘与点的阶。
 * 仅用于教学演示；有限域限制小素数便于完整展示点集，不用于生产密钥运算。
 */

export interface Point {
  x: number;
  y: number;
}

/** 有限域上允许的最大素数（完整点集便于展示）。 */
export const ECC_MAX_PRIME = 97;

const EPS = 1e-9;

function isInteger(value: number): boolean {
  return Number.isInteger(value);
}

/** 试除法判断素数（n ≤ 1e6 级别）。 */
export function isPrimeInteger(n: number): boolean {
  if (!isInteger(n) || n < 2) return false;
  if (n % 2 === 0) return n === 2;
  for (let d = 3; d * d <= n; d += 2) {
    if (n % d === 0) return false;
  }
  return true;
}

/** 模逆（a·x ≡ 1 mod m）；不存在返回 null。 */
export function modInverse(a: number, m: number): number | null {
  if (!isInteger(a) || !isInteger(m) || m <= 0) return null;
  let t = 0;
  let newT = 1;
  let r = m;
  let newR = ((a % m) + m) % m;
  while (newR !== 0) {
    const q = Math.floor(r / newR);
    [t, newT] = [newT, t - q * newT];
    [r, newR] = [newR, r - q * newR];
  }
  if (r !== 1) return null;
  return ((t % m) + m) % m;
}

/** 曲线判别式 Δ = −16(4a³ + 27b²)；为 0 时曲线奇异。 */
export function curveDiscriminant(a: number, b: number): number {
  return -16 * (4 * a * a * a + 27 * b * b);
}

/** 点是否在实椭圆曲线 y² = x³ + ax + b 上（含浮点容差）。 */
export function isOnCurveReal(point: Point, a: number, b: number): boolean {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return false;
  const lhs = point.y * point.y;
  const rhs = point.x * point.x * point.x + a * point.x + b;
  return Math.abs(lhs - rhs) <= 1e-6 * Math.max(1, Math.abs(lhs), Math.abs(rhs));
}

/** 实数域点加：返回 P+Q；无穷远点记为 null。点不在曲线上抛 "input"。 */
export function addReal(p1: Point | null, p2: Point | null, a: number, b: number): Point | null {
  if (p1 && !isOnCurveReal(p1, a, b)) throw new Error("input");
  if (p2 && !isOnCurveReal(p2, a, b)) throw new Error("input");
  if (!p1) return p2;
  if (!p2) return p1;
  let slope: number;
  if (Math.abs(p1.x - p2.x) < EPS) {
    if (Math.abs(p1.y + p2.y) < EPS) return null; // 互为相反数（或 y=0 自加）→ 无穷远点
    slope = (3 * p1.x * p1.x + a) / (2 * p1.y);
  } else {
    slope = (p2.y - p1.y) / (p2.x - p1.x);
  }
  const x3 = slope * slope - p1.x - p2.x;
  const y3 = slope * (p1.x - x3) - p1.y;
  if (!Number.isFinite(x3) || !Number.isFinite(y3)) throw new Error("toolarge");
  return { x: x3, y: y3 };
}

/** 点在有限域曲线上（坐标按 0..mod−1 给出）。 */
export function isOnCurveFinite(point: Point, a: number, b: number, mod: number): boolean {
  if (!isInteger(point.x) || !isInteger(point.y)) return false;
  const lhs = (((point.y * point.y) % mod) + mod) % mod;
  const rhs = (((point.x * point.x * point.x + a * point.x + b) % mod) + mod) % mod;
  return lhs === rhs;
}

function modValue(value: number, m: number): number {
  return ((value % m) + m) % m;
}

/** 有限域点加（null 表示无穷远点）；输入坐标须为 0..mod−1 的整数且在曲线上。 */
export function addFinite(p1: Point | null, p2: Point | null, a: number, b: number, mod: number): Point | null {
  if (!p1) return p2;
  if (!p2) return p1;
  if (!isOnCurveFinite(p1, a, b, mod) || !isOnCurveFinite(p2, a, b, mod)) throw new Error("input");
  const x1 = p1.x;
  const y1 = p1.y;
  const x2 = p2.x;
  const y2 = p2.y;
  let slope: number;
  if (x1 === x2 && modValue(y1 + y2, mod) === 0) return null; // 互为逆元
  if (x1 === x2 && y1 === y2) {
    if (y1 === 0) return null;
    const inverse = modInverse(modValue(2 * y1, mod), mod);
    if (inverse === null) throw new Error("input");
    slope = modValue(modValue(3 * x1 * x1 + a, mod) * inverse, mod);
  } else {
    const inverse = modInverse(modValue(x2 - x1, mod), mod);
    if (inverse === null) throw new Error("input");
    slope = modValue(modValue(y2 - y1, mod) * inverse, mod);
  }
  const x3 = modValue(slope * slope - x1 - x2, mod);
  const y3 = modValue(slope * (x1 - x3) - y1, mod);
  return { x: x3, y: y3 };
}

/** 有限域标量乘 k·P（k 为非负整数；k·P = 无穷远点时返回 null）。 */
export function mulFinite(k: number, point: Point, a: number, b: number, mod: number): Point | null {
  if (!isInteger(k) || k < 0) throw new Error("input");
  if (!isOnCurveFinite(point, a, b, mod)) throw new Error("input");
  let result: Point | null = null;
  let addend: Point | null = point;
  let remaining = k;
  while (remaining > 0) {
    if (remaining & 1) result = addFinite(result, addend, a, b, mod);
    addend = addFinite(addend, addend, a, b, mod);
    remaining = Math.floor(remaining / 2);
  }
  return result;
}

/**
 * 枚举 F_p 上曲线 y² ≡ x³ + ax + b 的全部仿射点（按 x、y 升序）。
 * p 须为 3..97 的素数，p 或参数非整数/超出范围抛 "input"，p 超过上限抛 "toolarge"，
 * 曲线奇异（4a³ + 27b² ≡ 0 mod p）抛 "singular"。
 */
export function listCurvePoints(a: number, b: number, mod: number): Point[] {
  if (!isInteger(a) || !isInteger(b) || !isInteger(mod) || mod < 3) throw new Error("input");
  if (mod > ECC_MAX_PRIME) throw new Error("toolarge");
  if (!isPrimeInteger(mod)) throw new Error("input");
  if (modValue(modValue(4 * a * a * a + 27 * b * b, mod), mod) === 0) throw new Error("singular");
  const points: Point[] = [];
  for (let x = 0; x < mod; x += 1) {
    const rhs = modValue(x * x * x + a * x + b, mod);
    for (let y = 0; y < mod; y += 1) {
      if (modValue(y * y, mod) === rhs) points.push({ x, y });
    }
  }
  return points;
}

/** 点的阶（最小的 k ≥ 1 使 k·P = 无穷远点）；循环上限 4p 内未找到返回 0。 */
export function pointOrder(point: Point, a: number, b: number, mod: number): number {
  if (!isOnCurveFinite(point, a, b, mod)) throw new Error("input");
  let current: Point | null = point;
  const limit = 4 * mod + 8;
  for (let k = 1; k <= limit; k += 1) {
    if (current === null) return k;
    current = addFinite(current, point, a, b, mod);
  }
  return 0;
}

/** 曲线群阶 #E(F_p) = 仿射点数 + 1（含无穷远点）。 */
export function curveOrder(a: number, b: number, mod: number): number {
  return listCurvePoints(a, b, mod).length + 1;
}
