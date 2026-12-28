/**
 * 钢结构螺栓群与角焊缝连接实验室。
 * 螺栓模式：矩形螺栓群承受偏心设计剪力 V（偏心距 e），按摩擦型/承压型高强螺栓
 * 计算单栓最大剪力、单栓承载力、净截面强度与利用率。
 * 焊缝模式：直角角焊缝侧面/正面受轴心力，计算有效厚度、有效长度、承载力与构造要求。
 */

export const STEELCONN_MODES = ["bolt", "weld"] as const;
export type SteelConnMode = (typeof STEELCONN_MODES)[number];

export interface SteelConnInput {
  mode: SteelConnMode;
  /** 高强螺栓类型：摩擦型 / 承压型 */
  boltType: "friction" | "bearing";
  /** 螺栓排数（沿受力方向） */
  rows: number;
  /** 每排螺栓列数（垂直受力方向） */
  cols: number;
  spacingXmm: number;
  spacingYmm: number;
  boltDiameterMm: number;
  holeDiameterMm: number;
  plateWidthMm: number;
  plateThicknessMm: number;
  /** 高强螺栓预拉力 P（kN） */
  pretensionKn: number;
  /** 抗滑移系数 μ */
  slipCoeff: number;
  /** 承压型抗剪强度设计值 fv^b（MPa） */
  steelFvMpa: number;
  /** 承压强度设计值 fc^b（MPa） */
  steelFcMpa: number;
  /** 板件钢材抗拉/抗剪强度设计值 f（MPa） */
  steelFMpa: number;
  /** 设计剪力 V（kN） */
  shearKn: number;
  /** 偏心距 e（mm） */
  eccentricityMm: number;
  /** 角焊缝类型：侧面 / 正面 */
  weldType: "side" | "front";
  /** 焊脚尺寸 hf（mm） */
  weldHfMm: number;
  /** 焊缝计算长度 l（mm，含两端引弧弧坑） */
  weldLengthMm: number;
  /** 焊缝条数 */
  weldCount: number;
  /** 角焊缝强度设计值 ffw（MPa） */
  weldStrengthMpa: number;
  /** 焊缝承受轴心力（kN） */
  weldForceKn: number;
}

export interface BoltLayoutPoint {
  i: number;
  j: number;
  xMm: number;
  yMm: number;
  /** 该螺栓分配到的剪力设计值（kN） */
  forceKn: number;
  isCritical: boolean;
}

export interface SteelConnResult {
  input: SteelConnInput;
  mode: SteelConnMode;
  /** 关键控制指标名称：bolt / net / weld */
  governing: string;
  passes: boolean;
  // 螺栓群
  boltCount: number | null;
  maxBoltForceKn: number | null;
  shearCapKn: number | null;
  bearingCapKn: number | null;
  boltCapacityKn: number | null;
  boltUtil: number | null;
  rMaxMm: number | null;
  netAreaMm2: number | null;
  netStressMpa: number | null;
  netUtil: number | null;
  boltLayout: BoltLayoutPoint[];
  // 角焊缝
  effectiveThicknessMm: number | null;
  effectiveLengthMm: number | null;
  weldCapacityKn: number | null;
  weldStressMpa: number | null;
  weldUtil: number | null;
  constructOk: boolean | null;
}

