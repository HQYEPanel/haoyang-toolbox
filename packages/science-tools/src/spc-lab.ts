/**
 * 统计过程控制与过程能力实验室：
 * 基于过程均值 μ、标准差 σ 与子组容量 n 计算 X̄–R 控制图中心线与上下限，
 * 生成 25 组受控子组样本（可选后 10 组出现均值漂移），并给出 Cp、Cpk、Cpm、
 * 过程劣质率 PPM、合格率与 σ 水平。
 */

import { normalCdf, normalPdf } from "./statistics";

export interface SpcInput {
  /** 过程均值 μ */
  mean: number;
  /** 过程标准差 σ（组内） */
  sigma: number;
  /** 子组容量 n（2–10 整数） */
  subgroupSize: number;
  /** 上规格限 USL */
  usl: number;
  /** 下规格限 LSL */
  lsl: number;
  /** 后 10 组子组均值的漂移（以 σ 为单位，0–3，仅影响控制图演示） */
  meanShiftSigma: number;
}

export interface SpcSubgroup {
  index: number;
  mean: number;
  range: number;
  meanOut: boolean;
  rangeOut: boolean;
}

export interface SpcDistributionPoint {
  x: number;
  pdf: number;
}

export type SpcStatus = "excellent" | "capable" | "marginal" | "incapable";

export interface SpcResult {
  input: SpcInput;
  /** 子组容量控制图系数 d2、d3 */
  d2: number;
  d3: number;
  clX: number;
  uclX: number;
  lclX: number;
  /** 子组极差均值 R̄ = d2·σ */
  rBar: number;
  uclR: number;
  lclR: number;
  subgroups: SpcSubgroup[];
  outMean: number;
  outRange: number;
  cp: number;
  cpu: number;
  cpl: number;
  cpk: number;
  /** 目标值 T = (USL+LSL)/2 */
  target: number;
  /** 偏离系数 k = |μ − T| / ((USL−LSL)/2) */
  offCenterK: number;
  /** 考虑均值偏移的 Taguchi 能力指数 Cpm */
  cpm: number;
  status: SpcStatus;
  /** 短期 σ 水平 = 3·Cpk */
  sigmaLevel: number;
  /** 超出规格限的期望 PPM */
  ppm: number;
  yieldPct: number;
  zUpper: number;
  zLower: number;
  /** 过程输出正态分布曲线（121 点） */
  distribution: SpcDistributionPoint[];
  /** 子组均值抽样分布曲线（81 点） */
  sampling: SpcDistributionPoint[];
}

const SUBGROUP_COUNT = 25;
const DRIFT_START = 15;
const D2_TABLE: Record<number, [number, number]> = {
  2: [1.128, 0.853],
  3: [1.693, 0.888],
  4: [2.059, 0.88],
  5: [2.326, 0.864],
  6: [2.534, 0.848],
  7: [2.704, 0.833],
  8: [2.847, 0.82],
  9: [2.97, 0.808],
  10: [3.078, 0.797],
};

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function validateSpc(input: SpcInput): void {
  const nums = [input.mean, input.sigma, input.subgroupSize, input.usl, input.lsl, input.meanShiftSigma];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (input.mean < -1e5 || input.mean > 1e5) throw new Error("input");
  if (input.sigma < 0.001 || input.sigma > 1e4) throw new Error("input");
  if (!Number.isInteger(input.subgroupSize) || input.subgroupSize < 2 || input.subgroupSize > 10) {
    throw new Error("input");
  }
  if (input.usl < -1e5 || input.usl > 1e5 || input.lsl < -1e5 || input.lsl > 1e5) throw new Error("input");
  if (input.usl <= input.lsl) throw new Error("input");
  if (input.usl - input.lsl < input.sigma * 0.5) throw new Error("input");
  if (input.meanShiftSigma < 0 || input.meanShiftSigma > 3) throw new Error("input");
}

