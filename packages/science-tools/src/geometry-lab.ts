/**
 * 高维几何与切片教学实验（纯函数）：
 * - 四维超立方体（16 顶点、32 棱）：XY/XZ/YZ/XW/YW/ZW 平面旋转、四维透视投影与 w = 常数超平面切片；
 * - 三维环面：参数方程、水平平面截线（双圆 / 相切圆 / 无交线）、体积与表面积。
 */

export type Vec4 = [number, number, number, number];

export interface TesseractGeometry {
  /** 16 个顶点，坐标为 ±1，顺序按 x、y、z、w 二进制位（低 4 位） */
  vertices: Vec4[];
  /** 32 条棱（恰有一个坐标不同的顶点对） */
  edges: Array<[number, number]>;
}

/** 构造单位四维超立方体：16 个顶点（±1）与 32 条棱。 */
export function tesseractGeometry(): TesseractGeometry {
  const vertices: Vec4[] = [];
  for (let index = 0; index < 16; index += 1) {
    vertices.push([
      index & 1 ? 1 : -1,
      index & 2 ? 1 : -1,
      index & 4 ? 1 : -1,
      index & 8 ? 1 : -1,
    ]);
  }
  const edges: Array<[number, number]> = [];
  for (let i = 0; i < 16; i += 1) {
    for (let j = i + 1; j < 16; j += 1) {
      const diff = i ^ j;
      if (diff !== 0 && (diff & (diff - 1)) === 0) edges.push([i, j]);
    }
  }
  return { vertices, edges };
}

export interface Rot4Options {
  /** XW 平面旋转角（弧度） */
  xw?: number;
  /** YZ 平面旋转角（弧度） */
  yz?: number;
}

function rotatePlane(a: number, b: number, angle: number): [number, number] {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [a * c - b * s, a * s + b * c];
}

/** 依次在 YZ 与 XW 平面旋转四维点集（角度为弧度）。 */
export function rotate4D(vertices: readonly Vec4[], options: Rot4Options): Vec4[] {
  const xw = options.xw ?? 0;
  const yz = options.yz ?? 0;
  if (!Number.isFinite(xw) || !Number.isFinite(yz)) throw new Error("input");
  return vertices.map((vertex) => {
    let [x, y, z, w] = vertex;
    if (yz !== 0) [y, z] = rotatePlane(y, z, yz);
    if (xw !== 0) [x, w] = rotatePlane(x, w, xw);
    return [x, y, z, w];
  });
}

export interface ProjectionOptions {
  /** 四维视点距离（必须大于旋转后的最大 |w|，默认 3.5） */
  distance?: number;
  /** 绕 X 轴视角（弧度，默认 0.35） */
  rotX?: number;
  /** 绕 Y 轴视角（弧度，默认 -0.5） */
  rotY?: number;
}

export interface Projected4D {
  /** 屏幕 x（向右为正） */
  x: number;
  /** 屏幕 y（向上为正，组件绘制时反转） */
  y: number;
  /** 深度（越大越靠近观察者，用于排序） */
  depth: number;
}

/**
 * 四维超立方体透视投影：先按 w 做透视缩放 k = d/(d−w)，再对 (x,y,z) 做 Y 轴、X 轴旋转后正交投影。
 */
export function project4D(vertices: readonly Vec4[], options: ProjectionOptions = {}): Projected4D[] {
  const distance = options.distance ?? 3.5;
  const rotX = options.rotX ?? 0.35;
  const rotY = options.rotY ?? -0.5;
  if (!Number.isFinite(distance) || distance <= 0 || !Number.isFinite(rotX) || !Number.isFinite(rotY)) {
    throw new Error("input");
  }
  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const cosX = Math.cos(rotX);
  const sinX = Math.sin(rotX);
  return vertices.map(([x, y, z, w]) => {
    const denom = distance - w;
    if (denom <= 1e-6) throw new Error("input");
    const k = distance / denom;
    const px = x * k;
    const py = y * k;
    const pz = z * k;
    const x1 = px * cosY + pz * sinY;
    const z1 = -px * sinY + pz * cosY;
    const y1 = py * cosX - z1 * sinX;
    const depth = py * sinX + z1 * cosX;
    return { x: x1, y: y1, depth };
  });
}

export interface SlicePoint {
  x: number;
  y: number;
  z: number;
}

