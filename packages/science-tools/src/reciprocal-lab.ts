/**
 * 倒易空间与衍射教学工具（纯函数）：
 * - 由实空间晶胞（三行 a、b、c 向量）构造倒易点阵 b1、b2、b3（含 2π 因子）；
 * - 晶面间距 d(hkl) = 2π/|G|、布拉格角 2θ = 2·asin(λ/2d)；
 * - 第一布里渊区：Wigner–Seitz 构造，对最近邻倒易向量的垂直平分半空间求交（顶点 + 凸多边形面 + 体积）；
 * - 衍射峰位列表仅给几何位置（d 与 2θ），不计算结构因子强度。
 */

import { cross3, dot3, norm3 } from "./crystal-lab";

export type Vec3 = [number, number, number];

export interface ReciprocalLattice {
  /** 倒易基向量（行）：b1、b2、b3（含 2π 因子） */
  reciprocal: [Vec3, Vec3, Vec3];
  /** 实空间晶胞体积（Å³） */
  volume: number;
  /** 倒易晶胞体积 (2π)³/V（Å⁻³） */
  reciprocalVolume: number;
}

/** 由实空间晶胞构造倒易点阵：b1 = 2π(b×c)/V，b2 = 2π(c×a)/V，b3 = 2π(a×b)/V。 */
export function reciprocalLattice(cell: readonly number[][]): ReciprocalLattice {
  const a = cell[0] as number[] | undefined;
  const b = cell[1] as number[] | undefined;
  const c = cell[2] as number[] | undefined;
  if (!a || !b || !c || [...a, ...b, ...c].some((value) => !Number.isFinite(value))) throw new Error("input");
  const volume = dot3(a, cross3(b, c));
  if (Math.abs(volume) < 1e-12) throw new Error("input");
  const factor = (2 * Math.PI) / volume;
  const scale = (v: Vec3): Vec3 => [v[0] * factor, v[1] * factor, v[2] * factor];
  const b1 = scale(cross3(b, c));
  const b2 = scale(cross3(c, a));
  const b3 = scale(cross3(a, b));
  return {
    reciprocal: [b1, b2, b3],
    volume: Math.abs(volume),
    reciprocalVolume: (2 * Math.PI) ** 3 / Math.abs(volume),
  };
}

function millerVector(reciprocal: readonly [Vec3, Vec3, Vec3], h: number, k: number, l: number): Vec3 {
  const [b1, b2, b3] = reciprocal;
  return [
    h * b1[0] + k * b2[0] + l * b3[0],
    h * b1[1] + k * b2[1] + l * b3[1],
    h * b1[2] + k * b2[2] + l * b3[2],
  ];
}

/** 一般三斜晶胞的晶面间距 d(hkl) = 2π / |h·b1 + k·b2 + l·b3|（Å）；(000) 抛 "input"。 */
export function dSpacing(cell: readonly number[][], h: number, k: number, l: number): number {
  if (![h, k, l].every(Number.isInteger) || (h === 0 && k === 0 && l === 0)) throw new Error("input");
  const { reciprocal } = reciprocalLattice(cell);
  const g = millerVector(reciprocal, h, k, l);
  const magnitude = norm3(g);
  if (magnitude < 1e-12) throw new Error("input");
  return (2 * Math.PI) / magnitude;
}

/** 布拉格角：sinθ = λ/(2d)；当 λ > 2d 无衍射时返回 null，否则返回 2θ（度）。 */
export function braggTwoTheta(wavelength: number, d: number): number | null {
  if (!Number.isFinite(wavelength) || !Number.isFinite(d) || wavelength <= 0 || d <= 0) throw new Error("input");
  const sinTheta = wavelength / (2 * d);
  if (sinTheta > 1) return null;
  return (2 * Math.asin(sinTheta) * 180) / Math.PI;
}

export interface Reflection {
  h: number;
  k: number;
  l: number;
  /** 晶面间距（Å） */
  d: number;
  /** 布拉格角 2θ（度） */
  twoTheta: number;
}

export interface ReflectionOptions {
  /** 米勒指数枚举范围（绝对值上限，默认 3） */
  maxIndex?: number;
  /** 只保留 2θ 不超过该值（度，默认 90） */
  maxTwoTheta?: number;
  /** 返回条数上限（默认 24，最大 80） */
  limit?: number;
}

/**
 * 几何衍射峰位列表：枚举 |h|,|k|,|l| ≤ maxIndex（不含 000），按 2θ 升序，
 * 对相同 d 的简并反射只保留一条代表（优先非负、较大 h,k,l）。
 * 仅几何峰位，不含结构因子与强度。
 */
