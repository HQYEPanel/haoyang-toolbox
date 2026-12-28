/**
 * 霍曼转移轨道与轨道机动实验室。
 * 由半径为 r1 的起始圆轨道到半径为 r2 的目标圆轨道的双脉冲霍曼转移：
 * 计算两圆轨道速度、转移椭圆近/远点速度、两次速度增量、转移半长轴与偏心率、转移时间。
 */

export interface KeplerInput {
  /** 中心天体引力参数 μ（km³/s²） */
  muKm3S2: number;
  /** 起始圆轨道半径 r1（km） */
  r1Km: number;
  /** 目标圆轨道半径 r2（km） */
  r2Km: number;
}

export interface KeplerResult {
  input: KeplerInput;
  circularV1KmS: number;
  circularV2KmS: number;
  transferV1KmS: number;
  transferV2KmS: number;
  dv1KmS: number;
  dv2KmS: number;
  totalDvKmS: number;
  aTransferKm: number;
  eccentricity: number;
  radiusPeriKm: number;
  radiusApoKm: number;
  transferTimeS: number;
  ascending: boolean;
}

export function solveKepler(input: KeplerInput): KeplerResult {
  const { muKm3S2: mu, r1Km: r1, r2Km: r2 } = input;
  if ([mu, r1, r2].some((v) => !Number.isFinite(v))) throw new Error("input");
  if (mu < 1000 || mu > 1e8) throw new Error("input");
  if (r1 < 1000 || r1 > 1e6 || r2 < 1000 || r2 > 1e6) throw new Error("input");
  if (Math.abs(r1 - r2) < 1 || Math.abs(r1 - r2) / Math.max(r1, r2) < 1e-4) throw new Error("input");

  const ascending = r2 > r1;
  const rPeri = Math.min(r1, r2);
  const rApo = Math.max(r1, r2);
  const aT = (rPeri + rApo) / 2;
  const vPeri = Math.sqrt(mu * (2 / rPeri - 1 / aT));
  const vApo = Math.sqrt(mu * (2 / rApo - 1 / aT));
  const vC1 = Math.sqrt(mu / r1);
  const vC2 = Math.sqrt(mu / r2);
  let transferV1: number;
  let transferV2: number;
  let dv1: number;
  let dv2: number;
  if (ascending) {
    transferV1 = vPeri;
    transferV2 = vApo;
    dv1 = vPeri - vC1;
    dv2 = vC2 - vApo;
  } else {
    transferV1 = vApo;
    transferV2 = vPeri;
    dv1 = vC1 - vApo;
    dv2 = vPeri - vC2;
  }
  const transferTimeS = Math.PI * Math.sqrt((aT * aT * aT) / mu);
  const eccentricity = (rApo - rPeri) / (rApo + rPeri);

  return {
    input,
    circularV1KmS: vC1,
    circularV2KmS: vC2,
    transferV1KmS: transferV1,
    transferV2KmS: transferV2,
    dv1KmS: dv1,
    dv2KmS: dv2,
    totalDvKmS: dv1 + dv2,
    aTransferKm: aT,
    eccentricity,
    radiusPeriKm: rPeri,
    radiusApoKm: rApo,
    transferTimeS,
    ascending,
  };
}
