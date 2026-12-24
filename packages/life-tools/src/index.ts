/** 生活计算纯函数：单位换算、BMI、体脂、基础代谢、标准体重、腰臀比、百分比、年龄、房贷、复利、小费、AA、配速、阅读时间、PPI。 */

export const UNIT_CATEGORIES = ["length", "weight", "temperature", "area"] as const;
export type UnitCategory = (typeof UNIT_CATEGORIES)[number];

interface UnitDef {
  id: string;
  toBase: (value: number) => number;
  fromBase: (value: number) => number;
}

const UNITS: Record<UnitCategory, UnitDef[]> = {
  length: [
    { id: "mm", toBase: (n) => n / 1000, fromBase: (n) => n * 1000 },
    { id: "cm", toBase: (n) => n / 100, fromBase: (n) => n * 100 },
    { id: "m", toBase: (n) => n, fromBase: (n) => n },
    { id: "km", toBase: (n) => n * 1000, fromBase: (n) => n / 1000 },
    { id: "in", toBase: (n) => n * 0.0254, fromBase: (n) => n / 0.0254 },
    { id: "ft", toBase: (n) => n * 0.3048, fromBase: (n) => n / 0.3048 },
    { id: "yd", toBase: (n) => n * 0.9144, fromBase: (n) => n / 0.9144 },
    { id: "mi", toBase: (n) => n * 1609.344, fromBase: (n) => n / 1609.344 },
  ],
  weight: [
    { id: "mg", toBase: (n) => n / 1_000_000, fromBase: (n) => n * 1_000_000 },
    { id: "g", toBase: (n) => n / 1000, fromBase: (n) => n * 1000 },
    { id: "kg", toBase: (n) => n, fromBase: (n) => n },
    { id: "t", toBase: (n) => n * 1000, fromBase: (n) => n / 1000 },
    { id: "oz", toBase: (n) => n * 0.028349523125, fromBase: (n) => n / 0.028349523125 },
    { id: "lb", toBase: (n) => n * 0.45359237, fromBase: (n) => n / 0.45359237 },
  ],
  temperature: [
    { id: "C", toBase: (n) => n, fromBase: (n) => n },
    { id: "F", toBase: (n) => ((n - 32) * 5) / 9, fromBase: (n) => (n * 9) / 5 + 32 },
    { id: "K", toBase: (n) => n - 273.15, fromBase: (n) => n + 273.15 },
  ],
  area: [
    { id: "m2", toBase: (n) => n, fromBase: (n) => n },
    { id: "km2", toBase: (n) => n * 1_000_000, fromBase: (n) => n / 1_000_000 },
    { id: "ha", toBase: (n) => n * 10_000, fromBase: (n) => n / 10_000 },
    { id: "ft2", toBase: (n) => n * 0.09290304, fromBase: (n) => n / 0.09290304 },
    { id: "acre", toBase: (n) => n * 4046.8564224, fromBase: (n) => n / 4046.8564224 },
  ],
};

export function unitsFor(category: UnitCategory): string[] {
  return UNITS[category].map((unit) => unit.id);
}

export function convertUnit(category: UnitCategory, from: string, to: string, value: number): number {
  const source = UNITS[category].find((unit) => unit.id === from);
  const target = UNITS[category].find((unit) => unit.id === to);
  if (!source || !target || !Number.isFinite(value)) throw new Error("invalid");
  return target.fromBase(source.toBase(value));
}

function requireAmount(value: number, min: number, max: number): number {
  if (!Number.isFinite(value) || value < min || value > max) throw new Error("invalid");
  return value;
}

export type BmiBand = "under" | "normal" | "over" | "obese";

