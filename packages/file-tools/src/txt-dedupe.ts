/**
 * TXT 文件去重（纯计算部分，复刻桌面工具的分析流程，但只读不删文件）：
 * 1. 扫描 .txt（可选递归），跳过隔离目录；按 32 MB 上限读取，解码 UTF-8 / UTF-16 / GB18030；
 * 2. 统一换行为 LF 后比较全文，正文完全相同的文件分成一组，每组按策略保留一份；
 * 3. 另列出「大小超出范围」与「仅标题相同、正文不同」的文件；
 * 4. 输出待删除候选清单，由界面导出 CSV / 保留文件 ZIP。
 */

export const TXT_DEDUPE_MAX_BYTES = 32 * 1024 * 1024;
export const TXT_DEDUPE_QUARANTINE_DIR = "TXT重复隔离";
export const TXT_DEDUPE_MIN_TITLE_LENGTH = 4;
export const TXT_DEDUPE_DEFAULT_MIN_KB = 3;
export const TXT_DEDUPE_DEFAULT_MAX_KB = 14;

export type DedupeStrategy = "newest" | "oldest" | "shortest";
export type TxtFileStatus = "normal" | "empty" | "large" | "unreadable";

export interface TxtDedupeInput {
  /** 相对路径（/ 分隔），用于展示与 ZIP 内部路径 */
  path: string;
  bytes: Uint8Array;
  /** 修改时间（毫秒时间戳） */
  mtime: number;
  /** 文件字节数；省略时取 bytes.length。超过 32 MB 的文件可传 size 而不读 bytes */
  size?: number;
}

export interface TxtDedupeOptions {
  /** 是否包含子文件夹，默认 true；false 时忽略含 / 的路径 */
  recursive?: boolean;
  /** 小于该值（KB，1024 字节）的文件列入范围外，默认 3 */
  minKb?: number;
  /** 大于该值（KB，1024 字节）的文件列入范围外，默认 14 */
  maxKb?: number;
  /** 是否先把范围外文件从重复比较中剔除，默认 true（对应原工具的先删大小不符文件） */
  excludeOutOfRange?: boolean;
  /** 同组保留哪一份，默认 newest */
  strategy?: DedupeStrategy;
}

export interface TxtFileInfo {
  path: string;
  size: number;
  mtime: number;
  title: string;
  chars: number;
  status: TxtFileStatus;
}

export interface TxtDuplicateGroup {
  id: number;
  title: string;
  chars: number;
  keeper: string;
  /** 保留份在前，其余按路径排序 */
  files: TxtFileInfo[];
  extras: TxtFileInfo[];
  bytesFreed: number;
}

export interface TxtTitleGroup {
  title: string;
  files: TxtFileInfo[];
}

export interface TxtDedupeStats {
  txtCount: number;
  nestedCount: number;
  normalCount: number;
  exactGroupCount: number;
  duplicateCount: number;
  duplicateBytes: number;
  titleGroupCount: number;
  sizeOutCount: number;
  sizeOutBytes: number;
  emptyCount: number;
  unreadableCount: number;
  skippedLargeCount: number;
  candidateCount: number;
  candidateBytes: number;
  keptCount: number;
}

export interface TxtDedupeResult {
  ok: boolean;
  error?: "range";
  files: TxtFileInfo[];
  sizeOut: TxtFileInfo[];
  exactGroups: TxtDuplicateGroup[];
  titleGroups: TxtTitleGroup[];
  emptyFiles: TxtFileInfo[];
  unreadableFiles: TxtFileInfo[];
  skippedLarge: TxtFileInfo[];
  candidates: TxtFileInfo[];
  stats: TxtDedupeStats;
}

function pathKey(path: string): string {
  return path.toLowerCase();
}

/** 解码 TXT 字节：UTF-16 BOM → UTF-8（严格）→ GB18030（严格）；失败抛错 */
export function decodeTxtBytes(bytes: Uint8Array): string {
  let text: string;
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    text = new TextDecoder("utf-16le").decode(bytes.subarray(2));
  } else if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    text = new TextDecoder("utf-16be").decode(bytes.subarray(2));
  } else {
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      text = new TextDecoder("gb18030", { fatal: true }).decode(bytes);
    }
  }
  return text.replace(/^\uFEFF/, "");
}

/** 比较用归一化：CRLF 与 CR 统一为 LF（仅内存比较，不写回文件） */
export function normalizeTxtForCompare(text: string): string {
  return text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

/** 标题：第一个非空行去掉首尾空白后截取前 200 个字符 */
export function txtTitleOf(text: string): string {
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (trimmed !== "") return trimmed.slice(0, 200);
  }
  return "";
}

