/**
 * 薄透镜光学系统实验室：单片透镜或双片共轴薄透镜（光线矩阵 ABCD 传递）。
 * 计算系统焦距、后截距、像距（相对末片透镜）、放大率、像高、实像/虚像/像在无穷远、
 * 有效光圈 F 数、景深、物方数值孔径，并给出三条特征光线的实际追迹折线。
 */

export const LENS_MODES = ["single", "double"] as const;
export type LensMode = (typeof LENS_MODES)[number];

export interface LensInput {
  mode: LensMode;
  /** 第一片透镜焦距 f1（mm），正为会聚、负为发散 */
  f1Mm: number;
  /** 第二片透镜焦距 f2（mm），仅双透镜模式使用 */
  f2Mm: number;
  /** 两片透镜间距 d（mm） */
  spacingMm: number;
  /** 物距（物到第一片透镜的距离，mm） */
  objectDistMm: number;
  /** 物高（mm） */
  objectHeightMm: number;
  /** 孔径光阑直径（mm） */
  apertureMm: number;
  /** 允许弥散圆直径（mm） */
  cocMm: number;
}

export interface LensPoint {
  xMm: number;
  yMm: number;
}

export interface LensResult {
  input: LensInput;
  lensXsMm: number[];
  /** 系统有效焦距（mm），无焦系统为 null */
  systemFocalMm: number | null;
  /** 后截距（末片到系统后焦点，mm） */
  bflMm: number | null;
  imageDistMm: number | null;
  imageHeightMm: number | null;
  magnification: number | null;
  imageKind: "real" | "virtual" | "infinity";
  inverted: boolean;
  fNumber: number | null;
  dofMm: number | null;
  objectNa: number;
  /** 物点到像点的共轭矩阵元素 D（像距分母） */
  conjugateD: number;
  objectX: number;
  imageX: number | null;
  rays: LensPoint[][];
  xMin: number;
  xMax: number;
  yMax: number;
}

interface Mat {
  a: number;
  b: number;
  c: number;
  d: number;
}

function mul(p: Mat, q: Mat): Mat {
  return {
    a: p.a * q.a + p.b * q.c,
    b: p.a * q.b + p.b * q.d,
    c: p.c * q.a + p.d * q.c,
    d: p.c * q.b + p.d * q.d,
  };
}

function validateLens(input: LensInput): void {
  if (!(LENS_MODES as readonly string[]).includes(input.mode)) throw new Error("input");
  const nums = [
    input.f1Mm,
    input.f2Mm,
    input.spacingMm,
    input.objectDistMm,
    input.objectHeightMm,
    input.apertureMm,
    input.cocMm,
  ];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (Math.abs(input.f1Mm) < 1 || Math.abs(input.f1Mm) > 2000) throw new Error("input");
  if (Math.abs(input.f2Mm) < 1 || Math.abs(input.f2Mm) > 2000) throw new Error("input");
  if (input.spacingMm < 0 || input.spacingMm > 3000) throw new Error("input");
  if (input.objectDistMm < 0.5 || input.objectDistMm > 20000) throw new Error("input");
  if (input.objectHeightMm < 0.1 || input.objectHeightMm > 500) throw new Error("input");
  if (input.apertureMm < 0.1 || input.apertureMm > 500) throw new Error("input");
  if (input.cocMm < 0.001 || input.cocMm > 1) throw new Error("input");
}

