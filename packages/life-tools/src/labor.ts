/**
 * 劳动与薪资估算：加班费、时薪月薪换算、五险一金试算、分期手续费、
 * 带薪年假、试用期上限、渐进式退休年龄与竞业限制补偿。
 * 均为公开规则的本地简化估算，非法律或社保意见。
 */

function requireAmount(value: number, min: number, max: number): number {
  if (!Number.isFinite(value) || value < min || value > max) throw new Error("invalid");
  return value;
}

function money(n: number): number {
  return Math.round(n * 100) / 100;
}

/* ---------- 加班费 ---------- */

export interface OvertimeInput {
  monthly: number;
  weekdayHours: number;
  restHours: number;
  holidayHours: number;
}

export interface OvertimeResult {
  hourly: number;
  weekdayPay: number;
  restPay: number;
  holidayPay: number;
  total: number;
}

/** 月薪 ÷ 21.75 ÷ 8 得小时工资；工作日 1.5 倍、休息日 2 倍、法定节假日 3 倍。 */
export function calcOvertime(fields: OvertimeInput): OvertimeResult {
  const monthly = requireAmount(fields.monthly, 1, 10_000_000);
  const weekdayHours = requireAmount(fields.weekdayHours, 0, 400);
  const restHours = requireAmount(fields.restHours, 0, 400);
  const holidayHours = requireAmount(fields.holidayHours, 0, 400);
  const hourly = monthly / 21.75 / 8;
  const weekdayPay = hourly * 1.5 * weekdayHours;
  const restPay = hourly * 2 * restHours;
  const holidayPay = hourly * 3 * holidayHours;
  return { hourly, weekdayPay, restPay, holidayPay, total: weekdayPay + restPay + holidayPay };
}

/* ---------- 时薪月薪换算 ---------- */

export type WageFrom = "monthly" | "daily" | "hourly" | "yearly";

export interface WageInput {
  value: number;
  from: WageFrom;
  days: number;
  hours: number;
}

export interface WageResult {
  monthly: number;
  daily: number;
  hourly: number;
  yearly: number;
}

const WAGE_FROM: WageFrom[] = ["monthly", "daily", "hourly", "yearly"];

/** 已知月/日/时/年薪之一，按每月计薪天数与每天工时互相换算。 */
export function calcWage(fields: WageInput): WageResult {
  const days = requireAmount(fields.days, 1, 31);
  const hours = requireAmount(fields.hours, 1, 24);
  const value = requireAmount(fields.value, 0.01, 100_000_000);
  if (!WAGE_FROM.includes(fields.from)) throw new Error("invalid");
  const monthly =
    fields.from === "daily"
      ? value * days
      : fields.from === "hourly"
        ? value * days * hours
        : fields.from === "yearly"
          ? value / 12
          : value;
  return { monthly, daily: monthly / days, hourly: monthly / days / hours, yearly: monthly * 12 };
}

/* ---------- 五险一金试算 ---------- */

export interface InsureInput {
  wage: number;
  pensionSelf: number;
  pensionCo: number;
  medicalSelf: number;
  medicalCo: number;
  unempSelf: number;
  unempCo: number;
  injuryCo: number;
  fundSelf: number;
  fundCo: number;
}

export interface InsureResult {
  pensionSelf: number;
  pensionCo: number;
  medicalSelf: number;
  medicalCo: number;
  unempSelf: number;
  unempCo: number;
  injuryCo: number;
  fundSelf: number;
  fundCo: number;
  personal: number;
  company: number;
  net: number;
}

