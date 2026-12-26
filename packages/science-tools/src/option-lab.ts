/**
 * Black–Scholes 期权定价与希腊字母实验室（纯函数）：
 * - 欧式看涨/看跌期权，连续股息率 q，无风险利率 r（连续复利），剩余期限 T（年），年化波动率 σ；
 * - d1 = [ln(S/K) + (r − q + σ²/2)T] / (σ√T)，d2 = d1 − σ√T；
 * - 看涨 C = S·e^(−qT)·N(d1) − K·e^(−rT)·N(d2)；看跌 P = K·e^(−rT)·N(−d2) − S·e^(−qT)·N(−d1)；
 * - Delta：看涨 e^(−qT)N(d1)，看跌 e^(−qT)(N(d1) − 1)；Gamma = e^(−qT)φ(d1)/(Sσ√T)；
 *   Vega = S·e^(−qT)·φ(d1)·√T；Theta 为对时间的一阶导（每年，另给出每日折算）；Rho 对利率（另给出每 1% 折算）；
 * - 正态分布函数 N(x) 采用 Abramowitz–Stegun 7.1.26 近似（误差小于 1e-7），φ(x) 为标准正态密度。
 */

export type OptionKind = "call" | "put";
export const OPTION_KINDS = ["call", "put"] as const;

export interface OptionInput {
  /** 标的现价 S */
  spot: number;
  /** 行权价 K */
  strike: number;
  /** 年化波动率 σ（小数，0.01–5） */
  volatility: number;
  /** 无风险利率 r（小数，−0.2–0.5） */
  rate: number;
  /** 连续股息率 q（小数，0–0.5） */
  dividendYield: number;
  /** 剩余期限 T（年，0.005–50） */
  timeYears: number;
  kind: OptionKind;
}

export interface OptionResult {
  input: OptionInput;
  d1: number;
  d2: number;
  price: number;
  intrinsic: number;
  timeValue: number;
  delta: number;
  gamma: number;
  /** 波动率每变化 1.00（100%）的期权价格变化 */
  vega: number;
  /** 波动率每变化 1 个百分点（0.01）的期权价格变化 */
  vegaPerPct: number;
  /** 每年时间衰减（对 −T 的偏导） */
  thetaAnnual: number;
  /** 每自然日时间衰减 */
  thetaPerDay: number;
  /** 利率每变化 1.00（100%）的期权价格变化 */
  rho: number;
  /** 利率每变化 1 个百分点（0.01）的期权价格变化 */
  rhoPerPct: number;
  /** 风险中性到期实值概率 */
  probabilityItm: number;
  /** 到期盈亏平衡标的价 */
  breakeven: number;
}

export interface OptionProfilePoint {
  spot: number;
  /** 当前时刻的期权理论价值 */
  price: number;
  /** 到期内在价值 */
  payoff: number;
  /** 到期损益（扣除当前权利金） */
  profit: number;
}

const SQRT_2PI = Math.sqrt(2 * Math.PI);

export function normalPdf(x: number): number {
  return Math.exp(-0.5 * x * x) / SQRT_2PI;
}

/** 标准正态累积分布函数 N(x)，精度优于 1e-7。 */
export function normalCdf(x: number): number {
  if (!Number.isFinite(x)) throw new Error("input");
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.2316419 * ax);
  const poly = t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  const upper = 1 - normalPdf(ax) * poly;
  return sign > 0 ? upper : 1 - upper;
}

function validate(input: OptionInput): void {
  const { spot, strike, volatility, rate, dividendYield, timeYears, kind } = input;
  if ([spot, strike, volatility, rate, dividendYield, timeYears].some((v) => !Number.isFinite(v))) {
    throw new Error("input");
  }
  if (kind !== "call" && kind !== "put") throw new Error("input");
  if (!(spot > 0 && spot <= 1e9)) throw new Error("input");
  if (!(strike > 0 && strike <= 1e9)) throw new Error("input");
  if (!(volatility >= 0.01 && volatility <= 5)) throw new Error("input");
  if (!(rate >= -0.2 && rate <= 0.5)) throw new Error("input");
  if (!(dividendYield >= 0 && dividendYield <= 0.5)) throw new Error("input");
  if (!(timeYears >= 0.005 && timeYears <= 50)) throw new Error("input");
}

