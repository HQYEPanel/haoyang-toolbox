/**
 * 存贷款与养老估算：存款利息（单利 / 按月复利）、购房首付与等额本息月供、
 * 房贷提前还款（一次性还清 / 缩短期限）、职工养老金粗算。
 * 全部为本地数学试算，不是银行、理财或社保官方核算。
 */

function money(n: number): number {
  return Math.round(n * 100) / 100;
}

/* ---------- 存款利息 ---------- */

export type CunkuanMode = "simple" | "monthly";

export interface CunkuanResult {
  principal: number;
  annualRatePct: number;
  years: number;
  mode: CunkuanMode;
  interest: number;
  total: number;
}

/** 示例默认年利率（%），可自行修改。 */
export const CUNKUAN_EXAMPLE_RATE_PCT = 1.5;

/** 本金 × 年利率 × 存期：simple 为单利，monthly 为按月复利 (1 + r/12)^(12 × 年)。 */
export function calcCunkuan(
  principalInput: number,
  annualRatePct: number,
  yearsInput: number,
  mode: CunkuanMode,
): CunkuanResult {
  const principal = Number(principalInput);
  const rate = Number(annualRatePct);
  const years = Number(yearsInput);
  if (![principal, rate, years].every((n) => Number.isFinite(n))) throw new Error("invalid");
  if (principal < 0 || rate < 0 || rate > 100 || years < 0 || years > 100) throw new Error("invalid");
  if (mode !== "simple" && mode !== "monthly") throw new Error("invalid");
  const r = rate / 100;
  const total =
    mode === "simple" ? principal * (1 + r * years) : principal * Math.pow(1 + r / 12, 12 * years);
  return {
    principal: money(principal),
    annualRatePct: rate,
    years,
    mode,
    interest: money(total - principal),
    total: money(total),
  };
}

function pmt(principal: number, monthlyRate: number, months: number): number {
  if (months < 1) throw new Error("invalid");
  if (monthlyRate === 0) return principal / months;
  const f = (1 + monthlyRate) ** months;
  return (principal * monthlyRate * f) / (f - 1);
}

/* ---------- 购房首付与月供 ---------- */

export interface ShoufuResult {
  price: number;
  downPct: number;
  downPayment: number;
  loanAmount: number;
  annualRatePct: number;
  months: number;
  monthlyPayment: number;
  totalPayment: number;
  totalInterest: number;
}

/** 房价 × 首付比例 → 首付 / 贷款额；等额本息月供、还款总额与利息粗算。 */
export function calcShoufu(
  priceInput: number,
  downPctInput: number,
  annualRatePctInput: number,
  yearsInput: number,
): ShoufuResult {
  const price = Number(priceInput);
  const downPct = Number(downPctInput);
  const annualRatePct = Number(annualRatePctInput);
  const years = Number(yearsInput);
  if (![price, downPct, annualRatePct, years].every((n) => Number.isFinite(n))) throw new Error("invalid");
  if (price < 0 || price > 1e9) throw new Error("invalid");
  if (downPct < 0 || downPct > 100) throw new Error("invalid");
  if (annualRatePct < 0 || annualRatePct > 36) throw new Error("invalid");
  if (years < 0.5 || years > 50) throw new Error("invalid");

  const months = Math.round(years * 12);
  if (months < 1) throw new Error("invalid");
  const downPayment = money(price * (downPct / 100));
  const loanAmount = money(Math.max(0, price - downPayment));
  const monthlyRate = annualRatePct / 100 / 12;
  const monthlyPayment = loanAmount === 0 ? 0 : money(pmt(loanAmount, monthlyRate, months));
  const totalPayment = money(monthlyPayment * months);
  return {
    price: money(price),
    downPct,
    downPayment,
    loanAmount,
    annualRatePct,
    months,
    monthlyPayment,
    totalPayment,
    totalInterest: money(totalPayment - loanAmount),
  };
}

/* ---------- 房贷提前还款 ---------- */

export type TqhkMode = "payoff" | "shorten";

export interface TqhkInput {
  /** 剩余本金；留空则按原贷款额与已还期数推算 */
  remainingPrincipal?: number;
  originalAmount?: number;
  originalMonths: number;
  paidMonths: number;
  annualRatePct: number;
  mode: TqhkMode;
  /** shorten 模式的一次性提前还款额（0 表示仅重算剩余） */
  prepayAmount?: number;
}

export interface TqhkResult {
  mode: TqhkMode;
  monthlyRate: number;
  monthlyPayment: number;
  remainingPrincipal: number;
  remainingMonthsBefore: number;
  remainingInterestBefore: number;
  remainingMonthsAfter: number;
  remainingInterestAfter: number;
  interestSaved: number;
  newMonthlyPayment: number;
  prepayAmount: number;
}

