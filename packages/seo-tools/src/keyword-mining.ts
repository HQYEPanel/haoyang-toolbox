/**
 * 关键词挖掘（纯计算部分）：在线部分按「种子词 → 联想接口 → 过滤去重 → 新词继续当种子」的广度优先方式扩展，
 * 离线部分用「种子词 × 模板」组合生成长尾词；请求本身由界面层提供（桌面端原生 HTTP，网页端脚本回调）。
 */

import { decodeHtmlEntities } from "./url-collect";

export type KeywordSourceId =
  | "baidu-pc"
  | "baidu-mobile"
  | "sogou-pc"
  | "so360-pc"
  | "so360-mobile"
  | "toutiao"
  | "bing"
  | "google";

/** 结果行的来源：在线联想来源、种子词本身，或本地模板 */
export type KeywordRowOrigin = KeywordSourceId | "seed" | "template";

export interface KeywordSourceInfo {
  id: KeywordSourceId;
  /** 网页端能否通过 <script> 回调读取（其余来源受浏览器跨域限制，仅桌面端可用） */
  jsonp: boolean;
}

export const KEYWORD_SOURCES: readonly KeywordSourceInfo[] = [
  { id: "baidu-pc", jsonp: true },
  { id: "baidu-mobile", jsonp: true },
  { id: "sogou-pc", jsonp: true },
  { id: "so360-pc", jsonp: true },
  { id: "so360-mobile", jsonp: false },
  { id: "toutiao", jsonp: false },
  { id: "bing", jsonp: false },
  { id: "google", jsonp: false },
];

export const KEYWORD_SOURCE_IDS: readonly KeywordSourceId[] = KEYWORD_SOURCES.map((source) => source.id);

export const KEYWORD_MINING_DEFAULT_LIMIT = 5000;
export const KEYWORD_MINING_MAX_LIMIT = 100000;
export const KEYWORD_MINING_DEFAULT_PER_FILE = 5000;
export const KEYWORD_MINING_MAX_PER_FILE = 100000;
export const KEYWORD_MINING_DEFAULT_MAX_LENGTH = 20;
export const KEYWORD_MINING_MAX_LENGTH = 40;
export const KEYWORD_MINING_DEFAULT_DEPTH = 3;
export const KEYWORD_MINING_MAX_DEPTH = 5;
export const KEYWORD_MINING_DEFAULT_CONCURRENCY = 2;
export const KEYWORD_MINING_MAX_CONCURRENCY = 4;
export const KEYWORD_MINING_DEFAULT_INTERVAL_MS = 200;
export const KEYWORD_MINING_MAX_INTERVAL_MS = 2000;
/** 同一来源连续失败达到该次数后自动暂停该来源 */
export const KEYWORD_MINING_MAX_SOURCE_FAILURES = 3;

/** 模板里的种子占位符（同时兼容 {kw}） */
export const KEYWORD_TEMPLATE_TOKEN = "{词}";
export const KEYWORD_TEMPLATE_PLACEHOLDER_RE = /\{(?:词|kw)\}/gi;

const USER_AGENT_DESKTOP =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
const USER_AGENT_MOBILE =
  "Mozilla/5.0 (Linux; Android 5.0; SM-G900P Build/LRX21T) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/74.0.3729.169 Mobile Safari/537.36";

export function isKeywordSourceId(value: string): value is KeywordSourceId {
  return (KEYWORD_SOURCE_IDS as readonly string[]).includes(value);
}

export function isKeywordSourceAvailable(source: KeywordSourceId, desktop: boolean): boolean {
  if (desktop) return true;
  return KEYWORD_SOURCES.find((item) => item.id === source)?.jsonp === true;
}

// ---------------------------------------------------------------------------
// 文本归一化与过滤
// ---------------------------------------------------------------------------

/** 关键词归一化：合并连续空白并去掉首尾空白（保留原有大小写） */
export function normalizeKeyword(raw: string): string {
  return raw.replace(/\s+/g, " ").trim();
}

