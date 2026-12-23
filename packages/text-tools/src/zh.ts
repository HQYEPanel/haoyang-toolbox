import s2t from "./zh-maps/s2t.json";
import t2s from "./zh-maps/t2s.json";

// Character maps derived from OpenCC dictionaries (Apache-2.0).
// https://github.com/BYVoid/OpenCC
type ZhMap = Record<string, string>;

const S2T = s2t as ZhMap;
const T2S = t2s as ZhMap;

export type ZhDirection = "s2t" | "t2s";

/** 逐字简繁转换（s2t = 简→繁，t2s = 繁→简），不做词语级地区用词替换。 */
export function convertZh(text: string, direction: ZhDirection): string {
  const map = direction === "s2t" ? S2T : T2S;
  return Array.from(text, (ch) => map[ch] ?? ch).join("");
}