/** 等额本息下已还 k 期后的剩余本金。 */
function balanceAfter(principal: number, monthlyRate: number, n: number, k: number): number {
  if (k <= 0) return principal;
  if (k >= n) return 0;
  if (monthlyRate === 0) return principal * (1 - k / n);
  const fN = (1 + monthlyRate) ** n;
  const fK = (1 + monthlyRate) ** k;
  return (principal * (fN - fK)) / (fN - 1);
}

/** 保持月供不变时还清剩余本金所需期数（向上取整）；月供不足以覆盖利息时抛 "payment_too_low"。 */
function monthsForPayment(principal: number, monthlyRate: number, payment: number): number {
  if (payment <= 0) throw new Error("invalid");
  if (monthlyRate === 0) return Math.ceil(principal / payment);
  if (payment <= principal * monthlyRate) throw new Error("payment_too_low");
  const n = Math.log(payment / (payment - principal * monthlyRate)) / Math.log(1 + monthlyRate);
  return Math.max(1, Math.ceil(n - 1e-9));
}

/**
 * 一次性还清（payoff）：节省剩余利息 = 剩余期数 × 月供 − 剩余本金。
 * 缩短期限（shorten）：提前还一笔本金、月供不变，按 log 公式求新月数并比较剩余利息。
 */
export function calcTqhk(input: TqhkInput): TqhkResult {
  const originalMonths = Math.round(Number(input.originalMonths));
  const paidMonths = Math.round(Number(input.paidMonths));
  const annualRatePct = Number(input.annualRatePct);
  if (![originalMonths, paidMonths, annualRatePct].every((n) => Number.isFinite(n))) throw new Error("invalid");
  if (originalMonths < 1 || originalMonths > 600) throw new Error("invalid");
  if (paidMonths < 0 || paidMonths > originalMonths) throw new Error("invalid");
  if (annualRatePct < 0 || annualRatePct > 36) throw new Error("invalid");
  if (input.mode !== "payoff" && input.mode !== "shorten") throw new Error("invalid");

  const monthlyRate = annualRatePct / 100 / 12;
  let remainingPrincipal: number;
  let monthlyPayment: number;

  if (input.remainingPrincipal != null && Number.isFinite(Number(input.remainingPrincipal))) {
    remainingPrincipal = Number(input.remainingPrincipal);
    if (remainingPrincipal < 0) throw new Error("invalid");
    const remMonths = originalMonths - paidMonths;
    if (remMonths < 1 && remainingPrincipal > 0) throw new Error("invalid");
    if (input.originalAmount != null && Number.isFinite(Number(input.originalAmount)) && Number(input.originalAmount) > 0) {
      monthlyPayment = pmt(Number(input.originalAmount), monthlyRate, originalMonths);
    } else {
      monthlyPayment = remMonths < 1 ? 0 : pmt(remainingPrincipal, monthlyRate, remMonths);
    }
  } else {
    const originalAmount = Number(input.originalAmount);
    if (!Number.isFinite(originalAmount) || originalAmount <= 0) throw new Error("invalid");
    monthlyPayment = pmt(originalAmount, monthlyRate, originalMonths);
    remainingPrincipal = balanceAfter(originalAmount, monthlyRate, originalMonths, paidMonths);
  }

  remainingPrincipal = money(remainingPrincipal);
  monthlyPayment = money(monthlyPayment);
  const remainingMonthsBefore = Math.max(0, originalMonths - paidMonths);
  const remainingInterestBefore = money(Math.max(0, monthlyPayment * remainingMonthsBefore - remainingPrincipal));
  const prepayRaw = Number(input.prepayAmount ?? 0);
  if (!Number.isFinite(prepayRaw) || prepayRaw < 0) throw new Error("invalid");
  const prepayAmount = money(prepayRaw);

  if (input.mode === "payoff") {
    return {
      mode: "payoff",
      monthlyRate,
      monthlyPayment,
      remainingPrincipal,
      remainingMonthsBefore,
      remainingInterestBefore,
      remainingMonthsAfter: 0,
      remainingInterestAfter: 0,
      interestSaved: remainingInterestBefore,
      newMonthlyPayment: 0,
      prepayAmount: remainingPrincipal,
    };
  }

  if (prepayAmount >= remainingPrincipal) {
    return {
      mode: "shorten",
      monthlyRate,
      monthlyPayment,
      remainingPrincipal,
      remainingMonthsBefore,
      remainingInterestBefore,
      remainingMonthsAfter: 0,
      remainingInterestAfter: 0,
      interestSaved: remainingInterestBefore,
      newMonthlyPayment: 0,
      prepayAmount: remainingPrincipal,
    };
  }
  const newPrincipal = money(remainingPrincipal - prepayAmount);
  const remainingMonthsAfter = monthsForPayment(newPrincipal, monthlyRate, monthlyPayment);
  const remainingInterestAfter = money(Math.max(0, monthlyPayment * remainingMonthsAfter - newPrincipal));
  return {
    mode: "shorten",
    monthlyRate,
    monthlyPayment,
    remainingPrincipal,
    remainingMonthsBefore,
    remainingInterestBefore,
    remainingMonthsAfter,
    remainingInterestAfter,
    interestSaved: money(Math.max(0, remainingInterestBefore - remainingInterestAfter)),
    newMonthlyPayment: monthlyPayment,
    prepayAmount,
  };
}