/** 去重键：归一化后转小写 */
export function keywordKey(raw: string): string {
  return normalizeKeyword(raw).toLowerCase();
}

/** 解析「屏蔽词 / 包含词」输入：支持逗号、分号、顿号、竖线与换行分隔，去空并去重 */
export function parseWordList(input: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const part of input.split(/[\n\r|,，;；、]+/)) {
    const word = normalizeKeyword(part);
    if (word === "") continue;
    const key = word.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(word);
  }
  return out;
}

/** 解析种子词输入：每行一个（也兼容逗号 / 分号 / 竖线分隔），去空并去重 */
export function splitKeywordSeeds(input: string): string[] {
  return parseWordList(input);
}

export interface KeywordFilterOptions {
  /** 屏蔽词：关键词包含任一即剔除（忽略大小写） */
  blockWords?: string[];
  /** 包含词：非空时关键词必须包含至少一个（忽略大小写） */
  requireWords?: string[];
  /** 关键词最大长度（按字符计），默认 20 */
  maxLength?: number;
}

function normalizedFilter(options: KeywordFilterOptions): Required<KeywordFilterOptions> {
  return {
    blockWords: (options.blockWords ?? []).map((word) => word.toLowerCase()).filter((word) => word !== ""),
    requireWords: (options.requireWords ?? []).map((word) => word.toLowerCase()).filter((word) => word !== ""),
    maxLength: options.maxLength ?? KEYWORD_MINING_DEFAULT_MAX_LENGTH,
  };
}

/** 判断候选词是否通过过滤：非空、长度不超过上限、不含屏蔽词、包含词至少命中一个 */
export function acceptKeyword(candidate: string, options: KeywordFilterOptions = {}): boolean {
  const word = normalizeKeyword(candidate);
  if (word === "") return false;
  const filter = normalizedFilter(options);
  if (word.length > filter.maxLength) return false;
  const lower = word.toLowerCase();
  if (filter.blockWords.some((block) => lower.includes(block))) return false;
  if (filter.requireWords.length > 0 && !filter.requireWords.some((require) => lower.includes(require))) return false;
  return true;
}

// ---------------------------------------------------------------------------
// 联想接口地址、请求头与响应解析
// ---------------------------------------------------------------------------

export interface KeywordUrlOptions {
  /** 回调函数名（仅百度PC、360PC 使用） */
  callback?: string;
  /** 时间戳参数（仅 360移动 使用），默认 Date.now() */
  now?: number;
}

/** 拼接某个来源的联想请求地址（关键词会做 URL 编码） */
export function buildKeywordSourceUrl(source: KeywordSourceId, keyword: string, options: KeywordUrlOptions = {}): string {
  const q = encodeURIComponent(normalizeKeyword(keyword));
  const callback = encodeURIComponent(options.callback ?? "cb");
  const now = options.now ?? Date.now();
  switch (source) {
    case "baidu-pc":
      return `https://sp0.baidu.com/5a1Fazu8AA54nxGko9WTAnF6hhy/su?wd=${q}&cb=${callback}`;
    case "baidu-mobile":
      return `https://m.baidu.com/su?pre=1&p=3&ie=utf-8&json=1&wd=${q}`;
    case "sogou-pc":
      return `https://sor.html5.qq.com/api/getsug?key=${q}&type=pc`;
    case "so360-pc":
      return `https://sug.so.360.cn/suggest?callback=${callback}&encodein=utf-8&encodeout=utf-8&fields=word&word=${q}`;
    case "so360-mobile":
      return `https://m.so.com/suggest/searchbox?src=msearch&encodein=utf-8&encodeout=utf-8&format=json&count=10&word=${q}&t=${now}`;
    case "toutiao":
      return `https://so.toutiao.com/2/article/search_sug/?keyword=${q}`;
    case "bing":
      return `https://cn.bing.com/AS/Suggestions?mkt=zh-cn&qry=${q}`;
    case "google":
      return `https://suggestqueries.google.com/complete/search?output=toolbar&hl=zh&q=${q}`;
  }
}

