/** 进制转换（任意精度 BigInt）与字节单位换算。 */

export type Radix = 2 | 8 | 10 | 16;

export interface RadixValues {
  bin: string;
  oct: string;
  dec: string;
  hex: string;
}

function parseInBase(raw: string, radix: Radix): bigint {
  let text = raw.trim().replace(/[\s_]/g, "");
  if (!text) throw new Error("empty");
  if (radix === 16) text = text.replace(/^0x/i, "");
  if (radix === 2) text = text.replace(/^0b/i, "");
  if (radix === 8) text = text.replace(/^0o/i, "");
  const negative = text.startsWith("-");
  const body = negative ? text.slice(1) : text;
  if (!body) throw new Error("invalid");
  const pattern =
    radix === 10 ? /^\d+$/ : radix === 16 ? /^[0-9a-fA-F]+$/ : radix === 2 ? /^[01]+$/ : /^[0-7]+$/;
  if (!pattern.test(body)) throw new Error("invalid");
  const prefix = radix === 16 ? "0x" : radix === 2 ? "0b" : radix === 8 ? "0o" : "";
  const value = BigInt(prefix + body);
  return negative ? -value : value;
}

/**
 * 把 raw 按 from 进制解析，返回二 / 八 / 十 / 十六进制字符串（负数保留负号）。
 * 空输入抛出 Error("empty")，非法数字抛出 Error("invalid")。
 */
export function convertRadix(raw: string, from: Radix): RadixValues {
  const value = parseInBase(raw, from);
  return {
    bin: value.toString(2),
    oct: value.toString(8),
    dec: value.toString(10),
    hex: value.toString(16),
  };
}

export const BYTE_UNITS = ["B", "KB", "MB", "GB", "TB", "PB"] as const;

export type ByteUnit = (typeof BYTE_UNITS)[number];

/** 把 amount + unit 换算成各字节单位（1024 进制）；非法输入返回 null。 */
export function convertBytes(amount: number, unit: ByteUnit): Record<ByteUnit, number> | null {
  if (!Number.isFinite(amount) || amount < 0) return null;
  const index = BYTE_UNITS.indexOf(unit);
  if (index < 0) return null;
  const bytes = amount * 1024 ** index;
  const out = {} as Record<ByteUnit, number>;
  BYTE_UNITS.forEach((item, i) => {
    out[item] = bytes / 1024 ** i;
  });
  return out;
}
