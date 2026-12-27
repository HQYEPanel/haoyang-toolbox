/**
 * 偏振光与琼斯矩阵实验室：线偏振光依次通过偏振片、波片（λ/4 或 λ/2）与检偏器，
 * 用 2×2 琼斯矩阵计算波片后的斯托克斯参数、偏振椭圆方位角与椭圆率、长短轴、
 * 旋向、检偏器透过强度与消光比，并给出检偏器旋转 0–180° 的透过率曲线与椭圆坐标。
 */

export const WAVEPLATES = ["none", "quarter", "half"] as const;
export type Waveplate = (typeof WAVEPLATES)[number];

export interface PolarInput {
  /** 入射光偏振角（°） */
  inputAngleDeg: number;
  /** 第一偏振片透光轴角度（°） */
  polarizerDeg: number;
  /** 波片类型 */
  waveplate: Waveplate;
  /** 波片快轴角度（°） */
  waveplateDeg: number;
  /** 检偏器透光轴角度（°） */
  analyzerDeg: number;
}

export interface Complex2 {
  re: number;
  im: number;
}

export interface PolarResult {
  input: PolarInput;
  /** 波片前的琼斯矢量 */
  fieldAfterPolarizer: [Complex2, Complex2];
  /** 波片后的琼斯矢量 */
  fieldAfterWaveplate: [Complex2, Complex2];
  intensityAfterPolarizer: number;
  stokes: { s0: number; s1: number; s2: number; s3: number };
  normStokes: { s0: number; s1: number; s2: number; s3: number };
  orientationDeg: number;
  ellipticityDeg: number;
  axisMajor: number;
  axisMinor: number;
  handedness: "none" | "left" | "right";
  intensityAfterAnalyzer: number;
  transmission: number;
  maxIntensity: number;
  minIntensity: number;
  extinctionRatioDb: number | null;
  analyzerCurve: { deg: number; intensity: number }[];
  ellipse: { x: number; y: number }[];
  retardanceDeg: number;
}

function validatePolar(input: PolarInput): void {
  if (!(WAVEPLATES as readonly string[]).includes(input.waveplate)) throw new Error("input");
  const nums = [input.inputAngleDeg, input.polarizerDeg, input.waveplateDeg, input.analyzerDeg];
  if (nums.some((v) => !Number.isFinite(v) || v < -720 || v > 720)) throw new Error("input");
}

