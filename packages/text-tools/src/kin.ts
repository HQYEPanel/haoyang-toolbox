/** 中文亲戚称呼计算（relationship.js MIT）：支持 10 种关系串联、对方回称与简繁切换。 */

/// <reference path="./relationship.d.ts" />
/// <reference path="./relationship.d.ts" />
import relationshipCn from "relationship.js";
import relationshipHk from "relationship.js/zh-HK";
import { convertZh } from "./zh";

export const KIN_HOPS = ["爸爸", "妈妈", "哥哥", "弟弟", "姐姐", "妹妹", "丈夫", "妻子", "儿子", "女儿"] as const;
export type KinHop = (typeof KIN_HOPS)[number];

export function appendKinHop(chain: string, hop: KinHop) {
  return chain ? `${chain}的${hop}` : hop;
}

export function popKinHop(chain: string) {
  const parts = chain.split("的").filter(Boolean);
  parts.pop();
  return parts.join("的");
}

export function kinTitles(chain: string, sex: 0 | 1, reverse: boolean, traditional: boolean) {
  const text = chain.trim();
  if (!text) return [];
  const input = traditional ? convertZh(text, "s2t") : convertZh(text, "t2s");
  const run = traditional ? relationshipHk : relationshipCn;
  const result = run({ text: input, sex, reverse, type: "default" });
  const titles = Array.isArray(result) ? result.filter((item) => item.trim()) : [];
  return traditional ? titles.map((item) => convertZh(item, "s2t")) : titles;
}
