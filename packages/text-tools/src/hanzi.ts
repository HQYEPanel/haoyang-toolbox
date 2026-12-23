/** 汉字信息查询：拼音（带调 / 数字调）、Unicode 码位与 UTF-8 字节（pinyin-pro 本地解析）。 */

import { pinyin } from "pinyin-pro";

export type HanziCharInfo = {
  char: string;
  isHan: boolean;
  pinyin: string;
  pinyinNum: string;
  codePoint: number;
  unicode: string;
  utf8Hex: string;
  utf8Bytes: number[];
};

function isHanChar(ch: string) {
  const cp = ch.codePointAt(0) ?? 0;
  return (
    (cp >= 0x4e00 && cp <= 0x9fff) ||
    (cp >= 0x3400 && cp <= 0x4dbf) ||
    (cp >= 0x20000 && cp <= 0x2a6df)
  );
}

function utf8Of(ch: string) {
  const bytes = Array.from(new TextEncoder().encode(ch));
  return {
    utf8Bytes: bytes,
    utf8Hex: bytes.map((b) => b.toString(16).padStart(2, "0").toUpperCase()).join(" "),
  };
}

/** Inspect characters: pinyin + Unicode/UTF-8. Stroke count omitted (no bundled stroke table). */
export function inspectHanzi(input: string, limit = 64): HanziCharInfo[] {
  const chars = Array.from(input.normalize("NFC"));
  const picked = chars.filter((ch) => ch !== "\n" && ch !== "\r" && ch !== "\t").slice(0, limit);
  return picked.map((char) => {
    const cp = char.codePointAt(0) ?? 0;
    const han = isHanChar(char);
    const { utf8Bytes, utf8Hex } = utf8Of(char);
    return {
      char,
      isHan: han,
      pinyin: han ? String(pinyin(char, { toneType: "symbol" })) : "",
      pinyinNum: han ? String(pinyin(char, { toneType: "num" })) : "",
      codePoint: cp,
      unicode: "U+" + cp.toString(16).toUpperCase().padStart(cp > 0xffff ? 5 : 4, "0"),
      utf8Hex,
      utf8Bytes,
    };
  });
}