/** 缴费工资 × 各险种个人 / 单位比例（%），返回分项与合计、税前到手（未扣个税）。 */
export function calcInsure(input: InsureInput): InsureResult {
  const wage = input.wage;
  const rates = [
    input.pensionSelf,
    input.pensionCo,
    input.medicalSelf,
    input.medicalCo,
    input.unempSelf,
    input.unempCo,
    input.injuryCo,
    input.fundSelf,
    input.fundCo,
  ];
  if (!Number.isFinite(wage) || wage <= 0 || wage > 1_000_000) throw new Error("invalid");
  if (rates.some((rate) => !Number.isFinite(rate) || rate < 0 || rate > 40)) throw new Error("invalid");
  const pct = (rate: number) => wage * (rate / 100);
  const pensionSelf = pct(input.pensionSelf);
  const pensionCo = pct(input.pensionCo);
  const medicalSelf = pct(input.medicalSelf);
  const medicalCo = pct(input.medicalCo);
  const unempSelf = pct(input.unempSelf);
  const unempCo = pct(input.unempCo);
  const injuryCo = pct(input.injuryCo);
  const fundSelf = pct(input.fundSelf);
  const fundCo = pct(input.fundCo);
  const personal = pensionSelf + medicalSelf + unempSelf + fundSelf;
  const company = pensionCo + medicalCo + unempCo + injuryCo + fundCo;
  return {
    pensionSelf,
    pensionCo,
    medicalSelf,
    medicalCo,
    unempSelf,
    unempCo,
    injuryCo,
    fundSelf,
    fundCo,
    personal,
    company,
    net: wage - personal,
  };
}

/* ---------- 分期付款 ---------- */

export type InstallmentMode = "perPeriod" | "upfront";

export interface InstallmentInput {
  amount: number;
  periods: number;
  feeRate: number;
  mode: InstallmentMode;
}

export interface InstallmentResult {
  monthly: number;
  principalEach: number;
  feeEach: number;
  feeTotal: number;
  total: number;
  periods: number;
}

/**
 * 分期金额 × 费率（%）：perPeriod 每期按全额本金收费（总手续费 = 每期费 × 期数）；
 * upfront 一次性手续费均摊到各期。本金不随期数递减，与等额本息房贷不同。
 */
export function calcInstallment(fields: InstallmentInput): InstallmentResult {
  const principal = requireAmount(fields.amount, 1, 1_000_000_000);
  const periods = Math.round(requireAmount(fields.periods, 2, 36));
  const rate = requireAmount(fields.feeRate, 0, 20) / 100;
  if (fields.mode === "perPeriod") {
    const feeEach = principal * rate;
    const principalEach = principal / periods;
    const monthly = principalEach + feeEach;
    return { monthly, principalEach, feeEach, feeTotal: feeEach * periods, total: monthly * periods, periods };
  }
  if (fields.mode !== "upfront") throw new Error("invalid");
  const feeTotal = principal * rate;
  const monthly = (principal + feeTotal) / periods;
  return {
    monthly,
    principalEach: principal / periods,
    feeEach: feeTotal / periods,
    feeTotal,
    total: principal + feeTotal,
    periods,
  };
}

/* ---------- 带薪年假 ---------- */

export interface NianjiaBracket {
  id: string;
  minYears: number;
  maxYears: number | null;
  days: number;
}

export const NIANJIA_BRACKETS: NianjiaBracket[] = [
  { id: "lt1", minYears: 0, maxYears: 1, days: 0 },
  { id: "y1to10", minYears: 1, maxYears: 10, days: 5 },
  { id: "y10to20", minYears: 10, maxYears: 20, days: 10 },
  { id: "gte20", minYears: 20, maxYears: null, days: 15 },
];

export interface NianjiaResult {
  years: number;
  entitled: number;
  used: number;
  remain: number;
  bracketId: string;
  fromHireDate: boolean;
  hireDate?: string;
}

function entitledForYears(years: number): { days: number; bracketId: string } {
  if (!Number.isFinite(years) || years < 0) throw new Error("invalid");
  if (years < 1) return { days: 0, bracketId: "lt1" };
  if (years < 10) return { days: 5, bracketId: "y1to10" };
  if (years < 20) return { days: 10, bracketId: "y10to20" };
  return { days: 15, bracketId: "gte20" };
}

