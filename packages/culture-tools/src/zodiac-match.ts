/** 生肖配对（民俗参考）：12 生肖的六合、三合、六冲、六害与相刑关系。 */

export type ZodiacKey = "rat" | "ox" | "tiger" | "rabbit" | "dragon" | "snake" | "horse" | "goat" | "monkey" | "rooster" | "dog" | "pig";

export type ZodiacRelationKey = "liuhe" | "sanhe" | "chong" | "hai" | "xing";

export const ZODIAC_KEYS: ZodiacKey[] = ["rat", "ox", "tiger", "rabbit", "dragon", "snake", "horse", "goat", "monkey", "rooster", "dog", "pig"];

/** 十二地支对照（子鼠、丑牛……） */
export const ZODIAC_BRANCHES: Record<ZodiacKey, string> = {
  rat: "子",
  ox: "丑",
  tiger: "寅",
  rabbit: "卯",
  dragon: "辰",
  snake: "巳",
  horse: "午",
  goat: "未",
  monkey: "申",
  rooster: "酉",
  dog: "戌",
  pig: "亥",
};

export const ZODIAC_RELATION_ORDER: ZodiacRelationKey[] = ["liuhe", "sanhe", "chong", "hai", "xing"];

const SIX_HARMONY: [ZodiacKey, ZodiacKey][] = [
  ["rat", "ox"],
  ["tiger", "pig"],
  ["rabbit", "dog"],
  ["dragon", "rooster"],
  ["snake", "monkey"],
  ["horse", "goat"],
];

const THREE_HARMONY: [ZodiacKey, ZodiacKey, ZodiacKey][] = [
  ["monkey", "rat", "dragon"],
  ["tiger", "horse", "dog"],
  ["snake", "rooster", "ox"],
  ["pig", "rabbit", "goat"],
];

const CLASH: [ZodiacKey, ZodiacKey][] = [
  ["rat", "horse"],
  ["ox", "goat"],
  ["tiger", "monkey"],
  ["rabbit", "rooster"],
  ["dragon", "dog"],
  ["snake", "pig"],
];

const HARM: [ZodiacKey, ZodiacKey][] = [
  ["rat", "goat"],
  ["ox", "horse"],
  ["tiger", "snake"],
  ["rabbit", "dragon"],
  ["monkey", "pig"],
  ["rooster", "dog"],
];

const PUNISHMENT: ZodiacKey[][] = [
  ["rat", "rabbit"],
  ["tiger", "snake", "monkey"],
  ["ox", "goat", "dog"],
];

/** 年份对应的生肖（按农历年近似，以立春为界的精确划分需结合节气）。 */
export function zodiacFromYear(year: number): ZodiacKey {
  if (!Number.isFinite(year)) throw new Error("year");
  const index = ((Math.trunc(year) - 4) % 12 + 12) % 12;
  return ZODIAC_KEYS[index]!;
}

function hasPair(pairs: [ZodiacKey, ZodiacKey][], a: ZodiacKey, b: ZodiacKey): boolean {
  return pairs.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

/** 返回两个生肖之间的全部关系（按 六合 → 三合 → 六冲 → 六害 → 相刑 顺序）；同一生肖或无关返回空数组。 */
export function zodiacRelations(a: ZodiacKey, b: ZodiacKey): ZodiacRelationKey[] {
  if (a === b) return [];
  const out: ZodiacRelationKey[] = [];
  if (hasPair(SIX_HARMONY, a, b)) out.push("liuhe");
  if (THREE_HARMONY.some((group) => group.includes(a) && group.includes(b))) out.push("sanhe");
  if (hasPair(CLASH, a, b)) out.push("chong");
  if (hasPair(HARM, a, b)) out.push("hai");
  if (PUNISHMENT.some((group) => group.includes(a) && group.includes(b))) out.push("xing");
  return out;
}

export interface ZodiacRelationGroup {
  key: ZodiacRelationKey;
  /** 两两组合（六合、六冲、六害） */
  pairs?: [ZodiacKey, ZodiacKey][];
  /** 三合组（三个生肖） */
  triples?: [ZodiacKey, ZodiacKey, ZodiacKey][];
  /** 相刑组 */
  groups?: ZodiacKey[][];
}

export const ZODIAC_RELATION_GROUPS: ZodiacRelationGroup[] = [
  { key: "liuhe", pairs: SIX_HARMONY },
  { key: "sanhe", triples: THREE_HARMONY },
  { key: "chong", pairs: CLASH },
  { key: "hai", pairs: HARM },
  { key: "xing", groups: PUNISHMENT },
];
