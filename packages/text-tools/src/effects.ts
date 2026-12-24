/**
 * 文字特效与竖排（纯函数）：
 * - applyTextEffect：数学字母字体 / 圈号 / 括号数字 / 删除线等组合符
 * - flipText / upsideDown：文本倒序与上下翻转
 * - toVertical：按列宽把文本排列成竖排矩阵（中文竖排从右到左）
 */

export type TextEffect =
  | "bold"
  | "italic"
  | "boldItalic"
  | "script"
  | "boldScript"
  | "fraktur"
  | "doubleStruck"
  | "monospace"
  | "circled"
  | "paren"
  | "strike"
  | "underline"
  | "slash";

export const TEXT_EFFECTS: TextEffect[] = [
  "bold",
  "italic",
  "boldItalic",
  "script",
  "boldScript",
  "fraktur",
  "doubleStruck",
  "monospace",
  "circled",
  "paren",
  "strike",
  "underline",
  "slash",
];

interface MathMap {
  upper: number;
  lower: number;
  digit?: number;
  upperEx?: Record<string, string>;
  lowerEx?: Record<string, string>;
}

const MAPS: Record<string, MathMap> = {
  bold: { upper: 0x1d400, lower: 0x1d41a, digit: 0x1d7ce },
  italic: { upper: 0x1d434, lower: 0x1d44e, lowerEx: { h: "ℎ" } },
  boldItalic: { upper: 0x1d468, lower: 0x1d482 },
  script: {
    upper: 0x1d49c,
    lower: 0x1d4b6,
    upperEx: { B: "ℬ", E: "ℰ", F: "ℱ", H: "ℋ", I: "ℐ", L: "ℒ", M: "ℳ", R: "ℛ" },
    lowerEx: { e: "ℯ", g: "ℊ", o: "ℴ" },
  },
  boldScript: { upper: 0x1d4d0, lower: 0x1d4ea },
  fraktur: {
    upper: 0x1d504,
    lower: 0x1d51e,
    upperEx: { C: "ℭ", H: "ℌ", I: "ℑ", R: "ℜ", Z: "ℨ" },
  },
  doubleStruck: {
    upper: 0x1d538,
    lower: 0x1d552,
    digit: 0x1d7d8,
    upperEx: { C: "ℂ", H: "ℍ", N: "ℕ", P: "ℙ", Q: "ℚ", R: "ℝ", Z: "ℤ" },
  },
  monospace: { upper: 0x1d670, lower: 0x1d68a, digit: 0x1d7f6 },
};

function mapMathChar(ch: string, map: MathMap): string {
  if (ch >= "A" && ch <= "Z") {
    if (map.upperEx && map.upperEx[ch]) return map.upperEx[ch];
    return String.fromCodePoint(map.upper + ch.charCodeAt(0) - 65);
  }
  if (ch >= "a" && ch <= "z") {
    if (map.lowerEx && map.lowerEx[ch]) return map.lowerEx[ch];
    return String.fromCodePoint(map.lower + ch.charCodeAt(0) - 97);
  }
  if (map.digit !== undefined && ch >= "0" && ch <= "9") {
    return String.fromCodePoint(map.digit + ch.charCodeAt(0) - 48);
  }
  return ch;
}

function mapCircled(ch: string): string {
  if (ch >= "A" && ch <= "Z") return String.fromCodePoint(0x24b6 + ch.charCodeAt(0) - 65);
  if (ch >= "a" && ch <= "z") return String.fromCodePoint(0x24d0 + ch.charCodeAt(0) - 97);
  if (ch === "0") return "⓪";
  if (ch >= "1" && ch <= "9") return String.fromCodePoint(0x2460 + ch.charCodeAt(0) - 49);
  return ch;
}

function mapParen(ch: string): string {
  if (ch >= "1" && ch <= "9") return String.fromCodePoint(0x2474 + ch.charCodeAt(0) - 49);
  return ch;
}

/** 把文本转成指定特效样式；非字母数字与中文保持原样。 */
export function applyTextEffect(text: string, effect: TextEffect): string {
  if (effect === "strike" || effect === "underline" || effect === "slash") {
    const mark = effect === "strike" ? "\u0336" : effect === "underline" ? "\u0332" : "\u0338";
    return [...text].map((ch) => (/[\s\u3000]/.test(ch) ? ch : `${ch}${mark}`)).join("");
  }
  if (effect === "circled") {
    return [...text].map(mapCircled).join("");
  }
  if (effect === "paren") return [...text].map(mapParen).join("");
  const map = MAPS[effect];
  if (!map) return text;
  return [...text].map((ch) => mapMathChar(ch, map)).join("");
}

/** 按字符倒序排列（按码点切分）。 */
export function flipText(text: string): string {
  return [...text].reverse().join("");
}

const UPSIDE_DOWN: Record<string, string> = {
  a: "ɐ",
  b: "q",
  c: "ɔ",
  d: "p",
  e: "ǝ",
  f: "ɟ",
  g: "ƃ",
  h: "ɥ",
  i: "ᴉ",
  j: "ɾ",
  k: "ʞ",
  l: "l",
  m: "ɯ",
  n: "u",
  o: "o",
  p: "d",
  q: "b",
  r: "ɹ",
  s: "s",
  t: "ʇ",
  u: "n",
  v: "ʌ",
  w: "ʍ",
  x: "x",
  y: "ʎ",
  z: "z",
  A: "∀",
  C: "Ɔ",
  E: "Ǝ",
  F: "Ⅎ",
  G: "⅁",
  H: "H",
  I: "I",
  J: "ſ",
  K: "ʞ",
  L: "˥",
  M: "W",
  N: "N",
  O: "O",
  P: "Ԁ",
  R: "ᴚ",
  S: "S",
  T: "⊥",
  U: "∩",
  V: "Λ",
  W: "M",
  X: "X",
  Y: "⅄",
  Z: "Z",
  "0": "0",
  "1": "Ɩ",
  "2": "ᄅ",
  "3": "Ɛ",
  "4": "ㄣ",
  "5": "ϛ",
  "6": "9",
  "7": "ㄥ",
  "8": "8",
  "9": "6",
  ".": "˙",
  ",": "'",
  "?": "¿",
  "!": "¡",
  "'": ",",
  '"': "„",
  "(": ")",
  ")": "(",
  "[": "]",
  "]": "[",
  "{": "}",
  "}": "{",
  "<": ">",
  ">": "<",
  "&": "⅋",
  _: "‾",
};

/** 上下翻转：逐字符映射后倒序排列。 */
export function upsideDown(text: string): string {
  return [...text]
    .map((ch) => UPSIDE_DOWN[ch] ?? ch)
    .reverse()
    .join("");
}

/**
 * 竖排文本矩阵：每列 perColumn 个字，中文竖排习惯从右到左（第一列在最右）。
 * 不足的位置用全角空格补齐，便于在等宽环境直接粘贴查看；换行与连续空白按单个空格处理。
 */
export function toVertical(text: string, perColumn = 12): string {
  const clean = text.replace(/\r?\n/g, " ").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  const size = Number.isFinite(perColumn) ? Math.min(40, Math.max(1, Math.round(perColumn))) : 12;
  const chars = [...clean];
  const columns: string[][] = [];
  for (let i = 0; i < chars.length; i += size) columns.push(chars.slice(i, i + size));
  const ordered = [...columns].reverse();
  let height = 0;
  for (const col of columns) height = Math.max(height, col.length);
  const rows: string[] = [];
  for (let r = 0; r < height; r += 1) {
    rows.push(ordered.map((col) => col[r] ?? "\u3000").join(""));
  }
  return rows.join("\n");
}