/**
 * w = w0 超平面与超立方体棱的交点（三维点集合，去重）。
 * 棱两端点 w 差值跨过或接触 w0 时按线性插值求交点；整条棱在平面内时跳过（由相邻跨过棱给出顶点）。
 */
export function sliceTesseractAtW(vertices: readonly Vec4[], w0: number): SlicePoint[] {
  if (!Number.isFinite(w0)) throw new Error("input");
  const { edges } = tesseractGeometry();
  const points: SlicePoint[] = [];
  const tolerance = 1e-6;
  for (const [i, j] of edges) {
    const a = vertices[i];
    const b = vertices[j];
    if (!a || !b) continue;
    const w1 = a[3];
    const w2 = b[3];
    if (Math.abs(w1 - w2) < 1e-12) continue;
    if ((w1 - w0) * (w2 - w0) > 0) continue;
    const t = (w0 - w1) / (w2 - w1);
    if (t < -1e-9 || t > 1 + 1e-9) continue;
    const point: SlicePoint = {
      x: a[0] + t * (b[0] - a[0]),
      y: a[1] + t * (b[1] - a[1]),
      z: a[2] + t * (b[2] - a[2]),
    };
    const duplicate = points.some(
      (existing) =>
        Math.abs(existing.x - point.x) < tolerance &&
        Math.abs(existing.y - point.y) < tolerance &&
        Math.abs(existing.z - point.z) < tolerance
    );
    if (!duplicate) points.push(point);
  }
  return points;
}

/** 将三维点按给定视角旋转后正交投影为屏幕坐标（y 向上为正）。 */
export function project3D(point: readonly [number, number, number], rotX = 0.35, rotY = -0.5): { x: number; y: number; depth: number } {
  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const cosX = Math.cos(rotX);
  const sinX = Math.sin(rotX);
  const x1 = point[0] * cosY + point[2] * sinY;
  const z1 = -point[0] * sinY + point[2] * cosY;
  const y1 = point[1] * cosX - z1 * sinX;
  const depth = point[1] * sinX + z1 * cosX;
  return { x: x1, y: y1, depth };
}

// ---------------------------------------------------------------- 三维环面

/** 环面参数方程：((R + r cos v) cos u, (R + r cos v) sin u, r sin v)。 */
export function torusPoint(u: number, v: number, major: number, minor: number): [number, number, number] {
  if (![u, v, major, minor].every(Number.isFinite) || major <= 0 || minor <= 0 || minor >= major) throw new Error("input");
  const radial = major + minor * Math.cos(v);
  return [radial * Math.cos(u), radial * Math.sin(u), minor * Math.sin(v)];
}

export interface TorusSection {
  /** two：两条圆；tangent：一个相切圆；none：无交线 */
  kind: "two" | "tangent" | "none";
  /** 交线圆半径（降序） */
  radii: number[];
  height: number;
}

/**
 * 水平平面 z = height 与环面 (R, r)（要求 0 < r < R）的截线：
 * r sin v = height，|height| < r 时两条圆（半径 R ± √(r²−h²)），|height| = r 时相切圆（半径 R），否则无交线。
 */
export function torusHorizontalSection(major: number, minor: number, height: number): TorusSection {
  if (![major, minor, height].every(Number.isFinite) || major <= 0 || minor <= 0 || minor >= major) throw new Error("input");
  const limit = minor;
  const eps = 1e-9 * Math.max(1, minor);
  if (Math.abs(height) > limit + eps) return { kind: "none", radii: [], height };
  if (Math.abs(Math.abs(height) - limit) <= eps) return { kind: "tangent", radii: [major], height };
  const offset = Math.sqrt(Math.max(0, minor * minor - height * height));
  return { kind: "two", radii: [major + offset, major - offset], height };
}

/** 环面体积 V = 2π²Rr²。 */
export function torusVolume(major: number, minor: number): number {
  if (![major, minor].every(Number.isFinite) || major <= 0 || minor <= 0 || minor >= major) throw new Error("input");
  return 2 * Math.PI * Math.PI * major * minor * minor;
}

/** 环面表面积 S = 4π²Rr。 */
export function torusSurfaceArea(major: number, minor: number): number {
  if (![major, minor].every(Number.isFinite) || major <= 0 || minor <= 0 || minor >= major) throw new Error("input");
  return 4 * Math.PI * Math.PI * major * minor;
}
