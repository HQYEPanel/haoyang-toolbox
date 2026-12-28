/**
 * 结构可靠度 FORM（一次二阶矩 / 验算点法）与参数灵敏度实验室（纯函数）：
 * - 两个独立随机变量：抗力 R 与荷载效应 S，功能函数 g(R, S) = R − S；
 * - 分布可选正态或对数正态（给定均值 μ 与变异系数 δ）：正态 X = μ + σ·u；
 *   对数正态 X = exp(λ + ζ·u)，ζ = √ln(1+δ²)，λ = ln μ − ζ²/2（u 为标准正态变量）；
 * - 在独立标准正态空间 u 中用 Hasofer–Lind–Rackwitz–Fiessler（HL-RF）迭代求
 *   min ‖u‖ s.t. g(u) = 0：u_{k+1} = [(∇g·u_k − g)/‖∇g‖²]·∇g，β = ‖u*‖，Pf = Φ(−β)；
 * - 当 HL-RF 未收敛时回退到 u 平面角度扫描 + 二分求最小距离点；
 * - 输出设计验算点 (R*, S*)、方向余弦 α 与重要度 α²、中心点法 β0、β 对各变量均值/标准差的中心差分灵敏度，
 *   以及 u 平面上的极限状态曲线 g(u) = 0；
 * - 要求 g(0) > 0（即 μR > μS，失效概率小于 50%）。
 */

import { normalCdf } from "./statistics";

export type FormDist = "normal" | "lognormal";

export interface FormInput {
  /** 抗力均值 μR */
  muR: number;
  /** 抗力变异系数 δR（0.01–0.6） */
  covR: number;
  /** 荷载效应均值 μS */
  muS: number;
  /** 荷载效应变异系数 δS（0.01–0.6） */
  covS: number;
  /** 两个变量的分布类型 */
  dist: FormDist;
}

export interface FormResult {
  input: FormInput;
  beta: number;
  pf: number;
  betaCenter: number;
  iterations: number;
  solver: "hlrf" | "angle";
  designR: number;
  designS: number;
  uStar: [number, number];
  alpha: [number, number];
  importancePct: [number, number];
  sensitivity: { dMuR: number; dMuS: number; dSigmaR: number; dSigmaS: number };
  /** u 平面上的极限状态曲线 g(u) = 0（按 u2 采样） */
  curve: { u1: number; u2: number }[];
  uRange: number;
}

interface VarTransform {
  value: (u: number) => number;
  deriv: (u: number) => number;
}

function makeVar(mu: number, sigma: number, dist: FormDist): VarTransform {
  if (dist === "normal") {
    return { value: (u) => mu + sigma * u, deriv: () => sigma };
  }
  const delta = sigma / mu;
  const zeta = Math.sqrt(Math.log(1 + delta * delta));
  const lambda = Math.log(mu) - (zeta * zeta) / 2;
  return {
    value: (u) => Math.exp(lambda + zeta * u),
    deriv: (u) => zeta * Math.exp(lambda + zeta * u),
  };
}

interface CoreSolution {
  beta: number;
  u1: number;
  u2: number;
  iterations: number;
  solver: "hlrf" | "angle";
}

/** 角度扫描 + 二分（u 平面第一象限到第二象限的失效方向，θ ∈ [π/2, π]） */
function angleSolve(rv: VarTransform, sv: VarTransform): CoreSolution {
  const gDir = (theta: number, beta: number): number => rv.value(beta * Math.cos(theta)) - sv.value(beta * Math.sin(theta));
  const betaAt = (theta: number): number => {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 80 && gDir(theta, hi) > 0; i += 1) hi *= 2;
    if (gDir(theta, hi) > 0) return Number.POSITIVE_INFINITY;
    for (let i = 0; i < 80; i += 1) {
      const mid = (lo + hi) / 2;
      if (gDir(theta, mid) > 0) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  };
  let bestTheta = Math.PI / 2;
  let bestBeta = Number.POSITIVE_INFINITY;
  const coarse = 360;
  for (let i = 0; i <= coarse; i += 1) {
    const theta = Math.PI / 2 + (Math.PI / 2) * (i / coarse);
    const beta = betaAt(theta);
    if (beta < bestBeta) {
      bestBeta = beta;
      bestTheta = theta;
    }
  }
  // 局部细化
  const delta = Math.PI / 2 / coarse;
  let loT = Math.max(Math.PI / 2, bestTheta - delta);
  let hiT = Math.min(Math.PI, bestTheta + delta);
  for (let i = 0; i < 60; i += 1) {
    const t1 = loT + (hiT - loT) / 3;
    const t2 = hiT - (hiT - loT) / 3;
    const b1 = betaAt(t1);
    const b2 = betaAt(t2);
    if (b1 < b2) hiT = t2;
    else loT = t1;
  }
  const theta = (loT + hiT) / 2;
  const beta = betaAt(theta);
  return { beta, u1: beta * Math.cos(theta), u2: beta * Math.sin(theta), iterations: 0, solver: "angle" };
}

