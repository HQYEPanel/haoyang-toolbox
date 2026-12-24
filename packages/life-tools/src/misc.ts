/** 生活杂项纯函数：饮水、步数、GPA、鞋码、单价比较、千分位、周数、睡眠周期、日期推算、时区换算。 */

function requireAmount(value: number, min: number, max: number): number {
  if (!Number.isFinite(value) || value < min || value > max) throw new Error("invalid");
  return value;
}

/* ---------- 饮水 ---------- */

export function dailyWater(kg: number, extra: boolean): { ml: number; cups: number } {
  const weight = requireAmount(kg, 20, 250);
  const ml = Math.round(weight * 35 + (extra ? 400 : 0));
  return { ml, cups: ml / 250 };
}

/* ---------- 步数 ---------- */

export function stepStats(fields: { steps: number; stride: number; kg: number }) {
  const steps = Math.round(requireAmount(fields.steps, 100, 100_000));
  const stride = requireAmount(fields.stride, 30, 120);
  const kg = requireAmount(fields.kg, 30, 200);
  return { km: (steps * stride) / 100_000, kcal: steps * 0.04 * (kg / 70) };
}

/* ---------- GPA（百分制 → 4.0 制） ---------- */

export function scoreToGpa(score: number): number {
  const value = requireAmount(score, 0, 100);
  if (value >= 90) return 4;
  if (value >= 85) return 3.7;
  if (value >= 82) return 3.3;
  if (value >= 78) return 3;
  if (value >= 75) return 2.7;
  if (value >= 72) return 2.3;
  if (value >= 68) return 2;
  if (value >= 64) return 1.5;
  if (value >= 60) return 1;
  return 0;
}

export interface GpaRow {
  name: string;
  score: number;
  credit: number;
  gpa: number;
}

/** 每行「课名 分数 学分」；只有分数时学分默认 1。 */
export function calcGpa(text: string): { rows: GpaRow[]; gpa: number; credits: number } {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (!lines.length) throw new Error("invalid");
  let points = 0;
  let credits = 0;
  const rows = lines.map((line) => {
    const tokens = line.split(/\s+/);
    const nums: number[] = [];
    const name: string[] = [];
    for (const token of tokens) {
      if (/^\d+(?:\.\d+)?$/.test(token)) nums.push(Number(token));
      else name.push(token);
    }
    if (!nums.length) throw new Error("invalid");
    const score = nums.length === 1 ? nums[0] : nums[nums.length - 2];
    const credit = nums.length === 1 ? 1 : nums[nums.length - 1];
    requireAmount(score, 0, 100);
    requireAmount(credit, 0.5, 12);
    const gpa = scoreToGpa(score);
    points += gpa * credit;
    credits += credit;
    return { name: name.join(" ") || "—", score, credit, gpa };
  });
  return { rows, gpa: points / credits, credits };
}

/* ---------- 鞋码 ---------- */

export const SHOE_SYSTEMS = ["eu", "uk", "usm", "usw", "cn"] as const;
export type ShoeSystem = (typeof SHOE_SYSTEMS)[number];

export const SHOE_ROWS = [
  { eu: 35, uk: 2.5, usm: 3.5, usw: 5, cn: 225 },
  { eu: 36, uk: 3.5, usm: 4.5, usw: 6, cn: 230 },
  { eu: 37, uk: 4, usm: 5, usw: 6.5, cn: 235 },
  { eu: 38, uk: 5, usm: 6, usw: 7.5, cn: 240 },
  { eu: 39, uk: 6, usm: 6.5, usw: 8, cn: 245 },
  { eu: 40, uk: 6.5, usm: 7.5, usw: 9, cn: 250 },
  { eu: 41, uk: 7.5, usm: 8, usw: 9.5, cn: 255 },
  { eu: 42, uk: 8, usm: 9, usw: 10.5, cn: 260 },
  { eu: 43, uk: 9, usm: 9.5, usw: 11, cn: 265 },
  { eu: 44, uk: 9.5, usm: 10.5, usw: 12, cn: 270 },
  { eu: 45, uk: 10.5, usm: 11, usw: 12.5, cn: 275 },
  { eu: 46, uk: 11, usm: 12, usw: 13.5, cn: 280 },
  { eu: 47, uk: 12, usm: 12.5, usw: 14, cn: 285 },
  { eu: 48, uk: 13, usm: 13.5, usw: 15, cn: 290 },
] as const;

export function matchShoe(system: ShoeSystem, value: number) {
  if (!Number.isFinite(value) || value <= 0) throw new Error("invalid");
  let best: (typeof SHOE_ROWS)[number] = SHOE_ROWS[0];
  let dist = Infinity;
  for (const row of SHOE_ROWS) {
    const gap = Math.abs(row[system] - value);
    if (gap < dist) {
      dist = gap;
      best = row;
    }
  }
  return { ...best, dist };
}