/** 求解控制限、子组样本与过程能力指数。 */
export function solveSpc(input: SpcInput): SpcResult {
  validateSpc(input);
  const n = input.subgroupSize;
  const mu = input.mean;
  const sigma = input.sigma;
  const [d2, d3] = D2_TABLE[n]!;

  const clX = mu;
  const sigmaX = sigma / Math.sqrt(n);
  const uclX = mu + 3 * sigmaX;
  const lclX = mu - 3 * sigmaX;
  const rBar = d2 * sigma;
  const uclR = Math.max(0, rBar + 3 * d3 * sigma);
  const lclR = Math.max(0, rBar - 3 * d3 * sigma);

  const rand = mulberry32(20261220);
  const gauss = (): number => {
    const u1 = Math.max(rand(), 1e-12);
    const u2 = rand();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };

  const subgroups: SpcSubgroup[] = [];
  let outMean = 0;
  let outRange = 0;
  for (let s = 0; s < SUBGROUP_COUNT; s += 1) {
    const shift = s >= DRIFT_START ? input.meanShiftSigma * sigma : 0;
    let sum = 0;
    let min = Number.POSITIVE_INFINITY;
    let max = Number.NEGATIVE_INFINITY;
    for (let i = 0; i < n; i += 1) {
      const x = mu + shift + sigma * gauss();
      sum += x;
      if (x < min) min = x;
      if (x > max) max = x;
    }
    const mean = sum / n;
    const range = max - min;
    const meanOut = mean > uclX + 1e-9 || mean < lclX - 1e-9;
    const rangeOut = range > uclR + 1e-9 || range < lclR - 1e-9;
    if (meanOut) outMean += 1;
    if (rangeOut) outRange += 1;
    subgroups.push({ index: s + 1, mean, range, meanOut, rangeOut });
  }

  const cp = (input.usl - input.lsl) / (6 * sigma);
  const cpu = (input.usl - mu) / (3 * sigma);
  const cpl = (mu - input.lsl) / (3 * sigma);
  const cpk = Math.min(cpu, cpl);
  const target = (input.usl + input.lsl) / 2;
  const offCenterK = Math.abs(mu - target) / ((input.usl - input.lsl) / 2);
  const cpm = (input.usl - input.lsl) / (6 * Math.sqrt(sigma * sigma + (mu - target) ** 2));

  const status: SpcStatus = cpk >= 1.67 ? "excellent" : cpk >= 1.33 ? "capable" : cpk >= 1.0 ? "marginal" : "incapable";
  const zUpper = (input.usl - mu) / sigma;
  const zLower = (mu - input.lsl) / sigma;
  const ppm = (normalCdf(-zLower) + (1 - normalCdf(zUpper))) * 1e6;

  const lo = Math.min(input.lsl, mu - 4 * sigma);
  const hi = Math.max(input.usl, mu + 4 * sigma);
  const distribution: SpcDistributionPoint[] = [];
  for (let i = 0; i <= 120; i += 1) {
    const x = lo + ((hi - lo) * i) / 120;
    distribution.push({ x, pdf: normalPdf((x - mu) / sigma) / sigma });
  }
  const sampling: SpcDistributionPoint[] = [];
  // 覆盖 LCL − 0.6σx 到 UCL + 0.6σx（跨度 7.2σx），使子组均值分布居中于 CL 并覆盖控制限两侧
  for (let i = 0; i <= 80; i += 1) {
    const x = lclX - 0.6 * sigmaX + (7.2 * sigmaX * i) / 80;
    sampling.push({ x, pdf: normalPdf((x - clX) / sigmaX) / sigmaX });
  }

  return {
    input,
    d2,
    d3,
    clX,
    uclX,
    lclX,
    rBar,
    uclR,
    lclR,
    subgroups,
    outMean,
    outRange,
    cp,
    cpu,
    cpl,
    cpk,
    target,
    offCenterK,
    cpm,
    status,
    sigmaLevel: 3 * cpk,
    ppm,
    yieldPct: 100 - ppm / 1e4,
    zUpper,
    zLower,
    distribution,
    sampling,
  };
}
