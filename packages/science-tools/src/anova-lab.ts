/**
 * 方差分析与非参数检验实验室：单因素方差分析（组间/组内平方和、F 统计量、
 * 双侧 p 值、η²）与 Kruskal–Wallis 非参数检验（秩均值、结修正 H 统计量、
 * 卡方近似 p 值、ε²），同时给出各组描述统计与带抖动的散点条带图数据。
 */
import { chiSquarePValue, fTailP } from "./inference";

export interface AnovaInput {
  /** 各组样本（2–8 组，每组至少 2 个观测） */
  groups: number[][];
  /** 显著性水平 α */
  alpha: number;
}

export interface AnovaGroupStat {
  index: number;
  n: number;
  mean: number;
  sd: number;
  median: number;
  min: number;
  max: number;
  rankMean: number;
}

export interface AnovaResult {
  input: AnovaInput;
  k: number;
  totalN: number;
  groups: AnovaGroupStat[];
  grandMean: number;
  ssBetween: number;
  ssWithin: number;
  ssTotal: number;
  dfBetween: number;
  dfWithin: number;
  msBetween: number;
  msWithin: number;
  fStat: number;
  fP: number;
  eta2: number;
  anovaReject: boolean;
  kwH: number;
  kwTieCorrection: number;
  kwHCorrected: number;
  kwDf: number;
  kwP: number;
  epsilon2: number;
  kwReject: boolean;
  strip: { group: number; value: number; jitter: number; rank: number }[];
  yMin: number;
  yMax: number;
}

function validateAnova(input: AnovaInput): void {
  if (!Number.isFinite(input.alpha) || input.alpha < 0.001 || input.alpha > 0.25) throw new Error("input");
  if (!Array.isArray(input.groups) || input.groups.length < 2 || input.groups.length > 8) throw new Error("input");
  let total = 0;
  for (const g of input.groups) {
    if (!Array.isArray(g) || g.length < 2 || g.length > 60) throw new Error("input");
    if (g.some((v) => !Number.isFinite(v) || Math.abs(v) > 1e9)) throw new Error("input");
    total += g.length;
  }
  if (total > 240) throw new Error("input");
}

function medianOf(sorted: number[]): number {
  const n = sorted.length;
  const mid = Math.floor(n / 2);
  return n % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** 计算单因素方差分析与 Kruskal–Wallis 检验。 */
export function solveAnova(input: AnovaInput): AnovaResult {
  validateAnova(input);
  const k = input.groups.length;
  const flat: { group: number; value: number }[] = [];
  input.groups.forEach((g, gi) => {
    for (const v of g) flat.push({ group: gi, value: v });
  });
  const totalN = flat.length;
  const grandMean = flat.reduce((a, b) => a + b.value, 0) / totalN;

  let ssBetween = 0;
  let ssWithin = 0;
  const stats: AnovaGroupStat[] = input.groups.map((g, gi) => {
    const n = g.length;
    const mean = g.reduce((a, b) => a + b, 0) / n;
    let ss = 0;
    for (const v of g) ss += (v - mean) ** 2;
    ssBetween += n * (mean - grandMean) ** 2;
    ssWithin += ss;
    const sorted = g.slice().sort((a, b) => a - b);
    return {
      index: gi,
      n,
      mean,
      sd: Math.sqrt(ss / (n - 1)),
      median: medianOf(sorted),
      min: sorted[0]!,
      max: sorted[n - 1]!,
      rankMean: 0,
    };
  });
  const ssTotal = ssBetween + ssWithin;
  const dfBetween = k - 1;
  const dfWithin = totalN - k;
  const msBetween = ssBetween / dfBetween;
  const msWithin = ssWithin / dfWithin;
  let fStat: number;
  let fP: number;
  if (msWithin > 1e-18) {
    fStat = msBetween / msWithin;
    fP = fTailP(fStat, dfBetween, dfWithin);
  } else if (msBetween > 1e-18) {
    fStat = Number.POSITIVE_INFINITY;
    fP = 0;
  } else {
    fStat = 0;
    fP = 1;
  }
  const eta2 = ssTotal > 0 ? ssBetween / ssTotal : 0;

  // 秩（结取平均秩）
  const order = flat
    .map((item, idx) => ({ idx, value: item.value }))
    .sort((a, b) => a.value - b.value);
  const ranks = new Array<number>(totalN).fill(0);
  const tieGroups: number[] = [];
  let i = 0;
  while (i < totalN) {
    let j = i;
    while (j + 1 < totalN && order[j + 1]!.value === order[i]!.value) j += 1;
    const count = j - i + 1;
    const avgRank = (i + 1 + j + 1) / 2;
    for (let t = i; t <= j; t += 1) ranks[order[t]!.idx] = avgRank;
    if (count > 1) tieGroups.push(count);
    i = j + 1;
  }
  const rankSums = new Array<number>(k).fill(0);
  for (let idx = 0; idx < totalN; idx += 1) rankSums[flat[idx]!.group] += ranks[idx]!;
  for (const s of stats) s.rankMean = rankSums[s.index]! / s.n;

  let sumRankSq = 0;
  for (let g = 0; g < k; g += 1) sumRankSq += (rankSums[g]! * rankSums[g]!) / stats[g]!.n;
  const kwH = (12 / (totalN * (totalN + 1))) * sumRankSq - 3 * (totalN + 1);
  let tieSum = 0;
  for (const t of tieGroups) tieSum += t * t * t - t;
  const tieCorrection = 1 - tieSum / (totalN * totalN * totalN - totalN);
  const kwHCorrected = tieCorrection > 1e-12 ? kwH / tieCorrection : 0;
  const kwDf = k - 1;
  const kwP = kwHCorrected > 0 ? chiSquarePValue(kwHCorrected, kwDf) : 1;
  const epsilon2 = kwHCorrected / (totalN - 1);

  // 确定性抖动：按组内序号生成，落在 [-0.33, 0.33]
  const strip: { group: number; value: number; jitter: number; rank: number }[] = [];
  let cursor = 0;
  for (let g = 0; g < k; g += 1) {
    const n = stats[g]!.n;
    for (let j = 0; j < n; j += 1) {
      const idx = cursor + j;
      const frac = n > 1 ? j / (n - 1) : 0.5;
      const pattern = ((j * 7 + g * 3) % 5) / 4 - 0.5;
      strip.push({
        group: g,
        value: flat[idx]!.value,
        jitter: frac * 0.56 + pattern * 0.1 - 0.28,
        rank: ranks[idx]!,
      });
    }
    cursor += n;
  }
  const allValues = flat.map((f) => f.value);
  const yMin = Math.min(...allValues);
  const yMax = Math.max(...allValues);
  return {
    input,
    k,
    totalN,
    groups: stats,
    grandMean,
    ssBetween,
    ssWithin,
    ssTotal,
    dfBetween,
    dfWithin,
    msBetween,
    msWithin,
    fStat,
    fP,
    eta2,
    anovaReject: fP < input.alpha,
    kwH,
    kwTieCorrection: tieCorrection,
    kwHCorrected,
    kwDf,
    kwP,
    epsilon2,
    kwReject: kwP < input.alpha,
    strip,
    yMin,
    yMax,
  };
}
