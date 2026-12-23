/**
 * 生活杂项与文本小工具：窗帘 / 壁纸用量、一次最大力量、数字统计、按份分钱、
 * 行李额、预产期、心率区间、工时统计、钞票拆分、纸张尺寸、法定假期天数、
 * 油费花费、字数统计、颜色对比度、密码强度。全部为本地估算。
 */

function requireAmount(value: number, min: number, max: number): number {
  if (!Number.isFinite(value) || value < min || value > max) throw new Error("invalid");
  return value;
}

/* ---------- 窗帘布 ---------- */

export interface CurtainInput {
  windowW: number;
  drop: number;
  fullness: number;
  fabricW: number;
}

export interface CurtainResult {
  widths: number;
  metres: number;
}

/** 窗宽 × 褶皱倍数 ÷ 布宽（向上取整）得幅数；每幅按帘长 + 0.2 米做边。 */
export function curtainNeed(fields: CurtainInput): CurtainResult {
  const windowW = requireAmount(fields.windowW, 0.4, 20);
  const drop = requireAmount(fields.drop, 0.4, 8);
  const fullness = requireAmount(fields.fullness, 1, 3);
  const fabricW = requireAmount(fields.fabricW, 0.8, 4);
  const widths = Math.ceil((windowW * fullness) / fabricW - 1e-9);
  const cut = drop + 0.2;
  return { widths: Math.max(1, widths), metres: Math.max(1, widths) * cut };
}

/* ---------- 壁纸用量 ---------- */

export interface WallpaperInput {
  length: number;
  width: number;
  height: number;
  waste: number;
}

export interface WallpaperResult {
  wall: number;
  rolls: number;
}

/** 墙面 = 2 × (长 + 宽) × 层高；每卷按 10 米 × 0.53 米估算，计入损耗向上取整。 */
export function wallpaperNeed(fields: WallpaperInput): WallpaperResult {
  const length = requireAmount(fields.length, 1, 40);
  const width = requireAmount(fields.width, 1, 40);
  const height = requireAmount(fields.height, 1.8, 6);
  const waste = requireAmount(fields.waste, 0, 30) / 100;
  const wall = 2 * (length + width) * height;
  const coverage = 10 * 0.53;
  const rolls = Math.ceil((wall * (1 + waste)) / coverage - 1e-9);
  return { wall, rolls: Math.max(1, rolls) };
}

/* ---------- 一次最大力量 ---------- */

export interface OneRmResult {
  epley: number;
  brzycki: number;
  reps: number;
}

/** 重量（公斤）与 1–20 次 → Epley 与 Brzycki 估算；1 次即重量本身。 */
export function oneRepMax(weight: number, reps: number): OneRmResult {
  const w = requireAmount(weight, 1, 500);
  const r = Math.round(requireAmount(reps, 1, 20));
  if (r === 1) return { epley: w, brzycki: w, reps: r };
  const epley = w * (1 + r / 30);
  const brzycki = r >= 37 ? epley : (w * 36) / (37 - r);
  return { epley, brzycki, reps: r };
}

/* ---------- 数字统计 ---------- */

export interface NumberStats {
  count: number;
  sum: number;
  avg: number;
  median: number;
  min: number;
  max: number;
}

/** 从文本提取所有正负整数 / 小数，计算个数、合计、平均、中位数、最小值与最大值。 */
export function numberStats(text: string): NumberStats {
  const nums = [...text.matchAll(/[-+]?\d+(?:\.\d+)?/g)]
    .map((match) => Number(match[0]))
    .filter((value) => Number.isFinite(value));
  if (!nums.length) throw new Error("invalid");
  const sorted = [...nums].sort((a, b) => a - b);
  const sum = nums.reduce((acc, value) => acc + value, 0);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  return { count: nums.length, sum, avg: sum / nums.length, median, min: sorted[0], max: sorted[sorted.length - 1] };
}

/* ---------- 按份分钱 ---------- */

export interface SplitPartRow {
  index: number;
  part: number;
  share: number;
}

/** 总金额按 3:2:1 之类 2–12 个正数份数分配；分隔符支持空格、逗号、冒号、顿号。 */
export function splitByParts(amount: number, raw: string): SplitPartRow[] {
  const total = requireAmount(amount, 0.01, 100_000_000);
  const parts = raw
    .trim()
    .split(/[\s,:：、]+/)
    .map((token) => Number(token))
    .filter((value) => Number.isFinite(value) && value > 0);
  if (parts.length < 2 || parts.length > 12) throw new Error("invalid");
  const weight = parts.reduce((acc, value) => acc + value, 0);
  return parts.map((part, index) => ({ index: index + 1, part, share: (total * part) / weight }));
}

/* ---------- 行李额 ---------- */

export interface LuggageInput {
  allow: number;
  current: number;
  extra: number;
}

