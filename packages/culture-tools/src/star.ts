import { SolarDay } from "tyme4ts";
import { SHENGXIAO, type ShengxiaoId } from "./ganzhi";

/** 西洋星座（按公历日期划分）+ 农历生肖。仅历法对照，不含运势。 */

export const STAR_SIGNS = [
  "capricorn",
  "aquarius",
  "pisces",
  "aries",
  "taurus",
  "gemini",
  "cancer",
  "leo",
  "virgo",
  "libra",
  "scorpio",
  "sagittarius",
] as const;

export type StarSign = (typeof STAR_SIGNS)[number];

const SIGN_TABLE: { id: StarSign; month: number; day: number }[] = [
  { id: "capricorn", month: 1, day: 19 },
  { id: "aquarius", month: 2, day: 18 },
  { id: "pisces", month: 3, day: 20 },
  { id: "aries", month: 4, day: 19 },
  { id: "taurus", month: 5, day: 20 },
  { id: "gemini", month: 6, day: 21 },
  { id: "cancer", month: 7, day: 22 },
  { id: "leo", month: 8, day: 22 },
  { id: "virgo", month: 9, day: 22 },
  { id: "libra", month: 10, day: 23 },
  { id: "scorpio", month: 11, day: 22 },
  { id: "sagittarius", month: 12, day: 21 },
];

/** 按月/日返回星座；日期不合法（如 2 月 30 日）抛错。 */
export function westernSign(month: number, day: number): StarSign {
  if (!Number.isInteger(month) || !Number.isInteger(day) || month < 1 || month > 12 || day < 1 || day > 31) {
    throw new Error("invalid");
  }
  const probe = new Date(2020, month - 1, day, 12);
  if (probe.getMonth() !== month - 1 || probe.getDate() !== day) throw new Error("invalid");
  const hit = SIGN_TABLE.find((item) => month < item.month || (month === item.month && day <= item.day));
  return hit?.id ?? "capricorn";
}

export type StarResult = { sign: StarSign; zodiacId: ShengxiaoId };

/** 公历出生日期 → 星座（公历）+ 生肖（按农历年）。输入非 YYYY-MM-DD 或非法日期抛错。 */
export function starOfDate(iso: string): StarResult {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso).trim());
  if (!match) throw new Error("invalid");
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const sign = westernSign(m, d);
  const lunar = SolarDay.fromYmd(y, m, d).getLunarDay();
  // 生肖按农历年（春节）切换，与公历年生肖 / 立春干支年区分。
  const branchIndex = lunar.getLunarMonth().getLunarYear().getSixtyCycle().getEarthBranch().getIndex();
  const zodiacId = SHENGXIAO[((branchIndex % 12) + 12) % 12];
  return { sign, zodiacId };
}
