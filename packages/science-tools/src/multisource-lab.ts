/**
 * 多水源环状管网节点水头平差实验室（纯函数）：
 * - 4 节点管网：节点 1、2 为定水头水源（H1、H2），节点 3、4 为用水节点（需求 Q3、Q4）；
 * - 5 根管段：1–3、1–4、2–3、2–4、3–4，各管水头损失 h = R·q·|q|（q 单位 L/s，h 单位 m）；
 * - 管段流量 q_ij = sign(H_i − H_j)·√(|H_i − H_j|/R_ij)；
 * - 未知节点水头 H3、H4 由节点 3、4 的连续性方程求解：
 *   f3 = q13 + q23 − q34 − Q3 = 0，f4 = q14 + q24 + q34 − Q4 = 0，2×2 牛顿法 + 回溯线搜索；
 * - 输出各管流量/水头损失、节点水头、两水源供水流量与倒灌判断、迭代次数与残差。
 */

export interface MultiSourceInput {
  /** 水源 1 定水头 H1（m，5–200） */
  h1M: number;
  /** 水源 2 定水头 H2（m，5–200） */
  h2M: number;
  /** 节点 3 用水量 Q3（L/s，0–500） */
  q3Lps: number;
  /** 节点 4 用水量 Q4（L/s，0–500） */
  q4Lps: number;
  /** 五根管段阻力系数（m/(L/s)²，1e-5–100）：1–3、1–4、2–3、2–4、3–4 */
  r13: number;
  r14: number;
  r23: number;
  r24: number;
  r34: number;
}

export interface MultiSourceFlows {
  q13: number;
  q14: number;
  q23: number;
  q24: number;
  q34: number;
}

export interface MultiSourceResult {
  input: MultiSourceInput;
  h3M: number;
  h4M: number;
  flows: MultiSourceFlows;
  /** 各管水头损失 R·q|q|（m，正表示沿定义方向 1→3、1→4、2→3、2→4、3→4 下降） */
  headLosses: MultiSourceFlows;
  qSource1Lps: number;
  qSource2Lps: number;
  totalSupplyLps: number;
  totalDemandLps: number;
  /** 节点 3、4 连续性残差（L/s） */
  residualLps: [number, number];
  iterations: number;
  converged: boolean;
  source1Backflow: boolean;
  source2Backflow: boolean;
  /** 最低水头节点（1–4）及水头值 */
  minHeadNode: 1 | 2 | 3 | 4;
  minHeadM: number;
}

function flowOf(dh: number, r: number): number {
  if (Math.abs(dh) < 1e-14) return 0;
  return Math.sign(dh) * Math.sqrt(Math.abs(dh) / r);
}

function derivOf(dh: number, r: number): number {
  const abs = Math.max(Math.abs(dh), 1e-12);
  return 0.5 / Math.sqrt(r * abs);
}

