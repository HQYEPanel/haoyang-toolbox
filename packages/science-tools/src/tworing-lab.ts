/**
 * 双环管网 Hardy Cross 平差实验室。
 * 管网：A 进水 Q，经 p1(A→B)、p2(A→C) 分成两路；p5 为 B、C 间连管；
 * p3(B→D)、p4(C→D) 汇合后由 D 流出 Q。各管水头损失 h_i = r_i Q_i abs(Q_i)。
 * 回路 I：A→B→C→A，回路 II：B→D→C→B，未知量取 q1 与 q5，其余由连续性确定：
 * q2 = Q − q1，q3 = q1 − q5，q4 = Q − q1 + q5。
 * 对两个回路闭合差方程用 2×2 Newton 迭代，由初始均分 (q1 = Q/2, q5 = 0) 出发。
 */

export interface TwoRingInput {
  /** 总流量 Q（m³/s） */
  flowM3S: number;
  /** 各管阻力系数 r（s²/m⁵） */
  r1: number;
  r2: number;
  r3: number;
  r4: number;
  r5: number;
}

export interface TwoRingHistoryPoint {
  iter: number;
  closure1: number;
  closure2: number;
  q1: number;
  q5: number;
}

export interface TwoRingResult {
  input: TwoRingInput;
  flows: { q1: number; q2: number; q3: number; q4: number; q5: number };
  headLosses: { h1: number; h2: number; h3: number; h4: number; h5: number };
  absHeadLosses: { h1: number; h2: number; h3: number; h4: number; h5: number };
  totalHeadLossM: number;
  nodeHeads: { a: number; b: number; c: number; d: number };
  iterations: number;
  converged: boolean;
  initialClosure: { c1: number; c2: number };
  finalClosure: { c1: number; c2: number };
  history: TwoRingHistoryPoint[];
}

const TOL = 1e-9;

export function solveTwoRing(input: TwoRingInput): TwoRingResult {
  const { flowM3S: Q, r1, r2, r3, r4, r5 } = input;
  const vals = [Q, r1, r2, r3, r4, r5];
  if (vals.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (Q <= 0 || Q > 1e4) throw new Error("input");
  if ([r1, r2, r3, r4, r5].some((r) => r <= 0 || r > 1e7)) throw new Error("input");

  let q1 = Q / 2;
  let q5 = 0;
  const history: TwoRingHistoryPoint[] = [];
  let iteration = 0;
  let converged = false;

  const residual = (): { f1: number; f2: number; q2: number; q3: number; q4: number } => {
    const q2 = Q - q1;
    const q3 = q1 - q5;
    const q4 = Q - q1 + q5;
    const f1 = r1 * q1 * Math.abs(q1) + r5 * q5 * Math.abs(q5) - r2 * q2 * Math.abs(q2);
    const f2 = r3 * q3 * Math.abs(q3) - r4 * q4 * Math.abs(q4) - r5 * q5 * Math.abs(q5);
    return { f1, f2, q2, q3, q4 };
  };

  let cur = residual();
  history.push({ iter: 0, closure1: cur.f1, closure2: cur.f2, q1, q5 });
  const initialClosure = { c1: cur.f1, c2: cur.f2 };

  for (let step = 0; step < 60; step += 1) {
    const { f1, f2, q2, q3, q4 } = cur;
    if (Math.abs(f1) < TOL && Math.abs(f2) < TOL) {
      converged = true;
      break;
    }
    const aq1 = Math.max(Math.abs(q1), 1e-12);
    const aq2 = Math.max(Math.abs(q2), 1e-12);
    const aq3 = Math.max(Math.abs(q3), 1e-12);
    const aq4 = Math.max(Math.abs(q4), 1e-12);
    const aq5 = Math.max(Math.abs(q5), 1e-12);
    const j11 = 2 * r1 * aq1 + 2 * r2 * aq2;
    const j12 = 2 * r5 * aq5;
    const j21 = 2 * r3 * aq3 + 2 * r4 * aq4;
    const j22 = -(j21 + 2 * r5 * aq5);
    const det = j11 * j22 - j12 * j21;
    if (Math.abs(det) < 1e-18) break;
    const dq1 = (-f1 * j22 + f2 * j12) / det;
    const dq5 = (-j11 * f2 + j21 * f1) / det;
    q1 += dq1;
    q5 += dq5;
    iteration += 1;
    cur = residual();
    history.push({ iter: iteration, closure1: cur.f1, closure2: cur.f2, q1, q5 });
  }
  if (!converged && Math.abs(cur.f1) < 1e-7 && Math.abs(cur.f2) < 1e-7) converged = true;

  const q2 = Q - q1;
  const q3 = q1 - q5;
  const q4 = Q - q1 + q5;
  const hl = (r: number, q: number): number => r * q * Math.abs(q);
  const h1 = hl(r1, q1);
  const h2 = hl(r2, q2);
  const h3 = hl(r3, q3);
  const h4 = hl(r4, q4);
  const h5 = hl(r5, q5);
  const totalHeadLossM = h1 + h3;
  const nodeHeads = { a: totalHeadLossM, b: totalHeadLossM - h1, c: totalHeadLossM - h2, d: 0 };

  return {
    input,
    flows: { q1, q2, q3, q4, q5 },
    headLosses: { h1, h2, h3, h4, h5 },
    absHeadLosses: {
      h1: Math.abs(h1),
      h2: Math.abs(h2),
      h3: Math.abs(h3),
      h4: Math.abs(h4),
      h5: Math.abs(h5),
    },
    totalHeadLossM,
    nodeHeads,
    iterations: iteration,
    converged,
    initialClosure,
    finalClosure: { c1: cur.f1, c2: cur.f2 },
    history,
  };
}
