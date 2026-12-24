/** Scherrer 公式（纯函数）：由 X 射线衍射峰半高宽估算晶粒（微晶）尺寸 D = Kλ / (β cosθ)。 */

export interface ScherrerResult {
  /** 晶粒尺寸（nm） */
  sizeNm: number;
  /** 晶粒尺寸（Å） */
  sizeA: number;
  /** 半高宽 β（弧度） */
  fwhmRad: number;
}

/**
 * Scherrer 晶粒尺寸估算：shapeFactor 形状因子 K（常用 0.89–0.94，球形约 0.9）、
 * wavelengthA 波长 λ（Å）、fwhmDeg 样品展宽的半高宽 β（°）、thetaDeg 布拉格角 θ（°）。
 * 参数非法抛 "input"；结果溢出抛 "toolarge"。
 */
export function scherrerSize(shapeFactor: number, wavelengthA: number, fwhmDeg: number, thetaDeg: number): ScherrerResult {
  if (
    !Number.isFinite(shapeFactor) ||
    !Number.isFinite(wavelengthA) ||
    !Number.isFinite(fwhmDeg) ||
    !Number.isFinite(thetaDeg) ||
    shapeFactor <= 0 ||
    wavelengthA <= 0 ||
    fwhmDeg <= 0 ||
    fwhmDeg >= 180 ||
    thetaDeg <= 0 ||
    thetaDeg >= 90
  ) {
    throw new Error("input");
  }
  const fwhmRad = (fwhmDeg * Math.PI) / 180;
  const thetaRad = (thetaDeg * Math.PI) / 180;
  const sizeA = (shapeFactor * wavelengthA) / (fwhmRad * Math.cos(thetaRad));
  if (!Number.isFinite(sizeA) || sizeA <= 0) throw new Error("toolarge");
  return { sizeNm: sizeA / 10, sizeA, fwhmRad };
}
