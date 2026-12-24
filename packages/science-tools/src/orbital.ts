/** 霍曼转移轨道（纯函数）：共面圆轨道之间的双脉冲转移 Δv 与转移时间。 */

export type OrbitalBodyKey = "earth" | "moon" | "mars" | "sun";

export interface OrbitalBody {
  key: OrbitalBodyKey;
  /** 引力参数 μ（km³/s²） */
  mu: number;
}

/** 常用中心天体引力参数（km³/s²，来源为公开的天体常量表）。 */
export const ORBITAL_BODIES: OrbitalBody[] = [
  { key: "earth", mu: 398600.4418 },
  { key: "moon", mu: 4902.800066 },
  { key: "mars", mu: 42828.37 },
  { key: "sun", mu: 132712440018 },
];

export interface HohmannResult {
  /** 转移椭圆半长轴（km） */
  semiMajorAxis: number;
  circularStartSpeed: number;
  circularEndSpeed: number;
  /** 转移轨道在起点半径处的速度（km/s） */
  transferStartSpeed: number;
  /** 转移轨道在终点半径处的速度（km/s） */
  transferEndSpeed: number;
  dv1: number;
  dv2: number;
  totalDv: number;
  /** 转移飞行时间（s） */
  transferTimeS: number;
}

/**
 * 霍曼转移：mu（km³/s²）、r1 起始圆轨道半径（km）、r2 目标圆轨道半径（km）。
 * 半径从航天器质心到中心天体质心（含天体半径）；r1 可大于或小于 r2，结果对称。参数非法抛 "input"。
 */
export function hohmannTransfer(mu: number, r1Km: number, r2Km: number): HohmannResult {
  if (!Number.isFinite(mu) || !Number.isFinite(r1Km) || !Number.isFinite(r2Km) || mu <= 0 || r1Km <= 0 || r2Km <= 0) {
    throw new Error("input");
  }
  const semiMajorAxis = (r1Km + r2Km) / 2;
  const circular = (r: number): number => Math.sqrt(mu / r);
  const transfer = (r: number): number => Math.sqrt(mu * (2 / r - 1 / semiMajorAxis));
  const circularStartSpeed = circular(r1Km);
  const circularEndSpeed = circular(r2Km);
  const transferStartSpeed = transfer(r1Km);
  const transferEndSpeed = transfer(r2Km);
  const dv1 = Math.abs(transferStartSpeed - circularStartSpeed);
  const dv2 = Math.abs(circularEndSpeed - transferEndSpeed);
  const transferTimeS = Math.PI * Math.sqrt((semiMajorAxis * semiMajorAxis * semiMajorAxis) / mu);
  const values = [
    semiMajorAxis,
    circularStartSpeed,
    circularEndSpeed,
    transferStartSpeed,
    transferEndSpeed,
    dv1,
    dv2,
    transferTimeS,
  ];
  if (values.some((v) => !Number.isFinite(v))) throw new Error("input");
  return {
    semiMajorAxis,
    circularStartSpeed,
    circularEndSpeed,
    transferStartSpeed,
    transferEndSpeed,
    dv1,
    dv2,
    totalDv: dv1 + dv2,
    transferTimeS,
  };
}