export function calcBmi(cm: number, kg: number): { bmi: number; band: BmiBand } {
  if (!Number.isFinite(cm) || !Number.isFinite(kg) || !(cm > 0) || !(kg > 0)) throw new Error("invalid");
  const meters = cm / 100;
  const bmi = kg / (meters * meters);
  let band: BmiBand = "normal";
  if (bmi < 18.5) band = "under";
  else if (bmi < 25) band = "normal";
  else if (bmi < 30) band = "over";
  else band = "obese";
  return { bmi: Math.round(bmi * 10) / 10, band };
}

/** 美国海军围度公式（厘米）；腰围必须大于颈围。 */
export function bodyFatNavy(fields: { sex: "male" | "female"; height: number; waist: number; neck: number; hip: number }): number {
  const { height, waist, neck, hip } = fields;
  if (!(height > 100) || !(waist > 40) || !(neck > 20) || waist <= neck) throw new Error("invalid");
  let value: number;
  if (fields.sex === "male") {
    value = 495 / (1.0324 - 0.19077 * Math.log10(waist - neck) + 0.15456 * Math.log10(height)) - 450;
  } else {
    if (!(hip > 40)) throw new Error("invalid");
    value = 495 / (1.29579 - 0.35004 * Math.log10(waist + hip - neck) + 0.221 * Math.log10(height)) - 450;
  }
  if (!Number.isFinite(value) || value < 1 || value > 75) throw new Error("invalid");
  return Math.round(value * 10) / 10;
}

export const TDEE_ACTIVITY = [
  { id: "sedentary", factor: 1.2 },
  { id: "light", factor: 1.375 },
  { id: "moderate", factor: 1.55 },
  { id: "active", factor: 1.725 },
  { id: "extra", factor: 1.9 },
] as const;

export type TdeeActivity = (typeof TDEE_ACTIVITY)[number]["id"];
export type Sex = "male" | "female";

/** Mifflin-St Jeor 公式估算基础代谢与每日维持热量。 */
export function calcTdee(fields: { sex: Sex; age: number; cm: number; kg: number; activity: TdeeActivity }) {
  const age = requireAmount(fields.age, 10, 100);
  const cm = requireAmount(fields.cm, 80, 250);
  const kg = requireAmount(fields.kg, 20, 400);
  const row = TDEE_ACTIVITY.find((item) => item.id === fields.activity);
  if (!row) throw new Error("invalid");
  const bmr = fields.sex === "male" ? 10 * kg + 6.25 * cm - 5 * age + 5 : 10 * kg + 6.25 * cm - 5 * age - 161;
  const tdee = bmr * row.factor;
  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    cut: Math.round(tdee - 500),
    bulk: Math.round(tdee + 300),
  };
}

/** Broca 公式 + BMI 18.5–24（中国成人）与 WHO 24.9 上限对应的体重区间。 */
export function idealWeight(cm: number, sex: Sex) {
  if (!Number.isFinite(cm) || cm < 80 || cm > 250) throw new Error("invalid");
  const meters = cm / 100;
  const broca = (cm - 100) * (sex === "male" ? 0.9 : 0.85);
  return {
    broca,
    bmiLow: 18.5 * meters * meters,
    bmiHigh: 24 * meters * meters,
    bmiWho: 24.9 * meters * meters,
  };
}

export type WhrBand = "low" | "moderate" | "high";

/** 腰臀比：男性 ≥0.9 中等、≥1.0 偏高；女性 ≥0.8 中等、≥0.85 偏高。 */
export function waistHip(fields: { sex: Sex; waist: number; hip: number }): { ratio: number; band: WhrBand } {
  const waist = requireAmount(fields.waist, 40, 200);
  const hip = requireAmount(fields.hip, 40, 200);
  const ratio = waist / hip;
  let band: WhrBand = "low";
  if (fields.sex === "male") {
    if (ratio >= 1) band = "high";
    else if (ratio >= 0.9) band = "moderate";
  } else if (ratio >= 0.85) band = "high";
  else if (ratio >= 0.8) band = "moderate";
  return { ratio, band };
}

export type PercentMode = "of" | "add" | "sub" | "ratio";