export function listReflections(
  cell: readonly number[][],
  wavelength: number,
  options: ReflectionOptions = {}
): Reflection[] {
  const { reciprocal } = reciprocalLattice(cell);
  const maxIndex = options.maxIndex ?? 3;
  const maxTwoTheta = options.maxTwoTheta ?? 90;
  const limit = options.limit ?? 24;
  if (!Number.isInteger(maxIndex) || maxIndex < 1 || maxIndex > 5) throw new Error("input");
  if (!Number.isFinite(wavelength) || wavelength <= 0) throw new Error("input");
  if (!Number.isFinite(maxTwoTheta) || maxTwoTheta <= 0 || maxTwoTheta > 180) throw new Error("input");
  if (!Number.isInteger(limit) || limit < 1 || limit > 80) throw new Error("input");
  const candidates: Array<Reflection & { tie: number }> = [];
  for (let h = -maxIndex; h <= maxIndex; h += 1) {
    for (let k = -maxIndex; k <= maxIndex; k += 1) {
      for (let l = -maxIndex; l <= maxIndex; l += 1) {
        if (h === 0 && k === 0 && l === 0) continue;
        const g = millerVector(reciprocal, h, k, l);
        const magnitude = norm3(g);
        if (magnitude < 1e-12) continue;
        const d = (2 * Math.PI) / magnitude;
        const twoTheta = braggTwoTheta(wavelength, d);
        if (twoTheta === null || twoTheta > maxTwoTheta) continue;
        candidates.push({ h, k, l, d, twoTheta, tie: 0 });
      }
    }
  }
  // 2θ 升序；对几何简并项优先较大的 h、k、l（使立方晶系代表指数如 (1,0,0)、(1,1,0)）
  candidates.sort((p, q) => p.twoTheta - q.twoTheta || q.h - p.h || q.k - p.k || q.l - p.l);
  const unique: Reflection[] = [];
  for (const item of candidates) {
    if (unique.some((prev) => Math.abs(prev.d - item.d) <= 1e-6 * Math.max(1e-9, prev.d))) continue;
    unique.push({ h: item.h, k: item.k, l: item.l, d: item.d, twoTheta: item.twoTheta });
    if (unique.length >= limit) break;
  }
  return unique;
}

export interface BzVertex {
  x: number;
  y: number;
  z: number;
}

export interface BzFace {
  /** 外法向单位向量 */
  normal: Vec3;
  /** 面到原点距离 */
  distance: number;
  /** 面顶点（绕外法向逆时针） */
  vertices: BzVertex[];
}

export interface BrillouinZone {
  faces: BzFace[];
  vertices: BzVertex[];
  /** 第一布里渊区体积（Å⁻³），应等于 (2π)³/V */
  volume: number;
}

interface Plane {
  g: Vec3;
  mag: number;
  c: number;
}

/**
 * 第一布里渊区（Wigner–Seitz 构造）：
 * 取距原点不超过 2.35 倍最短倒易向量长度的倒易向量，构造垂直平分半空间 G·x ≤ |G|²/2，
 * 每三个平面求交并在全部半空间内校验得到顶点，再按平面收集面顶点并按外法向逆时针排序。
 * 极端畸形晶胞可能超出该最近邻枚举范围；maxIndex 须为 1..4。
 */
