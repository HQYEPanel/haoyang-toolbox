/** 文本小工具纯函数：占位假文、网址别名、罗马数字、北约拼读、邮箱规范化、文本打码、去标签、字符码位。 */

import { pinyin } from "pinyin-pro";

/* ---------- Lorem ipsum ---------- */

const LOREM = [
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit.",
  "Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.",
  "Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.",
  "Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.",
  "Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.",
  "Pellentesque habitant morbi tristique senectus et netus et malesuada fames ac turpis egestas.",
  "Integer vitae justo eget magna fermentum iaculis eu non diam.",
  "Mauris rhoncus aenean vel elit scelerisque mauris pellentesque pulvinar.",
];

/** 生成 1–12 段 Lorem ipsum（每段 3 句，段落间空行分隔）。 */
export function loremText(paragraphs: number): string {
  const n = Math.min(12, Math.max(1, Math.round(paragraphs) || 1));
  return Array.from({ length: n }, (_, i) => {
    const start = i % LOREM.length;
    return [LOREM[start], LOREM[(start + 1) % LOREM.length], LOREM[(start + 2) % LOREM.length]].join(" ");
  }).join("\n\n");
}

/* ---------- 网址别名 ---------- */

/** 标题 → URL slug：中文先转无调拼音，去重音、转小写，非字母数字折叠为连字符，最长 180。 */
export function toSlug(input: string): string {
  const withPy = input.replace(/[\u4e00-\u9fff]+/g, (chunk) =>
    pinyin(chunk, { toneType: "none", nonZh: "consecutive", separator: "-" }),
  );
  return withPy
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 180);
}

/* ---------- 罗马数字 ---------- */

const ROMAN_TABLE: [number, string][] = [
  [1000, "M"],
  [900, "CM"],
  [500, "D"],
  [400, "CD"],
  [100, "C"],
  [90, "XC"],
  [50, "L"],
  [40, "XL"],
  [10, "X"],
  [9, "IX"],
  [5, "V"],
  [4, "IV"],
  [1, "I"],
];

/** 整数 1–3999 → 罗马数字；越界或非整数抛 "range"。 */
export function toRoman(n: number): string {
  if (!Number.isInteger(n) || n < 1 || n > 3999) throw new Error("range");
  let left = n;
  let out = "";
  for (const [value, glyph] of ROMAN_TABLE) {
    while (left >= value) {
      out += glyph;
      left -= value;
    }
  }
  return out;
}

/** 罗马数字 → 整数；非法写法（如 IIII）抛 "invalid"。 */
export function fromRoman(raw: string): number {
  const text = raw.trim().toUpperCase();
  if (!text || !/^[MDCLXVI]+$/.test(text)) throw new Error("invalid");
  const map: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  let total = 0;
  for (let i = 0; i < text.length; i += 1) {
    const cur = map[text[i]];
    const next = map[text[i + 1]] ?? 0;
    total += cur < next ? -cur : cur;
  }
  if (total < 1 || total > 3999 || toRoman(total) !== text) throw new Error("invalid");
  return total;
}

/* ---------- 电话拼读（NATO 音标字母） ---------- */

const NATO: Record<string, string> = {
  A: "Alfa",
  B: "Bravo",
  C: "Charlie",
  D: "Delta",
  E: "Echo",
  F: "Foxtrot",
  G: "Golf",
  H: "Hotel",
  I: "India",
  J: "Juliett",
  K: "Kilo",
  L: "Lima",
  M: "Mike",
  N: "November",
  O: "Oscar",
  P: "Papa",
  Q: "Quebec",
  R: "Romeo",
  S: "Sierra",
  T: "Tango",
  U: "Uniform",
  V: "Victor",
  W: "Whiskey",
  X: "X-ray",
  Y: "Yankee",
  Z: "Zulu",
  "0": "Zero",
  "1": "One",
  "2": "Two",
  "3": "Three",
  "4": "Four",
  "5": "Five",
  "6": "Six",
  "7": "Seven",
  "8": "Eight",
  "9": "Nine",
};

/** 字母 / 数字逐字转 NATO 拼读词，空白统一显示为 /，其他字符原样保留。 */
export function toNato(input: string): string {
  return [...input]
    .map((ch) => {
      if (ch === " " || ch === "\n" || ch === "\t") return "/";
      return NATO[ch.toUpperCase()] ?? ch;
    })
    .join(" ");
}

/* ---------- 邮箱规范化 ---------- */

export interface NormalizedEmail {
  email: string;
  local: string;
  domain: string;
  tag: string;
  canonical: string;
}

/** 邮箱小写化；Gmail / Googlemail 额外忽略用户名中的点和 + 标签，并统一为 gmail.com。 */
export function normalizeEmail(raw: string): NormalizedEmail {
  const email = raw.trim().toLowerCase();
  const at = email.lastIndexOf("@");
  if (at < 1 || at === email.length - 1 || email.includes(" ")) throw new Error("invalid");
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  if (!domain.includes(".")) throw new Error("invalid");
  const plus = local.indexOf("+");
  const tag = plus >= 0 ? local.slice(plus + 1) : "";
  const withoutTag = plus >= 0 ? local.slice(0, plus) : local;
  const gmail = domain === "gmail.com" || domain === "googlemail.com";
  const canonicalLocal = gmail ? withoutTag.replace(/\./g, "") : withoutTag;
  const canonicalDomain = domain === "googlemail.com" ? "gmail.com" : domain;
  if (!canonicalLocal) throw new Error("invalid");
  return { email, local, domain, tag, canonical: `${canonicalLocal}@${canonicalDomain}` };
}

/* ---------- 文本打码 ---------- */

/** 连续字母 / 数字 / 汉字的中间部分替换为星号（1 字 → *，2 字 → 首字*，其余保留首尾）。 */
export function obfuscateText(input: string): string {
  return input.replace(/[A-Za-z0-9\u4e00-\u9fff]+/g, (word) => {
    if (word.length === 1) return "*";
    if (word.length === 2) return `${word[0]}*`;
    return `${word[0]}${"*".repeat(word.length - 2)}${word[word.length - 1]}`;
  });
}

/* ---------- 去掉网页标签 ---------- */

function decodeBasicEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/&#(\d+);/g, (_, dec: string) => {
      const code = Number(dec);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    });
}

/** 去掉 script / style 与全部标签，解码常见实体并压缩空白，只保留可读文字。 */
export function stripHtml(html: string): string {
  const cleaned = html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ");
  const text = decodeBasicEntities(cleaned.replace(/<[^>]+>/g, " "));
  return text
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/ +([。，、！？；：])/g, "$1")
    .trim();
}

/* ---------- 字符码位 ---------- */

export interface CharCodeRow {
  index: number;
  /** 可见字符（空格 / 换行 / 制表符用 ␣ ↵ ⇥ 表示） */
  char: string;
  hex: string;
  dec: string;
  utf8: string;
}

/** 逐字符（按码点）列出 Unicode 编号、十进制与 UTF-8 字节，最多 200 个。 */
export function inspectChars(text: string): CharCodeRow[] {
  return [...text]
    .slice(0, 200)
    .map((ch, index) => {
      const cp = ch.codePointAt(0) ?? 0;
      const utf8 = [...new TextEncoder().encode(ch)]
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join(" ");
      const visible = ch === " " ? "␣" : ch === "\n" ? "↵" : ch === "\t" ? "⇥" : ch;
      return {
        index,
        char: visible,
        hex: `U+${cp.toString(16).toUpperCase().padStart(4, "0")}`,
        dec: String(cp),
        utf8,
      };
    });
}
