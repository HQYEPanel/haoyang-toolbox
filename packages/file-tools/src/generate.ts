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

const ULID_ALPHA = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/** 生成 26 位 Crockford Base32 ULID：前 10 位为毫秒时间戳，后 16 位为随机数。 */
export function createUlid(now = Date.now()): string {
  let time = Math.trunc(now);
  let timePart = "";
  for (let i = 0; i < 10; i += 1) {
    timePart = ULID_ALPHA[time % 32] + timePart;
    time = Math.floor(time / 32);
  }
  const bytes = new Uint8Array(10);
  crypto.getRandomValues(bytes);
  let rand = "";
  let acc = 0;
  let bits = 0;
  for (const byte of bytes) {
    acc = (acc << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      rand += ULID_ALPHA[(acc >> bits) & 31];
    }
  }
  if (bits) rand += ULID_ALPHA[(acc << (5 - bits)) & 31];
  return timePart + rand.slice(0, 16);
}
