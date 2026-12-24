/**
 * 中国国务院节假日安排（2025 / 2026，国办发明电〔2024〕12号、〔2025〕7号）。
 * 纯本地静态数据：工作日计算、节假日年历与下一个假期倒计时均不联网。
 * 如有新一年安排，直接在上表补充 spans / work 即可。
 */

export type HolidayId =
  | "newyear"
  | "spring"
  | "qingming"
  | "labor"
  | "duanwu"
  | "midautumn"
  | "national"
  | "nationalMid"
  | string;

export type HolidaySpan = { id: HolidayId; from: string; to: string };

export type HolidayYear = {
  spans: HolidaySpan[];
  work: string[];
};

export type HolidayYears = Record<string, HolidayYear>;

export const DEFAULT_HOLIDAY_YEARS: HolidayYears = {
  "2025": {
    spans: [
      { id: "newyear", from: "2025-01-01", to: "2025-01-01" },
      { id: "spring", from: "2025-01-28", to: "2025-02-04" },
      { id: "qingming", from: "2025-04-04", to: "2025-04-06" },
      { id: "labor", from: "2025-05-01", to: "2025-05-05" },
      { id: "duanwu", from: "2025-05-31", to: "2025-06-02" },
      { id: "nationalMid", from: "2025-10-01", to: "2025-10-08" },
    ],
    work: ["2025-01-26", "2025-02-08", "2025-04-27", "2025-09-28", "2025-10-11"],
  },
  "2026": {
    spans: [
      { id: "newyear", from: "2026-01-01", to: "2026-01-03" },
      { id: "spring", from: "2026-02-15", to: "2026-02-23" },
      { id: "qingming", from: "2026-04-04", to: "2026-04-06" },
      { id: "labor", from: "2026-05-01", to: "2026-05-05" },
      { id: "duanwu", from: "2026-06-19", to: "2026-06-21" },
      { id: "midautumn", from: "2026-09-25", to: "2026-09-27" },
      { id: "national", from: "2026-10-01", to: "2026-10-07" },
    ],
    work: ["2026-01-04", "2026-02-14", "2026-02-28", "2026-05-09", "2026-09-20", "2026-10-10"],
  },
};

/** 已收录放假安排的年份（升序）。 */
export const HOLIDAY_YEARS: number[] = Object.keys(DEFAULT_HOLIDAY_YEARS)
  .map(Number)
  .sort((a, b) => a - b);

const OFF = new Map<string, HolidayId>();
const WORK = new Set<string>();

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatIso(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function parseIso(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value).trim());
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const date = new Date(y, m - 1, d, 12);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  return date;
}