/** 桌面端原生请求时附带的请求头（部分来源对 UA / Referer 有要求） */
export function keywordSourceHeaders(source: KeywordSourceId): Record<string, string> {
  const mobile = source === "baidu-mobile" || source === "so360-mobile" || source === "toutiao";
  const headers: Record<string, string> = {
    "User-Agent": mobile ? USER_AGENT_MOBILE : USER_AGENT_DESKTOP,
    Accept: "*/*",
    "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.6",
  };
  if (source === "so360-pc" || source === "so360-mobile") headers.Referer = "https://www.so.com/";
  if (source === "bing") headers.Referer = "https://cn.bing.com/";
  return headers;
}

/** 从 Content-Type 中解析字符集：gb2312 / gbk 统一按 gb18030 解码，缺省按 utf-8 */
export function charsetFromContentType(contentType: string): string {
  const charset = /charset\s*=\s*["']?([^;"'\s]+)/i.exec(contentType)?.[1]?.toLowerCase() ?? "";
  if (charset === "") return "utf-8";
  if (charset === "gb2312" || charset === "gbk" || charset === "gb_2312") return "gb18030";
  return charset;
}

/** 按响应头字符集解码联想接口返回的字节 */
export function decodeSuggestBytes(bytes: Uint8Array, contentType: string): string {
  const charset = charsetFromContentType(contentType);
  try {
    return new TextDecoder(charset).decode(bytes);
  } catch {
    return new TextDecoder("utf-8").decode(bytes);
  }
}

const QUOTED_STRING_RE = /"((?:[^"\\]|\\.)*)"/g;
/** 没有外部中止信号时传给 fetcher 的占位信号（永不触发） */
const NEVER_ABORT_SIGNAL = new AbortController().signal;

function decodeQuotedBody(body: string): string {
  try {
    return JSON.parse(`"${body}"`) as string;
  } catch {
    return body;
  }
}

/** 从 start 位置截取配对的括号片段（跳过字符串内的括号与转义字符） */
function sliceBalanced(text: string, start: number, open: "{" | "[", close: "}" | "]"): string | null {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i]!;
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === open) {
      depth += 1;
    } else if (ch === close) {
      depth -= 1;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

function extractBalanced(text: string, open: "{" | "[", close: "}" | "]"): string | null {
  const start = text.indexOf(open);
  if (start < 0) return null;
  return sliceBalanced(text, start, open, close);
}

/** 宽松解析：先按标准 JSON 解析，失败时给未加引号的键补引号后再试（兼容 {q:"x",s:[...]} 这类字面量） */
function looseJsonParse<T>(snippet: string): T | null {
  try {
    return JSON.parse(snippet) as T;
  } catch {
    // 继续尝试修复
  }
  const fixed = snippet.replace(/([{,]\s*)([A-Za-z_$][\w$]*)\s*:/g, '$1"$2":');
  try {
    return JSON.parse(fixed) as T;
  } catch {
    return null;
  }
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function quotedStringsIn(snippet: string): string[] {
  const out: string[] = [];
  for (const match of snippet.matchAll(QUOTED_STRING_RE)) out.push(decodeQuotedBody(match[1]!));
  return out;
}

/** 去空白、去空串、忽略大小写去重 */
function cleanWords(words: Iterable<string>): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of words) {
    const word = normalizeKeyword(raw);
    if (word === "") continue;
    const key = word.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(word);
  }
  return out;
}

/** 百度 PC / 百度移动：{q:"...",s:["..."]}（JSONP 或 window.baidu.sug(...) 包裹） */
export function parseBaiduSuggest(text: string): string[] {
  const snippet = extractBalanced(text, "{", "}");
  if (snippet) {
    const data = looseJsonParse<{ s?: unknown }>(snippet);
    if (data && Array.isArray(data.s)) return cleanWords(asStringArray(data.s));
  }
  const match = /\bs\s*:\s*(\[[\s\S]*?\])/.exec(text);
  if (!match) return [];
  const arr = looseJsonParse<unknown>(match[1]!);
  return cleanWords(Array.isArray(arr) ? asStringArray(arr) : quotedStringsIn(match[1]!));
}

/** 搜狗 PC：["查询词",["建议词"...],...]（window.sogou.sug(...) 包裹） */
export function parseSogouSuggest(text: string): string[] {
  const snippet = extractBalanced(text, "[", "]");
  if (!snippet) return [];
  const arr = looseJsonParse<unknown[]>(snippet);
  if (Array.isArray(arr)) return cleanWords(asStringArray(arr[1]));
  // 数组无法解析时，退而收集第一层引号字符串（首个是查询词）
  const strings = quotedStringsIn(snippet);
  return strings.length > 1 ? cleanWords(strings.slice(1)) : [];
}

/** 360 PC / 360 移动：{result:[{word:"..."}]}（JSONP 或 JSON） */
export function parseSo360Suggest(text: string): string[] {
  const snippet = extractBalanced(text, "{", "}");
  if (snippet) {
    const data = looseJsonParse<{ result?: unknown }>(snippet);
    if (data && Array.isArray(data.result)) {
      if (data.result.length === 0) return [];
      const words = data.result
        .map((item) => (item && typeof item === "object" ? (item as { word?: unknown }).word : null))
        .filter((word): word is string => typeof word === "string");
      if (words.length > 0) return cleanWords(words);
    }
  }
  const fallback = [...text.matchAll(/"word"\s*:\s*"((?:[^"\\]|\\.)*)"/g)].map((match) => decodeQuotedBody(match[1]!));
  return cleanWords(fallback);
}