/** 求解薄透镜系统成像参数并追迹特征光线。 */
export function solveLens(input: LensInput): LensResult {
  validateLens(input);
  const lensXs = input.mode === "double" ? [0, input.spacingMm] : [0];
  const focals = input.mode === "double" ? [input.f1Mm, input.f2Mm] : [input.f1Mm];
  let m: Mat = { a: 1, b: 0, c: -1 / focals[0]!, d: 1 };
  if (input.mode === "double") {
    const t: Mat = { a: 1, b: input.spacingMm, c: 0, d: 1 };
    const l2: Mat = { a: 1, b: 0, c: -1 / focals[1]!, d: 1 };
    m = mul(l2, mul(t, m));
  }
  const systemFocalMm = Math.abs(m.c) > 1e-12 ? -1 / m.c : null;
  const bflMm = Math.abs(m.c) > 1e-12 ? -m.a / m.c : null;

  // 物平面到末片：P = M · T(s)
  const s = input.objectDistMm;
  const pB = m.a * s + m.b;
  const pD = m.c * s + m.d;

  const atInfinity = Math.abs(pD) < 1e-9;
  let imageDistMm: number | null = null;
  let magnification: number | null = null;
  let imageHeightMm: number | null = null;
  let imageKind: "real" | "virtual" | "infinity" = "infinity";
  let inverted = false;
  const lastLensX = lensXs[lensXs.length - 1]!;
  if (!atInfinity) {
    imageDistMm = -pB / pD;
    magnification = 1 / pD;
    imageHeightMm = magnification * input.objectHeightMm;
    inverted = magnification < 0;
    imageKind = imageDistMm > 0 ? "real" : "virtual";
  }
  const imageX = imageDistMm !== null ? lastLensX + imageDistMm : null;

  const fNumber =
    systemFocalMm !== null && Math.abs(systemFocalMm) > 1e-9
      ? Math.abs(systemFocalMm) / input.apertureMm
      : null;
  const dofMm =
    fNumber !== null && magnification !== null && Math.abs(magnification) > 1e-9
      ? (2 * fNumber * input.cocMm * (1 + Math.abs(magnification))) / (magnification * magnification)
      : null;
  const objectNa = Math.sin(Math.atan(input.apertureMm / (2 * s)));

  const objectX = -s;
  const rightBase = Math.max(lastLensX, imageX ?? lastLensX, 0);
  const leftBase = Math.min(objectX, imageX ?? 0, 0);
  const span = Math.max(rightBase - leftBase, 1);
  const xMin = leftBase - 0.12 * span;
  const xMax = rightBase + Math.max(0.12 * span, 0.35 * s);

  const traceRay = (slope: number): LensPoint[] => {
    const pts: LensPoint[] = [{ xMm: objectX, yMm: input.objectHeightMm }];
    let y = input.objectHeightMm;
    let theta = slope;
    let prevX = objectX;
    for (let k = 0; k < lensXs.length; k += 1) {
      y += theta * (lensXs[k]! - prevX);
      theta -= y / focals[k]!;
      pts.push({ xMm: lensXs[k]!, yMm: y });
      prevX = lensXs[k]!;
    }
    y += theta * (xMax - prevX);
    pts.push({ xMm: xMax, yMm: y });
    return pts;
  };

  const slopes: number[] = [0, -input.objectHeightMm / s];
  if (Math.abs(s - input.f1Mm) > 1e-9 && input.f1Mm > 0) {
    slopes.push(-input.objectHeightMm / (s - input.f1Mm));
  } else {
    slopes.push(input.objectHeightMm / s);
  }
  const rays = slopes.map(traceRay);

  const maxAbsY = Math.max(
    input.objectHeightMm,
    imageHeightMm !== null ? Math.min(Math.abs(imageHeightMm), 1e6) : 0,
    ...rays.flatMap((ray) => ray.map((pt) => Math.min(Math.abs(pt.yMm), 1e6))),
  );
  const yMax = Math.max(0.5, maxAbsY * 1.18);

  return {
    input,
    lensXsMm: lensXs,
    systemFocalMm,
    bflMm,
    imageDistMm,
    imageHeightMm,
    magnification,
    imageKind,
    inverted,
    fNumber,
    dofMm,
    objectNa,
    conjugateD: pD,
    objectX,
    imageX,
    rays,
    xMin,
    xMax,
    yMax,
  };
}