export function brillouinZone(cell: readonly number[][], maxIndex = 3): BrillouinZone {
  if (!Number.isInteger(maxIndex) || maxIndex < 1 || maxIndex > 4) throw new Error("input");
  const { reciprocal } = reciprocalLattice(cell);
  const raw: Array<{ g: Vec3; mag: number }> = [];
  for (let h = -maxIndex; h <= maxIndex; h += 1) {
    for (let k = -maxIndex; k <= maxIndex; k += 1) {
      for (let l = -maxIndex; l <= maxIndex; l += 1) {
        if (h === 0 && k === 0 && l === 0) continue;
        const g = millerVector(reciprocal, h, k, l);
        raw.push({ g, mag: norm3(g) });
      }
    }
  }
  raw.sort((p, q) => p.mag - q.mag);
  const gMin = raw[0]?.mag;
  if (gMin === undefined || !Number.isFinite(gMin)) throw new Error("input");
  const limit = 2.35 * gMin;
  const planes: Plane[] = [];
  for (const item of raw) {
    if (item.mag > limit + 1e-9) break;
    const redundant = planes.some(
      (plane) =>
        norm3(cross3(plane.g, item.g)) <= 1e-9 * plane.mag * item.mag && dot3(plane.g, item.g) > 0
    );
    if (redundant) continue;
    planes.push({ g: item.g, mag: item.mag, c: (item.mag * item.mag) / 2 });
    if (planes.length > 120) throw new Error("toolarge");
  }
  const maxC = Math.max(...planes.map((plane) => plane.c));
  const scale = Math.max(maxC, 1);
  const insideTolerance = 1e-6 * (1 + scale);
  const inside = (point: Vec3): boolean => {
    for (const plane of planes) {
      if (dot3(plane.g, point) > plane.c + insideTolerance) return false;
    }
    return true;
  };
  const vertices: Vec3[] = [];
  const addVertex = (point: Vec3): void => {
    const tolerance = 1e-6 * Math.max(1, Math.sqrt(dot3(point, point)));
    for (const existing of vertices) {
      const dx = existing[0] - point[0];
      const dy = existing[1] - point[1];
      const dz = existing[2] - point[2];
      if (Math.sqrt(dx * dx + dy * dy + dz * dz) <= tolerance) return;
    }
    vertices.push(point);
  };
  for (let i = 0; i < planes.length; i += 1) {
    for (let j = i + 1; j < planes.length; j += 1) {
      for (let k = j + 1; k < planes.length; k += 1) {
        const p1 = planes[i]!;
        const p2 = planes[j]!;
        const p3 = planes[k]!;
        const c23 = cross3(p2.g, p3.g);
        const c31 = cross3(p3.g, p1.g);
        const c12 = cross3(p1.g, p2.g);
        const det = dot3(p1.g, c23);
        if (Math.abs(det) < 1e-9 * p1.mag * p2.mag * p3.mag) continue;
        const point: Vec3 = [
          (p1.c * c23[0] + p2.c * c31[0] + p3.c * c12[0]) / det,
          (p1.c * c23[1] + p2.c * c31[1] + p3.c * c12[1]) / det,
          (p1.c * c23[2] + p2.c * c31[2] + p3.c * c12[2]) / det,
        ];
        if (!inside(point)) continue;
        addVertex(point);
      }
    }
  }
  if (vertices.length < 4) throw new Error("input");

  const faceTolerance = 1e-5 * (1 + scale);
  const faces: BzFace[] = [];
  for (const plane of planes) {
    const onPlane: Vec3[] = vertices.filter((vertex) => Math.abs(dot3(plane.g, vertex) - plane.c) <= faceTolerance);
    if (onPlane.length < 3) continue;
    const normal: Vec3 = [plane.g[0] / plane.mag, plane.g[1] / plane.mag, plane.g[2] / plane.mag];
    const helper: Vec3 = Math.abs(normal[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    const uRaw = cross3(normal, helper);
    const uLength = norm3(uRaw);
    const u: Vec3 = [uRaw[0] / uLength, uRaw[1] / uLength, uRaw[2] / uLength];
    const w = cross3(normal, u);
    const center: Vec3 = [normal[0] * plane.c / plane.mag, normal[1] * plane.c / plane.mag, normal[2] * plane.c / plane.mag];
    const angleOf = (vertex: Vec3): number => {
      const dx = vertex[0] - center[0];
      const dy = vertex[1] - center[1];
      const dz = vertex[2] - center[2];
      return Math.atan2(dx * w[0] + dy * w[1] + dz * w[2], dx * u[0] + dy * u[1] + dz * u[2]);
    };
    const ordered = onPlane.slice().sort((p, q) => angleOf(p) - angleOf(q));
    faces.push({
      normal,
      distance: plane.c / plane.mag,
      vertices: ordered.map((vertex) => ({ x: vertex[0], y: vertex[1], z: vertex[2] })),
    });
  }
  let sixVolume = 0;
  for (const face of faces) {
    const v0 = face.vertices[0]!;
    for (let i = 1; i + 1 < face.vertices.length; i += 1) {
      const v1 = face.vertices[i]!;
      const v2 = face.vertices[i + 1]!;
      sixVolume +=
        v0.x * (v1.y * v2.z - v1.z * v2.y) +
        v0.y * (v1.z * v2.x - v1.x * v2.z) +
        v0.z * (v1.x * v2.y - v1.y * v2.x);
    }
  }
  return {
    faces,
    vertices: vertices.map((vertex) => ({ x: vertex[0], y: vertex[1], z: vertex[2] })),
    volume: Math.abs(sixVolume) / 6,
  };
}