function priceOnly(input: OptionInput): { d1: number; d2: number; price: number } {
  const { spot, strike, volatility, rate, dividendYield, timeYears, kind } = input;
  const sqrtT = Math.sqrt(timeYears);
  const d1 =
    (Math.log(spot / strike) + (rate - dividendYield + 0.5 * volatility * volatility) * timeYears) /
    (volatility * sqrtT);
  const d2 = d1 - volatility * sqrtT;
  const dfS = spot * Math.exp(-dividendYield * timeYears);
  const dfK = strike * Math.exp(-rate * timeYears);
  const price =
    kind === "call"
      ? dfS * normalCdf(d1) - dfK * normalCdf(d2)
      : dfK * normalCdf(-d2) - dfS * normalCdf(-d1);
  return { d1, d2, price };
}

/** 计算欧式期权价格与希腊字母。 */
export function blackScholes(input: OptionInput): OptionResult {
  validate(input);
  const { spot, strike, volatility, rate, dividendYield, timeYears, kind } = input;
  const { d1, d2, price } = priceOnly(input);
  const sqrtT = Math.sqrt(timeYears);
  const dfS = Math.exp(-dividendYield * timeYears);
  const dfK = Math.exp(-rate * timeYears);
  const pdfD1 = normalPdf(d1);
  const nd1 = normalCdf(d1);
  const nd2 = normalCdf(d2);
  const nNegD1 = normalCdf(-d1);
  const nNegD2 = normalCdf(-d2);

  const delta = kind === "call" ? dfS * nd1 : dfS * (nd1 - 1);
  const gamma = (dfS * pdfD1) / (spot * volatility * sqrtT);
  const vega = spot * dfS * pdfD1 * sqrtT;
  const decay = (-spot * dfS * pdfD1 * volatility) / (2 * sqrtT);
  const thetaAnnual =
    kind === "call"
      ? decay - rate * strike * dfK * nd2 + dividendYield * spot * dfS * nd1
      : decay + rate * strike * dfK * nNegD2 - dividendYield * spot * dfS * nNegD1;
  const rho =
    kind === "call"
      ? strike * timeYears * dfK * nd2
      : -strike * timeYears * dfK * nNegD2;
  const intrinsic = kind === "call" ? Math.max(spot - strike, 0) : Math.max(strike - spot, 0);

  return {
    input: { ...input },
    d1,
    d2,
    price,
    intrinsic,
    timeValue: price - intrinsic,
    delta,
    gamma,
    vega,
    vegaPerPct: vega / 100,
    thetaAnnual,
    thetaPerDay: thetaAnnual / 365,
    rho,
    rhoPerPct: rho / 100,
    probabilityItm: kind === "call" ? nd2 : nNegD2,
    breakeven: kind === "call" ? strike + price : strike - price,
  };
}

/** 生成不同标的价格下的当前理论价值、到期内在价值与到期损益曲线。 */
export function optionProfile(input: OptionInput, points = 81, spanRatio = 0.5): OptionProfilePoint[] {
  validate(input);
  if (!Number.isInteger(points) || points < 11 || points > 501) throw new Error("input");
  if (!(spanRatio >= 0.05 && spanRatio <= 0.95)) throw new Error("input");
  const premium = priceOnly(input).price;
  const minSpot = Math.max(0.01, input.spot * (1 - spanRatio));
  const maxSpot = input.spot * (1 + spanRatio);
  const out: OptionProfilePoint[] = [];
  for (let i = 0; i < points; i += 1) {
    const spot = minSpot + ((maxSpot - minSpot) * i) / (points - 1);
    const price = priceOnly({ ...input, spot }).price;
    const payoff = input.kind === "call" ? Math.max(spot - input.strike, 0) : Math.max(input.strike - spot, 0);
    out.push({ spot, price, payoff, profit: payoff - premium });
  }
  return out;
}