export function solveMultiSource(input: MultiSourceInput): MultiSourceResult {
  const { h1M: h1, h2M: h2, q3Lps: q3, q4Lps: q4, r13, r14, r23, r24, r34 } = input;
  const nums = [h1, h2, q3, q4, r13, r14, r23, r24, r34];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (h1 < 5 || h1 > 200 || h2 < 5 || h2 > 200) throw new Error("input");
  if (q3 < 0 || q3 > 500 || q4 < 0 || q4 > 500) throw new Error("input");
  if (q3 + q4 <= 0) throw new Error("input");
  for (const r of [r13, r14, r23, r24, r34]) {
    if (r < 1e-5 || r > 100) throw new Error("input");
  }

  const evalAt = (h3: number, h4: number) => {
    const q13 = flowOf(h1 - h3, r13);
    const q14 = flowOf(h1 - h4, r14);
    const q23 = flowOf(h2 - h3, r23);
    const q24 = flowOf(h2 - h4, r24);
    const q34 = flowOf(h3 - h4, r34);
    const f3 = q13 + q23 - q34 - q3;
    const f4 = q14 + q24 + q34 - q4;
    return { q13, q14, q23, q24, q34, f3, f4 };
  };

  let h3 = Math.min(h1, h2) - 1;
  let h4 = Math.min(h1, h2) - 1;
  let iterations = 0;
  let converged = false;
  let cur = evalAt(h3, h4);
  const tol = 1e-8;
  for (let iter = 1; iter <= 200; iter += 1) {
    iterations = iter;
    const norm = Math.hypot(cur.f3, cur.f4);
    if (norm < tol) {
      converged = true;
      break;
    }
    const g13 = derivOf(h1 - h3, r13);
    const g14 = derivOf(h1 - h4, r14);
    const g23 = derivOf(h2 - h3, r23);
    const g24 = derivOf(h2 - h4, r24);
    const g34 = derivOf(h3 - h4, r34);
    const a = -(g13 + g23 + g34);
    const b = g34;
    const c = g34;
    const d = -(g14 + g24 + g34);
    const det = a * d - b * c;
    if (!(Math.abs(det) > 1e-18)) break;
    const e = -cur.f3;
    const f = -cur.f4;
    let dh3 = (e * d - b * f) / det;
    let dh4 = (a * f - e * c) / det;
    // 单步最大水头变化限制，防止远离解时过冲
    const maxStep = 20;
    const stepSize = Math.max(Math.abs(dh3), Math.abs(dh4));
    if (stepSize > maxStep) {
      dh3 *= maxStep / stepSize;
      dh4 *= maxStep / stepSize;
    }
    let alpha = 1;
    let accepted = false;
    for (let ls = 0; ls < 40; ls += 1) {
      const tryH3 = h3 + alpha * dh3;
      const tryH4 = h4 + alpha * dh4;
      const cand = evalAt(tryH3, tryH4);
      const candNorm = Math.hypot(cand.f3, cand.f4);
      if (candNorm < norm * (1 + 1e-12) || candNorm < tol) {
        h3 = tryH3;
        h4 = tryH4;
        cur = cand;
        accepted = true;
        break;
      }
      alpha *= 0.5;
    }
    if (!accepted) {
      h3 += alpha * dh3;
      h4 += alpha * dh4;
      cur = evalAt(h3, h4);
    }
    if (Math.hypot(alpha * dh3, alpha * dh4) < 1e-11 && Math.hypot(cur.f3, cur.f4) < 1e-6) {
      converged = true;
      break;
    }
  }
  if (Math.hypot(cur.f3, cur.f4) < 1e-6) converged = true;

  const flows: MultiSourceFlows = {
    q13: cur.q13,
    q14: cur.q14,
    q23: cur.q23,
    q24: cur.q24,
    q34: cur.q34,
  };
  const headLosses: MultiSourceFlows = {
    q13: r13 * cur.q13 * Math.abs(cur.q13),
    q14: r14 * cur.q14 * Math.abs(cur.q14),
    q23: r23 * cur.q23 * Math.abs(cur.q23),
    q24: r24 * cur.q24 * Math.abs(cur.q24),
    q34: r34 * cur.q34 * Math.abs(cur.q34),
  };
  const qSource1 = cur.q13 + cur.q14;
  const qSource2 = cur.q23 + cur.q24;
  const heads: Array<{ node: 1 | 2 | 3 | 4; value: number }> = [
    { node: 1, value: h1 },
    { node: 2, value: h2 },
    { node: 3, value: h3 },
    { node: 4, value: h4 },
  ];
  let minNode = heads[0]!;
  for (const item of heads) if (item.value < minNode.value) minNode = item;

  return {
    input,
    h3M: h3,
    h4M: h4,
    flows,
    headLosses,
    qSource1Lps: qSource1,
    qSource2Lps: qSource2,
    totalSupplyLps: qSource1 + qSource2,
    totalDemandLps: q3 + q4,
    residualLps: [cur.f3, cur.f4],
    iterations,
    converged,
    source1Backflow: qSource1 < -1e-9,
    source2Backflow: qSource2 < -1e-9,
    minHeadNode: minNode.node,
    minHeadM: minNode.value,
  };
}