/** 百分比四种模式：a% 的 b；b 加价 a%；b 打折 a%；a 占 b 的百分比。 */
export function calcPercent(mode: PercentMode, a: number, b: number): number {
  if (![a, b].every(Number.isFinite)) throw new Error("invalid");
  if (mode === "of") return (a / 100) * b;
  if (mode === "add") return b * (1 + a / 100);
  if (mode === "sub") return b * (1 - a / 100);
  if (b === 0) throw new Error("invalid");
  return (a / b) * 100;
}

function utcDay(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
}

export function diffDays(from: Date, to: Date): number {
  return Math.round((utcDay(to) - utcDay(from)) / 86_400_000);
}

export function parseIsoDate(value: string): Date | null {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(year, month, day);
  if (date.getFullYear() !== year || date.getMonth() !== month || date.getDate() !== day) return null;
  return date;
}

export function formatIsoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** 周岁 / 月 / 日与总天数；出生日期晚于今天抛错 "future"。 */
export function ageParts(birth: Date, today = new Date()) {
  if (utcDay(birth) > utcDay(today)) throw new Error("future");
  let years = today.getFullYear() - birth.getFullYear();
  let months = today.getMonth() - birth.getMonth();
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  // 本月还没到出生日则少算一个月；出生日为 29/30/31 时按当月最后一天对齐（避免 days 出现负数）
  if (today.getDate() < birth.getDate()) {
    months -= 1;
    if (months < 0) {
      years -= 1;
      months += 12;
    }
  }
  const anchorYear = birth.getFullYear() + years;
  const anchorMonth = birth.getMonth() + months;
  const anchorLastDay = new Date(anchorYear, anchorMonth + 1, 0).getDate();
  const anchor = new Date(anchorYear, anchorMonth, Math.min(birth.getDate(), anchorLastDay));
  const days = Math.round((utcDay(today) - utcDay(anchor)) / 86_400_000);
  return { years, months, days, totalDays: diffDays(birth, today) };
}

/** 下一个生日（2 月 29 日出生者在平年按 2 月 28 日）与剩余天数。 */
export function nextBirthday(birth: Date, today: Date): { date: Date; days: number } {
  const month = birth.getMonth();
  const day = birth.getDate();
  const make = (year: number) => {
    const date = new Date(year, month, day);
    if (date.getMonth() !== month) return new Date(year, 1, 28);
    return date;
  };
  let next = make(today.getFullYear());
  if (diffDays(today, next) < 0) next = make(today.getFullYear() + 1);
  return { date: next, days: diffDays(today, next) };
}

export type LoanMode = "equal" | "principal";

/** 房贷试算：等额本息 / 等额本金；金额 1–1e8，年限 0.5–50，年利率 0–36%。 */
export function calcLoan(fields: { amount: number; years: number; rate: number; mode: LoanMode }) {
  const amount = requireAmount(fields.amount, 1, 100_000_000);
  const years = requireAmount(fields.years, 0.5, 50);
  const rate = requireAmount(fields.rate, 0, 36);
  const months = Math.round(years * 12);
  if (months < 1) throw new Error("invalid");
  const monthlyRate = rate / 100 / 12;
  if (fields.mode === "equal") {
    const payment =
      monthlyRate === 0 ? amount / months : (amount * monthlyRate * (1 + monthlyRate) ** months) / ((1 + monthlyRate) ** months - 1);
    const total = payment * months;
    return { payment, first: payment, last: payment, total, interest: total - amount, months };
  }
  const base = amount / months;
  const first = base + amount * monthlyRate;
  const last = base + base * monthlyRate;
  let interest = 0;
  for (let i = 0; i < months; i += 1) interest += (amount - base * i) * monthlyRate;
  return { payment: first, first, last, total: amount + interest, interest, months };
}

