import { LunarDay, SolarDay } from "tyme4ts";

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export interface LunarDetail {
  /** 输入的公历日期（YYYY-MM-DD） */
  solar: string;
  /** 农历全文，例如 “农历乙巳年正月初一” */
  lunarText: string;
  /** 农历月名，例如 “正月” */
  monthName: string;
  /** 农历日名，例如 “初一” */
  dayName: string;
  /** 该农历月是否闰月 */
  leap: boolean;
  ganZhiYear: string;
  ganZhiMonth: string;
  ganZhiDay: string;
  shengXiao: string;
  /** 当天恰逢节气时返回节气名，否则为 undefined */
  jieQi?: string;
}

/**
 * 公历 → 农历详情。基于 tyme4ts（与旧工具站 same core）。
 * 输入非 YYYY-MM-DD 或日期超出历法库范围时抛出异常。
 */
export function solarToLunarDetail(iso: string): LunarDetail {
  const parts = iso.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isInteger(n))) {
    throw new Error("invalid solar date");
  }
  const [y, m, d] = parts;
  const solar = SolarDay.fromYmd(y, m, d);
  const lunar = solar.getLunarDay();
  const month = lunar.getLunarMonth();
  const termDay = solar.getTermDay();
  return {
    solar: iso,
    lunarText: lunar.toString(),
    monthName: month.getName(),
    dayName: lunar.getName(),
    leap: month.isLeap(),
    ganZhiYear: lunar.getYearSixtyCycle().toString(),
    ganZhiMonth: lunar.getMonthSixtyCycle().toString(),
    ganZhiDay: lunar.getSixtyCycle().toString(),
    shengXiao: lunar.getYearSixtyCycle().getEarthBranch().getZodiac().getName(),
    jieQi: termDay.getDayIndex() === 0 ? termDay.getSolarTerm().getName() : undefined,
  };
}

/**
 * 农历 → 公历 ISO 日期（YYYY-MM-DD）。
 * leap 为 true 表示闰月；该农历日不存在时抛出异常。
 */
export function lunarToSolarIso(year: number, month: number, day: number, leap: boolean): string {
  if (![year, month, day].every((n) => Number.isInteger(n)) || month < 1 || day < 1) {
    throw new Error("invalid lunar date");
  }
  const lunar = LunarDay.fromYmd(year, leap ? -month : month, day);
  const solar = lunar.getSolarDay();
  return `${solar.getYear()}-${pad2(solar.getMonth())}-${pad2(solar.getDay())}`;
}
export { TERM_NAMES, currentJieQi, jieQiYear, nextJieQi, type JieQiItem } from "./jieqi";
export {
  ALL_GANZHI,
  DI_ZHI,
  SHENGXIAO,
  TIAN_GAN,
  ganzhiOfYear,
  shengxiaoIndex,
  shengxiaoOfYear,
  yearsOfGanzhi,
  yearsOfShengxiao,
  type GanzhiResult,
  type ShengxiaoId,
} from "./ganzhi";
export {
  getAlmanacDay,
  getCalendarMonth,
  localTodayIso,
  type AlmanacDay,
  type AlmanacHour,
  type CalendarMonth,
  type CalendarMonthDay,
  type LegalHolidayInfo,
} from "./almanac";
export {
  DEFAULT_HOLIDAY_YEARS,
  HOLIDAY_YEARS,
  countWorkdays,
  getHolidayMonthView,
  hasHolidayData,
  holidayOffId,
  holidaySchedule,
  isMakeupWork,
  isWorkday,
  nextHolidayFrom,
  type HolidayDayKind,
  type HolidayId,
  type HolidayMonthCell,
  type HolidayMonthView,
  type HolidaySpan,
  type HolidayYear,
  type HolidayYears,
  type NextHolidayInfo,
  type WorkdayCount,
} from "./holidays";
export { chineseToNumber, numberToChinese } from "./cnnum";
export { CN_UNITS, convertCnUnit, formatCnUnit, unitsInCat, type CnUnitCat, type CnUnitDef } from "./cnunit";
export { STAR_SIGNS, starOfDate, westernSign, type StarResult, type StarSign } from "./star";
export {
  PHONE_BUNDLE,
  SANBAO_ITEMS,
  calcPhoneBundle,
  calcSanbaoDeadline,
  getSanbao,
  type SanbaoCatId,
  type SanbaoDeadline,
  type SanbaoItem,
} from "./sanbao";
export {
  XIANXING_CITIES,
  getXianxing,
  tailsForWeekday,
  type XianxingCityId,
  type XianxingRule,
} from "./xianxing";
export {
  YIMIAO_AGES,
  YIMIAO_AGE_COUNT,
  YIMIAO_UPDATED_AT,
  searchYimiao,
  yimiaoAgeLabel,
  yimiaoVaccineName,
  yimiaoVaccineNote,
  type YimiaoAge,
  type YimiaoVaccine,
} from "./yimiao";
export {
  parseOnThisDayFeed,
  pickEvenItems,
  plainEventText,
  type OnThisDayEvent,
} from "./onthisday";
export {
  ZODIAC_BRANCHES,
  ZODIAC_KEYS,
  ZODIAC_RELATION_GROUPS,
  ZODIAC_RELATION_ORDER,
  zodiacFromYear,
  zodiacRelations,
  type ZodiacKey,
  type ZodiacRelationGroup,
  type ZodiacRelationKey,
} from "./zodiac-match";
export {
  DYNASTIES,
  formatDynastyPeriod,
  formatYear,
  searchDynasties,
  type Dynasty,
} from "./dynasties";
export {
  MINORITY_GROUPS,
  searchMinorities,
  type MinorityGroup,
} from "./ethnic-groups";
