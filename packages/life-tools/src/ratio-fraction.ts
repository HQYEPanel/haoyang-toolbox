/** 比例与分数计算（纯函数）：比例解析与按比例分配（最大余数法保证合计精确）、分数化简与分数 / 小数互转。 */

export interface RatioShare {
  part: number;
  /** 所占百分比（保留 2 位小数） */
  percent: number;
  /** 分配金额（保留 2 位小数） */
  share: number;
}

export interface FractionValue {
  numerator: number;
  denominator: number;
}

/** 把全角数字与全角小数点转成半角，方便中文输入法直接输入。 */
function normalizeFullWidth(text: string): string {
  return text.replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0)).replace(/．/g, ".");
}

/** 解析比例字符串："2:3"、"2：3：5"、"2,3,5"、"2 3 5"（兼容全角数字）；至少两项、非负且总和大于 0，否则抛 "ratio"。 */
export function parseRatio(input: string): number[] {
  const normalized = normalizeFullWidth(input.trim()).replace(/[：，、]/g, (ch) => (ch === "：" ? ":" : ","));
  if (!normalized) throw new Error("ratio");
  const tokens = normalized.split(/[:,\s]+/).filter(Boolean);
  if (tokens.length < 2) throw new Error("ratio");
  const parts = tokens.map((token) => Number(token));
  if (parts.some((value) => !Number.isFinite(value) || value < 0)) throw new Error("ratio");
  if (parts.reduce((sum, value) => sum + value, 0) <= 0) throw new Error("ratio");
  return parts;
}

/** 按比例分配金额：以分为单位用最大余数法取整，各份之和精确等于 total（保留 2 位小数）。 */
export function splitByRatio(total: number, parts: number[]): RatioShare[] {
  if (!Number.isFinite(total) || total < 0) throw new Error("total");
  if (parts.length === 0 || parts.some((value) => !Number.isFinite(value) || value < 0)) throw new Error("ratio");
  const sum = parts.reduce((acc, value) => acc + value, 0);
  if (sum <= 0) throw new Error("ratio");
  const totalCents = Math.round(total * 100);
  if (!Number.isSafeInteger(totalCents)) throw new Error("total");
  const exact = parts.map((part) => (totalCents * part) / sum);
  const floors = exact.map((value) => Math.floor(value + 1e-9));
  let remainder = totalCents - floors.reduce((acc, value) => acc + value, 0);
  const order = exact
    .map((value, index) => ({ index, frac: value - Math.floor(value + 1e-9) }))
    .sort((a, b) => b.frac - a.frac || a.index - b.index);
  const cents = [...floors];
  for (let i = 0; i < order.length && remainder > 0; i += 1) {
    cents[order[i]!.index] += 1;
    remainder -= 1;
  }
  return parts.map((part, index) => ({
    part,
    percent: Math.round((part / sum) * 100 * 100) / 100,
    share: cents[index]! / 100,
  }));
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

/** 约分化简：分子分母均为整数且分母不为 0，否则抛 "fraction"；0 的分数结果为 0/1。 */
export function simplifyFraction(numerator: number, denominator: number): FractionValue {
  if (!Number.isSafeInteger(numerator) || !Number.isSafeInteger(denominator) || denominator === 0) throw new Error("fraction");
  if (numerator === 0) return { numerator: 0, denominator: 1 };
  const sign = denominator < 0 ? -1 : 1;
  const divisor = gcd(numerator, denominator);
  return { numerator: (sign * numerator) / divisor, denominator: Math.abs(denominator) / divisor };
}

/** 分数转小数字符串（最多 precision 位小数，去掉末尾多余的 0）；非法分数抛 "fraction"。 */
export function fractionToDecimal(numerator: number, denominator: number, precision = 8): string {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) throw new Error("fraction");
  const digits = Math.min(12, Math.max(1, Math.trunc(Number.isFinite(precision) ? precision : 8)));
  const value = numerator / denominator;
  if (!Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER) throw new Error("fraction");
  let text = value.toFixed(digits);
  if (text.includes(".")) text = text.replace(/0+$/, "").replace(/\.$/, "");
  if (text === "-0") text = "0";
  return text;
}

/** 有限小数转最简分数；支持正负号与 `.75` 写法，非法输入抛 "decimal"。 */
export function decimalToFraction(input: string): FractionValue {
  const raw = normalizeFullWidth(input.trim());
  const match = /^([+-]?)(\d*)(?:\.(\d+))?$/.exec(raw);
  if (!match) throw new Error("decimal");
  const [, sign, intPart = "", fracPart = ""] = match;
  if (!intPart && !fracPart) throw new Error("decimal");
  if (fracPart.length > 10) throw new Error("decimal");
  const digits = `${intPart || "0"}${fracPart}`;
  const numerator = Number(`${sign === "-" ? "-" : ""}${digits}`);
  const denominator = 10 ** fracPart.length;
  if (!Number.isSafeInteger(numerator) || !Number.isSafeInteger(denominator)) throw new Error("decimal");
  return simplifyFraction(numerator, denominator);
}
