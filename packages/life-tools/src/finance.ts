/** 财税粗算：增值税、公积金、五险。均为示例公式，结果仅供参考，以当地政策与税务机关为准。 */

function requireAmount(value: number, min: number, max: number): number {
  if (!Number.isFinite(value) || value < min || value > max) throw new Error("invalid");
  return value;
}

function money(n: number): number {
  return Math.round(n * 100) / 100;
}

/* ---------- 增值税 ---------- */

export const VAT_RATES = [13, 9, 6, 3, 1] as const;
export type VatFrom = "gross" | "net";

export function calcVat(amount: number, rate: number, from: VatFrom) {
  const value = requireAmount(amount, 0, 1_000_000_000);
  const pct = requireAmount(rate, 0, 20) / 100;
  if (from === "gross") {
    const net = value / (1 + pct);
    return { gross: value, net, tax: value - net, rate };
  }
  const gross = value * (1 + pct);
  return { gross, net: value, tax: gross - value, rate };
}

/* ---------- 住房公积金 ---------- */

export interface GjjInput {
  base: number;
  unitRatePct: number;
  personalRatePct: number;
  balance?: number;
  balanceMultiple?: number;
  baseMultiple?: number;
}

export const GJJ_RATE_HINT = { min: 5, max: 12, defaultUnit: 7, defaultPersonal: 7 };

export function calcGjj(input: GjjInput) {
  const base = Number(input.base);
  const unitRatePct = Number(input.unitRatePct);
  const personalRatePct = Number(input.personalRatePct);
  if (![base, unitRatePct, personalRatePct].every((n) => Number.isFinite(n))) throw new Error("invalid");
  if (base < 0 || unitRatePct < 0 || personalRatePct < 0 || unitRatePct > 30 || personalRatePct > 30) {
    throw new Error("invalid");
  }
  const unitMonthly = money(base * (unitRatePct / 100));
  const personalMonthly = money(base * (personalRatePct / 100));
  const totalMonthly = money(unitMonthly + personalMonthly);

  const balance = input.balance == null ? null : Number(input.balance);
  const balanceMultiple = input.balanceMultiple == null ? null : Number(input.balanceMultiple);
  const baseMultiple = input.baseMultiple == null ? null : Number(input.baseMultiple);

  let loanByBalance: number | null = null;
  if (balance != null && Number.isFinite(balance) && balance >= 0 && balanceMultiple != null && Number.isFinite(balanceMultiple) && balanceMultiple >= 0) {
    loanByBalance = money(balance * balanceMultiple);
  }
  let loanByBase: number | null = null;
  if (baseMultiple != null && Number.isFinite(baseMultiple) && baseMultiple >= 0) {
    loanByBase = money(base * baseMultiple);
  }
  return {
    base: money(base),
    unitRatePct,
    personalRatePct,
    unitMonthly,
    personalMonthly,
    totalMonthly,
    totalYearly: money(totalMonthly * 12),
    loanByBalance,
    loanByBase,
  };
}

/* ---------- 五险（养老 / 医疗 / 失业 / 工伤 / 生育） ---------- */

export type ShebaoItemId = "pension" | "medical" | "unemployment" | "injury" | "maternity";

export interface ShebaoRate {
  id: ShebaoItemId;
  unitPct: number;
  personalPct: number;
}

/** 常见示例比例，各地政策不同；生育保险在不少地区已并入职工医保。 */
export const SHEBAO_DEFAULT_RATES: ShebaoRate[] = [
  { id: "pension", unitPct: 16, personalPct: 8 },
  { id: "medical", unitPct: 9, personalPct: 2 },
  { id: "unemployment", unitPct: 0.5, personalPct: 0.5 },
  { id: "injury", unitPct: 0.4, personalPct: 0 },
  { id: "maternity", unitPct: 0.8, personalPct: 0 },
];

export interface ShebaoLine {
  id: ShebaoItemId;
  unitPct: number;
  personalPct: number;
  unitAmount: number;
  personalAmount: number;
  totalAmount: number;
}

export function calcShebao(baseInput: number, rates: ShebaoRate[]) {
  const base = Number(baseInput);
  if (!Number.isFinite(base) || base < 0) throw new Error("invalid");
  if (!Array.isArray(rates) || rates.length === 0) throw new Error("invalid");
  const lines: ShebaoLine[] = rates.map((item) => {
    const unitPct = Number(item.unitPct);
    const personalPct = Number(item.personalPct);
    if (![unitPct, personalPct].every((n) => Number.isFinite(n)) || unitPct < 0 || personalPct < 0) throw new Error("invalid");
    if (unitPct > 40 || personalPct > 40) throw new Error("invalid");
    const unitAmount = money(base * (unitPct / 100));
    const personalAmount = money(base * (personalPct / 100));
    return { id: item.id, unitPct, personalPct, unitAmount, personalAmount, totalAmount: money(unitAmount + personalAmount) };
  });
  const personalTotal = money(lines.reduce((sum, line) => sum + line.personalAmount, 0));
  const unitTotal = money(lines.reduce((sum, line) => sum + line.unitAmount, 0));
  return { base: money(base), lines, personalTotal, unitTotal, grandTotal: money(personalTotal + unitTotal) };
}
