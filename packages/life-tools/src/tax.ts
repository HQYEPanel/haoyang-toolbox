/** 工资薪金个税（累计预扣法）试算；起征点 5000 元/月，税率表按现行综合所得税率。 */

export const TAX_BRACKETS = [
  { cap: 36_000, rate: 0.03, quick: 0 },
  { cap: 144_000, rate: 0.1, quick: 2_520 },
  { cap: 300_000, rate: 0.2, quick: 16_920 },
  { cap: 420_000, rate: 0.25, quick: 31_920 },
  { cap: 660_000, rate: 0.3, quick: 52_920 },
  { cap: 960_000, rate: 0.35, quick: 85_920 },
  { cap: Infinity, rate: 0.45, quick: 181_920 },
] as const;

function requireAmount(value: number, min: number, max: number): number {
  if (!Number.isFinite(value) || value < min || value > max) throw new Error("invalid");
  return value;
}

function taxOn(taxable: number): { tax: number; rate: number } {
  if (taxable <= 0) return { tax: 0, rate: 0 };
  const bracket = TAX_BRACKETS.find((item) => taxable <= item.cap) ?? TAX_BRACKETS[TAX_BRACKETS.length - 1];
  return { tax: taxable * bracket.rate - bracket.quick, rate: bracket.rate };
}

/** 累计预扣：按每月收入相同估算第 month 个月的应纳税所得额、本月个税与累计个税。 */
export function calcSalaryTax(fields: { income: number; insurance: number; extra: number; month: number }) {
  const income = requireAmount(fields.income, 0, 10_000_000);
  const insurance = requireAmount(fields.insurance, 0, income);
  const extra = requireAmount(fields.extra, 0, 100_000);
  const month = Math.round(fields.month);
  if (month < 1 || month > 12) throw new Error("invalid");
  const taxableFor = (n: number) => income * n - 5000 * n - insurance * n - extra * n;
  const current = taxOn(taxableFor(month));
  const previous = month === 1 ? { tax: 0, rate: 0 } : taxOn(taxableFor(month - 1));
  const monthTax = Math.max(0, current.tax - previous.tax);
  return {
    taxable: Math.max(0, taxableFor(month)),
    yearTax: Math.max(0, current.tax),
    monthTax,
    rate: current.rate,
  };
}
