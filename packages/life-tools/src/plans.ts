/** 倒班表与涂料用量估算（纯本地计算）。 */

function requireAmount(value: number, min: number, max: number): number {
  if (!Number.isFinite(value) || value < min || value > max) throw new Error("invalid");
  return value;
}

export type ShiftKind = "work" | "rest";

export interface ShiftDay {
  date: Date;
  kind: ShiftKind;
}

/** 从 start 起按 pattern 循环生成 7–42 天（默认取整夹取）的排班；空 pattern 抛 "invalid"。 */
export function shiftDays(start: Date, pattern: ShiftKind[], count: number): ShiftDay[] {
  if (!pattern.length) throw new Error("invalid");
  if (!(start instanceof Date) || Number.isNaN(start.getTime())) throw new Error("invalid");
  const days = Math.round(requireAmount(count, 7, 42));
  return Array.from({ length: days }, (_, index) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
    return { date, kind: pattern[index % pattern.length] ?? "work" };
  });
}

export interface PaintInput {
  /** 墙面面积（平方米，0.5–10000） */
  area: number;
  /** 涂刷遍数（1–6） */
  coats: number;
  /** 每升可涂面积（1–40 平方米） */
  coverage: number;
  /** 损耗百分比（0–40） */
  waste: number;
  /** 每桶升数（0.5–20） */
  can: number;
}

export interface PaintResult {
  /** 预计需要升数 */
  liters: number;
  /** 建议购买整桶数（向上取整） */
  cans: number;
}

/** 按面积 × 遍数 × (1 + 损耗) ÷ 涂布率估算升数，并按每桶升数向上取整。 */
export function paintNeed(fields: PaintInput): PaintResult {
  const area = requireAmount(fields.area, 0.5, 10_000);
  const coats = requireAmount(fields.coats, 1, 6);
  const coverage = requireAmount(fields.coverage, 1, 40);
  const waste = requireAmount(fields.waste, 0, 40) / 100;
  const can = requireAmount(fields.can, 0.5, 20);
  const liters = (area * coats * (1 + waste)) / coverage;
  return { liters, cans: Math.ceil(liters / can - 1e-9) };
}

/** 屏幕 PPI → 每毫米像素数（50–800，超出抛 "invalid"）。 */
export function pxPerMm(ppi: number): number {
  if (!Number.isFinite(ppi) || ppi < 50 || ppi > 800) throw new Error("invalid");
  return ppi / 25.4;
}