/** 复利 + 每期定投：期数 = 年限 × 每年计息次数（1 / 4 / 12）。 */
export function calcCompound(fields: { principal: number; rate: number; years: number; times: number; contribution: number }) {
  const principal = requireAmount(fields.principal, 0, 1_000_000_000);
  const rate = requireAmount(fields.rate, 0, 100);
  const years = requireAmount(fields.years, 0.1, 80);
  const times = Math.round(fields.times);
  if (![1, 4, 12].includes(times)) throw new Error("invalid");
  const contribution = requireAmount(fields.contribution, 0, 10_000_000);
  const n = Math.round(years * times);
  if (n < 1) throw new Error("invalid");
  const r = rate / 100 / times;
  const grown = r === 0 ? principal + contribution * n : principal * (1 + r) ** n + contribution * (((1 + r) ** n - 1) / r);
  const paid = principal + contribution * n;
  return { future: grown, paid, gain: grown - paid, periods: n };
}

export function calcTip(fields: { bill: number; percent: number; people: number }) {
  const bill = requireAmount(fields.bill, 0.01, 1_000_000);
  const percent = requireAmount(fields.percent, 0, 100);
  const people = Math.round(requireAmount(fields.people, 1, 50));
  const tip = bill * (percent / 100);
  const total = bill + tip;
  return { tip, total, each: total / people, people };
}

/** AA 分账：以分为单位平均，余数人数按多 1 分收。 */
export function splitBill(total: number, people: number) {
  const cents = Math.round(requireAmount(total, 0.01, 10_000_000) * 100);
  const count = Math.round(people);
  if (count < 2 || count > 99) throw new Error("invalid");
  const base = Math.floor(cents / count);
  const remainder = cents % count;
  return { per: base / 100, extra: (base + 1) / 100, remainder, people: count };
}

export type PaceKnown = "time" | "pace" | "distance";

export function parsePace(raw: string): number {
  const text = raw.trim();
  const clock = /^(\d{1,2}):([0-5]\d)$/.exec(text);
  if (clock) return Number(clock[1]) + Number(clock[2]) / 60;
  const value = Number(text);
  if (!Number.isFinite(value) || value <= 0 || value > 60) throw new Error("invalid");
  return value;
}

export function formatPace(minPerKm: number): string {
  const total = Math.round(requireAmount(minPerKm, 0.5, 100_000) * 60);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

/** 配速三选一：已知距离 + 配速求用时；已知距离 + 用时求配速；已知用时 + 配速求距离。 */
export function calcPace(fields: { distance: number; timeMin: number; paceMin: number; known: PaceKnown }) {
  const distance = fields.known === "distance" ? 0 : requireAmount(fields.distance, 0.1, 500);
  const timeMin = fields.known === "time" ? 0 : requireAmount(fields.timeMin, 0.5, 2000);
  const paceMin = fields.known === "pace" ? 0 : requireAmount(fields.paceMin, 0.5, 60);
  if (fields.known === "time") {
    const time = distance * paceMin;
    return { distance, timeMin: time, paceMin, paceText: formatPace(paceMin) };
  }
  if (fields.known === "pace") {
    const pace = timeMin / distance;
    return { distance, timeMin, paceMin: pace, paceText: formatPace(pace) };
  }
  const km = timeMin / paceMin;
  return { distance: km, timeMin, paceMin, paceText: formatPace(paceMin) };
}

function isHanChar(char: string): boolean {
  const code = char.codePointAt(0) ?? 0;
  return (
    (code >= 0x4e00 && code <= 0x9fff) ||
    (code >= 0xf900 && code <= 0xfaff) ||
    (code >= 0x20000 && code <= 0x2a6df)
  );
}

/** 估算阅读 / 朗读时间：中文 400 字/分、英文 200 词/分；朗读中文 200、英文 130。 */
export function estimateReadTime(text: string) {
  const trimmed = text.trim();
  if (!trimmed) throw new Error("empty");
  const chars = [...trimmed];
  let cjk = 0;
  for (const char of chars) if (isHanChar(char)) cjk += 1;
  const latin = trimmed.replace(/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u{20000}-\u{2a6df}]/gu, " ");
  const words = latin.trim() ? latin.trim().split(/\s+/).filter(Boolean).length : 0;
  const letters = chars.filter((char) => !/\s/.test(char)).length;
  return {
    chars: letters,
    cjk,
    words,
    readMin: cjk / 400 + words / 200,
    speakMin: cjk / 200 + words / 130,
  };
}

