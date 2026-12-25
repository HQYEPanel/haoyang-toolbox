/** 欧拉压杆屈曲（纯函数）：不同端部约束下细长矩形截面杆的临界屈曲载荷 Pcr = π²EI_min/(KL)²。 */

import { rectangularInertia } from "./beam";

export type BucklingEnd = "pinned" | "fixed-fixed" | "fixed-pinned" | "cantilever";

/** 不同端部约束的长度系数 K（欧拉公式）。 */
export const BUCKLING_EFFECTIVE_LENGTH: Record<BucklingEnd, number> = {
  pinned: 1,
  "fixed-fixed": 0.5,
  "fixed-pinned": 0.699,
  cantilever: 2,
};

export interface BucklingInput {
  end: BucklingEnd;
  /** 弹性模量 E（GPa） */
  elasticModulusGpa: number;
  /** 截面宽度 b（mm） */
  widthMm: number;
  /** 截面高度 h（mm） */
  heightMm: number;
  /** 杆长 L（m） */
  lengthM: number;
}

export interface BucklingResult {
  effectiveLengthFactor: number;
  /** 计算长度 KL（m） */
  effectiveLengthM: number;
  /** 绕最弱主轴的截面惯性矩（m⁴） */
  inertiaM4: number;
  inertiaMm4: number;
  /** 临界屈曲载荷（N） */
  criticalLoadN: number;
  /** 临界屈曲载荷（kN） */
  criticalLoadKn: number;
}

/**
 * 欧拉压杆屈曲：仅适用于细长杆（临界应力低于比例极限）且两端理想约束；
 * 矩形截面取 b·h³/12 与 h·b³/12 中的较小值（绕最弱主轴屈曲）。参数非法抛 "input"。
 */
export function eulerBuckling(input: BucklingInput): BucklingResult {
  const { end, elasticModulusGpa, widthMm, heightMm, lengthM } = input;
  if (!Object.hasOwn(BUCKLING_EFFECTIVE_LENGTH, end)) throw new Error("input");
  if (
    ![elasticModulusGpa, widthMm, heightMm, lengthM].every(Number.isFinite) ||
    elasticModulusGpa <= 0 ||
    widthMm <= 0 ||
    heightMm <= 0 ||
    lengthM <= 0
  ) {
    throw new Error("input");
  }
  const eMod = elasticModulusGpa * 1e9;
  const widthM = widthMm / 1000;
  const heightM = heightMm / 1000;
  const inertiaM4 = Math.min(rectangularInertia(widthM, heightM), rectangularInertia(heightM, widthM));
  const factor = BUCKLING_EFFECTIVE_LENGTH[end];
  const effectiveLengthM = factor * lengthM;
  const criticalLoadN = (Math.PI * Math.PI * eMod * inertiaM4) / (effectiveLengthM * effectiveLengthM);
  const inertiaMm4 = inertiaM4 * 1e12;
  if (!Number.isFinite(criticalLoadN) || criticalLoadN <= 0 || !Number.isFinite(inertiaMm4)) {
    throw new Error("input");
  }
  return {
    effectiveLengthFactor: factor,
    effectiveLengthM,
    inertiaM4,
    inertiaMm4,
    criticalLoadN,
    criticalLoadKn: criticalLoadN / 1000,
  };
}
