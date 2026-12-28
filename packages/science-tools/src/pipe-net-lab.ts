/**
 * 环状管网 Hardy Cross 平差实验室。
 * 四边形单环管网：节点 1 为水源（注入 Qs）、节点 3 为出水点（抽取 Qs）；
 * 管段按顺时针 1→2→3→4→1 编号 1–4，水头损失 h = r·Q·|Q|。
 * 初始流量按两条路径各 Qs/2 分配，逐次校正 ΔQ = −ΣrQ|Q| / (2Σr|Q|) 直至闭合差收敛。
 */

export interface PipeNetInput {
  /** 管段 1-2 阻力系数 r1（水头损失 h = r·Q²，单位 s²/m⁵） */
  r1: number;
  /** 管段 2-3 阻力系数 r2 */
  r2: number;
  /** 管段 3-4 阻力系数 r3 */
  r3: number;
  /** 管段 4-1 阻力系数 r4 */
  r4: number;
  /** 节点流量 Qs（m³/s，节点 1 注入、节点 3 抽出） */
  flowM3S: number;
}

export interface PipeNetResult {
  input: PipeNetInput;
  /** 各管段流量（m³/s，顺时针为正） */
  flows: number[];
  absFlows: number[];
  /** 各管段沿顺时针的水头损失（m，带符号） */
  signedHeadLosses: number[];
  absHeadLosses: number[];
  totalHeadLossM: number;
  iterations: number;
  converged: boolean;
  initialClosure: number;
  finalClosure: number;
  history: { iter: number; delta: number; closure: number }[];
}

export function solvePipeNet(input: PipeNetInput): PipeNetResult {
  const { r1, r2, r3, r4, flowM3S: qs } = input;
  const rs = [r1, r2, r3, r4];
  if ([r1, r2, r3, r4, qs].some((v) => !Number.isFinite(v))) throw new Error("input");
  for (const r of rs) {
    if (r < 1 || r > 20000) throw new Error("input");
  }
  if (qs < 0.005 || qs > 5) throw new Error("input");

  const Q = [qs / 2, qs / 2, -qs / 2, -qs / 2];
  const closureOf = (q: number[]): number => q.reduce((s, v, i) => s + rs[i]! * v * Math.abs(v), 0);
  const initialClosure = closureOf(Q);
  const history: { iter: number; delta: number; closure: number }[] = [];
  let converged = false;
  let iter = 0;
  for (let k = 1; k <= 60; k += 1) {
    iter = k;
    const S = closureOf(Q);
    const D = Q.reduce((s, v, i) => s + 2 * rs[i]! * Math.abs(v), 0);
    if (D < 1e-15) {
      converged = true;
      break;
    }
    const delta = -S / D;
    for (let i = 0; i < 4; i += 1) Q[i] = Q[i]! + delta;
    history.push({ iter: k, delta, closure: closureOf(Q) });
    if (Math.abs(delta) < 1e-11) {
      converged = true;
      break;
    }
  }
  if (Math.abs(closureOf(Q)) < 1e-8) converged = true;
  const signedHeadLosses = Q.map((q, i) => rs[i]! * q * Math.abs(q));
  const absHeadLosses = signedHeadLosses.map((h) => Math.abs(h));
  const absFlows = Q.map((q) => Math.abs(q));
  const totalHeadLossM = signedHeadLosses[0]! + signedHeadLosses[1]!;

  return {
    input,
    flows: [...Q],
    absFlows,
    signedHeadLosses,
    absHeadLosses,
    totalHeadLossM,
    iterations: iter,
    converged,
    initialClosure,
    finalClosure: closureOf(Q),
    history,
  };
}