export interface LuggageResult {
  over: number;
  fee: number;
}

/** 免费额、实际重量与超重单价（元/公斤）→ 超重公斤与估算费用。 */
export function luggageFee(fields: LuggageInput): LuggageResult {
  const allow = requireAmount(fields.allow, 0, 64);
  const current = requireAmount(fields.current, 0, 80);
  const extra = requireAmount(fields.extra, 0, 5_000);
  const over = Math.max(0, current - allow);
  return { over, fee: over * extra };
}

/* ---------- 预产期 ---------- */

export interface DueResult {
  due: Date;
  elapsed: number;
  remaining: number;
  weeks: number;
  weekDays: number;
}

/** 末次月经第一天 + 280 天；today 早于末次月经时抛 "future"；按天计已孕周数与距预产期天数。 */
export function dueFromLmp(lmp: Date, today: Date): DueResult {
  if (!(lmp instanceof Date) || Number.isNaN(lmp.getTime())) throw new Error("invalid");
  if (!(today instanceof Date) || Number.isNaN(today.getTime())) throw new Error("invalid");
  const start = new Date(lmp.getFullYear(), lmp.getMonth(), lmp.getDate(), 12, 0, 0, 0);
  const now = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12, 0, 0, 0);
  const due = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 280, 12, 0, 0, 0);
  const elapsed = Math.round((+now - +start) / 86_400_000);
  if (elapsed < 0) throw new Error("future");
  const remaining = Math.round((+due - +now) / 86_400_000);
  return {
    due,
    elapsed,
    remaining,
    weeks: Math.floor(Math.max(0, elapsed) / 7),
    weekDays: Math.max(0, elapsed) % 7,
  };
}

/* ---------- 心率区间 ---------- */

export interface HeartZone {
  lo: number;
  hi: number;
}

export interface HeartRateResult {
  max: number;
  rest: number;
  z1: HeartZone;
  z2: HeartZone;
  z3: HeartZone;
  z4: HeartZone;
  z5: HeartZone;
}

/** 最大心率 = 220 − 年龄；填安静心率时用 Karvonen 储备心率公式，否则按最大心率百分比分五区。 */
export function calcHeartRate(age: number, rest = 0): HeartRateResult {
  const years = requireAmount(age, 10, 100);
  const max = 220 - years;
  const restHr = rest > 0 ? requireAmount(rest, 30, 120) : 0;
  const zone = (lo: number, hi: number): HeartZone => {
    if (restHr) {
      return {
        lo: Math.round((max - restHr) * lo + restHr),
        hi: Math.round((max - restHr) * hi + restHr),
      };
    }
    return { lo: Math.round(max * lo), hi: Math.round(max * hi) };
  };
  return {
    max,
    rest: restHr,
    z1: zone(0.5, 0.6),
    z2: zone(0.6, 0.7),
    z3: zone(0.7, 0.8),
    z4: zone(0.8, 0.9),
    z5: zone(0.9, 1),
  };
}

/* ---------- 工时统计 ---------- */

export interface WorktimeInput {
  start: string;
  end: string;
  breakMin: number;
  days: number;
}

export interface WorktimeResult {
  perDay: number;
  hours: number;
  overtime: number;
  days: number;
}

function parseClock(value: string): number {
  const match = /^(\d{1,2}):([0-5]\d)$/.exec(value.trim());
  if (!match) throw new Error("invalid");
  const hours = Number(match[1]);
  if (hours > 23) throw new Error("invalid");
  return hours * 60 + Number(match[2]);
}

/** 上班 / 下班（HH:MM，下班早于上班按跨夜）+ 休息分钟 → 每天净工时、多天合计与超过 8 小时的加班工时。 */
export function calcWorktime(fields: WorktimeInput): WorktimeResult {
  const start = parseClock(fields.start);
  let end = parseClock(fields.end);
  if (end <= start) end += 24 * 60;
  const breakMin = requireAmount(fields.breakMin, 0, 600);
  const days = Math.round(requireAmount(fields.days, 1, 31));
  const net = end - start - breakMin;
  if (net < 0) throw new Error("invalid");
  const overtime = Math.max(0, net - 8 * 60);
  return { perDay: net / 60, hours: (net * days) / 60, overtime: (overtime * days) / 60, days };
}

/* ---------- 钞票拆分 ---------- */

const CASH_CENTS = [10000, 5000, 2000, 1000, 500, 100, 50, 10];
const CASH_LABELS = ["100", "50", "20", "10", "5", "1", "0.5", "0.1"];

export interface CashRow {
  label: string;
  count: number;
}

export interface CashResult {
  rows: CashRow[];
  notes: number;
}

