/** 汇率换算的纯逻辑：币种列表与公开 JSON 牌价提取。 */

export interface FxQuote {
  rate: number;
  date: string;
}

/** 默认展示的 12 个常用币种（代码）。 */
export const FX_CODES = ["USD", "EUR", "CNY", "JPY", "GBP", "HKD", "KRW", "AUD", "CAD", "TWD", "SGD", "CHF"];

/** 从 currency-api 的 `<base>.json` 响应里取 `1 base = rate quote`；缺字段抛 "pair"。 */
export function parseFxRate(payload: unknown, base: string, quote: string): FxQuote {
  const data = (payload && typeof payload === "object" ? payload : {}) as Record<string, unknown>;
  const table = data[base.toLowerCase()];
  const rate = table && typeof table === "object" ? (table as Record<string, unknown>)[quote.toLowerCase()] : undefined;
  if (typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0) throw new Error("pair");
  return { rate, date: typeof data.date === "string" ? data.date : "—" };
}