function gcd(a: number, b: number): number {
  let x = Math.round(Math.abs(a));
  let y = Math.round(Math.abs(b));
  while (y) {
    const next = x % y;
    x = y;
    y = next;
  }
  return x || 1;
}

/** 屏幕 PPI = √(宽² + 高²) / 对角线英寸；同时给出百万像素与化简宽高比。 */
export function calcPpi(inch: number, width: number, height: number) {
  if (![inch, width, height].every((n) => Number.isFinite(n) && n > 0)) throw new Error("invalid");
  if (inch > 200 || width > 20_000 || height > 20_000) throw new Error("invalid");
  const ppi = Math.hypot(width, height) / inch;
  const g = gcd(width, height);
  return {
    ppi,
    megapixels: (width * height) / 1_000_000,
    aspectW: Math.round(width) / g,
    aspectH: Math.round(height) / g,
  };
}
export {
  cardBrand,
  checkIsbn,
  checkVin,
  luhnOk,
  parseBankCard,
  parseIdCard,
  plateCheck,
  usciCheck,
  type CardBrand,
  type IdCardInfo,
  type IsbnResult,
  type PlateKind,
} from "./validators";
export { calcSalaryTax, TAX_BRACKETS } from "./tax";
export {
  calcGjj,
  calcShebao,
  calcVat,
  GJJ_RATE_HINT,
  SHEBAO_DEFAULT_RATES,
  VAT_RATES,
  type GjjInput,
  type ShebaoLine,
  type ShebaoRate,
  type ShebaoItemId,
  type VatFrom,
} from "./finance";
export {
  addDays,
  addMonths,
  addWorkdays,
  addYears,
  calcGpa,
  convertTimeZone,
  countWeekdays,
  dailyWater,
  formatInZone,
  groupNumber,
  matchShoe,
  scoreToGpa,
  SHOE_ROWS,
  SHOE_SYSTEMS,
  sleepPlan,
  stepStats,
  TIME_ZONES,
  unitPrice,
  wallTimeToDate,
  weekInfo,
  type GpaRow,
  type ShoeSystem,
} from "./misc";
export { buildIcs, formatDateTimeLocal, parseDateTimeLocal, type IcsFields } from "./ics";
export { etaCalc, type EtaResult } from "./misc";

