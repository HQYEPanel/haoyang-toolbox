/**
 * 汉字注音（纯函数）：基于 pinyin-pro 逐字给出拼音（保留词语多音字判断），生成注音数组与可嵌入的 ruby HTML。
 * 非汉字字符（标点、英文、数字、空白）原样保留，不做注释。
 */

import { pinyin } from "pinyin-pro";
import type { PinyinTone } from "./pinyin";

export interface RubyChar {
  char: string;
  /** 汉字为带声调的拼音；非汉字为空字符串 */
  pinyin: string;
  isHan: boolean;
}

const HAN_RE = /[\u3400-\u4dbf\u4e00-\u9fff]|[\u{20000}-\u{2ebef}]/u;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** 逐字标注拼音；整段调用 pinyin-pro 以保留“重庆”“银行”等词语的多音字读音。 */
export function annotatePinyin(text: string, tone: PinyinTone = "symbol"): RubyChar[] {
  if (!text) return [];
  const chars = Array.from(text);
  let list: string[] = [];
  try {
    list = pinyin(text, { type: "array", toneType: tone });
  } catch {
    list = [];
  }
  if (list.length !== chars.length) {
    // 极少数扩展区汉字或异常输入导致长度不一致时，退化为逐字查询
    list = chars.map((ch) => {
      if (!HAN_RE.test(ch)) return ch;
      try {
        return pinyin(ch, { type: "array", toneType: tone })[0] ?? ch;
      } catch {
        return ch;
      }
    });
  }
  return chars.map((ch, index) => {
    const raw = String(list[index] ?? ch);
    const isHan = HAN_RE.test(ch);
    return { char: ch, pinyin: isHan && raw !== ch ? raw : "", isHan };
  });
}

/** 生成 ruby HTML：汉字为 `<ruby>字<rt>拼音</rt></ruby>`，其余字符做 HTML 转义。 */
export function toRubyHtml(text: string, tone: PinyinTone = "symbol"): string {
  if (!text) return "";
  return annotatePinyin(text, tone)
    .map((item) =>
      item.isHan && item.pinyin
        ? `<ruby>${escapeHtml(item.char)}<rt>${escapeHtml(item.pinyin)}</rt></ruby>`
        : escapeHtml(item.char),
    )
    .join("");
}
