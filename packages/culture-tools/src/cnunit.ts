/** 中国常用市制 ↔ 公制换算（本地数学，1 斤 = 500 克，1 亩 = 2000/3 平方米等）。 */

export type CnUnitCat = "weight" | "area" | "length";

export type CnUnitDef = {
  id: string;
  cat: CnUnitCat;
  /** 换算到 SI 基准单位（kg / m² / m）的系数 */
  toBase: number;
};

export const CN_UNITS: CnUnitDef[] = [
  // 重量 → kg
  { id: "kg", cat: "weight", toBase: 1 },
  { id: "g", cat: "weight", toBase: 0.001 },
  { id: "jin", cat: "weight", toBase: 0.5 },
  { id: "liang", cat: "weight", toBase: 0.05 },
  // 面积 → m²
  { id: "m2", cat: "area", toBase: 1 },
  { id: "mu", cat: "area", toBase: 2000 / 3 },
  { id: "ha", cat: "area", toBase: 10_000 },
  { id: "km2", cat: "area", toBase: 1_000_000 },
  // 长度 → m
  { id: "m", cat: "length", toBase: 1 },
  { id: "cm", cat: "length", toBase: 0.01 },
  { id: "km", cat: "length", toBase: 1000 },
  { id: "li", cat: "length", toBase: 500 },
  { id: "chi", cat: "length", toBase: 1 / 3 },
  { id: "cun", cat: "length", toBase: 1 / 30 },
  { id: "zhang", cat: "length", toBase: 10 / 3 },
];

export function unitsInCat(cat: CnUnitCat): CnUnitDef[] {
  return CN_UNITS.filter((u) => u.cat === cat);
}

/** 同一类别内换算；类别不一致或单位未知时抛错。 */
export function convertCnUnit(value: number, fromId: string, toId: string): number {
  if (!Number.isFinite(value)) throw new Error("invalid");
  const from = CN_UNITS.find((u) => u.id === fromId);
  const to = CN_UNITS.find((u) => u.id === toId);
  if (!from || !to) throw new Error("unit");
  if (from.cat !== to.cat) throw new Error("cat");
  const base = value * from.toBase;
  return base / to.toBase;
}

export function formatCnUnit(n: number): string {
  if (!Number.isFinite(n)) return "";
  const abs = Math.abs(n);
  if (abs === 0) return "0";
  if (abs >= 1000 || abs < 0.001) return n.toPrecision(6).replace(/\.?0+$/, "");
  return (Math.round(n * 1e8) / 1e8).toString();
}