/** 头条：{data:[{keyword:"..."}]} */
export function parseToutiaoSuggest(text: string): string[] {
  const snippet = extractBalanced(text, "{", "}");
  if (snippet) {
    const data = looseJsonParse<{ data?: unknown }>(snippet);
    if (data && Array.isArray(data.data)) {
      const words = data.data
        .map((item) => (item && typeof item === "object" ? (item as { keyword?: unknown }).keyword : null))
        .filter((word): word is string => typeof word === "string");
      if (words.length > 0) return cleanWords(words);
      if (data.data.length === 0) return [];
    }
  }
  const fallback = [...text.matchAll(/"keyword"\s*:\s*"((?:[^"\\]|\\.)*)"/g)].map((match) => decodeQuotedBody(match[1]!));
  return cleanWords(fallback);
}

/** 必应：HTML 列表项里的 query="..." 属性（或 sa_tm_text 文本） */
export function parseBingSuggest(text: string): string[] {
  const words: string[] = [];
  for (const match of text.matchAll(/<li\b[^>]*\bquery="([^"]*)"/gi)) words.push(decodeHtmlEntities(match[1]!));
  if (words.length === 0) {
    for (const match of text.matchAll(/class="[^"]*\bsa_tm_text\b[^"]*"[^>]*>([\s\S]*?)<\/span>/gi)) {
      words.push(decodeHtmlEntities(match[1]!.replace(/<[^>]*>/g, "")));
    }
  }
  return cleanWords(words);
}

/** 谷歌：toolbar XML <suggestion data="..."/> */
export function parseGoogleSuggest(text: string): string[] {
  const words = [...text.matchAll(/<suggestion\b[^>]*\bdata="([^"]*)"/gi)].map((match) => decodeHtmlEntities(match[1]!));
  return cleanWords(words);
}

