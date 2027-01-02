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
/** 单次最多处理的文件数 */
export const TXT_MERGE_MAX_FILES = 10000;
/** 单个 TXT 文件大小上限（32 MB） */
export const TXT_MERGE_MAX_FILE_BYTES = 32 * 1024 * 1024;
/** 单次处理所有文件的总大小上限（256 MB） */
export const TXT_MERGE_MAX_TOTAL_BYTES = 256 * 1024 * 1024;
/** 选择文件夹时自动跳过的目录名（合并输出目录与已处理备份目录） */
export const TXT_MERGE_SKIP_DIRS = ["合成", "已处理"];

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
 * 相对路径是否位于需要跳过的目录内（只看中间的目录段，不含首段根目录与文件名本身）。
 * 例："文章/已处理/a.txt" → true；直接选中 "已处理" 目录得到的 "已处理/a.txt" → false。
 */
export function isInSkippedMergeDir(path: string): boolean {
  const parts = path.replace(/\\/g, "/").split("/").filter((part) => part !== "");
  return parts.slice(1, -1).some((part) => TXT_MERGE_SKIP_DIRS.includes(part));
}

export interface TxtMergePlanGroup {
  /** 从 1 开始的组序号 */
  index: number;
  /** 输出文件名：<前缀>-<序号>.txt */
  fileName: string;
  /** 本次合并的文章数 */
  count: number;
  /** 组内总字符数（按合并后文本长度计，不实际拼接即可得到） */
  chars: number;
  /** 在 ordered 中的起止下标（含前不含后） */
  start: number;
  end: number;
  /** 组内文章标题（按合并顺序） */
  titles: string[];
}

export interface TxtMergePlan<T extends TxtMergeSource = TxtMergeSource> {
  ok: boolean;
  /** 按文件名（含目录）稳定升序排列后的源列表 */
  ordered: T[];
  groups: TxtMergePlanGroup[];
  totalFiles: number;
  totalChars: number;
  /** 实际生效的分隔符 */
  separator: string;
  error?: TxtMergeError;
}

/**
 * 只做排序、分组与字符数统计，不拼接正文；适合文件很多或正文很大时先展示分组，
 * 再用 renderTxtGroup 按需生成某一组的文本。校验规则与 mergeTxtArticles 一致。
 */
export function planTxtMerge<T extends TxtMergeSource>(sources: T[], options: TxtMergeOptions = {}): TxtMergePlan<T> {
  const batchSize = options.batchSize ?? TXT_MERGE_DEFAULT_BATCH;
  const separator = options.separator ?? TXT_MERGE_DEFAULT_SEPARATOR;
  const fail = (error: TxtMergeError): TxtMergePlan<T> => ({
    ok: false,
    ordered: [],
    groups: [],
    totalFiles: 0,
    totalChars: 0,
    separator,
    error,
  });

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

  const groups: TxtMergePlanGroup[] = [];
  for (let start = 0; start < ordered.length; start += batchSize) {
    const end = Math.min(start + batchSize, ordered.length);
    const titles: string[] = [];
    let chars = 0;
    for (let i = start; i < end; i += 1) {
      const title = mergeTitleFromFileName(ordered[i]!.name);
      titles.push(title);
      chars += title.length + separator.length + ordered[i]!.content.length + 1;
    }
    groups.push({
      index: groups.length + 1,
      fileName: `${prefix}-${groups.length + 1}.txt`,
      count: end - start,
      chars,
      start,
      end,
      titles,
    });
  }
  const totalChars = groups.reduce((sum, group) => sum + group.chars, 0);
  return { ok: true, ordered, groups, totalFiles: ordered.length, totalChars, separator };
}

/**
 * 按需渲染某一组的合并文本（每篇：标题 + 分隔符 + 正文 + 换行）。
 * maxChars 用于预览时提前停止拼接（返回长度可能略大于 maxChars）；组号无效或计划失败时返回空串。
 */
export function renderTxtGroup<T extends TxtMergeSource>(plan: TxtMergePlan<T>, index: number, maxChars: number = Infinity): string {
  if (!plan.ok) return "";
  const group = plan.groups[index - 1];
  if (!group || group.index !== index) return "";
  let text = "";
  for (let i = group.start; i < group.end; i += 1) {
    const title = group.titles[i - group.start] ?? mergeTitleFromFileName(plan.ordered[i]!.name);
    text += `${title}${plan.separator}${plan.ordered[i]!.content}\n`;
    if (text.length >= maxChars) break;
  }
  return text;
}

/**
 * 按篇数分组并生成合并文本。源文件先按文件名（含目录）稳定升序排序；
 * batchSize 非 1–5000 整数返回 batch，separator 为空或含换行返回 separator，无文件返回 empty。
 */
export function mergeTxtArticles(sources: TxtMergeSource[], options: TxtMergeOptions = {}): TxtMergeResult {
  const plan = planTxtMerge(sources, options);
  if (!plan.ok) {
    return { ok: false, groups: [], totalFiles: plan.totalFiles, totalChars: plan.totalChars, error: plan.error };
  }
  const groups: TxtMergeGroup[] = plan.groups.map((group) => ({
    index: group.index,
    fileName: group.fileName,
    count: group.count,
    titles: group.titles,
    text: renderTxtGroup(plan, group.index),
    chars: group.chars,
  }));
  return { ok: true, groups, totalFiles: plan.totalFiles, totalChars: plan.totalChars };
}
