/**
 * 群体遗传学模拟实验室（纯函数）：
 * - 单基因座双等位基因 A / a，随机交配后合子基因型频率服从 Hardy–Weinberg：AA = p²，Aa = 2pq，aa = q²；
 * - 生存力选择（相对适应度 wAA、wAa、waa）：选择后等位基因频率
 *   p' = (p²·wAA + p·q·wAa) / (p²·wAA + 2pq·wAa + q²·waa)，选择前后差 Δp = p' − p；
 * - 遗传漂变：有效群体大小 Ne > 0 时，每代在合子抽样阶段从 2Ne 个等位基因中按二项分布 Bin(2Ne, p') 抽样，
 *   使用可复现的 mulberry32 伪随机数发生器；Ne = 0 表示无限大群体（仅确定性选择）；
 * - 每代同时记录确定性选择期望轨迹 expectedP，便于与随机漂变轨迹对照；
 * - 输出最终等位基因频率、基因型频率、平均适应度、杂合度与固定代数（首次达到 p = 0 或 p = 1）。
 */

export interface FitnessSet {
  wAA: number;
  wAa: number;
  waa: number;
}

export interface GenotypeFreq {
  AA: number;
  Aa: number;
  aa: number;
}

export interface GeneticsInput {
  /** 初始等位基因 A 的频率 p0（0–1） */
  initialP: number;
  /** 模拟代数（1–500 的整数） */
  generations: number;
  /** AA 相对适应度（0–10） */
  fitnessAA: number;
  /** Aa 相对适应度（0–10） */
  fitnessAa: number;
  /** aa 相对适应度（0–10） */
  fitnessaa: number;
  /** 有效群体大小 Ne：0 表示无限大群体（无漂变），否则为 2–2000 的整数 */
  populationSize: number;
  /** 随机数种子（整数非负） */
  seed: number;
}

export interface GeneticsPoint {
  generation: number;
  /** 该代实际等位基因 A 频率 */
  p: number;
  q: number;
  /** 同起点确定性选择期望频率 */
  expectedP: number;
  meanFitness: number;
  heterozygosity: number;
  genotype: GenotypeFreq;
}

export interface SelectionStepResult {
  pNext: number;
  deltaP: number;
  meanFitness: number;
  genotype: GenotypeFreq;
}

export interface GeneticsResult {
  input: GeneticsInput;
  points: GeneticsPoint[];
  finalP: number;
  finalQ: number;
  deterministicFinalP: number;
  finalMeanFitness: number;
  finalHeterozygosity: number;
  finalGenotype: GenotypeFreq;
  fixed: boolean;
  /** 首次达到 0 或 1 的代数；未固定为 null */
  fixedAt: number | null;
  /** 初始第一代的选择增量 Δp */
  initialDeltaP: number;
}

const EPS = 1e-12;

function validateProbability(p: number, label = "p"): void {
  if (typeof p !== "number" || !Number.isFinite(p)) {
    throw new Error(label === "p" ? "input" : "input");
  }
  if (p < 0 || p > 1) throw new Error("input");
}

function validateFitness(w: FitnessSet): void {
  let sum = 0;
  for (const value of [w.wAA, w.wAa, w.waa]) {
    if (!Number.isFinite(value) || value < 0 || value > 10) throw new Error("input");
    sum += value;
  }
  if (sum <= 0) throw new Error("input");
}

function validateInput(input: GeneticsInput): void {
  validateProbability(input.initialP);
  if (!Number.isInteger(input.generations) || input.generations < 1 || input.generations > 500) {
    throw new Error("input");
  }
  validateFitness({ wAA: input.fitnessAA, wAa: input.fitnessAa, waa: input.fitnessaa });
  const ne = input.populationSize;
  if (!Number.isInteger(ne) || (ne !== 0 && (ne < 2 || ne > 2000))) throw new Error("input");
  if (!Number.isInteger(input.seed) || input.seed < 0 || input.seed > 2147483647) throw new Error("input");
}

/** 给定等位基因频率的 Hardy–Weinberg 基因型频率。 */
export function genotypeFrequencies(p: number): GenotypeFreq {
  validateProbability(p);
  const q = 1 - p;
  return { AA: p * p, Aa: 2 * p * q, aa: q * q };
}

/** 给定等位基因频率与相对适应度的平均适应度。 */
export function meanFitness(p: number, fitness: FitnessSet): number {
  validateProbability(p);
  validateFitness(fitness);
  const q = 1 - p;
  return p * p * fitness.wAA + 2 * p * q * fitness.wAa + q * q * fitness.waa;
}

/** 一代生存力选择：返回选择后频率、增量、选择前平均适应度与选择前基因型频率。 */
export function selectionStep(p: number, fitness: FitnessSet): SelectionStepResult {
  validateProbability(p);
  validateFitness(fitness);
  const q = 1 - p;
  const genotype = genotypeFrequencies(p);
  const wBar = p * p * fitness.wAA + 2 * p * q * fitness.wAa + q * q * fitness.waa;
  let pNext: number;
  if (p <= 0) pNext = 0;
  else if (p >= 1) pNext = 1;
  else pNext = (p * p * fitness.wAA + p * q * fitness.wAa) / wBar;
  return { pNext, deltaP: pNext - p, meanFitness: wBar, genotype };
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function binomialSample(trials: number, p: number, rng: () => number): number {
  if (p <= 0) return 0;
  if (p >= 1) return trials;
  let count = 0;
  for (let i = 0; i < trials; i += 1) {
    if (rng() < p) count += 1;
  }
  return count;
}

/** 运行确定性选择与（可选）遗传漂变模拟。 */
export function simulateGenetics(input: GeneticsInput): GeneticsResult {
  validateInput(input);
  const fitness: FitnessSet = { wAA: input.fitnessAA, wAa: input.fitnessAa, waa: input.fitnessaa };
  const ne = input.populationSize;
  const rng = mulberry32(input.seed);

  // 确定性期望轨迹
  const expected: number[] = [input.initialP];
  let pDet = input.initialP;
  for (let g = 0; g < input.generations; g += 1) {
    pDet = selectionStep(pDet, fitness).pNext;
    expected.push(pDet);
  }

  const points: GeneticsPoint[] = [];
  let p = input.initialP;
  let fixedAt: number | null = p <= 0 || p >= 1 ? 0 : null;
  const firstStep = selectionStep(p, fitness);

  for (let g = 0; g <= input.generations; g += 1) {
    const step = selectionStep(p, fitness);
    const q = 1 - p;
    points.push({
      generation: g,
      p,
      q,
      expectedP: expected[g]!,
      meanFitness: step.meanFitness,
      heterozygosity: 2 * p * q,
      genotype: step.genotype,
    });
    if (g === input.generations) break;
    let pAfter = step.pNext;
    if (ne > 0) {
      const count = binomialSample(2 * ne, pAfter, rng);
      pAfter = count / (2 * ne);
    }
    if (pAfter < EPS) pAfter = 0;
    if (pAfter > 1 - EPS) pAfter = 1;
    p = pAfter;
    if (fixedAt === null && (p <= 0 || p >= 1)) fixedAt = g + 1;
  }

  const last = points[points.length - 1]!;
  return {
    input: { ...input },
    points,
    finalP: last.p,
    finalQ: last.q,
    deterministicFinalP: expected[expected.length - 1]!,
    finalMeanFitness: last.meanFitness,
    finalHeterozygosity: last.heterozygosity,
    finalGenotype: last.genotype,
    fixed: fixedAt !== null,
    fixedAt,
    initialDeltaP: firstStep.deltaP,
  };
}
