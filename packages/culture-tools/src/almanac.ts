import { SolarDay } from "tyme4ts";

/** 万年历 · 单日黄历与月历网格（基于 tyme4ts 本地历法库，不联网）。 */

export type LegalHolidayInfo = { name: string; work: boolean };

export type AlmanacHour = {
  ganZhi: string;
  zhi: string;
  start: string;
  end: string;
  yi: string[];
  ji: string[];
};

export type AlmanacDay = {
  solarDate: string;
  lunarDate: string;
  lunarMonthDay: string;
  weekDay: string;
  weekIndex: number;
  ganZhiYear: string;
  ganZhiMonth: string;
  ganZhiDay: string;
  shengXiao: string;
  jieQi?: string;
  yi: string[];
  ji: string[];
  chong: string;
  sha: string;
  xiShen: string;
  fuShen: string;
  caiShen: string;
  naYin: string;
  pengZu: string;
  zhiXing: string;
  xiu: string;
  xiuLuck: string;
  tianShen: string;
  tianShenType: string;
  taiShen: string;
  yueXiang: string;
  jiShen: string[];
  xiongSha: string[];
  festivals: string[];
  legalHoliday?: LegalHolidayInfo;
  constellation?: string;
  hours: AlmanacHour[];
};

export type CalendarMonthDay = {
  solarDate: string;
  day: number;
  lunarMonthDay: string;
  lunarShort: string;
  ganZhiDay: string;
  jieQi?: string;
  festivals: string[];
  legalHoliday?: LegalHolidayInfo;
  secondaryLabel: string;
  inMonth: boolean;
};

export type CalendarMonth = {
  year: number;
  month: number;
  title: string;
  days: CalendarMonthDay[];
};

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function toDateStr(y: number, m: number, d: number): string {
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

function parseDate(dateStr: string): { y: number; m: number; d: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr).trim());
  if (!match) throw new Error(`Invalid date: ${dateStr}`);
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (m < 1 || m > 12 || d < 1 || d > 31) throw new Error(`Invalid date: ${dateStr}`);
  return { y, m, d };
}

function solarDayFrom(dateStr: string): SolarDay {
  const { y, m, d } = parseDate(dateStr);
  return SolarDay.fromYmd(y, m, d);
}

function solarToYmd(solar: SolarDay): string {
  return toDateStr(solar.getYear(), solar.getMonth(), solar.getDay());
}

function tabooNames(items: { getName(): string }[] | null | undefined): string[] {
  return (items ?? []).map((item) => item.getName()).filter(Boolean);
}

function festivalName(festival: { getName(): string } | null | undefined): string | undefined {
  const name = festival?.getName();
  return name || undefined;
}

function uniqueStrings(items: Array<string | null | undefined>): string[] {
  return [...new Set(items.filter((item): item is string => Boolean(item)))];
}

function collectFestivals(solar: SolarDay, lunar: ReturnType<SolarDay["getLunarDay"]>): string[] {
  return uniqueStrings([festivalName(lunar.getFestival()), festivalName(solar.getFestival())]);
}

function legalHolidayOf(solar: SolarDay): LegalHolidayInfo | undefined {
  const holiday = solar.getLegalHoliday();
  const name = holiday?.getName();
  if (!holiday || !name) return undefined;
  return { name, work: holiday.isWork() };
}

function jieQiOfDay(solar: SolarDay): string | undefined {
  const termDay = solar.getTermDay();
  if (termDay.getDayIndex() !== 0) return undefined;
  return termDay.getSolarTerm().getName() || undefined;
}

function hmFromSolarTime(time: { getHour(): number; getMinute(): number }): string {
  return `${pad2(time.getHour())}:${pad2(time.getMinute())}`;
}

function buildHours(lunar: ReturnType<SolarDay["getLunarDay"]>): AlmanacHour[] {
  const hours = lunar.getHours();
  return hours.map((hour, index) => {
    const startTime = hour.getSolarTime();
    const next = hours[index + 1];
    const end = next ? hmFromSolarTime(next.getSolarTime()) : "01:00";
    return {
      ganZhi: hour.getSixtyCycle().toString(),
      zhi: hour.getName().replace(/时$/, ""),
      start: hmFromSolarTime(startTime),
      end,
      yi: tabooNames(hour.getRecommends()),
      ji: tabooNames(hour.getAvoids()),
    };
  });
}

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const date = new Date(year, month - 1 + delta, 1, 12);
  return { year: date.getFullYear(), month: date.getMonth() + 1 };
}

