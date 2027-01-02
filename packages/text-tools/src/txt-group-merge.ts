/**
 * TXT 文章分组合并（纯本地）：把多个独立 TXT 按每 N 篇一组，合并为「标题******正文」格式的导入文本。
 * 标题取文件名去掉最后的扩展名；每组输出文件名默认为「MMDD-序号.txt」；原文件不会被修改。
 */

export interface TxtMergeSource {
  /** 文件名（可带路径，仅用于排序与取标题，不会写入内容） */
  name: string;
  /** 文章正文（原样写入，不做裁剪） */
  content: string;
}

export interface TxtMergeOptions {
  /** 每组合并篇数，默认 500，范围 1–5000 */
  batchSize?: number;
  /** 标题与正文之间的分隔符，默认 "******"（不允许为空或含换行） */
  separator?: string;
  /** 输出文件名前缀（如 "0102"）；留空时使用当天的 MMDD */
  prefix?: string;
}

export interface TxtMergeGroup {
  /** 从 1 开始的组序号 */
  index: number;
  /** 输出文件名：<前缀>-<序号>.txt */
  fileName: string;
  /** 本次合并的文章数 */
  count: number;
  /** 组内文章标题（按合并顺序） */
  titles: string[];
  /** 合并后文本（每篇：标题 + 分隔符 + 正文 + 换行） */
  text: string;
  /** 组内总字符数（按合并后文本长度计） */
  chars: number;
}

export type TxtMergeError = "empty" | "batch" | "separator";

export interface TxtMergeResult {
  ok: boolean;
  groups: TxtMergeGroup[];
  totalFiles: number;
  totalChars: number;
  error?: TxtMergeError;
}

export const TXT_MERGE_DEFAULT_BATCH = 500;
export const TXT_MERGE_MAX_BATCH = 5000;
export const TXT_MERGE_DEFAULT_SEPARATOR = "******";
/** 合并后文本的分隔符上限（字符） */
export const TXT_MERGE_MAX_SEPARATOR = 32;

/** 当天月日，格式 MMDD（如 1 月 2 日 → "0102"） */
export function todayMonthDay(date: Date = new Date()): string {
  return `${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}`;
}

/** 取文件名（去掉路径与最后一个点号后的扩展名），如 "dir/标题.v2.txt" → "标题.v2" */
export function mergeTitleFromFileName(name: string): string {
  const base = name.replace(/\\/g, "/").split("/").pop() ?? name;
  const dot = base.lastIndexOf(".");
  return dot > 0 ? base.slice(0, dot) : base;
}

/** 清理文件名前缀：去掉路径分隔符与 Windows 不允许的字符，空白回退为当天 MMDD */
export function sanitizeMergePrefix(raw: string, date: Date = new Date()): string {
  const cleaned = raw
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_")
    .trim()
    .replace(/[. ]+$/g, "");
  return cleaned === "" ? todayMonthDay(date) : cleaned;
}

/**
 * 按篇数分组并生成合并文本。源文件先按文件名（含目录）稳定升序排序；
 * batchSize 非 1–5000 整数返回 batch，separator 为空或含换行返回 separator，无文件返回 empty。
 */
export function mergeTxtArticles(sources: TxtMergeSource[], options: TxtMergeOptions = {}): TxtMergeResult {
  const batchSize = options.batchSize ?? TXT_MERGE_DEFAULT_BATCH;
  const separator = options.separator ?? TXT_MERGE_DEFAULT_SEPARATOR;
  const fail = (error: TxtMergeError): TxtMergeResult => ({ ok: false, groups: [], totalFiles: 0, totalChars: 0, error });

  if (sources.length === 0) return fail("empty");
  if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > TXT_MERGE_MAX_BATCH) return fail("batch");
  if (separator === "" || /[\r\n]/.test(separator) || separator.length > TXT_MERGE_MAX_SEPARATOR) {
    return fail("separator");
  }

  const prefix = sanitizeMergePrefix(options.prefix ?? "", new Date());
  const ordered = sources
    .map((source, order) => ({ source, order, leaf: source.name.replace(/\\/g, "/").split("/").pop() ?? source.name }))
    .sort((a, b) => (a.leaf < b.leaf ? -1 : a.leaf > b.leaf ? 1 : a.source.name < b.source.name ? -1 : a.source.name > b.source.name ? 1 : a.order - b.order))
    .map((entry) => entry.source);

  const groups: TxtMergeGroup[] = [];
  for (let start = 0; start < ordered.length; start += batchSize) {
    const chunk = ordered.slice(start, start + batchSize);
    const titles: string[] = [];
    let text = "";
    for (const source of chunk) {
      const title = mergeTitleFromFileName(source.name);
      titles.push(title);
      text += `${title}${separator}${source.content}\n`;
    }
    const index = groups.length + 1;
    groups.push({
      index,
      fileName: `${prefix}-${index}.txt`,
      count: chunk.length,
      titles,
      text,
      chars: text.length,
    });
  }
  const totalChars = groups.reduce((sum, group) => sum + group.chars, 0);
  return { ok: true, groups, totalFiles: ordered.length, totalChars };
}