/** 金额 0.1–100 万 → 从 100 元到 1 角的面额张数（按分计算，避免浮点误差）与合计张数。 */
export function splitCash(amount: number): CashResult {
  const yuan = requireAmount(amount, 0.1, 1_000_000);
  let cents = Math.round(yuan * 100);
  const rows: CashRow[] = [];
  for (let i = 0; i < CASH_CENTS.length; i += 1) {
    const count = Math.floor(cents / CASH_CENTS[i]);
    cents -= count * CASH_CENTS[i];
    if (count) rows.push({ label: CASH_LABELS[i], count });
  }
  return { rows, notes: rows.reduce((sum, row) => sum + row.count, 0) };
}

/* ---------- 纸张尺寸 ---------- */

export const PAPER_SIZES = [
  { id: "a0", mm: [841, 1189] },
  { id: "a1", mm: [594, 841] },
  { id: "a2", mm: [420, 594] },
  { id: "a3", mm: [297, 420] },
  { id: "a4", mm: [210, 297] },
  { id: "a5", mm: [148, 210] },
  { id: "a6", mm: [105, 148] },
  { id: "b4", mm: [250, 353] },
  { id: "b5", mm: [176, 250] },
  { id: "letter", mm: [215.9, 279.4] },
  { id: "legal", mm: [215.9, 355.6] },
] as const;

export type PaperId = (typeof PAPER_SIZES)[number]["id"] | "custom";

export interface PaperPixelResult {
  mmW: number;
  mmH: number;
  inchW: number;
  inchH: number;
  pxW: number;
  pxH: number;
}

/** 毫米宽高与 DPI → 英寸与像素（毫米 ÷ 25.4 × DPI，四舍五入）。 */
export function paperPixels(mmW: number, mmH: number, dpi: number): PaperPixelResult {
  const widthMm = requireAmount(mmW, 1, 5000);
  const heightMm = requireAmount(mmH, 1, 5000);
  const dots = requireAmount(dpi, 36, 1200);
  return {
    mmW: widthMm,
    mmH: heightMm,
    inchW: widthMm / 25.4,
    inchH: heightMm / 25.4,
    pxW: Math.round((widthMm / 25.4) * dots),
    pxH: Math.round((heightMm / 25.4) * dots),
  };
}

/* ---------- 法定假期天数 ---------- */

export type JiaqiId = "marriage" | "maternity" | "paternity" | "bereavement" | "parental" | "annual" | "prenatal";

export interface JiaqiItem {
  id: JiaqiId;
  nationalDays: number | null;
  unit: "days" | "days_range" | "see";
  provinceNotes?: { id: string; extraDays?: number; noteKey: string }[];
}

export const JIAQI_ITEMS: JiaqiItem[] = [
  {
    id: "marriage",
    nationalDays: 3,
    unit: "days",
    provinceNotes: [
      { id: "gd", extraDays: 0, noteKey: "gdMarriage" },
      { id: "sc", extraDays: 0, noteKey: "scMarriage" },
    ],
  },
  {
    id: "maternity",
    nationalDays: 98,
    unit: "days",
    provinceNotes: [
      { id: "bj", extraDays: 60, noteKey: "bjMaternity" },
      { id: "gd", extraDays: 80, noteKey: "gdMaternity" },
      { id: "sh", extraDays: 60, noteKey: "shMaternity" },
    ],
  },
  {
    id: "paternity",
    nationalDays: null,
    unit: "see",
    provinceNotes: [
      { id: "bj", extraDays: 15, noteKey: "bjPaternity" },
      { id: "gd", extraDays: 15, noteKey: "gdPaternity" },
      { id: "zj", extraDays: 15, noteKey: "zjPaternity" },
    ],
  },
  { id: "bereavement", nationalDays: 1, unit: "days_range" },
  {
    id: "parental",
    nationalDays: null,
    unit: "see",
    provinceNotes: [
      { id: "bj", extraDays: 5, noteKey: "bjParental" },
      { id: "gd", extraDays: 10, noteKey: "gdParental" },
      { id: "sc", extraDays: 10, noteKey: "scParental" },
    ],
  },
  { id: "annual", nationalDays: null, unit: "see" },
  { id: "prenatal", nationalDays: null, unit: "see" },
];

export function getJiaqi(id: JiaqiId): JiaqiItem {
  const item = JIAQI_ITEMS.find((x) => x.id === id);
  if (!item) throw new Error("invalid");
  return item;
}

/* ---------- 油费花费 ---------- */

export type FuelGrade = "92" | "95" | "98" | "0";

export interface FuelRefPrice {
  region: string;
  regionKey: string;
  "92": number;
  "95": number;
  "98": number;
  "0": number;
}