/** 入职日期（YYYY-MM-DD 或 YYYY/MM/DD）到 asOf（默认今天）的连续工龄年数（按天小数）。 */
export function yearsFromHireDate(hireDate: string, asOf = new Date()): number {
  const raw = hireDate.trim();
  const m = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (!m) throw new Error("invalid-date");
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const hire = new Date(y, mo - 1, d, 12);
  if (hire.getFullYear() !== y || hire.getMonth() !== mo - 1 || hire.getDate() !== d) {
    throw new Error("invalid-date");
  }
  const end = new Date(asOf.getFullYear(), asOf.getMonth(), asOf.getDate(), 12);
  if (hire > end) throw new Error("future");
  // 先按日历日算完整周年，再加本年余下的天数，避免 365.25 折算让满整年差一天（满 1 年却算出 0.999 年）
  let fullYears = end.getFullYear() - hire.getFullYear();
  if (end.getMonth() < hire.getMonth() || (end.getMonth() === hire.getMonth() && end.getDate() < hire.getDate())) {
    fullYears -= 1;
  }
  const anchor = new Date(hire.getFullYear() + fullYears, hire.getMonth(), hire.getDate(), 12);
  const rest = (end.getTime() - anchor.getTime()) / (365.25 * 24 * 3600 * 1000);
  return fullYears + rest;
}

/** 按工龄年数或入职日期估算法定带薪年假（满 1 年 5 天、满 10 年 10 天、满 20 年 15 天）。 */
export function calcNianjia(input: { years?: number; hireDate?: string; used?: number; asOf?: Date }): NianjiaResult {
  const used = Number(input.used ?? 0);
  if (!Number.isFinite(used) || used < 0) throw new Error("invalid");

  let years: number;
  let fromHireDate = false;
  let hireDate: string | undefined;
  if (input.hireDate && input.hireDate.trim()) {
    years = yearsFromHireDate(input.hireDate, input.asOf);
    fromHireDate = true;
    hireDate = input.hireDate.trim();
  } else {
    years = Number(input.years);
    if (!Number.isFinite(years) || years < 0) throw new Error("invalid");
  }

  const { days, bracketId } = entitledForYears(years);
  return {
    years: Math.round(years * 1000) / 1000,
    entitled: days,
    used,
    remain: Math.max(0, days - used),
    bracketId,
    fromHireDate,
    hireDate,
  };
}

/* ---------- 试用期上限 ---------- */

export type ShiyongqiBracketId = "lt3m" | "m3y1" | "y1y3" | "gte3y";

export interface ShiyongqiBracket {
  id: ShiyongqiBracketId;
  minMonths: number;
  maxMonths: number | null;
  maxProbationMonths: number;
}

export const SHIYONGQI_BRACKETS: ShiyongqiBracket[] = [
  { id: "lt3m", minMonths: 0, maxMonths: 3, maxProbationMonths: 0 },
  { id: "m3y1", minMonths: 3, maxMonths: 12, maxProbationMonths: 1 },
  { id: "y1y3", minMonths: 12, maxMonths: 36, maxProbationMonths: 2 },
  { id: "gte3y", minMonths: 36, maxMonths: null, maxProbationMonths: 6 },
];

export interface ShiyongqiResult {
  termMonths: number | null;
  openEnded: boolean;
  bracketId: ShiyongqiBracketId;
  maxProbationMonths: number;
}

/** 劳动合同期限（月）或“无固定期限”→ 法定试用期上限：<3 月不得约定、<1 年 1 月、<3 年 2 月、≥3 年 6 月。 */
export function calcShiyongqi(input: { termMonths?: number; openEnded?: boolean }): ShiyongqiResult {
  if (input.openEnded) {
    return { termMonths: null, openEnded: true, bracketId: "gte3y", maxProbationMonths: 6 };
  }
  const m = Number(input.termMonths);
  if (!Number.isFinite(m) || m < 0 || m > 600) throw new Error("invalid");
  if (m < 3) return { termMonths: m, openEnded: false, bracketId: "lt3m", maxProbationMonths: 0 };
  if (m < 12) return { termMonths: m, openEnded: false, bracketId: "m3y1", maxProbationMonths: 1 };
  if (m < 36) return { termMonths: m, openEnded: false, bracketId: "y1y3", maxProbationMonths: 2 };
  return { termMonths: m, openEnded: false, bracketId: "gte3y", maxProbationMonths: 6 };
}

/* ---------- 渐进式退休年龄 ---------- */

export type RetireKind = "male60" | "female55" | "female50";

