export interface DedupeOptions {
  /** 忽略空行（默认 true） */
  ignoreEmpty?: boolean;
  /** 比较前去掉首尾空格（输出也使用去掉后的内容） */
  trim?: boolean;
  /** 忽略大小写 */
  ignoreCase?: boolean;
}

export interface DedupeResult {
  text: string;
  total: number;
  kept: number;
  removed: number;
}

export function dedupeLines(input: string, options: DedupeOptions = {}): DedupeResult {
  const { ignoreEmpty = true, trim = false, ignoreCase = false } = options;
  const lines = input.length === 0 ? [] : input.split(/\r?\n/);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of lines) {
    const line = trim ? raw.trim() : raw;
    if (ignoreEmpty && line.trim() === "") continue;
    const key = ignoreCase ? line.toLowerCase() : line;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(line);
  }
  return {
    text: out.join("\n"),
    total: lines.length,
    kept: out.length,
    removed: lines.length - out.length,
  };
}

export interface TextStats {
  /** 总字符数（按 Unicode 码点计） */
  chars: number;
  /** 不含空白字符的字符数 */
  charsNoSpace: number;
  /** 中文字符数 */
  chinese: number;
  /** 英文/数字词数 */
  words: number;
  lines: number;
  paragraphs: number;
}

const CHINESE_RE = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g;
const LATIN_WORD_RE = /[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g;

export function countText(input: string): TextStats {
  const chars = [...input].length;
  const charsNoSpace = [...input.replace(/\s/g, "")].length;
  const chinese = input.match(CHINESE_RE)?.length ?? 0;
  const words = input.match(LATIN_WORD_RE)?.length ?? 0;
  const lines = input.length === 0 ? 0 : input.split(/\r?\n/).length;
  const trimmed = input.trim();
  const paragraphs = trimmed === "" ? 0 : trimmed.split(/\n\s*\n+/).length;
  return { chars, charsNoSpace, chinese, words, lines, paragraphs };
}

export interface ReplaceOptions {
  find: string;
  replace: string;
  useRegex?: boolean;
  ignoreCase?: boolean;
}

export interface ReplaceResult {
  text: string;
  count: number;
  error: string;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function replaceText(input: string, options: ReplaceOptions): ReplaceResult {
  const { find, replace, useRegex = false, ignoreCase = false } = options;
  if (find === "") return { text: input, count: 0, error: "" };

  if (useRegex) {
    let re: RegExp;
    try {
      re = new RegExp(find, ignoreCase ? "gi" : "g");
    } catch (error) {
      return { text: input, count: 0, error: errorMessage(error) };
    }
    const count = input.match(re)?.length ?? 0;
    if (count === 0) return { text: input, count: 0, error: "" };
    return { text: input.replace(re, replace), count, error: "" };
  }

  if (!ignoreCase) {
    const parts = input.split(find);
    return { text: parts.join(replace), count: parts.length - 1, error: "" };
  }

  const escaped = find.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(escaped, "gi");
  const count = input.match(re)?.length ?? 0;
  return { text: count === 0 ? input : input.replace(re, () => replace), count, error: "" };
}

export { convertZh, type ZhDirection } from "./zh";
export { toFullWidth, toHalfWidth } from "./width";
export { toRmbUpper } from "./rmb";
export { toPinyin, type PinyinTone } from "./pinyin";
export { changeTextCase, convertCase, type TextCaseMode, type CaseStyle } from "./case";
export { transformLines, lineStats, type LineAction, type LineStats } from "./lines";
export { extractFromText, type ExtractedLinks } from "./extract";
export { wrapText } from "./wrap";
export { punctToEnglish, punctToChinese } from "./punct";
export { renderMarkdown } from "./markdown";
export {
  fromRoman,
  inspectChars,
  loremText,
  normalizeEmail,
  obfuscateText,
  stripHtml,
  toNato,
  toRoman,
  toSlug,
  type CharCodeRow,
  type NormalizedEmail,
} from "./misc";
export { caesarShift, toNumeronym, wordFreq, type WordFreqRow, type WordFreqStats } from "./misc";
export { EMOJI_ITEMS, filterEmoji, type EmojiItem } from "./emoji";
export { decodeMorse, encodeMorse } from "./morse";
export { renderBanner } from "./ascii";
export { generateArticle, type ArticleLocale } from "./article";
export { decodeHtml, decodeUnicode, decodeUrl, encodeHtml, encodeUnicode, encodeUrl } from "./escape";
export { CHENGYU_COUNT, CHENGYU_ITEMS, CHENGYU_UPDATED_AT, searchChengyu, type ChengyuItem } from "./chengyu";
export { inspectHanzi, type HanziCharInfo } from "./hanzi";
export { appendKinHop, KIN_HOPS, kinTitles, popKinHop, type KinHop } from "./kin";

export {
  ARTICLE_FORMAT_DEFAULTS,
  addCjkSpacing,
  formatArticle,
  toCjkPunctuation,
  type ArticleFormatOptions,
} from "./autoformat";
export {
  TEXT_EFFECTS,
  applyTextEffect,
  flipText,
  toVertical,
  upsideDown,
  type TextEffect,
} from "./effects";
export { htmlToMarkdown, markdownToHtml } from "./html-markdown";
export {
  batchCombinationCount,
  extractTemplateVariables,
  generateBatch,
  parseBatchVariables,
  type BatchOptions,
  type BatchParseResult,
  type BatchVariable,
} from "./batch-text";
export {
  DEFAULT_SENSITIVE_WORDS,
  SENSITIVE_CATEGORIES,
  buildWordList,
  findSensitiveHits,
  markSensitiveSegments,
  summarizeSensitiveHits,
  type SensitiveCategory,
  type SensitiveHit,
  type SensitiveSegment,
  type SensitiveSummary,
  type SensitiveWord,
} from "./sensitive";
export { annotatePinyin, toRubyHtml, type RubyChar } from "./pinyin-ruby";
export {
  buildHtmlTable,
  escapeHtmlText,
  parseDelimited,
  type HtmlTableOptions,
} from "./html-table";
export { integerToWords, usdToWords, type UsdWordsResult } from "./usd-words";
export {
  countSentences,
  segmentChinese,
  type SegmentOptions,
  type SegmentResult,
  type SegmentStats,
  type SegmentToken,
  type SegmentTopWord,
} from "./segment";

export { JS_ESCAPE_MAX_INPUT, jsEscape, jsUnescape } from "./js-escape";

export {
  TXT_MERGE_DEFAULT_BATCH,
  TXT_MERGE_DEFAULT_SEPARATOR,
  TXT_MERGE_MAX_BATCH,
  TXT_MERGE_MAX_SEPARATOR,
  isInSkippedMergeDir,
  mergeTitleFromFileName,
  mergeTxtArticles,
  planTxtMerge,
  renderTxtGroup,
  sanitizeMergePrefix,
  todayMonthDay,
  TXT_MERGE_MAX_FILES,
  TXT_MERGE_MAX_FILE_BYTES,
  TXT_MERGE_MAX_TOTAL_BYTES,
  TXT_MERGE_SKIP_DIRS,
  type TxtMergeError,
  type TxtMergeGroup,
  type TxtMergeOptions,
  type TxtMergePlan,
  type TxtMergePlanGroup,
  type TxtMergeResult,
  type TxtMergeSource,
} from "./txt-group-merge";