/* ---------- 单价比较 ---------- */

export function unitPrice(fields: { priceA: number; gramsA: number; priceB: number; gramsB: number }) {
  const priceA = requireAmount(fields.priceA, 0.01, 1_000_000);
  const gramsA = requireAmount(fields.gramsA, 1, 100_000);
  const priceB = requireAmount(fields.priceB, 0.01, 1_000_000);
  const gramsB = requireAmount(fields.gramsB, 1, 100_000);
  const per100A = (priceA / gramsA) * 100;
  const per100B = (priceB / gramsB) * 100;
  const winner = Math.abs(per100A - per100B) < 0.005 ? "same" : per100A < per100B ? "a" : "b";
  return { per100A, per100B, winner };
}

/* ---------- 数字千分位 ---------- */

export function groupNumber(raw: string): { grouped: string; wan: string } {
  const text = raw.trim().replace(/,/g, "").replace(/，/g, "");
  const value = Number(text);
  if (!Number.isFinite(value) || Math.abs(value) > 1e15) throw new Error("invalid");
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);
  // 绝对值很小时 toString 会变成 1e-7 这样的科学计数法，这里改用定点小数避免分组错乱
  const plain = abs > 0 && abs < 1e-6 ? abs.toFixed(15).replace(/0+$/, "") : abs.toString();
  const [intPart, frac = ""] = plain.split(".");
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const decimals = frac ? `.${frac.slice(0, 8)}` : "";
  const wan = value / 10_000;
  return {
    grouped: `${sign}${grouped}${decimals}`,
    wan: `${sign}${Math.abs(wan).toFixed(Math.abs(wan) >= 100 ? 2 : 4).replace(/\.?0+$/, "")}`,
  };
}

/* ---------- ISO 周数 ---------- */

export function weekInfo(date: Date) {
  const utc = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const isoYear = utc.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const isoWeek = Math.ceil(((+utc - +yearStart) / 86_400_000 + 1) / 7);
  const dayOfYear = Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(date.getFullYear(), 0, 1)) / 86_400_000) + 1;
  const leap = (date.getFullYear() % 4 === 0 && date.getFullYear() % 100 !== 0) || date.getFullYear() % 400 === 0;
  const yearDays = leap ? 366 : 365;
  return { isoYear, isoWeek, weekday: date.getDay(), dayOfYear, remaining: yearDays - dayOfYear, yearDays };
}

/* ---------- 睡眠周期 ---------- */

const FALL_ASLEEP_MS = 14 * 60 * 1000;
const CYCLE_MS = 90 * 60 * 1000;
const SLEEP_CYCLES = [6, 5, 4, 3];

/** 入睡约 14 分钟、每轮 90 分钟；sleepNow 给出建议起床时间，wakeAt 给出建议上床时间。 */
export function sleepPlan(origin: Date, mode: "sleepNow" | "wakeAt") {
  return SLEEP_CYCLES.map((cycles) => {
    const ms = FALL_ASLEEP_MS + cycles * CYCLE_MS;
    const at = new Date(mode === "sleepNow" ? +origin + ms : +origin - ms);
    return { cycles, hours: cycles * 1.5, at };
  });
}

/* ---------- 日期推算辅助 ---------- */

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** 按月加减并夹取到月末（1 月 31 日 + 1 月 → 2 月 28 / 29 日）。 */
export function addMonths(date: Date, months: number): Date {
  const year = date.getFullYear();
  const month = date.getMonth() + months;
  const day = date.getDate();
  const end = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(day, end));
}

export function addYears(date: Date, years: number): Date {
  return addMonths(date, years * 12);
}

/** 跳过周六日加减工作日（不含法定节假日）；按整周折叠为常数级步数。 */
export function addWorkdays(date: Date, amount: number): Date {
  const base = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  if (!Number.isInteger(amount) || amount === 0) return base;
  const step = amount > 0 ? 1 : -1;
  // 起点在周末时先对齐到等价的工作日：正向视为从上周五出发，反向视为从下周一出
  const dow = base.getDay();
  if (dow === 6) base.setDate(base.getDate() + (step > 0 ? -1 : 2));
  else if (dow === 0) base.setDate(base.getDate() + (step > 0 ? -2 : 1));
  let left = Math.abs(amount);
  const weeks = Math.trunc(left / 5);
  base.setDate(base.getDate() + step * weeks * 7);
  left %= 5;
  while (left > 0) {
    base.setDate(base.getDate() + step);
    const weekday = base.getDay();
    if (weekday !== 0 && weekday !== 6) left -= 1;
  }
  return base;
}

