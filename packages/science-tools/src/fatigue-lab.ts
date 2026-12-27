/**
 * 材料疲劳实验室：Basquin S–N 曲线、疲劳极限与 Miner 线性累积损伤。
 * S–N 关系：σa = σ_ref · (N / 10^6)^b，其中 b < 0 为对数斜率。
 */

export interface FatigueBlock {
  /** 应力幅 σa（MPa） */
  stressAmp: number;
  /** 循环次数 n */
  count: number;
}

export interface FatigueInput {
  /** 10^6 次循环对应的疲劳强度 σ_ref（MPa） */
  sRef: number;
  /** S–N 曲线斜率 b（-0.5 至 -0.02） */
  slope: number;
  /** 疲劳极限 σ_e（MPa），0 表示不设疲劳极限 */
  endurance: number;
  blocks: FatigueBlock[];
}

export interface FatigueBlockResult extends FatigueBlock {
  /** 该应力幅对应的失效循环数 N，无限寿命时为 Infinity */
  life: number;
  infinite: boolean;
  /** 该载荷块造成的损伤 n/N */
  damage: number;
}

export interface FatiguePoint {
  n: number;
  stress: number;
}

export interface FatigueResult {
  blocks: FatigueBlockResult[];
  totalDamage: number;
  failed: boolean;
  /** 剩余寿命比例 max(0, 1 - D) */
  remainingLife: number;
  /** 按当前载荷谱循环，预测失效时的谱块数（D = 0 时为 null） */
  blocksToFailure: number | null;
  snCurve: FatiguePoint[];
  sRef: number;
  slope: number;
  endurance: number;
}

/** 给定应力幅下由 Basquin 关系求失效循环数；低于疲劳极限返回 Infinity。 */
export function fatigueLife(stressAmp: number, sRef: number, slope: number, endurance: number): number {
  if (![stressAmp, sRef, slope, endurance].every((v) => Number.isFinite(v))) throw new Error("input");
  if (stressAmp <= 0 || stressAmp > 5000) throw new Error("input");
  if (sRef <= 0 || sRef > 2000) throw new Error("input");
  if (slope >= 0 || slope < -0.5 || slope > -0.02) throw new Error("input");
  if (endurance < 0 || endurance > 5000) throw new Error("input");
  if (endurance > 0 && stressAmp <= endurance) return Infinity;
  const life = 1e6 * Math.pow(stressAmp / sRef, 1 / slope);
  if (!Number.isFinite(life)) throw new Error("toolarge");
  return life;
}

export function solveFatigue(input: FatigueInput): FatigueResult {
  const { sRef, slope, endurance, blocks } = input;
  if (!Number.isFinite(sRef) || !Number.isFinite(slope) || !Number.isFinite(endurance)) throw new Error("input");
  if (sRef <= 0 || sRef > 2000) throw new Error("input");
  if (slope >= 0 || slope < -0.5 || slope > -0.02) throw new Error("input");
  if (endurance < 0 || endurance > sRef * 1.5) throw new Error("input");
  if (!Array.isArray(blocks) || blocks.length < 1 || blocks.length > 6) throw new Error("input");
  let totalDamage = 0;
  const results: FatigueBlockResult[] = [];
  for (const block of blocks) {
    if (!block || !Number.isFinite(block.stressAmp) || !Number.isFinite(block.count)) throw new Error("input");
    if (block.stressAmp <= 0 || block.stressAmp > 5000) throw new Error("input");
    if (block.count <= 0 || block.count > 1e9) throw new Error("input");
    const life = fatigueLife(block.stressAmp, sRef, slope, endurance);
    const infinite = !Number.isFinite(life);
    const damage = infinite ? 0 : block.count / life;
    totalDamage += damage;
    results.push({ stressAmp: block.stressAmp, count: block.count, life, infinite, damage });
  }
  if (!Number.isFinite(totalDamage)) throw new Error("toolarge");
  const snCurve: FatiguePoint[] = [];
  for (let i = 0; i <= 120; i += 1) {
    const exponent = 3 + (6 * i) / 120;
    const n = Math.pow(10, exponent);
    snCurve.push({ n, stress: sRef * Math.pow(n / 1e6, slope) });
  }
  return {
    blocks: results,
    totalDamage,
    failed: totalDamage >= 1,
    remainingLife: Math.max(0, 1 - totalDamage),
    blocksToFailure: totalDamage > 0 ? 1 / totalDamage : null,
    snCurve,
    sRef,
    slope,
    endurance,
  };
}