/** 按策略从同组文件中选出保留项 */
export function chooseKeeper(files: TxtFileInfo[], strategy: DedupeStrategy = "newest"): TxtFileInfo {
  if (files.length === 0) throw new Error("empty-group");
  const copy = [...files];
  copy.sort((a, b) => {
    if (strategy === "shortest") {
      return a.path.length - b.path.length || (pathKey(a.path) < pathKey(b.path) ? -1 : pathKey(a.path) > pathKey(b.path) ? 1 : 0);
    }
    const mtimeDiff = strategy === "oldest" ? a.mtime - b.mtime : b.mtime - a.mtime;
    if (mtimeDiff !== 0) return mtimeDiff;
    return a.path.length - b.path.length || (pathKey(a.path) < pathKey(b.path) ? -1 : pathKey(a.path) > pathKey(b.path) ? 1 : 0);
  });
  return copy[0]!;
}

/** KB 转字节（1024 进制，四舍五入） */
export function kbToBytes(kb: number): number {
  return Math.round(kb * 1024);
}

/** 通用 CSV 生成：含逗号、引号或换行的单元格加引号并转义内部引号，行尾用 \\n */
export function dedupeRowsToCsv(rows: Array<Array<string | number>>): string {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          const text = String(cell);
          return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
        })
        .join(",")
    )
    .join("\n");
}

function byPath(a: TxtFileInfo, b: TxtFileInfo): number {
  return pathKey(a.path) < pathKey(b.path) ? -1 : pathKey(a.path) > pathKey(b.path) ? 1 : a.path < b.path ? -1 : a.path > b.path ? 1 : 0;
}

