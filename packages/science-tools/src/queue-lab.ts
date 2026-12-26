/**
 * M/M/c 排队系统实验室（纯函数，Erlang C 公式）：
 * - 到达为泊松流（到达率 λ，单位可为任意时间基准，例如 个/小时），服务时间服从指数分布（单台服务率 μ），
 *   共有 c 个并行服务台，先到先服务，等待队列容量无限；
 * - 定义到达强度 a = λ/μ，利用率 ρ = a/c，稳态存在要求 ρ < 1，否则抛 "unstable"；
 * - 空闲概率：p0 = [ Σ_{n=0}^{c−1} a^n/n! + a^c/(c!(1−ρ)) ]⁻¹；
 * - Erlang C 等待概率 P_wait = a^c p0 / (c!(1−ρ)) = P(N ≥ c)；
 * - 平均排队人数 Lq = P_wait·ρ/(1−ρ)，平均等待时间 Wq = Lq/λ；
 * - 系统内平均人数 L = Lq + a，平均逗留时间 W = Wq + 1/μ；
 * - 系统中顾客数分布：n < c 时 p_n = p0·a^n/n!，n ≥ c 时 p_n = p0·(a^c/c!)·ρ^(n−c)。
 */

export interface QueueInput {
  /** 到达率 λ（> 0） */
  arrivalRate: number;
  /** 单台服务率 μ（> 0） */
  serviceRate: number;
  /** 并行服务台数量 c（1–16 的整数） */
  servers: number;
}

export interface QueueDistributionPoint {
  n: number;
  probability: number;
}

export interface QueueMetrics {
  arrivalRate: number;
  serviceRate: number;
  servers: number;
  /** 到达强度 a = λ / μ */
  offeredLoad: number;
  /** 服务台利用率 ρ = a / c */
  rho: number;
  /** 系统空闲概率 p0 */
  p0: number;
  /** Erlang C 等待概率 P(N ≥ c) */
  waitProbability: number;
  /** 平均排队人数 Lq */
  avgQueue: number;
  /** 平均排队等待时间 Wq（与到达率同一时间单位，例如小时） */
  avgWait: number;
  /** 系统内平均人数 L */
  avgNumber: number;
  /** 平均系统逗留时间 W */
  avgTimeInSystem: number;
  /** 系统中顾客数分布（n 从 0 起，尾部在 n 达到 60 或累计概率足够时截断） */
  distribution: QueueDistributionPoint[];
}

export interface QueueCurvePoint {
  arrivalRate: number;
  rho: number;
  waitProbability: number;
  avgWait: number;
  avgQueue: number;
}

export interface QueueCurveResult {
  servers: number;
  serviceRate: number;
  minLambda: number;
  maxLambda: number;
  points: QueueCurvePoint[];
}

function factorial(n: number): number {
  let out = 1;
  for (let i = 2; i <= n; i += 1) out *= i;
  return out;
}

function validateBasic(input: QueueInput): void {
  const { arrivalRate, serviceRate, servers } = input;
  if (!Number.isFinite(arrivalRate) || !Number.isFinite(serviceRate)) throw new Error("input");
  if (!Number.isInteger(servers) || servers < 1 || servers > 16) throw new Error("input");
  if (!(arrivalRate > 0 && arrivalRate <= 1e6)) throw new Error("input");
  if (!(serviceRate > 0 && serviceRate <= 1e6)) throw new Error("input");
}

/** 计算 M/M/c 排队指标；当 a ≥ c（ρ ≥ 1）时抛出 "unstable"。 */
export function queueMetrics(input: QueueInput): QueueMetrics {
  validateBasic(input);
  const { arrivalRate: lambda, serviceRate: mu, servers: c } = input;
  const a = lambda / mu;
  if (a >= c) throw new Error("unstable");
  const rho = a / c;

  let sum = 0;
  let term = 1;
  for (let n = 0; n < c; n += 1) {
    if (n > 0) term *= a / n;
    sum += term;
  }
  const aPowC = Math.pow(a, c);
  const tailTerm = aPowC / (factorial(c) * (1 - rho));
  const p0 = 1 / (sum + tailTerm);
  const waitProbability = tailTerm * p0;
  const avgQueue = (waitProbability * rho) / (1 - rho);
  const avgWait = avgQueue / lambda;
  const avgTimeInSystem = avgWait + 1 / mu;
  const avgNumber = lambda * avgTimeInSystem;

  const distribution: QueueDistributionPoint[] = [];
  let cumulative = 0;
  const baseTail = p0 * (aPowC / factorial(c));
  for (let n = 0; n <= 60; n += 1) {
    let probability: number;
    if (n < c) probability = p0 * (Math.pow(a, n) / factorial(n));
    else probability = baseTail * Math.pow(rho, n - c);
    distribution.push({ n, probability });
    cumulative += probability;
    if (n >= c + 8 && cumulative >= 0.99999999) break;
  }

  return {
    arrivalRate: lambda,
    serviceRate: mu,
    servers: c,
    offeredLoad: a,
    rho,
    p0,
    waitProbability,
    avgQueue,
    avgWait,
    avgNumber,
    avgTimeInSystem,
    distribution,
  };
}

/** 固定 μ 与 c，扫描到达率 λ 从 5% 到 98% 总服务能力时的等待时间曲线。 */
export function queueWaitCurve(input: Pick<QueueInput, "serviceRate" | "servers">, points = 81): QueueCurveResult {
  const { serviceRate, servers } = input;
  if (!Number.isFinite(serviceRate) || !(serviceRate > 0 && serviceRate <= 1e6)) throw new Error("input");
  if (!Number.isInteger(servers) || servers < 1 || servers > 16) throw new Error("input");
  if (!Number.isInteger(points) || points < 21 || points > 401) throw new Error("input");
  const capacity = servers * serviceRate;
  const minLambda = capacity * 0.05;
  const maxLambda = capacity * 0.98;
  const out: QueueCurvePoint[] = [];
  for (let i = 0; i < points; i += 1) {
    const lambda = minLambda + ((maxLambda - minLambda) * i) / (points - 1);
    const m = queueMetrics({ arrivalRate: lambda, serviceRate, servers });
    out.push({
      arrivalRate: lambda,
      rho: m.rho,
      waitProbability: m.waitProbability,
      avgWait: m.avgWait,
      avgQueue: m.avgQueue,
    });
  }
  return { servers, serviceRate, minLambda, maxLambda, points: out };
}