/** 按来源解析联想接口返回的文本；无法识别时返回空数组（不抛异常） */
export function parseKeywordSuggestions(source: KeywordSourceId, text: string): string[] {
  if (text === "") return [];
  switch (source) {
    case "baidu-pc":
    case "baidu-mobile":
      return parseBaiduSuggest(text);
    case "sogou-pc":
      return parseSogouSuggest(text);
    case "so360-pc":
    case "so360-mobile":
      return parseSo360Suggest(text);
    case "toutiao":
      return parseToutiaoSuggest(text);
    case "bing":
      return parseBingSuggest(text);
    case "google":
      return parseGoogleSuggest(text);
  }
}

// ---------------------------------------------------------------------------
// 在线挖掘：广度优先调度
// ---------------------------------------------------------------------------

export interface MiningRow {
  keyword: string;
  origin: KeywordRowOrigin;
  /** 种子为 0，联想得到的词为 1..depth，本地模板生成为 1 */
  depth: number;
}

export interface KeywordMiningOptions {
  seeds: string[];
  sources: KeywordSourceId[];
  filter?: KeywordFilterOptions;
  limit?: number;
  /** 扩展深度：种子算第 0 层，最多向下扩展多少层，1–5 */
  depth?: number;
  concurrency?: number;
  /** 同一并发通道两次请求之间的最小间隔（毫秒） */
  intervalMs?: number;
  /** 各来源连续失败几次后暂停该来源 */
  maxSourceFailures?: number;
}

export interface KeywordMiningStats {
  requests: number;
  failed: number;
  /** 接口返回的建议词总数 */
  candidates: number;
  /** 通过过滤并去重后采纳的数量（含种子） */
  accepted: number;
  /** 被过滤、重复或超出上限而跳过的建议词数量 */
  skipped: number;
  stopped: boolean;
  suspendedSources: KeywordSourceId[];
  found: number;
}

/** 界面层提供的联想请求函数：返回该关键词的建议词列表；被中止时应以 AbortError 拒绝 */
export type SuggestFetcher = (source: KeywordSourceId, keyword: string, signal: AbortSignal) => Promise<string[]>;

export interface RunMiningHooks {
  onRow?: (row: MiningRow) => void;
  onProgress?: (stats: KeywordMiningStats) => void;
  signal?: AbortSignal;
}

export interface RunMiningResult {
  rows: MiningRow[];
  stats: KeywordMiningStats;
}

function emptyStats(): KeywordMiningStats {
  return { requests: 0, failed: 0, candidates: 0, accepted: 0, skipped: 0, stopped: false, suspendedSources: [], found: 0 };
}

function waitDelay(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve();
      return;
    }
    const done = (): void => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal?.addEventListener("abort", done, { once: true });
  });
}

/**
 * 在线联想挖掘：按层（广度优先）扩展。
 * 种子词先进入结果，然后每一层的每个关键词 × 每个可用来源各发一次请求，返回的建议词经过
 * 长度 / 屏蔽词 / 包含词过滤与全局去重后加入结果，并（未到深度上限时）成为下一层的查询词。
 * 达到数量上限、所有来源都被暂停或 signal 中止时停止，已获得的结果会保留。
 */