/** 分析一组 TXT 文件；空输入返回 ok=true 的零统计结果，大小范围非法返回 error="range" */
export function analyzeTxtFiles(inputs: TxtDedupeInput[], options: TxtDedupeOptions = {}): TxtDedupeResult {
  const recursive = options.recursive ?? true;
  const minKb = options.minKb ?? TXT_DEDUPE_DEFAULT_MIN_KB;
  const maxKb = options.maxKb ?? TXT_DEDUPE_DEFAULT_MAX_KB;
  const excludeOutOfRange = options.excludeOutOfRange ?? true;
  const strategy = options.strategy ?? "newest";

  const zeroStats: TxtDedupeStats = {
    txtCount: 0,
    nestedCount: 0,
    normalCount: 0,
    exactGroupCount: 0,
    duplicateCount: 0,
    duplicateBytes: 0,
    titleGroupCount: 0,
    sizeOutCount: 0,
    sizeOutBytes: 0,
    emptyCount: 0,
    unreadableCount: 0,
    skippedLargeCount: 0,
    candidateCount: 0,
    candidateBytes: 0,
    keptCount: 0,
  };
  const emptyResult = (error?: "range"): TxtDedupeResult => ({
    ok: !error,
    ...(error ? { error } : {}),
    files: [],
    sizeOut: [],
    exactGroups: [],
    titleGroups: [],
    emptyFiles: [],
    unreadableFiles: [],
    skippedLarge: [],
    candidates: [],
    stats: { ...zeroStats },
  });

  if (!Number.isFinite(minKb) || !Number.isFinite(maxKb) || minKb < 0 || maxKb < 0 || minKb >= maxKb) {
    return emptyResult("range");
  }
  if (inputs.length === 0) return emptyResult();

  const minBytes = kbToBytes(minKb);
  const maxBytes = kbToBytes(maxKb);

  const files: TxtFileInfo[] = [];
  const textByPath = new Map<string, string>();
  const entryByPath = new Map<string, TxtFileInfo>();

  const normalizedInputs = inputs
    .map((input) => ({ ...input, path: input.path.replace(/\\/g, "/").replace(/^\/+/, "") }))
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));

  for (const input of normalizedInputs) {
    if (!input.path.toLowerCase().endsWith(".txt")) continue;
    const segments = input.path.split("/");
    if (segments.includes(TXT_DEDUPE_QUARANTINE_DIR)) continue;
    const isNested = segments.length > 1;
    if (!recursive && isNested) continue;
    const size = input.size ?? input.bytes.length;
    const base: TxtFileInfo = {
      path: input.path,
      size,
      mtime: input.mtime,
      title: "",
      chars: 0,
      status: "normal",
    };
    if (size > TXT_DEDUPE_MAX_BYTES) {
      const item: TxtFileInfo = { ...base, status: "large" };
      files.push(item);
      entryByPath.set(item.path, item);
      continue;
    }
    let text: string;
    try {
      text = decodeTxtBytes(input.bytes);
    } catch {
      const item: TxtFileInfo = { ...base, status: "unreadable" };
      files.push(item);
      entryByPath.set(item.path, item);
      continue;
    }
    const normalized = normalizeTxtForCompare(text);
    if (normalized.trim() === "") {
      const item: TxtFileInfo = { ...base, status: "empty" };
      files.push(item);
      entryByPath.set(item.path, item);
      continue;
    }
    const item: TxtFileInfo = {
      ...base,
      title: txtTitleOf(normalized),
      chars: normalized.length,
      status: "normal",
    };
    files.push(item);
    entryByPath.set(item.path, item);
    textByPath.set(item.path, normalized);
  }

  files.sort(byPath);
  const normalFiles = files.filter((item) => item.status === "normal");
  const emptyFiles = files.filter((item) => item.status === "empty");
  const unreadableFiles = files.filter((item) => item.status === "unreadable");
  const skippedLarge = files.filter((item) => item.status === "large");

  const sizeOut = files.filter((item) => item.size < minBytes || item.size > maxBytes);

  // 标题组：所有可读非空文件（不受大小筛选影响）
  const byTitle = new Map<string, TxtFileInfo[]>();
  for (const item of normalFiles) {
    if (item.title.length < TXT_DEDUPE_MIN_TITLE_LENGTH) continue;
    const list = byTitle.get(item.title);
    if (list) list.push(item);
    else byTitle.set(item.title, [item]);
  }
  const titleGroups: TxtTitleGroup[] = [];
  for (const [title, list] of byTitle) {
    if (list.length < 2) continue;
    const bodies = new Set(list.map((item) => textByPath.get(item.path)));
    if (bodies.size < 2) continue;
    titleGroups.push({ title, files: [...list].sort(byPath) });
  }
  titleGroups.sort((a, b) => b.files.length - a.files.length || (a.title < b.title ? -1 : a.title > b.title ? 1 : 0));

  // 正文组：可选剔除范围外文件
  const outPaths = new Set(sizeOut.map((item) => item.path));
  const pool = normalFiles.filter((item) => !(excludeOutOfRange && outPaths.has(item.path)));
  const byBody = new Map<string, TxtFileInfo[]>();
  for (const item of pool) {
    const key = textByPath.get(item.path)!;
    const list = byBody.get(key);
    if (list) list.push(item);
    else byBody.set(key, [item]);
  }
  const rawGroups: Array<{ title: string; chars: number; files: TxtFileInfo[] }> = [];
  for (const list of byBody.values()) {
    if (list.length < 2) continue;
    rawGroups.push({ title: list[0]!.title, chars: list[0]!.chars, files: list });
  }
  rawGroups.sort((a, b) => {
    const firstA = [...a.files].sort(byPath)[0]!.path;
    const firstB = [...b.files].sort(byPath)[0]!.path;
    return b.files.length - a.files.length || (pathKey(firstA) < pathKey(firstB) ? -1 : pathKey(firstA) > pathKey(firstB) ? 1 : 0);
  });

  const exactGroups: TxtDuplicateGroup[] = rawGroups.map((group, index) => {
    const keeper = chooseKeeper(group.files, strategy);
    const filesSorted = [...group.files].sort((a, b) => {
      if (a.path === keeper.path) return -1;
      if (b.path === keeper.path) return 1;
      return byPath(a, b);
    });
    const extras = filesSorted.filter((item) => item.path !== keeper.path);
    return {
      id: index + 1,
      title: group.title,
      chars: group.chars,
      keeper: keeper.path,
      files: filesSorted,
      extras,
      bytesFreed: extras.reduce((sum, item) => sum + item.size, 0),
    };
  });

  const candidateMap = new Map<string, TxtFileInfo>();
  for (const group of exactGroups) {
    for (const item of group.extras) candidateMap.set(item.path, item);
  }
  if (excludeOutOfRange) {
    for (const item of sizeOut) candidateMap.set(item.path, item);
  }
  const candidates = [...candidateMap.values()].sort(byPath);
  const duplicateCount = exactGroups.reduce((sum, group) => sum + group.extras.length, 0);
  const duplicateBytes = exactGroups.reduce((sum, group) => sum + group.bytesFreed, 0);
  const sizeOutBytes = sizeOut.reduce((sum, item) => sum + item.size, 0);
  const candidateBytes = candidates.reduce((sum, item) => sum + item.size, 0);

  return {
    ok: true,
    files,
    sizeOut,
    exactGroups,
    titleGroups,
    emptyFiles,
    unreadableFiles,
    skippedLarge,
    candidates,
    stats: {
      txtCount: files.length,
      nestedCount: files.filter((item) => item.path.includes("/")).length,
      normalCount: normalFiles.length,
      exactGroupCount: exactGroups.length,
      duplicateCount,
      duplicateBytes,
      titleGroupCount: titleGroups.length,
      sizeOutCount: sizeOut.length,
      sizeOutBytes,
      emptyCount: emptyFiles.length,
      unreadableCount: unreadableFiles.length,
      skippedLargeCount: skippedLarge.length,
      candidateCount: candidates.length,
      candidateBytes,
      keptCount: files.length - candidates.length,
    },
  };
}
