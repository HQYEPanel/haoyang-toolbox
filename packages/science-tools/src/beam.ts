/** 梁挠度与弯曲应力（纯函数）：矩形截面惯性矩、悬臂梁自由端集中载荷与简支梁跨中集中载荷。 */

export type BeamSupport = "cantilever" | "simply";

export interface BeamInput {
  support: BeamSupport;
  /** 弹性模量 E（GPa） */
  elasticModulusGpa: number;
  /** 截面宽度 b（mm） */
  widthMm: number;
  /** 截面高度 h（mm，受弯方向） */
  heightMm: number;
  /** 梁长 L（m） */
  lengthM: number;
  /** 集中载荷 F（N） */
  loadN: number;
}

export interface BeamResult {
  /** 截面惯性矩（m⁴） */
  inertiaM4: number;
  /** 截面惯性矩（cm⁴） */
  inertiaCm4: number;
  /** 截面惯性矩（mm⁴） */
  inertiaMm4: number;
  /** 最大挠度（mm） */
  deflectionMm: number;
  /** 最大弯矩（N·m） */
  maxMomentNm: number;
  /** 最大弯曲正应力（MPa） */
  maxStressMpa: number;
}

/** 矩形截面惯性矩 I = b·h³ / 12（输入单位一致即可，返回同单位四次方）。 */
export function rectangularInertia(width: number, height: number): number {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) throw new Error("input");
  return (width * Math.pow(height, 3)) / 12;
}

/**
 * 梁挠度与弯曲应力：
 * - 悬臂梁（固定端 + 自由端集中载荷）：δ = FL³/(3EI)，Mmax = FL
 * - 简支梁（跨中集中载荷）：δ = FL³/(48EI)，Mmax = FL/4
 * 最大应力 σ = Mmax·(h/2)/I。参数非法抛 "input"。
 */
export function beamDeflection(input: BeamInput): BeamResult {
  const { support, elasticModulusGpa, widthMm, heightMm, lengthM, loadN } = input;
  if (
    ![elasticModulusGpa, widthMm, heightMm, lengthM, loadN].every(Number.isFinite) ||
    elasticModulusGpa <= 0 ||
    widthMm <= 0 ||
    heightMm <= 0 ||
    lengthM <= 0 ||
    loadN <= 0
  ) {
    throw new Error("input");
  }
  const eMod = elasticModulusGpa * 1e9;
  const widthM = widthMm / 1000;
  const heightM = heightMm / 1000;
  const inertiaM4 = rectangularInertia(widthM, heightM);
  const deflectionM =
    support === "cantilever"
      ? (loadN * Math.pow(lengthM, 3)) / (3 * eMod * inertiaM4)
      : (loadN * Math.pow(lengthM, 3)) / (48 * eMod * inertiaM4);
  const maxMomentNm = support === "cantilever" ? loadN * lengthM : (loadN * lengthM) / 4;
  const maxStressPa = (maxMomentNm * (heightM / 2)) / inertiaM4;
  return {
    inertiaM4,
    inertiaCm4: inertiaM4 * 1e8,
    inertiaMm4: inertiaM4 * 1e12,
    deflectionMm: deflectionM * 1000,
    maxMomentNm,
    maxStressMpa: maxStressPa / 1e6,
  };
}
