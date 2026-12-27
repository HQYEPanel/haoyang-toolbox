/**
 * 寡头市场结构实验室：线性需求 P = a − bQ 与常数边际成本 c 下的
 * 古诺（n 家企业同时决策）、斯塔克伯格（1 领导者 + n−1 追随者）与卡特尔（合谋按垄断产量分配）。
 */

export const OLIGOPOLY_MODES = ["cournot", "stackelberg", "cartel"] as const;
export type OligopolyMode = (typeof OLIGOPOLY_MODES)[number];

export interface OligopolyInput {
  mode: OligopolyMode;
  /** 企业数量（2–12） */
  firms: number;
  /** 需求截距 a（价格轴截距） */
  demandIntercept: number;
  /** 需求斜率 b（>0） */
  demandSlope: number;
  /** 常数边际成本 c */
  marginalCost: number;
}

export interface OligopolyResult {
  mode: OligopolyMode;
  firms: number;
  demandIntercept: number;
  demandSlope: number;
  marginalCost: number;
  /** 市场价格 */
  price: number;
  /** 市场总产量 */
  totalQuantity: number;
  /** 各企业产量；斯塔克伯格第 0 位为领导者 */
  outputs: number[];
  /** 各企业利润 */
  profits: number[];
  totalProfit: number;
  consumerSurplus: number;
  /** 总社会福利 = 消费者剩余 + 总利润 */
  welfare: number;
  /** 完全竞争基准（P = c）下的产量、消费者剩余 */
  competitiveQuantity: number;
  competitiveSurplus: number;
  /** 无谓损失 DWL = 竞争消费者剩余 − 当前总福利 */
  deadweightLoss: number;
  /** 赫芬达尔–赫希曼指数 HHI（0–10000，按产量份额） */
  hhi: number;
  /** 勒纳指数 (P − c)/P */
  lernerIndex: number;
  /** 企业平均产量 */
  averageOutput: number;
  /** 总产量占竞争产量比例（%） */
  outputSharePct: number;
  /** 市场需求曲线采样（Q 从 0 到竞争产量） */
  demandCurve: { quantity: number; price: number }[];
}

function validateInput(input: OligopolyInput): void {
  if (!OLIGOPOLY_MODES.includes(input.mode)) throw new Error("input");
  if (!Number.isInteger(input.firms) || input.firms < 2 || input.firms > 12) throw new Error("input");
  const nums = [input.demandIntercept, input.demandSlope, input.marginalCost];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (input.demandIntercept < 10 || input.demandIntercept > 100000) throw new Error("input");
  if (input.demandSlope < 0.01 || input.demandSlope > 100) throw new Error("input");
  if (input.marginalCost < 0 || input.marginalCost >= input.demandIntercept) throw new Error("input");
}

/** 求解寡头均衡、利润、福利与 HHI。 */
export function solveOligopoly(input: OligopolyInput): OligopolyResult {
  validateInput(input);
  const { mode, firms: n, demandIntercept: a, demandSlope: b, marginalCost: c } = input;
  const gap = a - c;
  const outputs = new Array<number>(n).fill(0);
  let totalQuantity = 0;
  let price = 0;

  if (mode === "cournot") {
    const q = gap / (b * (n + 1));
    for (let i = 0; i < n; i += 1) outputs[i] = q;
    totalQuantity = n * q;
    price = a - b * totalQuantity;
  } else if (mode === "stackelberg") {
    const leader = gap / (2 * b);
    const follower = gap / (2 * b * n);
    outputs[0] = leader;
    for (let i = 1; i < n; i += 1) outputs[i] = follower;
    totalQuantity = leader + (n - 1) * follower;
    price = a - b * totalQuantity;
  } else {
    const q = gap / (2 * b * n);
    for (let i = 0; i < n; i += 1) outputs[i] = q;
    totalQuantity = gap / (2 * b);
    price = a - b * totalQuantity;
  }

  const profits = outputs.map((q) => (price - c) * q);
  const totalProfit = profits.reduce((s, v) => s + v, 0);
  const consumerSurplus = 0.5 * (a - price) * totalQuantity;
  const welfare = consumerSurplus + totalProfit;
  const competitiveQuantity = gap / b;
  const competitiveSurplus = 0.5 * gap * competitiveQuantity;
  const deadweightLoss = Math.max(0, competitiveSurplus - welfare);
  const sumSq = outputs.reduce((s, q) => s + q * q, 0);
  const hhi = totalQuantity > 0 ? (10000 * sumSq) / (totalQuantity * totalQuantity) : 0;
  const lernerIndex = price > 0 ? (price - c) / price : 0;

  const demandCurve: { quantity: number; price: number }[] = [];
  for (let i = 0; i <= 50; i += 1) {
    const q = (competitiveQuantity * i) / 50;
    demandCurve.push({ quantity: q, price: Math.max(0, a - b * q) });
  }

  return {
    mode,
    firms: n,
    demandIntercept: a,
    demandSlope: b,
    marginalCost: c,
    price,
    totalQuantity,
    outputs,
    profits,
    totalProfit,
    consumerSurplus,
    welfare,
    competitiveQuantity,
    competitiveSurplus,
    deadweightLoss,
    hhi,
    lernerIndex,
    averageOutput: totalQuantity / n,
    outputSharePct: (totalQuantity / competitiveQuantity) * 100,
    demandCurve,
  };
}
