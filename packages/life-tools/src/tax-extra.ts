/**
 * 个税与税费估算：综合所得年度个税（含专项附加扣除）、年终奖单独计税、
 * 车辆购置税、印花税、住房契税与民事诉讼费受理费。
 * 全部为公开税率表的本地简化估算，不构成税务或法律意见。
 */

function requireAmount(value: number, min: number, max: number): number {
  if (!Number.isFinite(value) || value < min || value > max) throw new Error("invalid");
  return value;
}

function money(n: number): number {
  return Math.round(n * 100) / 100;
}

/* ---------- 综合所得年度个税（专项附加扣除） ---------- */

const ANNUAL_TAX_BRACKETS = [
  { cap: 36_000, rate: 0.03, quick: 0 },
  { cap: 144_000, rate: 0.1, quick: 2_520 },
  { cap: 300_000, rate: 0.2, quick: 16_920 },
  { cap: 420_000, rate: 0.25, quick: 31_920 },
  { cap: 660_000, rate: 0.3, quick: 52_920 },
  { cap: 960_000, rate: 0.35, quick: 85_920 },
  { cap: Infinity, rate: 0.45, quick: 181_920 },
];

export type HousingKind = "none" | "loan" | "rent1500" | "rent1100" | "rent800";

export const HOUSING_MONTHLY: Record<HousingKind, number> = {
  none: 0,
  loan: 1000,
  rent1500: 1500,
  rent1100: 1100,
  rent800: 800,
};

export interface AnnualTaxInput {
  income: number;
  insurance: number;
  childCount: number;
  childShare: number;
  childMonths: number;
  infantCount: number;
  infantShare: number;
  infantMonths: number;
  eduMonths: number;
  certificates: number;
  medical: number;
  housing: HousingKind;
  housingMonths: number;
  elderMonthly: number;
  elderMonths: number;
}

export interface AnnualTaxResult {
  basic: number;
  insurance: number;
  child: number;
  infant: number;
  education: number;
  certificate: number;
  medical: number;
  housing: number;
  elder: number;
  special: number;
  taxable: number;
  tax: number;
  rate: number;
  takeHome: number;
}

function months(value: number): number {
  return Math.round(requireAmount(value, 0, 12));
}

function share(value: number): number {
  if (value !== 1 && value !== 0.5) throw new Error("invalid");
  return value;
}

/** 全年工资 + 社保公积金 + 专项附加扣除 → 应纳税所得额、税额、税率与到手粗算。 */
export function calcAnnualTax(fields: AnnualTaxInput): AnnualTaxResult {
  const income = requireAmount(fields.income, 0, 10_000_000);
  const insurance = requireAmount(fields.insurance, 0, income);
  const child = Math.round(requireAmount(fields.childCount, 0, 8)) * 2000 * share(fields.childShare) * months(fields.childMonths);
  const infant = Math.round(requireAmount(fields.infantCount, 0, 6)) * 2000 * share(fields.infantShare) * months(fields.infantMonths);
  const education = 400 * months(fields.eduMonths);
  const certificate = 3600 * Math.round(requireAmount(fields.certificates, 0, 3));
  const medicalPaid = requireAmount(fields.medical, 0, 2_000_000);
  const medical = Math.min(80_000, Math.max(0, medicalPaid - 15_000));
  if (!Object.prototype.hasOwnProperty.call(HOUSING_MONTHLY, fields.housing)) throw new Error("invalid");
  const housing = HOUSING_MONTHLY[fields.housing] * months(fields.housingMonths);
  const elder = requireAmount(fields.elderMonthly, 0, 3000) * months(fields.elderMonths);
  const basic = 60_000;
  const special = child + infant + education + certificate + medical + housing + elder;
  const taxable = Math.max(0, income - basic - insurance - special);
  const bracket = ANNUAL_TAX_BRACKETS.find((item) => taxable <= item.cap) ?? ANNUAL_TAX_BRACKETS[ANNUAL_TAX_BRACKETS.length - 1];
  const tax = taxable <= 0 ? 0 : Math.max(0, taxable * bracket.rate - bracket.quick);
  return {
    basic,
    insurance,
    child,
    infant,
    education,
    certificate,
    medical,
    housing,
    elder,
    special,
    taxable,
    tax,
    rate: taxable <= 0 ? 0 : bracket.rate,
    takeHome: income - insurance - tax,
  };
}

/* ---------- 年终奖单独计税 ---------- */