export {
  decimalToDms,
  dmsToDecimal,
  formatDms,
  parseDmsText,
  parsePair,
  type Dms,
  type Hemi,
} from "./coord";
export { calcBuqi, serviceToN, type BuqiInput, type BuqiMode, type BuqiResult } from "./buqi";
export { formatCountdown, untilParts, type UntilParts } from "./misc";
export {
  bonusTax,
  calcAnnualTax,
  calcCourtFee,
  calcGouzhishui,
  calcQishui,
  calcYinhuashui,
  COURT_FEE_BRACKETS,
  HOUSING_MONTHLY,
  pickQishuiBand,
  PURCHASE_TAX_PCT,
  QISHUI_BANDS,
  VEHICLE_VAT_PCT,
  YINHUASHUI_ITEMS,
  type AnnualTaxInput,
  type AnnualTaxResult,
  type BonusTaxResult,
  type CourtFeeBracket,
  type CourtFeeResult,
  type GouzhishuiMode,
  type GouzhishuiResult,
  type HousingKind,
  type QishuiBand,
  type QishuiHomeType,
  type QishuiResult,
  type YinhuashuiItem,
  type YinhuashuiItemId,
  type YinhuashuiResult,
} from "./tax-extra";
export {
  calcInsure,
  calcInstallment,
  calcJingye,
  calcNianjia,
  calcOvertime,
  calcRetirement,
  calcShiyongqi,
  calcWage,
  JINGYE_DEFAULT_RATIO_PCT,
  NIANJIA_BRACKETS,
  SHIYONGQI_BRACKETS,
  yearsFromHireDate,
  type InsureInput,
  type InsureResult,
  type InstallmentInput,
  type InstallmentMode,
  type InstallmentResult,
  type JingyeResult,
  type NianjiaBracket,
  type NianjiaResult,
  type OvertimeInput,
  type OvertimeResult,
  type RetireKind,
  type RetireResult,
  type ShiyongqiBracket,
  type ShiyongqiBracketId,
  type ShiyongqiResult,
  type WageFrom,
  type WageInput,
  type WageResult,
} from "./labor";
export {
  calcCunkuan,
  calcShoufu,
  calcTqhk,
  calcYanglao,
  CUNKUAN_EXAMPLE_RATE_PCT,
  payoutMonthsForAge,
  YANGLAO_PAYOUT_MONTHS,
  type CunkuanMode,
  type CunkuanResult,
  type ShoufuResult,
  type TqhkInput,
  type TqhkMode,
  type TqhkResult,
  type YanglaoInput,
  type YanglaoResult,
} from "./loan-extra";
export {
  ABO_TYPES,
  acSize,
  bloodChildren,
  calcLease,
  calcParcel,
  calcParking,
  calcPowerBill,
  calcTrip,
  dewPoint,
  fuelEconomy,
  heatIndex,
  houseShare,
  monthlyGoal,
  ovulationPlan,
  scaleRecipe,
  tileNeed,
  windChill,
  type AboType,
  type AcSizeResult,
  type BloodResult,
  type DewPointResult,
  type FuelEconomyResult,
  type HeatBand,
  type HeatIndexResult,
  type HouseShareInput,
  type HouseShareResult,
  type LeaseInput,
  type LeaseResult,
  type MonthlyGoalInput,
  type MonthlyGoalResult,
  type OvulationPlan,
  type ParcelInput,
  type ParcelResult,
  type ParkingInput,
  type ParkingResult,
  type PowerBillInput,
  type PowerBillResult,
  type RhType,
  type TileInput,
  type TileResult,
  type TripInput,
  type TripResult,
  type WindChillResult,
} from "./life-extra";
export {
  calcFuelTrip,
  calcHeartRate,
  calcWorktime,
  contrastRatio,
  curtainNeed,
  dueFromLmp,
  FUEL_REF_PRICES,
  getJiaqi,
  JIAQI_ITEMS,
  luggageFee,
  numberStats,
  oneRepMax,
  PAPER_SIZES,
  paperPixels,
  passwordStrength,
  splitByParts,
  splitCash,
  wallpaperNeed,
  wcagLabel,
  wordCount,
  type CashResult,
  type CashRow,
  type CurtainInput,
  type CurtainResult,
  type DueResult,
  type FuelGrade,
  type FuelRefPrice,
  type FuelTripInput,
  type FuelTripResult,
  type HeartRateResult,
  type HeartZone,
  type JiaqiId,
  type JiaqiItem,
  type LuggageInput,
  type LuggageResult,
  type NumberStats,
  type OneRmResult,
  type PaperId,
  type PaperPixelResult,
  type PasswordStrengthResult,
  type SplitPartRow,
  type WallpaperInput,
  type WallpaperResult,
  type WcagFlags,
  type WordCountResult,
  type WorktimeInput,
  type WorktimeResult,
} from "./life-misc";
export {
  easeOutCubic,
  fillBrown,
  fillPink,
  fillWhite,
  formatStopwatch,
  NOISE_KINDS,
  splitNameLines,
  typingScore,
  WHEEL_COLORS,
  wheelIndex,
  type NoiseKind,
  type TypingScore,
} from "./life-fun";
export { checkEan, checkImei, parsePhone, type CarrierName } from "./codes";
export { parseTravelId, type TravelIdKind, type TravelIdResult } from "./travelid";
export {
  validateFapiao,
  type FapiaoFieldResult,
  type FapiaoKind,
  type FapiaoResult,
} from "./fapiao";
export { ADCODE_COUNT, lookupAdcode, type AdcodeHit, type AdcodeResult } from "./adcode";
export { areaRowCount, lookupAreaCode, type AreaCodeHit, type AreaCodeResult, type AreaRow } from "./areacode";
export { lookupPostal, postalRowCount, type PostalHit, type PostalResult, type PostalRow } from "./postal";
export {
  HOTLINE_ITEMS,
  HOTLINE_UPDATED_AT,
  hotlineDisplayName,
  searchHotlines,
  type HotlineCat,
  type HotlineItem,
} from "./hotline";
export { paintNeed, shiftDays, type PaintInput, type PaintResult, type ShiftDay, type ShiftKind } from "./plans";
export { midiToFreq, metronomeMs, PIANO_KEYS, type PianoKey } from "./sound";
export {
  identifyExpress,
  normalizeExpressId,
  type CarrierMatch,
  type ExpressIdResult,
} from "./express";
export { pxPerMm } from "./plans";
export { FX_CODES, parseFxRate, type FxQuote } from "./fx";
export {
  ELEMENTS,
  ELEMENT_CATEGORIES,
  actinides,
  findElementConflicts,
  lanthanides,
  mainTableElements,
  searchElements,
  type ElementCategory,
  type ElementInfo,
} from "./periodic-table";
export {
  COUNTRIES,
  CONTINENT_KEYS,
  flagEmoji,
  searchCountries,
  type Continent,
  type CountryInfo,
} from "./world-capitals";
export { IPA_ITEMS, IPA_KIND_ORDER, ipaCount, ipaGroups, type IpaGroup, type IpaItem, type IpaKind } from "./ipa";
export {
  PLATE_NUMBERS,
  PLATE_PALETTES,
  digitMask,
  generatePlate,
  normalizePlateAnswer,
  pickPlateRound,
  scorePlateTest,
  type ColorDot,
  type PlateAnswerDetail,
  type PlateOptions,
  type PlatePalette,
  type PlateScore,
} from "./color-blind";
export {
  FOODS,
  FOOD_CATEGORIES,
  nutritionFor,
  searchFoods,
  type FoodCategory,
  type FoodItem,
  type FoodNutrition,
} from "./food";
export {
  GARBAGE_CATEGORIES,
  GARBAGE_ITEMS,
  randomGarbage,
  searchGarbage,
  type GarbageCategory,
  type GarbageItem,
} from "./garbage";
export {
  MATH_MAX_OPTIONS,
  MATH_OPS,
  MULTIPLICATION_TABLE,
  checkMathAnswer,
  generateQuestion,
  generateQuiz,
  multiplicationRow,
  normalizeMathInput,
  scoreMathQuiz,
  type MathOp,
  type MathQuestion,
  type MathQuizScore,
  type MultiplicationFact,
} from "./math-practice";
export {
  EXERCISES,
  EXERCISE_CATEGORIES,
  caloriesBurned,
  riceEquivalentGrams,
  searchExercises,
  type ExerciseCategory,
  type ExerciseItem,
} from "./exercise-calorie";
export {
  decimalToFraction,
  fractionToDecimal,
  parseRatio,
  simplifyFraction,
  splitByRatio,
  type FractionValue,
  type RatioShare,
} from "./ratio-fraction";
export {
  computeStats,
  parseNumberList,
  type NumberListParse,
  type StatsResult,
} from "./stat-calc";
