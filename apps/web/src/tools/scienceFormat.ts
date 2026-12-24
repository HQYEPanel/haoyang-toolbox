/** 科学计算类工具共用的小工具：字符串读数与有效数字格式化。 */

/** 读取输入框文本为数字；空串返回 NaN（避免 Number("") === 0 的陷阱）。 */
export function readNumber(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return Number.NaN;
  return Number(trimmed);
}

/**
 * 按有效数字格式化：常规范围（1e-4 ≤ |v| < 1e6）用普通小数并去掉末尾 0，
 * 超出范围用科学计数法（尾数去尾零）；非有限数返回 "—"。
 */
export function formatSci(value: number, significant = 6): string {
  if (!Number.isFinite(value)) return "—";
  if (value === 0) return "0";
  const abs = Math.abs(value);
  if (abs >= 1e-4 && abs < 1e6) {
    return String(Number(value.toPrecision(significant)));
  }
  const [mantissa, power] = value.toExponential(Math.max(0, significant - 1)).split("e");
  return `${String(Number(mantissa))}e${power ?? "0"}`;
}

/** 把数值格式化为带正负千分位的字符串（用于计数类结果）。 */
export function formatInt(value: number): string {
  if (!Number.isFinite(value)) return "—";
  const rounded = Math.round(value);
  const abs = Math.abs(rounded);
  if (abs >= 1e15) return formatSci(rounded);
  return String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}