function hlrfSolve(rv: VarTransform, sv: VarTransform): CoreSolution {
  let u1 = 0;
  let u2 = 0;
  let iterations = 0;
  let ok = false;
  for (let iter = 1; iter <= 100; iter += 1) {
    iterations = iter;
    const g = rv.value(u1) - sv.value(u2);
    const g1 = rv.deriv(u1);
    const g2 = -sv.deriv(u2);
    const n2 = g1 * g1 + g2 * g2;
    if (!(n2 > 0)) break;
    const lam = (g1 * u1 + g2 * u2 - g) / n2;
    const n1 = lam * g1;
    const n2u = lam * g2;
    if (!Number.isFinite(n1) || !Number.isFinite(n2u)) break;
    const change = Math.hypot(n1 - u1, n2u - u2);
    u1 = n1;
    u2 = n2u;
    const gNew = rv.value(u1) - sv.value(u2);
    if (Math.abs(gNew) < 1e-9 && change < 1e-10) {
      ok = true;
      break;
    }
  }
  if (!ok) {
    const gFinal = rv.value(u1) - sv.value(u2);
    if (Math.abs(gFinal) < 1e-7) ok = true;
  }
  if (ok) {
    const beta = Math.hypot(u1, u2);
    return { beta, u1, u2, iterations, solver: "hlrf" };
  }
  const fb = angleSolve(rv, sv);
  return { beta: fb.beta, u1: fb.u1, u2: fb.u2, iterations, solver: "angle" };
}

function solveCore(muR: number, sigmaR: number, muS: number, sigmaS: number, dist: FormDist): CoreSolution {
  const rv = makeVar(muR, sigmaR, dist);
  const sv = makeVar(muS, sigmaS, dist);
  return hlrfSolve(rv, sv);
}

export function solveForm(input: FormInput): FormResult {
  const { muR, covR, muS, covS, dist } = input;
  if ([muR, covR, muS, covS].some((v) => !Number.isFinite(v))) throw new Error("input");
  if (dist !== "normal" && dist !== "lognormal") throw new Error("input");
  if (muR < 1 || muR > 1e7 || muS < 1 || muS > 1e7) throw new Error("input");
  if (covR < 0.01 || covR > 0.6 || covS < 0.01 || covS > 0.6) throw new Error("input");
  if (!(muR > muS)) throw new Error("input");

  const sigmaR = muR * covR;
  const sigmaS = muS * covS;
  const betaCenter = (muR - muS) / Math.sqrt(sigmaR * sigmaR + sigmaS * sigmaS);
  const core = solveCore(muR, sigmaR, muS, sigmaS, dist);
  const beta = core.beta;
  if (!Number.isFinite(beta) || beta <= 0) throw new Error("input");

  const rv = makeVar(muR, sigmaR, dist);
  const sv = makeVar(muS, sigmaS, dist);
  const designR = rv.value(core.u1);
  const designS = sv.value(core.u2);
  const alpha1 = core.u1 / beta;
  const alpha2 = core.u2 / beta;

  // 灵敏度：β 对均值与标准差的中心差分（σ 与 μ 独立变动，由内层重新构造分布）
  const betaWith = (mr: number, sr: number, ms: number, ss: number): number => {
    const sol = solveCore(mr, sr, ms, ss, dist);
    return sol.beta;
  };
  const hMuR = Math.max(1e-6, muR * 1e-5);
  const hMuS = Math.max(1e-6, muS * 1e-5);
  const hSigR = Math.max(1e-6, sigmaR * 1e-5);
  const hSigS = Math.max(1e-6, sigmaS * 1e-5);
  const dMuR = (betaWith(muR + hMuR, sigmaR, muS, sigmaS) - betaWith(muR - hMuR, sigmaR, muS, sigmaS)) / (2 * hMuR);
  const dMuS = (betaWith(muR, sigmaR, muS + hMuS, sigmaS) - betaWith(muR, sigmaR, muS - hMuS, sigmaS)) / (2 * hMuS);
  const dSigmaR = (betaWith(muR, sigmaR + hSigR, muS, sigmaS) - betaWith(muR, sigmaR - hSigR, muS, sigmaS)) / (2 * hSigR);
  const dSigmaS = (betaWith(muR, sigmaR, muS, sigmaS + hSigS) - betaWith(muR, sigmaR, muS, sigmaS - hSigS)) / (2 * hSigS);

  const uRange = Math.min(12, Math.max(1.5, 1.35 * Math.max(1, beta, Math.abs(core.u1), Math.abs(core.u2))));
  const curve: { u1: number; u2: number }[] = [];
  const dR = rv;
  const dS = sv;
  // 由 u2 求 g=0 上的 u1：R(u1) = S(u2) → 数值反解（对两种分布 u1 有闭式，数值二分更通用）
  const u1At = (u2: number): number => {
    const target = dS.value(u2);
    let lo = -40;
    let hi = 40;
    for (let i = 0; i < 90; i += 1) {
      const mid = (lo + hi) / 2;
      if (dR.value(mid) < target) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  };
  for (let i = 0; i <= 80; i += 1) {
    const u2 = -uRange + (2 * uRange * i) / 80;
    curve.push({ u1: u1At(u2), u2 });
  }

  return {
    input,
    beta,
    pf: normalCdf(-beta),
    betaCenter,
    iterations: core.iterations,
    solver: core.solver,
    designR,
    designS,
    uStar: [core.u1, core.u2],
    alpha: [alpha1, alpha2],
    importancePct: [alpha1 * alpha1 * 100, alpha2 * alpha2 * 100],
    sensitivity: { dMuR, dMuS, dSigmaR, dSigmaS },
    curve,
    uRange,
  };
}
