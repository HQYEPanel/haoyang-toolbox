export const PASSWORD_SETS = {
  lower: "abcdefghijklmnopqrstuvwxyz",
  upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  number: "0123456789",
  symbol: "!@#$%^&*()-_=+[]{};:,.?/",
} as const;

export type PasswordCharset = keyof typeof PASSWORD_SETS;

export interface PasswordOptions {
  length: number;
  charsets: PasswordCharset[];
}

function randomInt(max: number): number {
  // 拒绝采样，避免取模偏差
  const limit = Math.floor(0x100000000 / max) * max;
  const buffer = new Uint32Array(1);
  let value = 0;
  do {
    crypto.getRandomValues(buffer);
    value = buffer[0];
  } while (value >= limit);
  return value % max;
}

/**
 * 生成随机密码：长度 4–64，至少包含每个选中字符集的一个字符。
 * 未选择任何字符集时抛出 Error("noCharset")。
 */
export function generatePassword(options: PasswordOptions): string {
  const pools = options.charsets
    .map((name) => PASSWORD_SETS[name] ?? "")
    .filter((pool) => pool.length > 0);
  if (pools.length === 0) throw new Error("noCharset");
  const rawLength = Math.trunc(Number.isFinite(options.length) ? options.length : 16);
  const length = Math.min(64, Math.max(Math.max(4, pools.length), rawLength));
  const chars: string[] = pools.map((pool) => pool[randomInt(pool.length)]);
  const all = pools.join("");
  while (chars.length < length) chars.push(all[randomInt(all.length)]);
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

/** 生成 1–50 个 UUID v4。 */
export function generateUuids(count: number): string[] {
  const n = Math.min(50, Math.max(1, Math.trunc(Number.isFinite(count) ? count : 1)));
  return Array.from({ length: n }, () => crypto.randomUUID());
}
