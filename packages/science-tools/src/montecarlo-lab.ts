/**
 * Monte Carlo 结构可靠度实验室。
 * 抗力 R 与荷载效应 S 可取正态或对数正态分布，按给定变异系数与确定种子
 * 生成可复现的独立样本，用安全余量 g = R − S 统计失效概率 Pf、
 * 可靠指标 β = −Φ⁻¹(Pf)、95% 置信区间，并与解析解对照。
 * 随机数采用 Park–Miller MINSTD 线性同余发生器与 Box–Muller 变换。
 */
import { normalCdf, standardNormalQuantile } from "./statistics";

export type ReliabilityDist = "normal" | "lognormal";

export interface MonteCarloInput {
  /** 抗力均值 μR */
  muR: number;
  /** 抗力变异系数 δR */
  covR: number;
  /** 荷载效应均值 μS */
  muS: number;
  /** 荷载效应变异系数 δS */
  covS: number;
  /** 概率分布类型 */
  dist: ReliabilityDist;
  /** 抽样次数 N */
  samples: number;
  /** 随机种子（正整数） */
  seed: number;
}

export interface ReliabilityBin {
  lo: number;
  hi: number;
  count: number;
  failures: number;
}

export interface MonteCarloResult {
  input: MonteCarloInput;
  failures: number;
  pfMc: number;
  betaMc: number | null;
  pfExact: number;
  betaExact: number;
  pfErrorPct: number | null;
  betaError: number | null;
  ciLow: number;
  ciHigh: number;
  gMean: number;
  gStd: number;
  rSampleMean: number;
  sSampleMean: number;
  gMin: number;
  gMax: number;
  zeroInRange: boolean;
  bins: ReliabilityBin[];
}

const M = 2147483647;
const A = 48271;

function makeUniform(seed: number): () => number {
  let state = seed % M;
  if (state <= 0) state += M - 1;
  return () => {
    state = (A * state) % M;
    return state / M;
  };
}

function makeNormal(rand: () => number): () => number {
  let spare: number | null = null;
  return () => {
    if (spare !== null) {
      const s = spare;
      spare = null;
      return s;
    }
    const u1 = Math.max(1e-12, rand());
    const u2 = rand();
    const mag = Math.sqrt(-2 * Math.log(u1));
    const z0 = mag * Math.cos(2 * Math.PI * u2);
    spare = mag * Math.sin(2 * Math.PI * u2);
    return z0;
  };
}

export function solveMonteCarlo(input: MonteCarloInput): MonteCarloResult {
  const { muR, covR, muS, covS, dist, samples, seed } = input;
  const nums = [muR, covR, muS, covS, samples, seed];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (dist !== "normal" && dist !== "lognormal") throw new Error("input");
  if (muR <= 0 || muR > 1e9 || muS <= 0 || muS > 1e9) throw new Error("input");
  if (covR < 0.01 || covR > 0.6 || covS < 0.01 || covS > 0.6) throw new Error("input");
  if (!Number.isInteger(samples) || samples < 100 || samples > 200000) throw new Error("input");
  if (!Number.isInteger(seed) || seed < 1 || seed > M - 1) throw new Error("input");

  const rand = makeUniform(seed);
  const normal = makeNormal(rand);
  let lnMuR = 0; let lnSigR = 0; let lnMuS = 0; let lnSigS = 0;
  if (dist === "lognormal") {
    lnSigR = Math.sqrt(Math.log(1 + covR * covR));
    lnSigS = Math.sqrt(Math.log(1 + covS * covS));
    lnMuR = Math.log(muR) - 0.5 * lnSigR * lnSigR;
    lnMuS = Math.log(muS) - 0.5 * lnSigS * lnSigS;
  }

  const sigR = covR * muR;
  const sigS = covS * muS;
  const betaExact = dist === "normal"
    ? (muR - muS) / Math.sqrt(sigR * sigR + sigS * sigS)
    : (lnMuR - lnMuS) / Math.sqrt(lnSigR * lnSigR + lnSigS * lnSigS);
  const pfExact = normalCdf(-betaExact);

  const gValues = new Float64Array(samples);
  let sumG = 0;
  let sumG2 = 0;
  let sumR = 0;
  let sumS = 0;
  let failures = 0;
  let gMin = Infinity;
  let gMax = -Infinity;
  for (let i = 0; i < samples; i += 1) {
    const z1 = normal();
    const z2 = normal();
    const r = dist === "normal" ? muR + sigR * z1 : Math.exp(lnMuR + lnSigR * z1);
    const s = dist === "normal" ? muS + sigS * z2 : Math.exp(lnMuS + lnSigS * z2);
    const g = r - s;
    gValues[i] = g;
    sumG += g;
    sumG2 += g * g;
    sumR += r;
    sumS += s;
    if (g <= 0) failures += 1;
    if (g < gMin) gMin = g;
    if (g > gMax) gMax = g;
  }
  const pfMc = failures / samples;
  const betaMc = pfMc > 0 && pfMc < 1 ? -standardNormalQuantile(pfMc) : null;
  const z = 1.959963984540054;
  const denom = 1 + (z * z) / samples;
  const center = (pfMc + (z * z) / (2 * samples)) / denom;
  const half = (z / denom) * Math.sqrt((pfMc * (1 - pfMc)) / samples + (z * z) / (4 * samples * samples));
  const ciLow = Math.max(0, center - half);
  const ciHigh = Math.min(1, center + half);
  const gMean = sumG / samples;
  const gStd = Math.sqrt(Math.max(0, sumG2 / samples - gMean * gMean));

  const binCount = 24;
  const span = Math.max(1e-9, gMax - gMin);
  const bins: ReliabilityBin[] = [];
  for (let k = 0; k < binCount; k += 1) {
    bins.push({
      lo: gMin + (span * k) / binCount,
      hi: gMin + (span * (k + 1)) / binCount,
      count: 0,
      failures: 0,
    });
  }
  for (let i = 0; i < samples; i += 1) {
    const g = gValues[i]!;
    const idx = Math.min(binCount - 1, Math.max(0, Math.floor(((g - gMin) / span) * binCount)));
    const b = bins[idx]!;
    b.count += 1;
    if (g <= 0) b.failures += 1;
  }

  return {
    input,
    failures,
    pfMc,
    betaMc,
    pfExact,
    betaExact,
    pfErrorPct: pfExact > 1e-15 ? ((pfMc - pfExact) / pfExact) * 100 : null,
    betaError: betaMc !== null ? betaMc - betaExact : null,
    ciLow,
    ciHigh,
    gMean,
    gStd,
    rSampleMean: sumR / samples,
    sSampleMean: sumS / samples,
    gMin,
    gMax,
    zeroInRange: gMin <= 0 && gMax >= 0,
    bins,
  };
}
