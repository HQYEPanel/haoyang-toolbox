/**
 * 钢筋混凝土偏心受压柱对称配筋 N–M 相关曲线实验室（条带法）。
 * 平截面假定：受压边缘混凝土极限压应变 εcu = 0.0033，中和轴深度 c；
 * 混凝土压应力取 fc·min(1, ε/0.002)（受拉忽略），钢筋理想弹塑性（Es = 200 GPa，限值 ±fy）；
 * 对称配筋 As = As'，扫描 c 得到截面轴力 Nu–弯矩 Mu 相关曲线，并对给定 (N, M) 验算。
 */

export interface EccolumnInput {
  /** 截面宽度 b（mm） */
  widthMm: number;
  /** 截面高度 h（mm） */
  heightMm: number;
  /** 钢筋中心至截面边缘距离 a（mm） */
  coverMm: number;
  /** 每侧钢筋面积 As（mm²） */
  steelAreaMm2: number;
  /** 混凝土抗压强度设计值 fc（MPa） */
  concreteFcMpa: number;
  /** 钢筋抗拉强度设计值 fy（MPa） */
  steelFyMpa: number;
  /** 轴力设计值 N（kN，受压为正） */
  axialKn: number;
  /** 弯矩设计值 M（kN·m） */
  momentKnm: number;
}

export interface EccolumnPoint {
  mKnm: number;
  nKn: number;
  cMm: number;
}

export interface EccolumnResult {
  input: EccolumnInput;
  curve: EccolumnPoint[];
  /** 理论纯压承载力（kN） */
  pureCompressionKn: number;
  /** 曲线在 N = 0 处的纯弯承载力（kN·m） */
  pureBendingMomentKnm: number | null;
  /** 曲线上最大弯矩及其对应轴力 */
  maxMomentKnm: number;
  maxMomentAxialKn: number;
  /** 给定轴力对应的抗弯承载力（kN·m）；轴力超出曲线范围时为 null */
  momentCapacityKnm: number | null;
  util: number | null;
  passes: boolean;
  outsideCurve: boolean;
  steelRatioPct: number;
  /** 曲线轴力范围 */
  nMinKn: number;
  nMaxKn: number;
}

const STRIPS = 48;
const ECU = 0.0033;
const EC0 = 0.002;
const ES = 200000;

export function sectionNM(
  b: number,
  h: number,
  a: number,
  As: number,
  fc: number,
  fy: number,
  c: number,
): { nKn: number; mKnm: number } {
  const dy = h / STRIPS;
  let N = 0;
  let M = 0;
  const epsAt = (y: number): number => (ECU * (c - y)) / c;
  for (let j = 0; j < STRIPS; j += 1) {
    const y = (j + 0.5) * dy;
    const eps = epsAt(y);
    if (eps > 0) {
      const sig = fc * Math.min(1, eps / EC0);
      const force = sig * b * dy;
      N += force;
      M += force * (h / 2 - y);
    }
  }
  for (const y of [a, h - a]) {
    const eps = epsAt(y);
    const sig = Math.max(-fy, Math.min(fy, ES * eps));
    const force = sig * As;
    N += force;
    M += force * (h / 2 - y);
  }
  return { nKn: N / 1000, mKnm: M / 1e6 };
}

export function solveEccolumn(input: EccolumnInput): EccolumnResult {
  const { widthMm: b, heightMm: h, coverMm: a, steelAreaMm2: As, concreteFcMpa: fc, steelFyMpa: fy, axialKn: N, momentKnm: M } =
    input;
  const nums = [b, h, a, As, fc, fy, N, M];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (b < 150 || b > 1500) throw new Error("input");
  if (h < 200 || h > 2000) throw new Error("input");
  if (a < 20 || a > h * 0.4) throw new Error("input");
  if (As < 100 || As > 20000) throw new Error("input");
  if (fc < 10 || fc > 60) throw new Error("input");
  if (fy < 200 || fy > 600) throw new Error("input");
  if (N < 0 || N > 30000) throw new Error("input");
  if (M < 0.1 || M > 6000) throw new Error("input");

  const samples = 240;
  const curve: EccolumnPoint[] = [];
  const cMin = 0.02 * h;
  const cMax = 3 * h;
  for (let i = 0; i <= samples; i += 1) {
    const c = cMin + ((cMax - cMin) * i) / samples;
    const pt = sectionNM(b, h, a, As, fc, fy, c);
    curve.push({ mKnm: pt.mKnm, nKn: pt.nKn, cMm: c });
  }
  const nMinKn = Math.min(...curve.map((p) => p.nKn));
  const nMaxKn = Math.max(...curve.map((p) => p.nKn));
  const pureCompressionKn = (fc * b * h) / 1000 + (2 * As * fy) / 1000;

  let maxMomentKnm = 0;
  let maxMomentAxialKn = 0;
  for (const p of curve) {
    if (p.nKn >= 0 && p.mKnm > maxMomentKnm) {
      maxMomentKnm = p.mKnm;
      maxMomentAxialKn = p.nKn;
    }
  }

  // 曲线按 c 递增，N 单调递增；对给定 N 线性插值 M
  const interp = (targetN: number): { m: number; c: number } | null => {
    if (targetN < nMinKn - 1e-6 || targetN > nMaxKn + 1e-6) return null;
    for (let i = 0; i < curve.length - 1; i += 1) {
      const p0 = curve[i]!;
      const p1 = curve[i + 1]!;
      if (targetN >= p0.nKn && targetN <= p1.nKn) {
        const span = p1.nKn - p0.nKn;
        const t = span > 1e-12 ? (targetN - p0.nKn) / span : 0;
        return { m: p0.mKnm + (p1.mKnm - p0.mKnm) * t, c: p0.cMm + (p1.cMm - p0.cMm) * t };
      }
    }
    return null;
  };

  const atZero = interp(0);
  const pureBendingMomentKnm = atZero ? atZero.m : null;
  const cap = interp(N);
  const outsideCurve = cap === null;
  const momentCapacityKnm = cap ? cap.m : null;
  const util = cap && cap.m > 1e-9 ? M / cap.m : null;
  const steelRatioPct = ((2 * As) / (b * h)) * 100;

  return {
    input,
    curve,
    pureCompressionKn,
    pureBendingMomentKnm,
    maxMomentKnm,
    maxMomentAxialKn,
    momentCapacityKnm,
    util,
    passes: !outsideCurve && util !== null && util <= 1,
    outsideCurve,
    steelRatioPct,
    nMinKn,
    nMaxKn,
  };
}
