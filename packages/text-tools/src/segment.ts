/**
 * 中文分词与词频统计（纯本地）：基于 Intl.Segmenter 的词典分词（现代浏览器与 Node 内置，
 * 不联网、不上传），输出词元、词/字符/句子计数与高频词表；环境不支持时退化为单字切分。
 */

export interface SegmentToken {
  /** 相对于原文的 UTF-16 起始下标 */
  index: number;
  text: string;
  /** 是否为词语（标点、空白为 false） */
  isWordLike: boolean;
}

export interface SegmentTopWord {
  word: string;
  count: number;
  /** 占全部词语的比例 0–1 */
  ratio: number;
}

export interface SegmentStats {
  /** 字符数（按 Unicode 码点） */
  chars: number;
  /** 去掉空白后的字符数 */
  charsNoSpace: number;
  /** 词元总数（含标点空白） */
  tokens: number;
  /** 词语数（isWordLike 为 true） */
  words: number;
  /** 不同词语数（忽略大小写） */
  uniqueWords: number;
  /** 句子数（按中英文句末标点与换行切分） */
  sentences: number;
}

export interface SegmentOptions {
  /** 去掉标点与空白：words / segmentedText 只保留词语 */
  removePunctuation?: boolean;
  /** 高频词表长度（默认 12，1–50） */
  topN?: number;
}

export interface SegmentResult {
  tokens: SegmentToken[];
  /** 全部词元（removePunctuation 时仅词语） */
  words: string[];
  /** 由词语拼接成的文本：removePunctuation 时以单个空格连接，否则还原原文 */
  segmentedText: string;
  stats: SegmentStats;
  top: SegmentTopWord[];
}

interface RawSegment {
  segment: string;
  index: number;
  isWordLike?: boolean;
}

type WordSegmenter = { segment(input: string): Iterable<RawSegment> };
type SegmenterCtor = new (locales?: string, options?: { granularity: "word" }) => WordSegmenter;

let cachedSegmenter: WordSegmenter | null | undefined;

function getSegmenter(): WordSegmenter | null {
  if (cachedSegmenter !== undefined) return cachedSegmenter;
  const ctor = (Intl as unknown as { Segmenter?: SegmenterCtor }).Segmenter;
  if (!ctor) {
    cachedSegmenter = null;
    return null;
  }
  try {
    cachedSegmenter = new ctor("zh-CN", { granularity: "word" });
  } catch {
    cachedSegmenter = null;
  }
  return cachedSegmenter;
}

/** 无 Intl.Segmenter 时的退化切分：连续拉丁/数字成词，CJK 单字成词，其余逐字符 */
function fallbackSegments(text: string): RawSegment[] {
  const out: RawSegment[] = [];
  const re = /[A-Za-z0-9_]+|[\u3400-\u9fff]|\s+|[^\sA-Za-z0-9_\u3400-\u9fff]/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    const piece = match[0];
    const isWordLike = !/^\s+$/.test(piece) && !/^[^\sA-Za-z0-9_\u3400-\u9fff]$/.test(piece);
    out.push({ segment: piece, index: match.index, isWordLike });
  }
  return out;
}

function segmentRaw(text: string): RawSegment[] {
  const segmenter = getSegmenter();
  if (!segmenter) return fallbackSegments(text);
  const out: RawSegment[] = [];
  for (const item of segmenter.segment(text)) {
    out.push({ segment: item.segment, index: item.index, isWordLike: item.isWordLike ?? true });
  }
  return out;
}

/** 按句末标点与换行切分统计句子数 */
export function countSentences(text: string): number {
  return text
    .split(/[。！？!?；;\n\r]+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0).length;
}

/** 中文分词与统计入口 */
export function segmentChinese(text: string, options: SegmentOptions = {}): SegmentResult {
  const removePunctuation = options.removePunctuation ?? false;
  const topN = Math.min(50, Math.max(1, Math.round(Number.isFinite(options.topN) ? (options.topN as number) : 12)));

  const raw = text ? segmentRaw(text) : [];
  const tokens: SegmentToken[] = raw.map((item) => ({
    index: item.index,
    text: item.segment,
    isWordLike: Boolean(item.isWordLike),
  }));
  const wordTokens = tokens.filter((token) => token.isWordLike && token.text.trim().length > 0);
  const words = wordTokens.map((token) => token.text);
  const segmentedText = removePunctuation ? words.join(" ") : text;

  const counts = new Map<string, { word: string; count: number; firstIndex: number }>();
  wordTokens.forEach((token, order) => {
    const key = token.text.toLowerCase();
    const existing = counts.get(key);
    if (existing) existing.count += 1;
    else counts.set(key, { word: token.text, count: 1, firstIndex: order });
  });
  const totalWords = wordTokens.length;
  const top: SegmentTopWord[] = Array.from(counts.values())
    .sort((a, b) => b.count - a.count || a.firstIndex - b.firstIndex)
    .slice(0, topN)
    .map((entry) => ({
      word: entry.word,
      count: entry.count,
      ratio: totalWords > 0 ? entry.count / totalWords : 0,
    }));

  let charsNoSpace = 0;
  for (const ch of text) {
    if (!/\s/.test(ch)) charsNoSpace += 1;
  }

  return {
    tokens,
    words,
    segmentedText,
    stats: {
      chars: Array.from(text).length,
      charsNoSpace,
      tokens: tokens.length,
      words: totalWords,
      uniqueWords: counts.size,
      sentences: countSentences(text),
    },
    top,
  };
}