const BONUS_BRACKETS = [
  { cap: 3_000, rate: 0.03, quick: 0 },
  { cap: 12_000, rate: 0.1, quick: 210 },
  { cap: 25_000, rate: 0.2, quick: 1_410 },
  { cap: 35_000, rate: 0.25, quick: 2_660 },
  { cap: 55_000, rate: 0.3, quick: 4_410 },
  { cap: 80_000, rate: 0.35, quick: 7_160 },
  { cap: Infinity, rate: 0.45, quick: 15_160 },
];

export interface BonusTaxResult {
  tax: number;
  after: number;
  rate: number;
}

/** 全年一次性奖金 ÷ 12 找月度税率档后单独计税；金额 0–1 亿。 */
export function bonusTax(amount: number): BonusTaxResult {
  if (!(amount >= 0) || amount > 100_000_000) throw new Error("invalid");
  const monthly = amount / 12;
  const bracket = BONUS_BRACKETS.find((item) => monthly <= item.cap) ?? BONUS_BRACKETS[BONUS_BRACKETS.length - 1];
  const tax = Math.max(0, amount * bracket.rate - bracket.quick);
  return { tax, after: amount - tax, rate: bracket.rate };
}

/* ---------- 车辆购置税 ---------- */

export type GouzhishuiMode = "exVat" | "incVat";

export interface GouzhishuiResult {
  mode: GouzhishuiMode;
  inputPrice: number;
  taxablePrice: number;
  ratePct: number;
  tax: number;
  vatRatePct: number;
}

/** 乘用车常见增值税率（含税价倒推计税价格用）。 */
export const VEHICLE_VAT_PCT = 13;
/** 车辆购置税法定税率。 */
export const PURCHASE_TAX_PCT = 10;

/** 含税价除以 1.13 或不含税价直接作为计税价格，再乘 10%。 */
export function calcGouzhishui(inputPrice: number, mode: GouzhishuiMode): GouzhishuiResult {
  const price = Number(inputPrice);
  if (!Number.isFinite(price) || price < 0) throw new Error("invalid");
  if (mode !== "exVat" && mode !== "incVat") throw new Error("invalid");
  const taxablePrice = mode === "incVat" ? money(price / (1 + VEHICLE_VAT_PCT / 100)) : money(price);
  const tax = money(taxablePrice * (PURCHASE_TAX_PCT / 100));
  return {
    mode,
    inputPrice: money(price),
    taxablePrice,
    ratePct: PURCHASE_TAX_PCT,
    tax,
    vatRatePct: VEHICLE_VAT_PCT,
  };
}

/* ---------- 印花税 ---------- */

export type YinhuashuiItemId =
  | "sale"
  | "loan"
  | "property"
  | "account"
  | "lease"
  | "construction"
  | "tech"
  | "transport"
  | "insurance";

export interface YinhuashuiItem {
  id: YinhuashuiItemId;
  /** 税率百分比，例如 0.03 表示万分之三 */
  ratePct: number;
}

export const YINHUASHUI_ITEMS: YinhuashuiItem[] = [
  { id: "sale", ratePct: 0.03 },
  { id: "loan", ratePct: 0.005 },
  { id: "property", ratePct: 0.05 },
  { id: "account", ratePct: 0.025 },
  { id: "lease", ratePct: 0.1 },
  { id: "construction", ratePct: 0.03 },
  { id: "tech", ratePct: 0.03 },
  { id: "transport", ratePct: 0.03 },
  { id: "insurance", ratePct: 0.1 },
];

export interface YinhuashuiResult {
  itemId: YinhuashuiItemId;
  amount: number;
  ratePct: number;
  tax: number;
}

/** 按税目税率估算印花税；金额 ≥ 0，未知税目抛 "invalid"。 */
export function calcYinhuashui(amountInput: number, itemId: YinhuashuiItemId): YinhuashuiResult {
  const amount = Number(amountInput);
  if (!Number.isFinite(amount) || amount < 0) throw new Error("invalid");
  const item = YINHUASHUI_ITEMS.find((x) => x.id === itemId);
  if (!item) throw new Error("invalid");
  return { itemId, amount: money(amount), ratePct: item.ratePct, tax: money(amount * (item.ratePct / 100)) };
}

/* ---------- 住房契税 ---------- */

export type QishuiHomeType = "first" | "second";

export interface QishuiBand {
  id: string;
  home: QishuiHomeType;
  minSqm: number;
  maxSqm: number | null;
  ratePct: number;
}

