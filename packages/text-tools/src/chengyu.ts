/** 常用成语示例库检索（按成语、首字、拼音或释义关键词；本地精选，非全库）。 */

import raw from "./chengyu-data.json";

export type ChengyuItem = {
  word: string;
  pinyin: string;
  meaning: string;
  example?: string;
};

type ChengyuFile = {
  updatedAt: string;
  note: string;
  items: ChengyuItem[];
};

const data = raw as ChengyuFile;

export const CHENGYU_UPDATED_AT = data.updatedAt;
export const CHENGYU_ITEMS: ChengyuItem[] = data.items;
export const CHENGYU_COUNT = CHENGYU_ITEMS.length;

function normalize(value: string) {
  return value.trim().replace(/\s+/g, "").toLowerCase();
}

/** Search by full idiom, keyword in meaning/example, or first character. */
export function searchChengyu(query: string, limit = 30): ChengyuItem[] {
  const q = query.trim();
  if (!q) return CHENGYU_ITEMS.slice(0, Math.min(12, limit));
  const needle = normalize(q);
  const first = q[0];
  const scored: { item: ChengyuItem; score: number }[] = [];
  for (const item of CHENGYU_ITEMS) {
    const word = normalize(item.word);
    const pinyin = normalize(item.pinyin);
    const meaning = normalize(item.meaning);
    const example = normalize(item.example || "");
    let score = 0;
    if (word === needle) score = 100;
    else if (word.startsWith(needle)) score = 90;
    else if (word.includes(needle)) score = 80;
    else if (item.word.startsWith(first) && needle.length === 1) score = 70;
    else if (pinyin.includes(needle)) score = 60;
    else if (meaning.includes(needle) || example.includes(needle)) score = 40;
    if (score > 0) scored.push({ item, score });
  }
  scored.sort((a, b) => b.score - a.score || a.item.word.localeCompare(b.item.word, "zh"));
  return scored.slice(0, limit).map((row) => row.item);
}
