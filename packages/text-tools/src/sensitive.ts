/**
 * 敏感词检测（纯函数）：内置广告法极限词与常见引流 / 虚假承诺词库示例，支持追加自定义词；
 * 检测采用「最早位置、最长优先、互不重叠」策略，英文不区分大小写。结果仅供参考，不构成法律意见。
 */

export type SensitiveCategory = "absolute" | "promise" | "medical" | "traffic" | "custom";

export interface SensitiveWord {
  word: string;
  category: SensitiveCategory;
}

export interface SensitiveHit {
  word: string;
  category: SensitiveCategory;
  start: number;
  end: number;
}

export interface SensitiveSegment {
  text: string;
  hit: boolean;
  category?: SensitiveCategory;
}

export const SENSITIVE_CATEGORIES: SensitiveCategory[] = ["absolute", "promise", "medical", "traffic", "custom"];

const DEFAULT_ROWS: [string, SensitiveCategory][] = [
  // 绝对化用语（广告法常见极限词）
  ["最佳", "absolute"],
  ["最好", "absolute"],
  ["最便宜", "absolute"],
  ["最低价", "absolute"],
  ["最先进", "absolute"],
  ["最高级", "absolute"],
  ["最高端", "absolute"],
  ["最优秀", "absolute"],
  ["最受欢迎", "absolute"],
  ["最有效", "absolute"],
  ["最快", "absolute"],
  ["最强", "absolute"],
  ["史上最", "absolute"],
  ["第一品牌", "absolute"],
  ["全国第一", "absolute"],
  ["世界第一", "absolute"],
  ["唯一", "absolute"],
  ["独一无二", "absolute"],
  ["顶级", "absolute"],
  ["顶尖", "absolute"],
  ["极致", "absolute"],
  ["极品", "absolute"],
  ["国家级", "absolute"],
  ["世界级", "absolute"],
  ["全球首发", "absolute"],
  ["100%", "absolute"],
  ["绝对", "absolute"],
  ["万能", "absolute"],
  ["永久", "absolute"],
  // 虚假承诺
  ["包治百病", "promise"],
  ["根治", "promise"],
  ["药到病除", "promise"],
  ["立竿见影", "promise"],
  ["一次见效", "promise"],
  ["永不复发", "promise"],
  ["无副作用", "promise"],
  ["纯天然", "promise"],
  ["无添加", "promise"],
  ["零风险", "promise"],
  ["稳赚不赔", "promise"],
  ["一夜暴富", "promise"],
  ["躺赚", "promise"],
  ["保本保收益", "promise"],
  ["全网最低", "promise"],
  // 医疗功效
  ["治疗", "medical"],
  ["治愈", "medical"],
  ["抗癌", "medical"],
  ["防癌", "medical"],
  ["降血压", "medical"],
  ["降血糖", "medical"],
  ["降血脂", "medical"],
  ["壮阳", "medical"],
  ["丰胸", "medical"],
  ["减肥特效", "medical"],
  ["祛斑", "medical"],
  ["生发", "medical"],
  ["消炎", "medical"],
  ["杀菌", "medical"],
  ["排毒", "medical"],
  // 引流导流
  ["加微信", "traffic"],
  ["加我微信", "traffic"],
  ["扫码领取", "traffic"],
  ["免费领取", "traffic"],
  ["点击链接", "traffic"],
  ["私信我", "traffic"],
  ["加QQ", "traffic"],
  ["关注公众号", "traffic"],
  ["进群领取", "traffic"],
  ["联系方式", "traffic"],
];

export const DEFAULT_SENSITIVE_WORDS: SensitiveWord[] = DEFAULT_ROWS.map(([word, category]) => ({ word, category }));

/** 合并内置词库与自定义词（每行一个词，忽略空行与 # 注释）；按小写去重，先出现的类别优先。 */
export function buildWordList(customText: string, useDefault = true): SensitiveWord[] {
  const list: SensitiveWord[] = [];
  const seen = new Set<string>();
  const add = (word: string, category: SensitiveCategory): void => {
    const trimmed = word.trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    list.push({ word: trimmed, category });
  };
  if (useDefault) for (const item of DEFAULT_SENSITIVE_WORDS) add(item.word, item.category);
  for (const rawLine of customText.replace(/\r\n?/g, "\n").split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    add(line, "custom");
  }
  return list;
}

interface IndexedWord extends SensitiveWord {
  lower: string;
}

/** 按首字符分组的匹配表（英文小写），每组内按词长降序，保证最长优先。 */
function buildIndex(words: SensitiveWord[]): Map<string, IndexedWord[]> {
  const index = new Map<string, IndexedWord[]>();
  for (const item of words) {
    const word = item.word.trim();
    if (!word) continue;
    const first = word[0]!.toLowerCase();
    const bucket = index.get(first) ?? [];
    bucket.push({ word, category: item.category, lower: word.toLowerCase() });
    index.set(first, bucket);
  }
  for (const bucket of index.values()) bucket.sort((a, b) => b.word.length - a.word.length);
  return index;
}

/**
 * 在文本中查找敏感词命中位置（互不重叠，按 start 升序）。
 * 比较时按原词长度截取 text 再转小写，避免个别字符（如土耳其语 İ）小写后长度变化导致下标错位。
 */
export function findSensitiveHits(text: string, words: SensitiveWord[]): SensitiveHit[] {
  if (!text) return [];
  const index = buildIndex(words);
  const hits: SensitiveHit[] = [];
  let i = 0;
  while (i < text.length) {
    const bucket = index.get((text[i] ?? "").toLowerCase());
    let matched = false;
    if (bucket) {
      for (const item of bucket) {
        const len = item.word.length;
        if (text.slice(i, i + len).toLowerCase() === item.lower) {
          hits.push({ word: item.word, category: item.category, start: i, end: i + len });
          i += len;
          matched = true;
          break;
        }
      }
    }
    if (!matched) i += 1;
  }
  return hits;
}

/** 按命中位置把原文切成普通片段与高亮片段，拼接后与原文完全一致。 */
export function markSensitiveSegments(text: string, hits: SensitiveHit[]): SensitiveSegment[] {
  const segments: SensitiveSegment[] = [];
  let cursor = 0;
  for (const hit of hits) {
    if (hit.start < cursor || hit.end > text.length) continue;
    if (hit.start > cursor) segments.push({ text: text.slice(cursor, hit.start), hit: false });
    segments.push({ text: text.slice(hit.start, hit.end), hit: true, category: hit.category });
    cursor = hit.end;
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor), hit: false });
  return segments;
}

export interface SensitiveSummary {
  total: number;
  unique: number;
  byCategory: Record<string, number>;
}

/** 汇总命中次数、命中词数与各分类次数。 */
export function summarizeSensitiveHits(hits: SensitiveHit[]): SensitiveSummary {
  const byCategory: Record<string, number> = {};
  const unique = new Set<string>();
  for (const hit of hits) {
    unique.add(hit.word.toLowerCase());
    byCategory[hit.category] = (byCategory[hit.category] ?? 0) + 1;
  }
  return { total: hits.length, unique: unique.size, byCategory };
}