/** 简化优惠档：首套 ≤90㎡ 1%、90–140㎡ 1.5%、>140㎡ 1.5%；二套 ≤90㎡ 1%、90–140㎡ 2%、>140㎡ 2%。 */
export const QISHUI_BANDS: QishuiBand[] = [
  { id: "first_le90", home: "first", minSqm: 0, maxSqm: 90, ratePct: 1 },
  { id: "first_90_140", home: "first", minSqm: 90, maxSqm: 140, ratePct: 1.5 },
  { id: "first_gt140", home: "first", minSqm: 140, maxSqm: null, ratePct: 1.5 },
  { id: "second_le90", home: "second", minSqm: 0, maxSqm: 90, ratePct: 1 },
  { id: "second_90_140", home: "second", minSqm: 90, maxSqm: 140, ratePct: 2 },
  { id: "second_gt140", home: "second", minSqm: 140, maxSqm: null, ratePct: 2 },
];

export interface QishuiResult {
  price: number;
  areaSqm: number;
  home: QishuiHomeType;
  bandId: string;
  ratePct: number;
  tax: number;
}

/** 按首套 / 二套与建筑面积选档：≤90、90–140（含 140）、>140。 */
export function pickQishuiBand(home: QishuiHomeType, areaSqm: number): QishuiBand {
  if (home !== "first" && home !== "second") throw new Error("invalid");
  const area = Number(areaSqm);
  if (!Number.isFinite(area) || area <= 0) throw new Error("invalid");
  const suffix = area <= 90 ? "le90" : area <= 140 ? "90_140" : "gt140";
  const band = QISHUI_BANDS.find((b) => b.home === home && b.id.endsWith(suffix));
  if (!band) throw new Error("invalid");
  return band;
}

/** 成交价 × 档位税率估算住房契税。 */
export function calcQishui(priceInput: number, areaSqm: number, home: QishuiHomeType): QishuiResult {
  const price = Number(priceInput);
  if (!Number.isFinite(price) || price < 0) throw new Error("invalid");
  const band = pickQishuiBand(home, areaSqm);
  return {
    price: money(price),
    areaSqm: Number(areaSqm),
    home,
    bandId: band.id,
    ratePct: band.ratePct,
    tax: money(price * (band.ratePct / 100)),
  };
}

/* ---------- 民事诉讼费（财产案件受理费） ---------- */

export interface CourtFeeBracket {
  id: string;
  minExclusive: number;
  maxInclusive: number | null;
  ratePct: number;
  add: number;
  flat?: number;
}

export const COURT_FEE_BRACKETS: CourtFeeBracket[] = [
  { id: "le1w", minExclusive: 0, maxInclusive: 10000, ratePct: 0, add: 0, flat: 50 },
  { id: "le10w", minExclusive: 10000, maxInclusive: 100000, ratePct: 2.5, add: -200 },
  { id: "le20w", minExclusive: 100000, maxInclusive: 200000, ratePct: 2, add: 300 },
  { id: "le50w", minExclusive: 200000, maxInclusive: 500000, ratePct: 1.5, add: 1300 },
  { id: "le100w", minExclusive: 500000, maxInclusive: 1000000, ratePct: 1, add: 3800 },
  { id: "le200w", minExclusive: 1000000, maxInclusive: 2000000, ratePct: 0.9, add: 4800 },
  { id: "le500w", minExclusive: 2000000, maxInclusive: 5000000, ratePct: 0.8, add: 6800 },
  { id: "le1000w", minExclusive: 5000000, maxInclusive: 10000000, ratePct: 0.7, add: 11800 },
  { id: "le2000w", minExclusive: 10000000, maxInclusive: 20000000, ratePct: 0.6, add: 21800 },
  { id: "gt2000w", minExclusive: 20000000, maxInclusive: null, ratePct: 0.5, add: 41800 },
];

export interface CourtFeeResult {
  claim: number;
  fee: number;
  bracketId: string;
}

/** 诉讼请求金额（元）→ 财产案件受理费估算；≤1 万固定 50 元，其余按档累进。 */
export function calcCourtFee(claimInput: number): CourtFeeResult {
  const claim = Number(claimInput);
  if (!Number.isFinite(claim) || claim < 0) throw new Error("invalid");
  if (claim <= 10_000) return { claim: money(claim), fee: 50, bracketId: "le1w" };
  const band = COURT_FEE_BRACKETS.find(
    (b) => b.id !== "le1w" && claim > b.minExclusive && (b.maxInclusive == null || claim <= b.maxInclusive),
  );
  if (!band) throw new Error("invalid");
  return {
    claim: money(claim),
    fee: Math.max(0, money(claim * (band.ratePct / 100) + band.add)),
    bracketId: band.id,
  };
}