function getMonthDayCell(dateStr: string, inMonth: boolean): CalendarMonthDay {
  const solar = solarDayFrom(dateStr);
  const lunar = solar.getLunarDay();
  const festivals = collectFestivals(solar, lunar);
  const jieQi = jieQiOfDay(solar);
  const lunarMonthDay = `${lunar.getLunarMonth().getName()}${lunar.getName()}`;
  return {
    solarDate: solarToYmd(solar),
    day: solar.getDay(),
    lunarMonthDay,
    lunarShort: lunar.getName(),
    ganZhiDay: lunar.getSixtyCycle().toString(),
    jieQi,
    festivals,
    legalHoliday: legalHolidayOf(solar),
    secondaryLabel: jieQi || festivals[0] || lunar.getName(),
    inMonth,
  };
}

/** 单日黄历详情（宜忌、干支、神煞、时辰）。日期非法时抛错。 */
export function getAlmanacDay(dateStr: string): AlmanacDay {
  const solar = solarDayFrom(dateStr);
  const lunar = solar.getLunarDay();
  const dayCycle = lunar.getSixtyCycle();
  const heaven = dayCycle.getHeavenStem();
  const earth = dayCycle.getEarthBranch();
  const opposite = earth.getOpposite();
  const star28 = lunar.getTwentyEightStar();
  const twelve = lunar.getTwelveStar();
  const gods = lunar.getGods() ?? [];
  const festivals = collectFestivals(solar, lunar);
  const jieQi = jieQiOfDay(solar);
  const lunarMonthDay = `${lunar.getLunarMonth().getName()}${lunar.getName()}`;
  const week = lunar.getWeek();

  return {
    solarDate: solarToYmd(solar),
    lunarDate: lunar.toString(),
    lunarMonthDay,
    weekDay: week.getName(),
    weekIndex: week.getIndex(),
    ganZhiYear: lunar.getYearSixtyCycle().toString(),
    ganZhiMonth: lunar.getMonthSixtyCycle().toString(),
    ganZhiDay: dayCycle.toString(),
    shengXiao: lunar.getYearSixtyCycle().getEarthBranch().getZodiac().getName(),
    jieQi,
    yi: tabooNames(lunar.getRecommends()),
    ji: tabooNames(lunar.getAvoids()),
    chong: `冲${opposite.getZodiac().getName()}`,
    sha: earth.getOminous().getName(),
    xiShen: heaven.getJoyDirection().getName(),
    fuShen: heaven.getMascotDirection().getName(),
    caiShen: heaven.getWealthDirection().getName(),
    naYin: dayCycle.getSound().getName(),
    pengZu: dayCycle.getPengZu().toString(),
    zhiXing: lunar.getDuty().getName(),
    xiu: star28.getName(),
    xiuLuck: star28.getLuck().getName(),
    tianShen: twelve.getName(),
    tianShenType: twelve.getEcliptic().getName(),
    taiShen: lunar.getFetusDay()?.getName() ?? "",
    yueXiang: lunar.getPhase()?.getName() ?? "",
    jiShen: gods.filter((g) => g.getLuck().getName() === "吉").map((g) => g.getName()),
    xiongSha: gods.filter((g) => g.getLuck().getName() === "凶").map((g) => g.getName()),
    festivals,
    legalHoliday: legalHolidayOf(solar),
    constellation: solar.getConstellation()?.getName() || undefined,
    hours: buildHours(lunar),
  };
}

/** 公历月历（周一起始，前后用相邻月份补齐整周）。 */
export function getCalendarMonth(year: number, month: number): CalendarMonth {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12 || year < 1900 || year > 2100) {
    throw new Error("invalid month");
  }
  const daysInMonth = getDaysInMonth(year, month);
  const leading = (new Date(year, month - 1, 1, 12).getDay() + 6) % 7;
  const prev = shiftMonth(year, month, -1);
  const prevDays = getDaysInMonth(prev.year, prev.month);
  const next = shiftMonth(year, month, 1);
  const days: CalendarMonthDay[] = [];

  for (let i = leading - 1; i >= 0; i--) {
    const d = prevDays - i;
    days.push(getMonthDayCell(toDateStr(prev.year, prev.month, d), false));
  }
  for (let d = 1; d <= daysInMonth; d++) {
    days.push(getMonthDayCell(toDateStr(year, month, d), true));
  }
  const trailing = (7 - (days.length % 7)) % 7;
  for (let d = 1; d <= trailing; d++) {
    days.push(getMonthDayCell(toDateStr(next.year, next.month, d), false));
  }

  return {
    year,
    month,
    title: `${year}年${month}月`,
    days,
  };
}

/** 本机本地日期（YYYY-MM-DD）。 */
export function localTodayIso(): string {
  const now = new Date();
  return toDateStr(now.getFullYear(), now.getMonth() + 1, now.getDate());
}
