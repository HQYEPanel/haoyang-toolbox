import { pinyin } from "pinyin-pro";

export type PinyinTone = "symbol" | "num" | "none";

/** 汉字转拼音；非汉字连续片段原样保留。空白输入返回空字符串。 */
export function toPinyin(text: string, tone: PinyinTone = "symbol"): string {
  if (text.trim() === "") return "";
  return pinyin(text, { toneType: tone, nonZh: "consecutive" });
}