export function solveSteelConn(input: SteelConnInput): SteelConnResult {
  if (!(STEELCONN_MODES as readonly string[]).includes(input.mode)) throw new Error("input");
  const base: SteelConnResult = {
    input,
    mode: input.mode,
    governing: "",
    passes: false,
    boltCount: null,
    maxBoltForceKn: null,
    shearCapKn: null,
    bearingCapKn: null,
    boltCapacityKn: null,
    boltUtil: null,
    rMaxMm: null,
    netAreaMm2: null,
    netStressMpa: null,
    netUtil: null,
    boltLayout: [],
    effectiveThicknessMm: null,
    effectiveLengthMm: null,
    weldCapacityKn: null,
    weldStressMpa: null,
    weldUtil: null,
    constructOk: null,
  };

  if (input.mode === "bolt") {
    const {
      rows,
      cols,
      spacingXmm,
      spacingYmm,
      boltDiameterMm: d,
      holeDiameterMm: d0,
      plateWidthMm: bw,
      plateThicknessMm: t,
      pretensionKn: pre,
      slipCoeff: mu,
      steelFvMpa: fv,
      steelFcMpa: fc,
      steelFMpa: f,
      shearKn: v,
      eccentricityMm: e,
    } = input;
    const nums = [rows, cols, spacingXmm, spacingYmm, d, d0, bw, t, pre, mu, fv, fc, f, v, e];
    if (nums.some((x) => !Number.isFinite(x))) throw new Error("input");
    if (!Number.isInteger(rows) || !Number.isInteger(cols) || rows < 1 || cols < 1 || rows > 8 || cols > 8) {
      throw new Error("input");
    }
    if (rows * cols > 36) throw new Error("input");
    if (spacingXmm < 40 || spacingXmm > 400 || spacingYmm < 40 || spacingYmm > 400) throw new Error("input");
    if (d < 10 || d > 36) throw new Error("input");
    if (d0 < d || d0 > d + 8) throw new Error("input");
    if (bw < 80 || bw > 1200 || t < 4 || t > 60) throw new Error("input");
    if (pre < 20 || pre > 400 || mu < 0.2 || mu > 0.65) throw new Error("input");
    if (fv < 80 || fv > 400 || fc < 200 || fc > 900 || f < 100 || f > 600) throw new Error("input");
    if (v < 1 || v > 30000 || e < 0 || e > 5000) throw new Error("input");
    if (rows * cols === 1 && e > 1e-9) throw new Error("input");
    if (!["friction", "bearing"].includes(input.boltType)) throw new Error("input");

    const n = rows * cols;
    // 坐标：x 沿受力垂直方向（列），y 沿受力方向（排）；力沿 y，偏心绕形心
    const cx = ((cols - 1) * spacingXmm) / 2;
    const cy = ((rows - 1) * spacingYmm) / 2;
    let sumR2 = 0;
    const coords: { i: number; j: number; x: number; y: number }[] = [];
    for (let i = 0; i < rows; i += 1) {
      for (let j = 0; j < cols; j += 1) {
        const x = j * spacingXmm - cx;
        const y = i * spacingYmm - cy;
        sumR2 += x * x + y * y;
        coords.push({ i, j, x, y });
      }
    }
    const rMax = Math.sqrt(Math.max(...coords.map((c) => c.x * c.x + c.y * c.y)));
    const momentKnm = (v * e) / 1000;
    const torsionTerm = sumR2 > 0 ? momentKnm / sumR2 : 0;
    const maxForce = v / n + torsionTerm * rMax;
    const shearCap =
      input.boltType === "friction" ? 0.9 * 1 * mu * pre : (1 * (Math.PI * d * d) / 4 * fv) / 1000;
    const bearingCap = (d * t * fc) / 1000;
    const boltCap = input.boltType === "friction" ? shearCap : Math.min(shearCap, bearingCap);
    const boltUtil = maxForce / boltCap;

    const netArea = (bw - cols * d0) * t;
    if (netArea <= 0) throw new Error("input");
    // 孔前传力折减 0.5·n1/n 仅适用于摩擦型连接；承压型按净截面全应力验算
    const netFactor = input.boltType === "friction" ? 1 - (0.5 * cols) / n : 1;
    const netStress = (v * 1000 * netFactor) / netArea;
    const netUtil = netStress / f;

    const layout: BoltLayoutPoint[] = coords.map((c) => {
      const force = v / n + torsionTerm * Math.hypot(c.x, c.y);
      return {
        i: c.i,
        j: c.j,
        xMm: c.x,
        yMm: c.y,
        forceKn: force,
        isCritical: Math.abs(force - maxForce) < 1e-9,
      };
    });
    const governing = boltUtil >= netUtil ? "bolt" : "net";
    return {
      ...base,
      governing,
      passes: boltUtil <= 1 && netUtil <= 1,
      boltCount: n,
      maxBoltForceKn: maxForce,
      shearCapKn: shearCap,
      bearingCapKn: bearingCap,
      boltCapacityKn: boltCap,
      boltUtil,
      rMaxMm: rMax,
      netAreaMm2: netArea,
      netStressMpa: netStress,
      netUtil,
      boltLayout: layout,
    };
  }

  // 角焊缝模式
  const {
    weldType,
    weldHfMm: hf,
    weldLengthMm: l,
    weldCount: nw,
    weldStrengthMpa: ffw,
    weldForceKn: force,
  } = input;
  const nums = [hf, l, nw, ffw, force];
  if (nums.some((x) => !Number.isFinite(x))) throw new Error("input");
  if (!Number.isInteger(nw) || nw < 1 || nw > 6) throw new Error("input");
  if (hf < 3 || hf > 20 || l < 20 || l > 3000) throw new Error("input");
  if (ffw < 100 || ffw > 300 || force < 1 || force > 20000) throw new Error("input");
  if (!["side", "front"].includes(weldType)) throw new Error("input");
  const he = 0.7 * hf;
  const lw = Math.max(0, l - 2 * hf);
  const constructOk = lw >= Math.max(8 * hf, 40);
  const betaF = 1.22;
  const capPerWeld = (he * lw * ffw * (weldType === "front" ? betaF : 1)) / 1000;
  const capacity = capPerWeld * nw;
  const stress = (force * 1000) / (he * lw * nw);
  const util = force / capacity;
  return {
    ...base,
    governing: "weld",
    passes: util <= 1 && constructOk,
    effectiveThicknessMm: he,
    effectiveLengthMm: lw,
    weldCapacityKn: capacity,
    weldStressMpa: stress,
    weldUtil: util,
    constructOk,
  };
}
