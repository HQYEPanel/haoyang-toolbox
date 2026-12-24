/** 二十四节气（基于 tyme4ts 的 SolarTerm）：全年列表、下一个节气倒计时、当前节气段。 */
import { SolarDay, SolarTerm } from "tyme4ts";

export const TERM_NAMES = [
  "小寒", "大寒", "立春", "雨水", "惊蛰", "春分",
  "清明", "谷雨", "立夏", "小满", "芒种", "夏至",
  "小暑", "大暑", "立秋", "处暑", "白露", "秋分",
  "寒露", "霜降", "立冬", "小雪", "大雪", "冬至",
] as const;

export interface JieQiItem {
  name: string;
  date: string;
  index: number;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function solarToIso(solar: SolarDay): string {
  return `${solar.getYear()}-${pad2(solar.getMonth())}-${pad2(solar.getDay())}`;
}

/** 某公历年的二十四节气（按日期升序）；年份需在 1900–2100。 */
export function jieQiYear(year: number): JieQiItem[] {
  const y = Math.trunc(year);
  if (!Number.isFinite(y) || y < 1900 || y > 2100) throw new Error("range");
  const items: JieQiItem[] = TERM_NAMES.map((name, index) => {
    // tyme4ts 的节气年以冬至为起点（如「2025 年冬至」是 2024-12-21）；
    // 这里按公历年展示，若落在上一年则取下一节气年同名节气。
    let day = SolarTerm.fromName(y, name).getJulianDay().getSolarDay();
    if (day.getYear() < y) day = SolarTerm.fromName(y + 1, name).getJulianDay().getSolarDay();
    return { name, date: solarToIso(day), index };
  });
  return items.sort((a, b) => a.date.localeCompare(b.date));
}

/** 从 fromIso（默认今天）起下一个节气与剩余天数；跨年自动取次年第一个节气。 */
export function nextJieQi(fromIso?: string): { item: JieQiItem; daysLeft: number; year: number } {
  const now = new Date();
  const iso = fromIso || `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) throw new Error("invalid");
  const [y] = iso.split("-").map(Number);
  let list = jieQiYear(y);
  let hit = list.find((item) => item.date >= iso);
  let year = y;
  if (!hit) {
    year = y + 1;
    list = jieQiYear(year);
    hit = list[0];
  }
  const start = new Date(`${iso}T12:00:00`);
  const end = new Date(`${hit.date}T12:00:00`);
  const daysLeft = Math.round((end.getTime() - start.getTime()) / 86_400_000);
  return { item: hit, daysLeft, year };
}

/** 今日所处节气段与已过天数。 */
export function currentJieQi(fromIso?: string): { name: string; dayIndex: number } {
  const now = new Date();
  const iso = fromIso || `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) throw new Error("invalid");
  const [y, m, d] = iso.split("-").map(Number);
  const solar = SolarDay.fromYmd(y, m, d);
  const termDay = solar.getTermDay();
  return { name: termDay.getSolarTerm().getName(), dayIndex: termDay.getDayIndex() };
}