/* ---------- 职工养老金粗算 ---------- */

/** 常见退休年龄（岁）对应的个人账户计发月数摘录。 */
export const YANGLAO_PAYOUT_MONTHS: { age: number; months: number }[] = [
  { age: 40, months: 233 },
  { age: 45, months: 216 },
  { age: 50, months: 195 },
  { age: 55, months: 170 },
  { age: 60, months: 139 },
  { age: 65, months: 101 },
  { age: 70, months: 56 },
];

export interface YanglaoInput {
  years: number;
  indexedWage: number;
  /** 退休时上年度在岗职工月平均工资；省略时以 indexedWage 近似 */
  avgWage?: number;
  accountBalance: number;
  retireAge?: number;
  /** 直接指定计发月数（优先于退休年龄） */
  payoutMonths?: number;
}

export interface YanglaoResult {
  years: number;
  indexedWage: number;
  avgWage: number;
  accountBalance: number;
  retireAge: number | null;
  payoutMonths: number;
  basicMonthly: number;
  accountMonthly: number;
  totalMonthly: number;
}

/** 退休年龄 40–70 岁 → 计发月数（表内直接取，表间线性插值取整）。 */
export function payoutMonthsForAge(age: number): number {
  const a = Math.round(Number(age));
  if (!Number.isFinite(a) || a < 40 || a > 70) throw new Error("invalid");
  const exact = YANGLAO_PAYOUT_MONTHS.find((x) => x.age === a);
  if (exact) return exact.months;
  let lo = YANGLAO_PAYOUT_MONTHS[0];
  let hi = YANGLAO_PAYOUT_MONTHS[YANGLAO_PAYOUT_MONTHS.length - 1];
  for (let i = 0; i < YANGLAO_PAYOUT_MONTHS.length - 1; i += 1) {
    const a0 = YANGLAO_PAYOUT_MONTHS[i];
    const a1 = YANGLAO_PAYOUT_MONTHS[i + 1];
    if (a >= a0.age && a <= a1.age) {
      lo = a0;
      hi = a1;
      break;
    }
  }
  if (hi.age === lo.age) return lo.months;
  const t = (a - lo.age) / (hi.age - lo.age);
  return Math.round(lo.months + (hi.months - lo.months) * t);
}

/**
 * 基础养老金 ≈ (社平工资 + 指数化月均) ÷ 2 × 缴费年限 × 1%
 * 个人账户养老金 = 个人账户余额 ÷ 计发月数；合计为两者之和（不含过渡性养老金等）。
 */
export function calcYanglao(input: YanglaoInput): YanglaoResult {
  const years = Number(input.years);
  const indexedWage = Number(input.indexedWage);
  const avgWage = Number(input.avgWage != null && Number.isFinite(Number(input.avgWage)) ? input.avgWage : indexedWage);
  const accountBalance = Number(input.accountBalance);
  if (![years, indexedWage, avgWage, accountBalance].every((n) => Number.isFinite(n))) throw new Error("invalid");
  if (years < 0 || years > 60 || indexedWage < 0 || avgWage < 0 || accountBalance < 0) throw new Error("invalid");

  let payoutMonths: number;
  let retireAge: number | null = null;
  if (input.payoutMonths != null && Number.isFinite(Number(input.payoutMonths))) {
    payoutMonths = Math.round(Number(input.payoutMonths));
    if (payoutMonths < 1 || payoutMonths > 400) throw new Error("invalid");
  } else {
    const age = Number(input.retireAge ?? 60);
    payoutMonths = payoutMonthsForAge(age);
    retireAge = Math.round(age);
  }

  const basicMonthly = money(((avgWage + indexedWage) / 2) * years * 0.01);
  const accountMonthly = money(accountBalance / payoutMonths);
  return {
    years,
    indexedWage: money(indexedWage),
    avgWage: money(avgWage),
    accountBalance: money(accountBalance),
    retireAge,
    payoutMonths,
    basicMonthly,
    accountMonthly,
    totalMonthly: money(basicMonthly + accountMonthly),
  };
}
