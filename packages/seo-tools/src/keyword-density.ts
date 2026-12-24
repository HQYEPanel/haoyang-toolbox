/**
 * 关键词密度分析（纯函数，SEO）：
 * - keywordStats：统计指定关键词出现次数与密度（非重叠，默认忽略大小写）
 * - analyzeKeywordDensity：英文按单词、中文按 2–4 字滑窗统计高频词，并过滤停用词与被长词完全覆盖的短词
 * 密度定义：出现次数 × 关键词字数 ÷ 去空白后的总字数 × 100%。
 */

const CJK_RANGE = "\\u3400-\\u4dbf\\u4e00-\\u9fff\\uf900-\\ufaff";
const CJK_SEGMENT_RE = new RegExp(`[${CJK_RANGE}]+`, "g");
const ENGLISH_WORD_RE = /[a-z][a-z0-9'-]{1,}/g;

const EN_STOP_WORDS = new Set([
  "am", "an", "as", "at", "be", "by", "do", "he", "if", "in", "is", "it", "me", "my", "no", "of", "on", "or", "so",
  "to", "up", "us", "we",
  "the", "and", "for", "are", "but", "not", "you", "all", "any", "can", "had", "her", "was", "one", "our", "out",
  "has", "his", "how", "its", "may", "new", "now", "old", "see", "two", "way", "who", "did", "get", "let", "put",
  "say", "she", "too", "use", "with", "that", "this", "from", "they", "have", "will", "been", "were", "what", "when",
  "where", "which", "while", "would", "there", "their", "about", "into", "than", "then", "them", "these", "those",
  "some", "more", "most", "such", "only", "over", "also", "just", "like", "make", "made", "many", "much", "very",
  "your", "should", "could", "after", "before", "being", "does", "each", "here", "other", "through", "under",
]);

const ZH_STOP_WORDS = new Set([
  "我们", "你们", "他们", "她们", "它们", "这个", "那个", "一个", "一些", "没有", "可以", "什么", "怎么", "怎样",
  "因为", "所以", "但是", "如果", "然后", "就是", "不是", "还是", "这些", "那些", "以及", "或者", "进行", "通过",
  "对于", "由于", "关于", "已经", "正在", "需要", "可能", "自己", "这样", "那样", "其中", "并且", "而且", "不过",
  "因此", "于是", "同时", "另外", "此外", "其他", "任何", "所有", "每个", "不同", "非常", "比较", "更加",
]);

const ZH_STOP_CHARS = new Set(
  "的了和是在我你他她它们这那有也就都而及与或把被让给对从到为以之其于中上下里外个一不没要会能可很更最太又再还只才已将被把等并但若虽因所如若".split(""),
);

export interface KeywordStat {
  keyword: string;
  count: number;
  length: number;
  /** 密度百分比（0–100，保留两位小数） */
  density: number;
}

export interface DensityRow {
  word: string;
  count: number;
  length: number;
  density: number;
}

export interface DensityOptions {
  /** 最多返回多少条（默认 30，范围 5–100） */
  limit?: number;
  /** 最小出现次数（默认 2） */
  minCount?: number;
}

export interface DensityAnalysis {
  totalChars: number;
  rows: DensityRow[];
}

/** 去空白后的字符数（按码点）。 */
export function textCharCount(text: string): number {
  return [...text.replace(/\s+/g, "")].length;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** 统计指定关键词在文本中的出现次数与密度（不重叠，默认忽略大小写）。 */
export function keywordStats(text: string, keyword: string, ignoreCase = true): KeywordStat {
  const needle = keyword.trim();
  const length = [...needle].length;
  const total = textCharCount(text);
  if (!needle || total === 0) {
    return { keyword: needle, count: 0, length, density: 0 };
  }
  const haystack = ignoreCase ? text.toLowerCase() : text;
  const target = ignoreCase ? needle.toLowerCase() : needle;
  if (!target) return { keyword: needle, count: 0, length, density: 0 };
  let count = 0;
  let from = 0;
  while (true) {
    const at = haystack.indexOf(target, from);
    if (at < 0) break;
    count += 1;
    from = at + target.length;
  }
  const density = count === 0 ? 0 : round2((count * length * 100) / total);
  return { keyword: needle, count, length, density };
}

function hasMeaningfulHan(word: string): boolean {
  for (const ch of word) {
    if (!ZH_STOP_CHARS.has(ch)) return true;
  }
  return false;
}

/** 统计高频词：英文单词（长度 ≥ 2，去除停用词）+ 中文 2–4 字滑窗（去除虚词组合）。 */
export function analyzeKeywordDensity(text: string, options: DensityOptions = {}): DensityAnalysis {
  const totalChars = textCharCount(text);
  const limit = Math.min(100, Math.max(5, Math.round(Number.isFinite(options.limit) ? (options.limit as number) : 30)));
  const minCount = Math.max(1, Math.round(Number.isFinite(options.minCount) ? (options.minCount as number) : 2));
  const counts = new Map<string, { count: number; length: number }>();

  const add = (word: string, count: number): void => {
    const length = [...word].length;
    counts.set(word, { count, length });
  };

  // 英文单词
  const lower = text.toLowerCase();
  for (const match of lower.matchAll(ENGLISH_WORD_RE)) {
    const word = match[0];
    if (EN_STOP_WORDS.has(word)) continue;
    const entry = counts.get(word);
    if (entry) entry.count += 1;
    else add(word, 1);
  }

  // 中文 2–4 字滑窗
  for (const segment of text.match(CJK_SEGMENT_RE) ?? []) {
    const chars = [...segment];
    for (let n = 2; n <= 4; n += 1) {
      for (let i = 0; i + n <= chars.length; i += 1) {
        const word = chars.slice(i, i + n).join("");
        if (ZH_STOP_WORDS.has(word) || !hasMeaningfulHan(word)) continue;
        const entry = counts.get(word);
        if (entry) entry.count += 1;
        else add(word, 1);
      }
    }
  }

  const candidates = [...counts.entries()]
    .map(([word, info]) => ({ word, count: info.count, length: info.length }))
    .filter((row) => row.count >= minCount);

  // 若某个更长的词包含该短词且出现次数不少于它，则丢弃短词（例如「智能」被「人工智能」覆盖）。
  // 预先把长词的连续子串登记为「覆盖它的最高频次」，把两两 includes 比较降为线性。
  const cover = new Map<string, number>();
  for (const row of candidates) {
    if (row.length <= 2) continue;
    const chars = [...row.word];
    for (let len = 2; len < row.length; len += 1) {
      for (let i = 0; i + len <= chars.length; i += 1) {
        const sub = chars.slice(i, i + len).join("");
        const best = cover.get(sub) ?? 0;
        if (row.count > best) cover.set(sub, row.count);
      }
    }
  }
  const kept = candidates.filter((row) => row.length >= 4 || (cover.get(row.word) ?? 0) < row.count);

  const rows: DensityRow[] = kept
    .map((row) => ({
      ...row,
      density: totalChars === 0 ? 0 : round2((row.count * row.length * 100) / totalChars),
    }))
    .sort((a, b) => b.count - a.count || b.length - a.length || a.word.localeCompare(b.word))
    .slice(0, limit);

  return { totalChars, rows };
}