export interface RetireResult {
  retireYear: number;
  retireMonth: number;
  ageYears: number;
  ageMonths: number;
  delayMonths: number;
  originalYear: number;
  originalMonth: number;
  minYears: number;
  minMonths: number;
  earlyYear: number;
  earlyMonth: number;
  lateYear: number;
  lateMonth: number;
}

const RETIRE_RULE: Record<RetireKind, { baseMonths: number; step: number; maxDelay: number }> = {
  male60: { baseMonths: 60 * 12, step: 4, maxDelay: 36 },
  female55: { baseMonths: 55 * 12, step: 4, maxDelay: 36 },
  female50: { baseMonths: 50 * 12, step: 2, maxDelay: 60 },
};

function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

/**
 * 2025 年 1 月起渐进式延迟退休：男职工 / 原 55 岁女职工每 4 个月延 1 个月（上限 63 / 58 岁），
 * 原 50 岁女职工每 2 个月延 1 个月（上限 55 岁）；最低缴费年限 2030 年前 15 年、其后每年 +6 个月至 20 年。
 */
export function calcRetirement(birthYear: number, birthMonth: number, kind: RetireKind): RetireResult {
  if (!Number.isInteger(birthYear) || birthYear < 1940 || birthYear > 2015) throw new Error("retire");
  if (!Number.isInteger(birthMonth) || birthMonth < 1 || birthMonth > 12) throw new Error("retire");
  if (!Object.prototype.hasOwnProperty.call(RETIRE_RULE, kind)) throw new Error("retire");
  const rule = RETIRE_RULE[kind];
  const original = shiftMonth(birthYear, birthMonth, rule.baseMonths);
  const reformIndex = 2025 * 12;
  const originalIndex = original.year * 12 + (original.month - 1);
  let delay = 0;
  if (originalIndex >= reformIndex) {
    delay = Math.min(rule.maxDelay, Math.floor((originalIndex - reformIndex) / rule.step) + 1);
  }
  const retire = shiftMonth(original.year, original.month, delay);
  const earlyFloor = shiftMonth(retire.year, retire.month, -36);
  const earlyIndex = Math.max(originalIndex, earlyFloor.year * 12 + (earlyFloor.month - 1));
  const late = shiftMonth(retire.year, retire.month, 36);
  const minTotal = retire.year < 2030 ? 15 * 12 : Math.min(20 * 12, 15 * 12 + (retire.year - 2029) * 6);
  return {
    retireYear: retire.year,
    retireMonth: retire.month,
    ageYears: Math.floor((rule.baseMonths + delay) / 12),
    ageMonths: (rule.baseMonths + delay) % 12,
    delayMonths: delay,
    originalYear: original.year,
    originalMonth: original.month,
    minYears: Math.floor(minTotal / 12),
    minMonths: minTotal % 12,
    earlyYear: Math.floor(earlyIndex / 12),
    earlyMonth: (earlyIndex % 12) + 1,
    lateYear: late.year,
    lateMonth: late.month,
  };
}

/* ---------- 竞业限制补偿 ---------- */

/** 常见约定示例：月工资的 30%。 */
export const JINGYE_DEFAULT_RATIO_PCT = 30;

export interface JingyeResult {
  monthlyWage: number;
  months: number;
  ratioPct: number;
  monthlyComp: number;
  totalComp: number;
}

/** 月工资 × 补偿比例（%）× 限制月数；月数 0–120、比例 0–100。 */
export function calcJingye(monthlyWageInput: number, monthsInput: number, ratioPctInput: number): JingyeResult {
  const monthlyWage = Number(monthlyWageInput);
  const months = Number(monthsInput);
  const ratioPct = Number(ratioPctInput);
  if (![monthlyWage, months, ratioPct].every((n) => Number.isFinite(n))) throw new Error("invalid");
  if (monthlyWage < 0 || months < 0 || months > 120 || ratioPct < 0 || ratioPct > 100) throw new Error("invalid");
  const monthlyComp = money(monthlyWage * (ratioPct / 100));
  return {
    monthlyWage: money(monthlyWage),
    months,
    ratioPct,
    monthlyComp,
    totalComp: money(monthlyComp * months),
  };
}
