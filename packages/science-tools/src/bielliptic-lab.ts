/**
 * 双椭圆转移轨道实验室。
 * 由半径 r1 的圆轨道经远地点半径 rb（rb ≥ max(r1, r2)）的两段半椭圆转移到半径 r2 的圆轨道：
 * 第一次点火进入 (r1, rb) 转移椭圆，第二次在 rb 改变速度把近地点调到 r2，
 * 第三次在 r2 圆化。总速度增量与同半径霍曼转移比较；rb 等于较大半径时退化为霍曼转移。
 */

export interface BiEllipticInput {
  /** 引力参数 μ（km³/s²） */
  muKm3S2: number;
  /** 起始圆轨道半径 r1（km） */
  r1Km: number;
  /** 目标圆轨道半径 r2（km） */
  r2Km: number;
  /** 中间远地点半径 rb（km），需不小于 max(r1, r2) */
  rbKm: number;
}

export interface BiEllipticResult {
  input: BiEllipticInput;
  ascending: boolean;
  vc1KmS: number;
  vc2KmS: number;
  a1Km: number;
  a2Km: number;
  e1: number;
  e2: number;
  vPer1KmS: number;
  vApo1KmS: number;
  vPer2KmS: number;
  vApo2KmS: number;
  dv1KmS: number;
  dv2KmS: number;
  dv3KmS: number;
  totalDvKmS: number;
  hohmannDvKmS: number;
  savingsKmS: number;
  savingsPct: number;
  betterThanHohmann: boolean;
  transferTimeS: number;
  transferTimeDays: number;
  time1S: number;
  time2S: number;
  rbRatio: number;
}

export function solveBiElliptic(input: BiEllipticInput): BiEllipticResult {
  const { muKm3S2: mu, r1Km: r1, r2Km: r2 } = input;
  let rb = input.rbKm;
  const vals = [mu, r1, r2, rb];
  if (vals.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (mu <= 0 || mu > 1e9) throw new Error("input");
  if (r1 <= 0 || r2 <= 0 || r1 > 1e7 || r2 > 1e7) throw new Error("input");
  if (Math.abs(r2 - r1) <= 1e-6 * Math.max(r1, r2)) throw new Error("input");
  const maxR = Math.max(r1, r2);
  if (rb < maxR * (1 - 1e-9) || rb > 1e8) throw new Error("input");
  if (rb < maxR) rb = maxR;

  const ascending = r2 > r1;
  const vc1 = Math.sqrt(mu / r1);
  const vc2 = Math.sqrt(mu / r2);
  const a1 = (r1 + rb) / 2;
  const a2 = (r2 + rb) / 2;
  const vPer1 = Math.sqrt(mu * (2 / r1 - 1 / a1));
  const vApo1 = Math.sqrt(mu * (2 / rb - 1 / a1));
  const vPer2 = Math.sqrt(mu * (2 / r2 - 1 / a2));
  const vApo2 = Math.sqrt(mu * (2 / rb - 1 / a2));

  const dv1 = Math.abs(vPer1 - vc1);
  const dv2 = Math.abs(vApo2 - vApo1);
  const dv3 = Math.abs(vc2 - vPer2);
  const totalDv = dv1 + dv2 + dv3;

  const aH = (r1 + r2) / 2;
  const vH1 = Math.sqrt(mu * (2 / r1 - 1 / aH));
  const vH2 = Math.sqrt(mu * (2 / r2 - 1 / aH));
  const hohmannDv = Math.abs(vH1 - vc1) + Math.abs(vH2 - vc2);

  const halfPeriod = (a: number): number => Math.PI * Math.sqrt((a * a * a) / mu);
  const time1 = rb > r1 * (1 + 1e-9) ? halfPeriod(a1) : 0;
  const time2 = rb > r2 * (1 + 1e-9) ? halfPeriod(a2) : 0;
  const transferTimeS = time1 + time2;

  const savings = hohmannDv - totalDv;
  return {
    input: { ...input, rbKm: rb },
    ascending,
    vc1KmS: vc1,
    vc2KmS: vc2,
    a1Km: a1,
    a2Km: a2,
    e1: (rb - r1) / (rb + r1),
    e2: (rb - r2) / (rb + r2),
    vPer1KmS: vPer1,
    vApo1KmS: vApo1,
    vPer2KmS: vPer2,
    vApo2KmS: vApo2,
    dv1KmS: dv1,
    dv2KmS: dv2,
    dv3KmS: dv3,
    totalDvKmS: totalDv,
    hohmannDvKmS: hohmannDv,
    savingsKmS: savings,
    savingsPct: (savings / hohmannDv) * 100,
    betterThanHohmann: savings > 1e-9,
    transferTimeS,
    transferTimeDays: transferTimeS / 86400,
    time1S: time1,
    time2S: time2,
    rbRatio: rb / maxR,
  };
}
