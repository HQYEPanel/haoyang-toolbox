/** 数据驱动公式计算器的公共类型与输入解析辅助。 */

export type FormulaInputMode = "decimal" | "numeric";

export interface FormulaField {
  key: string;
  /** 默认值（字符串，按输入框原样展示） */
  defaultValue: string;
  /** number（默认）在公式内用 inputNumber 解析；text 原样用 inputText 读取 */
  kind?: "number" | "text";
  inputMode?: FormulaInputMode;
}

export type FormulaOutputFormat = "sci" | "integer";

export interface FormulaOutput {
  key: string;
  /** 数字默认 sci（按有效数字格式化）；integer 取整显示 */
  format?: FormulaOutputFormat;
  /** sci 的有效数字，默认 6 */
  digits?: number;
  /** 不随语言变化的单位符号（如 km/s、eV）；随语言变化的单位放入 localized 标签 */
  unit?: string;
}

export interface FormulaSpec {
  id: string;
  fields: readonly FormulaField[];
  outputs: readonly FormulaOutput[];
  compute: (raw: Record<string, string>) => Record<string, number | string>;
}

/** 读取数字输入；空串、非数字或非有限值抛 "input"。 */
export function inputNumber(raw: Record<string, string>, key: string): number {
  const text = (raw[key] ?? "").trim();
  if (!text) throw new Error("input");
  const value = Number(text);
  if (!Number.isFinite(value)) throw new Error("input");
  return value;
}

/** 读取文本输入并去除首尾空白；空串抛 "input"。 */
export function inputText(raw: Record<string, string>, key: string): string {
  const text = (raw[key] ?? "").trim();
  if (!text) throw new Error("input");
  return text;
}

/** 所有值均为有限正数，否则抛 "input"。 */
export function requirePositive(...values: number[]): void {
  if (!values.every((value) => Number.isFinite(value) && value > 0)) throw new Error("input");
}

/** 所有值均为有限非负数，否则抛 "input"。 */
export function requireNonNegative(...values: number[]): void {
  if (!values.every((value) => Number.isFinite(value) && value >= 0)) throw new Error("input");
}

/** 结果必须有限，否则抛 "toolarge"。 */
export function ensureFinite(...values: number[]): void {
  if (!values.every(Number.isFinite)) throw new Error("toolarge");
}
