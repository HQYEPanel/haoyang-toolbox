/** 布拉格衍射（纯函数）：nλ = 2d sinθ。 */

export interface BraggAngleResult {
  /** 布拉格角 θ（度） */
  thetaDeg: number;
  /** 衍射角 2θ（度） */
  twoThetaDeg: number;
  /** 同一晶面允许的最大衍射级数 floor(2d / λ) */
  maxOrder: number;
}

/**
 * 由晶面间距 d（Å）、波长 λ（Å）与衍射级数 n 求布拉格角。
 * 当 nλ > 2d（无衍射解）抛 "norange"；参数非法抛 "input"。
 */
export function braggAngle(order: number, wavelengthA: number, dSpacingA: number): BraggAngleResult {
  if (
    !Number.isFinite(order) ||
    !Number.isFinite(wavelengthA) ||
    !Number.isFinite(dSpacingA) ||
    !Number.isInteger(order) ||
    order < 1 ||
    wavelengthA <= 0 ||
    dSpacingA <= 0
  ) {
    throw new Error("input");
  }
  const sinTheta = (order * wavelengthA) / (2 * dSpacingA);
  if (sinTheta > 1) throw new Error("norange");
  const thetaDeg = (Math.asin(sinTheta) * 180) / Math.PI;
  return {
    thetaDeg,
    twoThetaDeg: thetaDeg * 2,
    maxOrder: Math.floor((2 * dSpacingA) / wavelengthA),
  };
}

/**
 * 由布拉格角 θ（度）、波长 λ（Å）与级数 n 求晶面间距 d（Å）：d = nλ / (2 sinθ)。
 * θ 须在 (0, 90) 度内，否则抛 "input"。
 */
export function braggSpacing(order: number, wavelengthA: number, thetaDeg: number): number {
  if (
    !Number.isFinite(order) ||
    !Number.isFinite(wavelengthA) ||
    !Number.isFinite(thetaDeg) ||
    !Number.isInteger(order) ||
    order < 1 ||
    wavelengthA <= 0 ||
    thetaDeg <= 0 ||
    thetaDeg >= 90
  ) {
    throw new Error("input");
  }
  const d = (order * wavelengthA) / (2 * Math.sin((thetaDeg * Math.PI) / 180));
  if (!Number.isFinite(d) || d <= 0) throw new Error("input");
  return d;
}