function range(from: string, to: string): string[] {
  const start = parseIso(from);
  const end = parseIso(to);
  if (!start || !end) return [];
  const days: string[] = [];
  const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate(), 12);
  const last = new Date(end.getFullYear(), end.getMonth(), end.getDate(), 12);
  while (cursor <= last) {
    days.push(formatIso(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

for (const year of Object.values(DEFAULT_HOLIDAY_YEARS)) {
  for (const day of year.work) WORK.add(day);
  for (const span of year.spans) {
    for (const day of range(span.from, span.to)) OFF.set(day, span.id);
  }
}

/** 该日期是否为法定放假日（返回假期 id，否则 null）。 */
export function holidayOffId(iso: string): HolidayId | null {
  return OFF.get(iso) ?? null;
}

/** 该日期是否为调休上班日。 */
export function isMakeupWork(iso: string): boolean {
  return WORK.has(iso);
}

/** 是否收录了该年份的放假安排。 */
export function hasHolidayData(year: number): boolean {
  return Object.prototype.hasOwnProperty.call(DEFAULT_HOLIDAY_YEARS, String(year));
}

/** 某年的放假安排副本；未收录返回 null。 */
export function holidaySchedule(year: number): HolidayYear | null {
  const data = DEFAULT_HOLIDAY_YEARS[String(year)];
  if (!data) return null;
  return { spans: data.spans.map((s) => ({ ...s })), work: [...data.work] };
}

/** 是否工作日：useHoliday=true 时按国务院安排扣除假期、计入调休上班。 */
export function isWorkday(date: Date, useHoliday: boolean): boolean {
  const iso = formatIso(date);
  const weekend = date.getDay() === 0 || date.getDay() === 6;
  if (!useHoliday) return !weekend;
  if (isMakeupWork(iso)) return true;
  if (holidayOffId(iso)) return false;
  return !weekend;
}

export type WorkdayCount = {
  natural: number;
  weekend: number;
  holiday: number;
  makeup: number;
  work: number;
};

/** 统计 [from, to] 区间（含首尾）的自然日 / 周末 / 放假 / 调休 / 工作日；to 早于 from 抛错。 */
export function countWorkdays(from: Date, to: Date, useHoliday: boolean): WorkdayCount {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate(), 12);
  const end = new Date(to.getFullYear(), to.getMonth(), to.getDate(), 12);
  if (Number.isNaN(+start) || Number.isNaN(+end)) throw new Error("invalid");
  if (end < start) throw new Error("order");
  let natural = 0;
  let weekend = 0;
  let holiday = 0;
  let makeup = 0;
  let work = 0;
  const cursor = new Date(start);
  while (cursor <= end) {
    natural += 1;
    const iso = formatIso(cursor);
    const satSun = cursor.getDay() === 0 || cursor.getDay() === 6;
    if (useHoliday && isMakeupWork(iso)) {
      makeup += 1;
      work += 1;
    } else if (useHoliday && holidayOffId(iso)) {
      holiday += 1;
    } else if (satSun) {
      weekend += 1;
    } else {
      work += 1;
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return { natural, weekend, holiday, makeup, work };
}

export type HolidayDayKind = "off" | "makeup" | "weekend" | "workday";

export type HolidayMonthCell = {
  iso: string;
  day: number;
  inMonth: boolean;
  kind: HolidayDayKind;
  holidayId: string | null;
};

export type HolidayMonthView = {
  year: number;
  month: number;
  cells: HolidayMonthCell[];
};

function holidayDayKind(date: Date): { kind: HolidayDayKind; holidayId: string | null } {
  const iso = formatIso(date);
  if (isMakeupWork(iso)) return { kind: "makeup", holidayId: null };
  const hid = holidayOffId(iso);
  if (hid) return { kind: "off", holidayId: hid };
  const weekend = date.getDay() === 0 || date.getDay() === 6;
  if (weekend) return { kind: "weekend", holidayId: null };
  return { kind: "workday", holidayId: null };
}

/** 节假日月历（周日起始，前后补齐整周）。 */
export function getHolidayMonthView(year: number, month: number): HolidayMonthView {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    throw new Error("invalid month");
  }
  const first = new Date(year, month - 1, 1, 12);
  const startPad = first.getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const cells: HolidayMonthCell[] = [];
  const push = (d: Date, inMonth: boolean) => {
    const info = holidayDayKind(d);
    cells.push({ iso: formatIso(d), day: d.getDate(), inMonth, kind: info.kind, holidayId: info.holidayId });
  };
  for (let i = 0; i < startPad; i++) {
    push(new Date(year, month - 1, 1 - (startPad - i), 12), false);
  }
  for (let day = 1; day <= daysInMonth; day++) {
    push(new Date(year, month - 1, day, 12), true);
  }
  while (cells.length % 7 !== 0) {
    const last = parseIso(cells[cells.length - 1].iso)!;
    last.setDate(last.getDate() + 1);
    push(last, false);
  }
  return { year, month, cells };
}

export type NextHolidayInfo = {
  id: string;
  from: string;
  to: string;
  daysUntil: number;
};

/** 今天（含）之后最近的一个假期；没有则返回 null。 */
export function nextHolidayFrom(today = new Date()): NextHolidayInfo | null {
  const todayIso = formatIso(today);
  const todayDate = parseIso(todayIso);
  if (!todayDate) return null;
  let best: NextHolidayInfo | null = null;
  for (const y of HOLIDAY_YEARS) {
    const schedule = holidaySchedule(y);
    if (!schedule) continue;
    for (const span of schedule.spans) {
      if (span.to < todayIso) continue;
      const anchor = parseIso(span.from);
      if (!anchor) continue;
      const daysUntil = Math.max(0, Math.round((anchor.getTime() - todayDate.getTime()) / 86_400_000));
      const candidate: NextHolidayInfo = {
        id: span.id,
        from: span.from,
        to: span.to,
        daysUntil: span.from >= todayIso ? daysUntil : 0,
      };
      if (!best || candidate.from < best.from) best = candidate;
    }
  }
  return best;
}
