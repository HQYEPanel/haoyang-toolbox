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
    .slice(0, 180)
    .replace(/-+$/g, "");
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
  if (at < 1 || at === email.length - 1 || /\s/.test(email) || email.indexOf("@") !== at) throw new Error("invalid");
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

const BASIC_ENTITIES: Record<string, string> = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function decodeBasicEntities(text: string): string {
  // 单遍解码：避免 &amp;lt; 先解出 &lt; 又被二次解成 <；超范围数字实体保持原样而不是抛 RangeError
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, body: string) => {
    if (body[0] === "#") {
      const hex = body[1] === "x" || body[1] === "X";
      const code = Number.parseInt(body.slice(hex ? 2 : 1), hex ? 16 : 10);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    return BASIC_ENTITIES[body.toLowerCase()] ?? match;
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

/* ---------- 数字缩写（numeronym） ---------- */

/** 长词缩成首尾字母 + 中间字数（internationalization → i18n）；长度 < 4 的英文词与中文词保持原样。 */
export function toNumeronym(input: string): string {
  return input.replace(/[A-Za-z]+|[\u4e00-\u9fff]+/g, (word) => {
    if (word.length < 4) return word;
    return `${word[0]}${word.length - 2}${word[word.length - 1]}`;
  });
}

/* ---------- 词频统计 ---------- */

export interface WordFreqRow {
  word: string;
  count: number;
}

export interface WordFreqStats {
  rows: WordFreqRow[];
  /** 英文 / 数字词数量（按词计） */
  latinCount: number;
  /** 汉字数量（按字计） */
  cjkCount: number;
  /** 估算阅读分钟数（英文 200 词/分、汉字 300 字/分，向上取整，至少 1） */
  minutes: number;
}

/** 统计英文词（不区分大小写）与单个汉字的出现次数，按次数降序、同次数按字典序，最多 80 行。 */
export function wordFreq(text: string, limit = 30): WordFreqStats {
  const counts = new Map<string, number>();
  const bump = (word: string) => counts.set(word, (counts.get(word) ?? 0) + 1);
  const latin = text.match(/[A-Za-z0-9]+(?:'[A-Za-z]+)?/g) ?? [];
  for (const word of latin) bump(word.toLowerCase());
  const cjk = text.match(/[\u3400-\u9fff]/g) ?? [];
  for (const ch of cjk) bump(ch);
  const rows = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, Math.min(80, Math.max(1, Math.round(limit))))
    .map(([word, count]) => ({ word, count }));
  const minutes = latin.length + cjk.length === 0 ? 0 : Math.max(1, Math.ceil(latin.length / 200 + cjk.length / 300));
  return { rows, latinCount: latin.length, cjkCount: cjk.length, minutes };
}

/* ---------- 凯撒密码 ---------- */

/** 仅平移 A–Z / a–z 字母（shift 自动模 26，13 即 ROT13），其他字符保持原样。 */
export function caesarShift(text: string, shift: number): string {
  const raw = Number.isFinite(shift) ? Math.round(shift) : 0;
  const s = ((raw % 26) + 26) % 26;
  return [...text]
    .map((ch) => {
      const code = ch.codePointAt(0) ?? 0;
      if (code >= 65 && code <= 90) return String.fromCharCode(((code - 65 + s) % 26) + 65);
      if (code >= 97 && code <= 122) return String.fromCharCode(((code - 97 + s) % 26) + 97);
      return ch;
    })
    .join("");
}
