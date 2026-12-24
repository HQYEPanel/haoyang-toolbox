/** 干支纪年与生肖（公历年纪年，(年-4) mod 60 / mod 12；仅历法对照，无运势文案）。 */

export const TIAN_GAN = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"] as const;
export const DI_ZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"] as const;
export const SHENGXIAO = ["rat", "ox", "tiger", "rabbit", "dragon", "snake", "horse", "goat", "monkey", "rooster", "dog", "pig"] as const;

export type ShengxiaoId = (typeof SHENGXIAO)[number];

/** 60 甲子表（如 甲子、乙丑 … 癸亥），供下拉选择。 */
export const ALL_GANZHI: string[] = Array.from({ length: 60 }, (_, i) => `${TIAN_GAN[i % 10]}${DI_ZHI[i % 12]}`);

export interface GanzhiResult {
  year: number;
  ganZhi: string;
  gan: string;
  zhi: string;
  zodiacId: ShengxiaoId;
  cycleIndex: number;
}

function requireYear(year: number): number {
  if (!Number.isInteger(year) || year < 1 || year > 9999) throw new Error("invalid");
  return year;
}

/** 公历年 → 干支 + 天干 + 地支 + 生肖；按 (year-4) 对齐甲子起点。 */
export function ganzhiOfYear(year: number): GanzhiResult {
  const y = requireYear(year);
  const offset = (((y - 4) % 60) + 60) % 60;
  return {
    year: y,
    ganZhi: `${TIAN_GAN[offset % 10]}${DI_ZHI[offset % 12]}`,
    gan: TIAN_GAN[offset % 10],
    zhi: DI_ZHI[offset % 12],
    zodiacId: SHENGXIAO[offset % 12],
    cycleIndex: offset,
  };
}

/** 与给定干支（如 甲辰）匹配的邻近年份，按距离取 count 个，再按年份降序。 */
export function yearsOfGanzhi(ganZhi: string, aroundYear: number, count = 10): number[] {
  const raw = String(ganZhi).trim();
  if (raw.length !== 2) throw new Error("invalid");
  const gi = TIAN_GAN.indexOf(raw[0] as (typeof TIAN_GAN)[number]);
  const zi = DI_ZHI.indexOf(raw[1] as (typeof DI_ZHI)[number]);
  if (gi < 0 || zi < 0) throw new Error("invalid");
  let target = -1;
  for (let i = 0; i < 60; i += 1) {
    if (i % 10 === gi && i % 12 === zi) {
      target = i;
      break;
    }
  }
  if (target < 0) throw new Error("invalid");
  requireYear(aroundYear);
  const cycle = 60;
  const base = aroundYear - ((((aroundYear - 4) % cycle) + cycle) % cycle) + target;
  const candidates: number[] = [];
  for (let k = -count; k <= count; k += 1) candidates.push(base + k * cycle);
  const picked = candidates
    .filter((y) => y >= 1 && y <= 9999)
    .map((y) => ({ y, d: Math.abs(y - aroundYear) }))
    .sort((a, b) => a.d - b.d || b.y - a.y)
    .slice(0, count)
    .map((item) => item.y);
  return picked.sort((a, b) => b - a);
}

/** 生肖索引：0 = 鼠（(year-4) mod 12）。 */
export function shengxiaoIndex(year: number): number {
  if (!Number.isInteger(year)) throw new Error("invalid");
  const idx = (year - 4) % 12;
  return idx < 0 ? idx + 12 : idx;
}

export function shengxiaoOfYear(year: number): ShengxiaoId {
  return SHENGXIAO[shengxiaoIndex(year)];
}

/** 与给定生肖匹配的邻近年份（按距离取 count 个，再按年份降序）。 */
export function yearsOfShengxiao(id: ShengxiaoId, aroundYear: number, count = 10): number[] {
  const target = SHENGXIAO.indexOf(id);
  if (target < 0 || !Number.isInteger(aroundYear)) throw new Error("invalid");
  const out: number[] = [];
  const start = Math.max(1, aroundYear - count * 6);
  const end = Math.min(9999, aroundYear + count * 12);
  for (let y = start; y <= end && out.length < count * 2 + 1; y += 1) {
    if (shengxiaoIndex(y) === target) out.push(y);
  }
  const centered = out
    .map((y) => ({ y, d: Math.abs(y - aroundYear) }))
    .sort((a, b) => a.d - b.d || b.y - a.y)
    .slice(0, count)
    .map((item) => item.y);
  return centered.sort((a, b) => b - a);
}
