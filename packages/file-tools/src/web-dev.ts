/** 字号码位、文件权限、网址拆解与随机小工具（纯本地计算）。 */

function requireAmount(value: number, min: number, max: number): number {
  if (!Number.isFinite(value) || value < min || value > max) throw new Error("invalid");
  return value;
}

/* ---------- 字号换算 ---------- */

export type FontFrom = "px" | "pt" | "em";

export interface FontUnitsResult {
  px: number;
  pt: number;
  em: number;
  rem: number;
}

/** px / pt（按 96 DPI，1pt = 96/72 px）/ em（按根字号）互转；数值 1–400、根字号 8–64。 */
export function fontUnits(value: number, from: FontFrom, base: number): FontUnitsResult {
  const amount = requireAmount(value, 1, 400);
  const root = requireAmount(base, 8, 64);
  if (from !== "px" && from !== "pt" && from !== "em") throw new Error("invalid");
  const px = from === "pt" ? (amount * 96) / 72 : from === "em" ? amount * root : amount;
  return { px, pt: (px * 72) / 96, em: px / root, rem: px / root };
}

/* ---------- 文件权限 ---------- */

export type RwBits = { r: boolean; w: boolean; x: boolean };

export function bitsValue(bits: RwBits): number {
  return (bits.r ? 4 : 0) + (bits.w ? 2 : 0) + (bits.x ? 1 : 0);
}

export function valueToBits(n: number): RwBits {
  return { r: Boolean(n & 4), w: Boolean(n & 2), x: Boolean(n & 1) };
}

export function chmodOctal(user: RwBits, group: RwBits, other: RwBits): string {
  return `${bitsValue(user)}${bitsValue(group)}${bitsValue(other)}`;
}

export function chmodSymbolic(user: RwBits, group: RwBits, other: RwBits): string {
  const one = (bits: RwBits) => `${bits.r ? "r" : "-"}${bits.w ? "w" : "-"}${bits.x ? "x" : "-"}`;
  return `-${one(user)}${one(group)}${one(other)}`;
}

/** 三位八进制（000–777）→ 三组 rwx 位。 */
export function octalToChmod(raw: string): { user: RwBits; group: RwBits; other: RwBits } {
  const text = raw.trim();
  if (!/^[0-7]{3}$/.test(text)) throw new Error("invalid");
  return {
    user: valueToBits(Number(text[0])),
    group: valueToBits(Number(text[1])),
    other: valueToBits(Number(text[2])),
  };
}

/* ---------- 网址拆解 ---------- */

export interface UrlParts {
  href: string;
  protocol: string;
  host: string;
  hostname: string;
  port: string;
  pathname: string;
  search: string;
  hash: string;
  origin: string;
  query: { key: string; value: string }[];
}

/** 无协议时自动补 https://，用 URL 解析出协议、主机、端口、路径、查询参数与锚点。 */
export function parseUrlParts(input: string): UrlParts {
  const raw = input.trim();
  if (!raw) throw new Error("empty");
  const href = /^[a-zA-Z][a-zA-Z\d+.-]*:/.test(raw) ? raw : `https://${raw}`;
  const url = new URL(href);
  return {
    href: url.href,
    protocol: url.protocol,
    host: url.host,
    hostname: url.hostname,
    port: url.port || (url.protocol === "https:" ? "443" : url.protocol === "http:" ? "80" : ""),
    pathname: url.pathname,
    search: url.search,
    hash: url.hash,
    origin: url.origin,
    query: [...url.searchParams.entries()].map(([key, value]) => ({ key, value })),
  };
}

/* ---------- 随机颜色 / 随机数 / 抽签 ---------- */

/** 生成 1–24 个随机 HEX 颜色（WebCrypto 随机字节）。 */
export function randomColors(count: number): string[] {
  const n = Math.min(24, Math.max(1, Math.round(count)));
  const bytes = new Uint8Array(n * 3);
  crypto.getRandomValues(bytes);
  return Array.from({ length: n }, (_, i) => {
    const r = bytes[i * 3].toString(16).padStart(2, "0");
    const g = bytes[i * 3 + 1].toString(16).padStart(2, "0");
    const b = bytes[i * 3 + 2].toString(16).padStart(2, "0");
    return `#${r}${g}${b}`;
  });
}

function randomBelow(limit: number): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] % limit;
}

/**
 * 在 [min, max] 闭区间生成 1–200 个随机整数；unique 为真时不重复，
 * 个数超过区间整数总量时抛 "unique"。
 */
export function randomInts(min: number, max: number, count: number, unique: boolean): number[] {
  const low = Math.ceil(min);
  const high = Math.floor(max);
  const n = Math.round(count);
  if (!Number.isInteger(low) || !Number.isInteger(high) || low > high) throw new Error("invalid");
  if (n < 1 || n > 200) throw new Error("count");
  const span = high - low + 1;
  if (unique && n > span) throw new Error("unique");
  if (!unique) return Array.from({ length: n }, () => low + randomBelow(span));
  if (span <= 20_000) {
    const pool = Array.from({ length: span }, (_, i) => low + i);
    for (let i = 0; i < n; i += 1) {
      const j = i + randomBelow(span - i);
      const swap = pool[i];
      pool[i] = pool[j];
      pool[j] = swap;
    }
    return pool.slice(0, n);
  }
  const picked = new Set<number>();
  while (picked.size < n) picked.add(low + randomBelow(span));
  return [...picked];
}

export function randomInt(max: number): number {
  if (max <= 0) return 0;
  return randomBelow(max);
}

export function flipCoin(): "heads" | "tails" {
  return randomInt(2) === 0 ? "heads" : "tails";
}

export function rollDice(sides = 6): number {
  return randomInt(sides) + 1;
}

/** 从多行名单中随机抽一项（去空行）；空名单返回 ""。 */
export function drawOne(raw: string): string {
  const options = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (options.length === 0) return "";
  return options[randomInt(options.length)];
}