export async function runKeywordMining(
  options: KeywordMiningOptions,
  fetcher: SuggestFetcher,
  hooks: RunMiningHooks = {}
): Promise<RunMiningResult> {
  const limit = Math.max(1, Math.floor(options.limit ?? KEYWORD_MINING_DEFAULT_LIMIT));
  const maxDepth = Math.min(Math.max(1, Math.floor(options.depth ?? KEYWORD_MINING_DEFAULT_DEPTH)), KEYWORD_MINING_MAX_DEPTH);
  const concurrency = Math.min(Math.max(1, Math.floor(options.concurrency ?? KEYWORD_MINING_DEFAULT_CONCURRENCY)), KEYWORD_MINING_MAX_CONCURRENCY);
  const intervalMs = Math.max(0, Math.floor(options.intervalMs ?? KEYWORD_MINING_DEFAULT_INTERVAL_MS));
  const maxFailures = Math.max(1, Math.floor(options.maxSourceFailures ?? KEYWORD_MINING_MAX_SOURCE_FAILURES));
  const filter = normalizedFilter(options.filter ?? {});
  const sources = options.sources.filter(isKeywordSourceId);
  const aborted = (): boolean => hooks.signal?.aborted === true;

  const stats = emptyStats();
  const rows: MiningRow[] = [];
  const seen = new Set<string>();
  const snapshot = (): void => {
    hooks.onProgress?.({ ...stats, suspendedSources: [...stats.suspendedSources] });
  };
  const addRow = (keyword: string, origin: KeywordRowOrigin, depth: number): boolean => {
    const key = keywordKey(keyword);
    if (key === "" || seen.has(key)) return false;
    seen.add(key);
    const row: MiningRow = { keyword, origin, depth };
    rows.push(row);
    stats.accepted += 1;
    stats.found = rows.length;
    hooks.onRow?.(row);
    return true;
  };

  for (const raw of options.seeds) {
    if (rows.length >= limit) break;
    const seed = normalizeKeyword(raw);
    if (seed === "") continue;
    addRow(seed, "seed", 0);
  }
  snapshot();
  if (rows.length >= limit || sources.length === 0) {
    stats.stopped = aborted();
    snapshot();
    return { rows, stats };
  }

  let currentLevel: Array<{ keyword: string; depth: number }> = rows.map((row) => ({ keyword: row.keyword, depth: row.depth }));
  const suspended = new Set<KeywordSourceId>();
  const consecutiveFailures: Partial<Record<KeywordSourceId, number>> = {};

  for (let level = 0; level < maxDepth && currentLevel.length > 0 && rows.length < limit && !aborted(); level += 1) {
    const tasks: Array<{ keyword: string; source: KeywordSourceId; depth: number }> = [];
    for (const item of currentLevel) {
      for (const source of sources) {
        if (!suspended.has(source)) tasks.push({ keyword: item.keyword, source, depth: item.depth });
      }
    }
    if (tasks.length === 0) break;

    let nextTask = 0;
    const nextLevel: Array<{ keyword: string; depth: number }> = [];

    const makeWorker = (): (() => Promise<void>) => {
      let lastStart = 0;
      return async (): Promise<void> => {
        for (;;) {
          if (aborted() || rows.length >= limit) return;
          const task = tasks[nextTask];
          if (!task) return;
          nextTask += 1;
          if (suspended.has(task.source)) continue;
          if (intervalMs > 0 && lastStart > 0) {
            const rest = intervalMs - (Date.now() - lastStart);
            if (rest > 0) await waitDelay(rest, hooks.signal);
            if (aborted()) return;
            if (suspended.has(task.source) || rows.length >= limit) continue;
          }
          lastStart = Date.now();
          stats.requests += 1;
          try {
            const suggestions = await fetcher(task.source, task.keyword, hooks.signal ?? NEVER_ABORT_SIGNAL);
            if (aborted()) return;
            consecutiveFailures[task.source] = 0;
            stats.candidates += suggestions.length;
            const newDepth = task.depth + 1;
            for (const raw of suggestions) {
              if (aborted() || rows.length >= limit) break;
              const candidate = normalizeKeyword(raw);
              if (candidate === "") continue;
              if (seen.has(keywordKey(candidate)) || !acceptKeyword(candidate, filter)) {
                stats.skipped += 1;
                continue;
              }
              addRow(candidate, task.source, newDepth);
              if (newDepth < maxDepth) nextLevel.push({ keyword: candidate, depth: newDepth });
            }
          } catch {
            if (aborted()) return;
            stats.failed += 1;
            const failures = (consecutiveFailures[task.source] ?? 0) + 1;
            consecutiveFailures[task.source] = failures;
            if (failures >= maxFailures && !suspended.has(task.source)) {
              suspended.add(task.source);
              stats.suspendedSources.push(task.source);
            }
          }
          snapshot();
        }
      };
    };

    const workerCount = Math.min(concurrency, tasks.length);
    await Promise.all(Array.from({ length: workerCount }, () => makeWorker()()));
    currentLevel = nextLevel;
  }

  stats.found = rows.length;
  stats.stopped = aborted();
  snapshot();
  return { rows, stats };
}