/** 参考油价示例（¥/L），不是实时牌价。 */
export const FUEL_REF_PRICES: FuelRefPrice[] = [
  { region: "全国参考", regionKey: "national", "92": 7.5, "95": 8.0, "98": 9.0, "0": 7.2 },
  { region: "北京", regionKey: "beijing", "92": 7.7, "95": 8.2, "98": 9.3, "0": 7.4 },
  { region: "上海", regionKey: "shanghai", "92": 7.6, "95": 8.1, "98": 9.2, "0": 7.3 },
  { region: "广东", regionKey: "guangdong", "92": 7.55, "95": 8.05, "98": 9.1, "0": 7.25 },
  { region: "四川", regionKey: "sichuan", "92": 7.45, "95": 7.95, "98": 8.95, "0": 7.15 },
];

export interface FuelTripInput {
  distanceKm: number;
  litersPer100: number;
  pricePerLiter: number;
  roundTrip?: boolean;
}

export interface FuelTripResult {
  distanceKm: number;
  liters: number;
  cost: number;
  costPerKm: number;
}

/** 单程里程（可选往返 ×2）× 百公里油耗 ÷ 100 → 升数、油费与每公里油费。 */
export function calcFuelTrip(input: FuelTripInput): FuelTripResult {
  const distance = Number(input.distanceKm);
  const rate = Number(input.litersPer100);
  const price = Number(input.pricePerLiter);
  if (![distance, rate, price].every((n) => Number.isFinite(n) && n >= 0)) throw new Error("invalid");
  if (distance === 0 && rate === 0) throw new Error("invalid");
  const km = input.roundTrip ? distance * 2 : distance;
  const liters = (km * rate) / 100;
  const cost = liters * price;
  return { distanceKm: km, liters, cost, costPerKm: km > 0 ? cost / km : 0 };
}

/* ---------- 字数统计 ---------- */

export interface WordCountResult {
  chars: number;
  charsNoSpace: number;
  words: number;
  lines: number;
  cjk: number;
}

/** 统计字符数、去空白字符数、按空白分词数、行数与汉字数（空文本行数为 0）。 */
export function wordCount(text: string): WordCountResult {
  const chars = [...text].length;
  const charsNoSpace = [...text.replace(/\s/g, "")].length;
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const lines = text ? text.split(/\r\n|\n|\r/).length : 0;
  const cjk = (text.match(/\p{Script=Han}/gu) ?? []).length;
  return { chars, charsNoSpace, words, lines, cjk };
}

/* ---------- 颜色对比度 ---------- */

function parseHexLoose(hex: string): { r: number; g: number; b: number } | null {
  const raw = hex.replace("#", "").trim();
  const full = raw.length === 3 ? raw.split("").map((ch) => ch + ch).join("") : raw;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

function srgb(channel: number): number {
  const s = channel / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

/** 两个 HEX 颜色（#rgb / #rrggbb）的 WCAG 相对亮度对比度，范围 1–21。 */
export function contrastRatio(a: string, b: string): number {
  const left = parseHexLoose(a);
  const right = parseHexLoose(b);
  if (!left || !right) throw new Error("invalid");
  const lum = (c: { r: number; g: number; b: number }) => 0.2126 * srgb(c.r) + 0.7152 * srgb(c.g) + 0.0722 * srgb(c.b);
  const l1 = lum(left);
  const l2 = lum(right);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

export interface WcagFlags {
  aa: boolean;
  aaLarge: boolean;
  aaa: boolean;
  aaaLarge: boolean;
}

/** 对比度 → WCAG 2.x 通过情况：AA 4.5、AA 大号字 3、AAA 7、AAA 大号字 4.5。 */
export function wcagLabel(ratio: number): WcagFlags {
  return { aa: ratio >= 4.5, aaLarge: ratio >= 3, aaa: ratio >= 7, aaaLarge: ratio >= 4.5 };
}

/* ---------- 密码强度 ---------- */

export interface PasswordStrengthResult {
  /** 0–4，对应很弱 / 较弱 / 一般 / 较强 / 很强 */
  score: number;
  classes: number;
  entropy: number;
}

/** 按长度（≥8、≥12）、字符种类（≥3、4 类且 ≥12 位）打分，并估算字符池 log2 熵（bit）。 */
export function passwordStrength(password: string): PasswordStrengthResult {
  const length = password.length;
  const classes = [/[a-z]/.test(password), /[A-Z]/.test(password), /\d/.test(password), /[^A-Za-z0-9]/.test(password)].filter(
    Boolean,
  ).length;
  let score = 0;
  if (length >= 8) score += 1;
  if (length >= 12) score += 1;
  if (classes >= 3) score += 1;
  if (classes === 4 && length >= 12) score += 1;
  const pool =
    (/[a-z]/.test(password) ? 26 : 0) +
    (/[A-Z]/.test(password) ? 26 : 0) +
    (/\d/.test(password) ? 10 : 0) +
    (/[^A-Za-z0-9]/.test(password) ? 33 : 0);
  const entropy = length && pool ? length * Math.log2(pool) : 0;
  return { score, classes, entropy: Math.round(entropy) };
}
