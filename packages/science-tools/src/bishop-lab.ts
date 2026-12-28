/**
 * 边坡稳定 Bishop 简化条分法实验室（均质土坡、圆弧滑动、过坡脚滑弧）。
 * 坡脚为原点 (0, 0)，坡高 H、坡率 1:m，坡顶 (−mH, H)；条分后按简化 Bishop 公式
 * F = Σ[(c·b + (W − u·b)·tanφ)/mα] / Σ W·sinα，mα = cosα + sinα·tanφ/F 迭代求安全系数。
 */

export interface BishopInput {
  /** 坡高 H（m） */
  heightM: number;
  /** 坡率 1:m 中的 m（水平与竖直之比） */
  slopeRatioM: number;
  /** 土重度 γ（kN/m³） */
  gammaKnM3: number;
  /** 黏聚力 c（kPa） */
  cohesionKpa: number;
  /** 内摩擦角 φ（°） */
  frictionDeg: number;
  /** 孔隙水压力比 ru（u = ru·γ·h） */
  poreRatio: number;
  /** 滑弧圆心 x 坐标（m，坡脚为 0，坡内为负） */
  centerXM: number;
  /** 滑弧圆心 y 坐标（m，坡脚为 0） */
  centerYM: number;
}

export interface BishopSlice {
  index: number;
  xM: number;
  widthM: number;
  heightM: number;
  weightKn: number;
  alphaDeg: number;
  sinAlpha: number;
  cosAlpha: number;
}

export interface BishopResult {
  input: BishopInput;
  radiusM: number;
  leftXM: number;
  crestXM: number;
  sliceCount: number;
  slices: BishopSlice[];
  factorOfSafety: number;
  iterations: number;
  converged: boolean;
  drivingKn: number;
  resistingKn: number;
  /** 滑弧最低点 y（m） */
  bottomYM: number;
}

const SLICE_COUNT = 16;

export function bishopSafety(input: BishopInput): number {
  return solveBishop(input).factorOfSafety;
}

export function solveBishop(input: BishopInput): BishopResult {
  const { heightM: H, slopeRatioM: m, gammaKnM3: gamma, cohesionKpa: c, frictionDeg: phi, poreRatio: ru, centerXM: xc, centerYM: yc } =
    input;
  const nums = [H, m, gamma, c, phi, ru, xc, yc];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (H < 3 || H > 50) throw new Error("input");
  if (m < 0.3 || m > 5) throw new Error("input");
  if (gamma < 14 || gamma > 24) throw new Error("input");
  if (c < 0 || c > 120) throw new Error("input");
  if (phi < 0 || phi > 45) throw new Error("input");
  if (ru < 0 || ru > 0.6) throw new Error("input");
  if (xc > -0.5 || xc < -80) throw new Error("input");
  if (yc < 0.5 || yc > 80) throw new Error("input");

  const crestX = -m * H;
  const R = Math.hypot(xc, yc);
  const under = R * R - (yc - H) * (yc - H);
  if (under <= 1e-9) throw new Error("input");
  const xL = xc - Math.sqrt(under);
  if (xL >= 0) throw new Error("input");

  const tanPhi = Math.tan((phi * Math.PI) / 180);
  const b = (0 - xL) / SLICE_COUNT;
  const slices: BishopSlice[] = [];
  let driving = 0;
  for (let i = 0; i < SLICE_COUNT; i += 1) {
    const x = xL + (i + 0.5) * b;
    const dx = x - xc;
    const radicand = R * R - dx * dx;
    if (radicand <= 0) continue;
    const yBot = yc - Math.sqrt(radicand);
    const yTop = x <= crestX ? H : -x / m;
    const h = yTop - yBot;
    if (h <= 1e-6) continue;
    const W = gamma * b * h;
    const sinA = dx / R;
    const cosA = Math.sqrt(Math.max(0, 1 - sinA * sinA));
    const alphaDeg = (Math.atan2(sinA, cosA) * 180) / Math.PI;
    slices.push({
      index: i + 1,
      xM: x,
      widthM: b,
      heightM: h,
      weightKn: W,
      alphaDeg,
      sinAlpha: sinA,
      cosAlpha: cosA,
    });
    driving += W * sinA;
  }
  if (slices.length < 4) throw new Error("input");
  // 以滑动方向的旋转方向为正：若净重力矩为负（圆心在滑体右上方，逆时针滑动）则翻转 sinα
  if (driving < 0) {
    for (const sl of slices) {
      sl.sinAlpha = -sl.sinAlpha;
      sl.alphaDeg = (Math.atan2(sl.sinAlpha, sl.cosAlpha) * 180) / Math.PI;
    }
    driving = -driving;
  }
  if (driving <= 1e-6) throw new Error("input");

  let F = 1.5;
  let converged = false;
  let iter = 0;
  let resisting = 0;
  for (let k = 0; k < 60; k += 1) {
    iter = k + 1;
    let num = 0;
    for (const s of slices) {
      const mAlpha = s.cosAlpha + (s.sinAlpha * tanPhi) / F;
      if (mAlpha <= 1e-6) {
        num += 0;
        continue;
      }
      const eff = s.weightKn * (1 - ru);
      num += (c * s.widthM + eff * tanPhi) / mAlpha;
    }
    resisting = num;
    const Fnew = num / driving;
    if (!Number.isFinite(Fnew) || Fnew <= 0) throw new Error("input");
    if (Math.abs(Fnew - F) < 1e-5) {
      F = Fnew;
      converged = true;
      break;
    }
    F = Fnew;
  }
  return {
    input,
    radiusM: R,
    leftXM: xL,
    crestXM: crestX,
    sliceCount: slices.length,
    slices,
    factorOfSafety: F,
    iterations: iter,
    converged,
    drivingKn: driving,
    resistingKn: resisting,
    bottomYM: yc - R,
  };
}