// ---------------------------------------------------------------------------
// 离线：模板扩展
// ---------------------------------------------------------------------------

/** 解析模板输入：每行一条，去掉空行；保持顺序并忽略完全重复的行 */
export function parseKeywordTemplates(input: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const line of input.split(/\r?\n/)) {
    const template = line.trim();
    if (template === "" || seen.has(template)) continue;
    seen.add(template);
    out.push(template);
  }
  return out;
}

/** 模板是否包含种子占位符（{词} 或 {kw}，忽略大小写） */
export function templateHasPlaceholder(template: string): boolean {
  KEYWORD_TEMPLATE_PLACEHOLDER_RE.lastIndex = 0;
  return KEYWORD_TEMPLATE_PLACEHOLDER_RE.test(template);
}

/** 用种子词替换模板里的全部占位符 */
export function applyKeywordTemplate(template: string, seed: string): string {
  KEYWORD_TEMPLATE_PLACEHOLDER_RE.lastIndex = 0;
  return normalizeKeyword(template.replace(KEYWORD_TEMPLATE_PLACEHOLDER_RE, () => seed));
}

export interface LocalExpandResult {
  rows: MiningRow[];
  /** 没有占位符而被忽略的模板行数 */
  skippedTemplates: number;
  /** 因达到数量上限而截断 */
  truncated: boolean;
}

/**
 * 本地模板扩展：先放入种子词，再按「每个种子 × 每条模板」生成候选词，
 * 与种子词一样经过屏蔽词 / 包含词 / 最大长度过滤与全局去重，达到上限即停止。
 */
export function expandKeywordsWithTemplates(
  seeds: string[],
  templates: string[],
  options: KeywordFilterOptions & { limit?: number } = {}
): LocalExpandResult {
  const limit = Math.max(1, Math.floor(options.limit ?? KEYWORD_MINING_DEFAULT_LIMIT));
  const rows: MiningRow[] = [];
  const seen = new Set<string>();
  const add = (keyword: string, origin: KeywordRowOrigin, depth: number): boolean => {
    const key = keywordKey(keyword);
    if (key === "" || seen.has(key)) return false;
    seen.add(key);
    rows.push({ keyword, origin, depth });
    return true;
  };

  const cleanSeeds: string[] = [];
  for (const raw of seeds) {
    const seed = normalizeKeyword(raw);
    if (seed === "" || cleanSeeds.some((item) => item.toLowerCase() === seed.toLowerCase())) continue;
    cleanSeeds.push(seed);
  }
  for (const seed of cleanSeeds) {
    if (rows.length >= limit) break;
    add(seed, "seed", 0);
  }

  const usableTemplates = templates.filter((template) => templateHasPlaceholder(template));
  const skippedTemplates = templates.length - usableTemplates.length;
  let truncated = false;

  outer: for (const seed of cleanSeeds) {
    for (const template of usableTemplates) {
      if (rows.length >= limit) {
        truncated = true;
        break outer;
      }
      const candidate = applyKeywordTemplate(template, seed);
      if (!acceptKeyword(candidate, options)) continue;
      add(candidate, "template", 1);
    }
  }

  return { rows, skippedTemplates, truncated };
}

// ---------------------------------------------------------------------------
// 参数校验
// ---------------------------------------------------------------------------

export type KeywordMiningField = "seeds" | "sources" | "limit" | "maxLength" | "depth" | "concurrency" | "intervalMs";
export type LocalExpandField = "seeds" | "templates" | "limit" | "maxLength";

export interface KeywordMiningSetup {
  seeds: string[];
  sources: string[];
  limit: number;
  maxLength: number;
  depth: number;
  concurrency: number;
  intervalMs: number;
}