/** 闭区间内的工作日天数（不含周六日）。 */
export function countWeekdays(from: Date, to: Date): number {
  const utcDay = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const start = utcDay(from) <= utcDay(to) ? from : to;
  const end = utcDay(from) <= utcDay(to) ? to : from;
  let count = 0;
  for (let cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate()); utcDay(cursor) <= utcDay(end); cursor = addDays(cursor, 1)) {
    const weekday = cursor.getDay();
    if (weekday !== 0 && weekday !== 6) count += 1;
  }
  return count;
}

/* ---------- 时区换算 ---------- */

export const TIME_ZONES = [
  "UTC",
  "Asia/Shanghai",
  "Asia/Taipei",
  "Asia/Hong_Kong",
  "Asia/Tokyo",
  "Asia/Singapore",
  "Asia/Seoul",
  "Europe/London",
  "Europe/Paris",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Australia/Sydney",
] as const;

function zoneParts(date: Date, timeZone: string): Record<string, string> {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const out: Record<string, string> = {};
  for (const part of fmt.formatToParts(date)) {
    if (part.type !== "literal") out[part.type] = part.value;
  }
  return out;
}

export function formatInZone(date: Date, timeZone: string): string {
  const parts = zoneParts(date, timeZone);
  const hour = parts.hour === "24" ? "00" : parts.hour;
  return `${parts.year}-${parts.month}-${parts.day} ${hour}:${parts.minute}:${parts.second}`;
}

/** 把时区内的「墙上时间」（YYYY-MM-DDTHH:mm[:ss]）转为真实时刻。 */
export function wallTimeToDate(value: string, timeZone: string): Date {
  const [datePart, timePart = "00:00"] = value.split("T");
  const [year, month, day] = datePart.split("-").map(Number);
  const timeBits = timePart.split(":");
  const hour = Number(timeBits[0]);
  const minute = Number(timeBits[1]);
  const second = timeBits[2] === undefined ? 0 : Number(timeBits[2]);
  if (![year, month, day, hour, minute, second].every(Number.isFinite)) throw new Error("invalid");
  let guess = Date.UTC(year, month - 1, day, hour, minute, second);
  for (let i = 0; i < 4; i += 1) {
    const parts = zoneParts(new Date(guess), timeZone);
    const hh = Number(parts.hour === "24" ? "0" : parts.hour);
    const shown = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), hh, Number(parts.minute), Number(parts.second));
    const wanted = Date.UTC(year, month - 1, day, hour, minute, second);
    guess += wanted - shown;
  }
  return new Date(guess);
}

export function convertTimeZone(wall: string, fromZone: string, toZone: string) {
  const date = wallTimeToDate(wall, fromZone);
  return { instant: date.toISOString(), from: formatInZone(date, fromZone), to: formatInZone(date, toZone) };
}

/* ---------- 预计完成时间 ---------- */

export interface EtaResult {
  remaining: number;
  /** 进度百分比 0–100 */
  percent: number;
  /** 每分钟完成量 */
  rate: number;
  /** 预计还需分钟数；尚无进度时为 null */
  etaMinutes: number | null;
  finish: Date | null;
}

/** 按总量、已完成与已用分钟估算剩余量与完成时刻；已完成为 0 时只返回剩余量。 */
export function etaCalc(total: number, done: number, minutes: number, now = Date.now()): EtaResult {
  if (!Number.isFinite(total) || !Number.isFinite(done) || !Number.isFinite(minutes)) throw new Error("invalid");
  if (total <= 0 || done < 0 || done > total || minutes <= 0) throw new Error("invalid");
  const remaining = total - done;
  const percent = (done / total) * 100;
  if (done === 0) return { remaining, percent, rate: 0, etaMinutes: null, finish: null };
  const rate = done / minutes;
  const etaMinutes = remaining / rate;
  return { remaining, percent, rate, etaMinutes, finish: new Date(now + etaMinutes * 60_000) };
}

/* ---------- 距某天还有多久 ---------- */

export interface UntilParts {
  past: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

/** 计算 from → to 的时间差并拆成天 / 时 / 分 / 秒；to 早于 from 时 past = true。 */
export function untilParts(from: Date, to: Date): UntilParts {
  const diff = +to - +from;
  const past = diff < 0;
  const abs = Math.abs(diff);
  return {
    past,
    days: Math.floor(abs / 86_400_000),
    hours: Math.floor((abs % 86_400_000) / 3_600_000),
    minutes: Math.floor((abs % 3_600_000) / 60_000),
    seconds: Math.floor((abs % 60_000) / 1000),
  };
}

/* ---------- 倒计时格式化 ---------- */

/** 毫秒 → `mm:ss`（不足 1 小时）或 `h:mm:ss`；向上取整秒、负数归零。 */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const seconds = total % 60;
  const minutes = Math.floor(total / 60) % 60;
  const hours = Math.floor(total / 3600);
  const pad = (n: number) => String(n).padStart(2, "0");
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}
