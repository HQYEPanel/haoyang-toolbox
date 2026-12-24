/** 尾号限行说明 — 静态示意快照，无实时接口；政策常变，以当地交管通告为准。 */

export type XianxingCityId = "beijing" | "tianjin" | "shijiazhuang" | "langfang" | "chengdu";

export type XianxingRule = {
  id: XianxingCityId;
  /** 示意数据标注日期 */
  asOf: string;
  /** 周一至周五 → 当日限行的两个尾号 */
  weekdayTails: Record<1 | 2 | 3 | 4 | 5, [string, string]>;
  noteKey: string;
};

export const XIANXING_CITIES: XianxingRule[] = [
  {
    id: "beijing",
    asOf: "2025-01",
    weekdayTails: { 1: ["1", "6"], 2: ["2", "7"], 3: ["3", "8"], 4: ["4", "9"], 5: ["5", "0"] },
    noteKey: "beijing",
  },
  {
    id: "tianjin",
    asOf: "2025-01",
    weekdayTails: { 1: ["1", "6"], 2: ["2", "7"], 3: ["3", "8"], 4: ["4", "9"], 5: ["5", "0"] },
    noteKey: "tianjin",
  },
  {
    id: "shijiazhuang",
    asOf: "2025-01",
    weekdayTails: { 1: ["1", "6"], 2: ["2", "7"], 3: ["3", "8"], 4: ["4", "9"], 5: ["5", "0"] },
    noteKey: "shijiazhuang",
  },
  {
    id: "langfang",
    asOf: "2025-01",
    weekdayTails: { 1: ["1", "6"], 2: ["2", "7"], 3: ["3", "8"], 4: ["4", "9"], 5: ["5", "0"] },
    noteKey: "langfang",
  },
  {
    id: "chengdu",
    asOf: "2025-01",
    // 成都更多见重大活动 / 阶段性措施，未必有全年固定尾号表；仅作对照示意。
    weekdayTails: { 1: ["1", "6"], 2: ["2", "7"], 3: ["3", "8"], 4: ["4", "9"], 5: ["5", "0"] },
    noteKey: "chengdu",
  },
];

export function getXianxing(id: XianxingCityId): XianxingRule {
  const row = XIANXING_CITIES.find((c) => c.id === id);
  if (!row) throw new Error("invalid");
  return row;
}

export function tailsForWeekday(id: XianxingCityId, weekday: 1 | 2 | 3 | 4 | 5): [string, string] {
  const rule = getXianxing(id);
  if (!Number.isInteger(weekday) || weekday < 1 || weekday > 5) throw new Error("invalid");
  return rule.weekdayTails[weekday];
}