/** 校验在线挖掘参数，返回第一个不合法的字段；全部合法返回 null */
export function validateKeywordMiningSetup(input: KeywordMiningSetup): KeywordMiningField | null {
  if (input.seeds.length === 0) return "seeds";
  if (input.sources.length === 0) return "sources";
  if (!Number.isInteger(input.limit) || input.limit < 1 || input.limit > KEYWORD_MINING_MAX_LIMIT) return "limit";
  if (!Number.isInteger(input.maxLength) || input.maxLength < 1 || input.maxLength > KEYWORD_MINING_MAX_LENGTH) return "maxLength";
  if (!Number.isInteger(input.depth) || input.depth < 1 || input.depth > KEYWORD_MINING_MAX_DEPTH) return "depth";
  if (!Number.isInteger(input.concurrency) || input.concurrency < 1 || input.concurrency > KEYWORD_MINING_MAX_CONCURRENCY) return "concurrency";
  if (!Number.isInteger(input.intervalMs) || input.intervalMs < 0 || input.intervalMs > KEYWORD_MINING_MAX_INTERVAL_MS) return "intervalMs";
  return null;
}

export interface LocalExpandSetup {
  seeds: string[];
  templates: string[];
  limit: number;
  maxLength: number;
}

/** 校验本地模板扩展参数，返回第一个不合法的字段；全部合法返回 null */
export function validateLocalExpandSetup(input: LocalExpandSetup): LocalExpandField | null {
  if (input.seeds.length === 0) return "seeds";
  if (!input.templates.some((template) => templateHasPlaceholder(template))) return "templates";
  if (!Number.isInteger(input.limit) || input.limit < 1 || input.limit > KEYWORD_MINING_MAX_LIMIT) return "limit";
  if (!Number.isInteger(input.maxLength) || input.maxLength < 1 || input.maxLength > KEYWORD_MINING_MAX_LENGTH) return "maxLength";
  return null;
}

// ---------------------------------------------------------------------------
// 导出：文件名前缀与分卷
// ---------------------------------------------------------------------------

/** 清理文件名前缀：替换 Windows 不允许的字符，去掉首尾空白与结尾的点，最长 40 字符 */
export function sanitizeKeywordFilePrefix(raw: string): string {
  const cleaned = raw
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_")
    .replace(/\.+$/g, "")
    .trim()
    .replace(/[. ]+$/g, "");
  return cleaned.slice(0, 40).replace(/[. ]+$/g, "");
}

/** 解析导出文件名前缀：优先用输入；留空时用第一个种子词；再为空则用 keywords */
export function resolveKeywordFilePrefix(prefixInput: string, seeds: string[] = [], fallback = "keywords"): string {
  const explicit = sanitizeKeywordFilePrefix(prefixInput);
  if (explicit !== "") return explicit;
  const fromSeed = sanitizeKeywordFilePrefix(seeds[0] ?? "");
  return fromSeed !== "" ? fromSeed : fallback;
}

export interface KeywordExportFile {
  name: string;
  content: string;
}

/**
 * 生成分卷导出文件：每卷最多 perFile 个关键词，每行一个，文件名 <前缀><序号>.txt（序号从 0 开始）。
 * 关键词列表为空时返回空数组。
 */
export function buildKeywordExportFiles(keywords: string[], perFile: number, prefix: string): KeywordExportFile[] {
  if (keywords.length === 0) return [];
  const size = Math.max(1, Math.floor(perFile));
  const safePrefix = sanitizeKeywordFilePrefix(prefix) || "keywords";
  const files: KeywordExportFile[] = [];
  for (let start = 0; start < keywords.length; start += size) {
    const chunk = keywords.slice(start, start + size);
    files.push({ name: `${safePrefix}${files.length}.txt`, content: `${chunk.join("\n")}\n` });
  }
  return files;
}

/** 全部关键词合并成一个文本（每行一个，末尾带换行） */
export function keywordsToText(keywords: string[]): string {
  return keywords.length === 0 ? "" : `${keywords.join("\n")}\n`;
}