function rad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/** 求解偏振光路与检偏曲线。 */
export function solvePolar(input: PolarInput): PolarResult {
  validatePolar(input);
  const thIn = rad(input.inputAngleDeg);
  const th1 = rad(input.polarizerDeg);
  const th2 = rad(input.waveplateDeg);
  const th3 = rad(input.analyzerDeg);

  // 输入线偏振单位振幅，经第一偏振片投影
  const proj = Math.cos(thIn - th1);
  const e1x = proj * Math.cos(th1);
  const e1y = proj * Math.sin(th1);
  const fieldAfterPolarizer: [Complex2, Complex2] = [
    { re: e1x, im: 0 },
    { re: e1y, im: 0 },
  ];
  const i1 = e1x * e1x + e1y * e1y;

  // 波片：J = R(θ)·diag(1, e^{−jδ})·R(−θ)
  const delta = input.waveplate === "quarter" ? Math.PI / 2 : input.waveplate === "half" ? Math.PI : 0;
  const cw = Math.cos(th2);
  const sw = Math.sin(th2);
  const cosD = Math.cos(delta);
  const sinD = -Math.sin(delta); // e^{−jδ} 的虚部
  // 沿快轴分量与慢轴分量
  const alongFast = e1x * cw + e1y * sw;
  const alongSlow = -e1x * sw + e1y * cw;
  // 慢轴分量乘 e^{−jδ}
  const slowRe = alongSlow * cosD;
  const slowIm = alongSlow * sinD;
  // 转回实验室坐标
  const ewx = alongFast * cw - slowRe * sw;
  const ewy = alongFast * sw + slowRe * cw;
  // 虚部来自慢轴：R(θ)·[0, j slowIm] = [-sw*slowIm, cw*slowIm]
  const ewImX = -slowIm * sw;
  const ewImY = slowIm * cw;
  const fieldAfterWaveplate: [Complex2, Complex2] = [
    { re: ewx, im: ewImX },
    { re: ewy, im: ewImY },
  ];

  const s0 = ewx * ewx + ewImX * ewImX + ewy * ewy + ewImY * ewImY;
  const s1 = ewx * ewx + ewImX * ewImX - (ewy * ewy + ewImY * ewImY);
  // Ex * conj(Ey) 的实部与虚部
  const crossRe = ewx * ewy + ewImX * ewImY;
  const crossIm = ewImX * ewy - ewx * ewImY;
  const s2 = 2 * crossRe;
  const s3 = 2 * crossIm;
  const normStokes = {
    s0: s0 > 0 ? 1 : 0,
    s1: s0 > 0 ? s1 / s0 : 0,
    s2: s0 > 0 ? s2 / s0 : 0,
    s3: s0 > 0 ? s3 / s0 : 0,
  };
  const linDeg = Math.hypot(s1, s2);
  const orientationDeg =
    s0 > 1e-15 && linDeg > 1e-9 * s0 ? (0.5 * Math.atan2(s2, s1) * 180) / Math.PI : 0;
  const ellipticityDeg =
    s0 > 1e-15 ? (0.5 * Math.asin(Math.max(-1, Math.min(1, s3 / s0))) * 180) / Math.PI : 0;
  const axisMajor = Math.sqrt(Math.max(0, (s0 + linDeg) / 2));
  const axisMinor = Math.sqrt(Math.max(0, (s0 - linDeg) / 2));
  const handedness: "none" | "left" | "right" =
    axisMinor < 1e-9 ? "none" : s3 > 0 ? "left" : "right";

  // 检偏器
  const ampRe = ewx * Math.cos(th3) + ewy * Math.sin(th3);
  const ampIm = ewImX * Math.cos(th3) + ewImY * Math.sin(th3);
  const intensityAfterAnalyzer = ampRe * ampRe + ampIm * ampIm;

  const analyzerCurve: { deg: number; intensity: number }[] = [];
  for (let deg = 0; deg <= 180; deg += 2) {
    const t = rad(deg);
    const re = ewx * Math.cos(t) + ewy * Math.sin(t);
    const im = ewImX * Math.cos(t) + ewImY * Math.sin(t);
    analyzerCurve.push({ deg, intensity: re * re + im * im });
  }
  // 解析极值：Imax/Imin = (S0 ± √(S1² + S2²)) / 2
  const maxIntensity = (s0 + linDeg) / 2;
  const minIntensity = Math.max(0, (s0 - linDeg) / 2);
  const extinctionRatioDb = minIntensity > 1e-12 ? 10 * Math.log10(maxIntensity / minIntensity) : null;

  const psi = rad(orientationDeg);
  const ellipse: { x: number; y: number }[] = [];
  for (let i = 0; i <= 72; i += 1) {
    const phi = (2 * Math.PI * i) / 72;
    const lx = axisMajor * Math.cos(phi);
    const ly = axisMinor * Math.sin(phi);
    ellipse.push({ x: lx * Math.cos(psi) - ly * Math.sin(psi), y: lx * Math.sin(psi) + ly * Math.cos(psi) });
  }

  return {
    input,
    fieldAfterPolarizer,
    fieldAfterWaveplate,
    intensityAfterPolarizer: i1,
    stokes: { s0, s1, s2, s3 },
    normStokes,
    orientationDeg,
    ellipticityDeg,
    axisMajor,
    axisMinor,
    handedness,
    intensityAfterAnalyzer,
    transmission: intensityAfterAnalyzer,
    maxIntensity,
    minIntensity,
    extinctionRatioDb,
    analyzerCurve,
    ellipse,
    retardanceDeg: (delta * 180) / Math.PI,
  };
}
