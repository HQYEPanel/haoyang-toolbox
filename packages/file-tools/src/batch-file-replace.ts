/**
 * 批量文件替换与重命名（纯计算部分）：
 * - 按后缀筛选文件，对文本内容做多组字面量替换（规则按顺序执行）；
 * - 按「原前缀 => 新前缀」改名，并可统一更换后缀；重名时自动追加 -2、-3；
 * - 返回每个文件的新路径、替换次数与新文本，供界面预览与打包 ZIP。
 */

export interface BatchReplaceRule {
  from: string;
  to: string;
}

export interface ParsedArrowRules {
  rules: BatchReplaceRule[];
  /** 首个非法行的行号（从 1 开始）；全部合法时为 null */
  errorLine: number | null;
}

/** 解析「原内容 => 新内容」规则：一行一条，忽略空行与 # 注释行；两端空白会被去掉，新内容可为空 */
export function parseArrowRules(input: string): ParsedArrowRules {
  const text = input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const rules: BatchReplaceRule[] = [];
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i]!;
    const trimmed = raw.trim();
    if (trimmed === "" || trimmed.startsWith("#")) continue;
    const arrow = raw.indexOf("=>");
    if (arrow < 0) return { rules: [], errorLine: i + 1 };
    const from = raw.slice(0, arrow).trim();
    const to = raw.slice(arrow + 2).trim();
    if (from === "") return { rules: [], errorLine: i + 1 };
    rules.push({ from, to });
  }
  return { rules, errorLine: null };
}

export interface ExtensionFilter {
  extensions: string[];
  invalid: boolean;
}

/** 解析后缀过滤：留空或 * 表示全部；多个后缀用逗号分隔；自动补前导点并转小写 */
export function parseExtensionFilter(raw: string): ExtensionFilter {
  const trimmed = (raw ?? "").trim();
  if (trimmed === "" || trimmed === "*") return { extensions: [], invalid: false };
  const tokens = trimmed
    .split(/[,，]/)
    .map((part) => part.trim())
    .filter((part) => part !== "");
  if (tokens.length === 0) return { extensions: [], invalid: false };
  const out: string[] = [];
  for (const token of tokens) {
    if (token === "*") return { extensions: [], invalid: false };
    if (/[\\/\s]/.test(token)) return { extensions: [], invalid: true };
    const ext = (token.startsWith(".") ? token : `.${token}`).toLowerCase();
    if (ext === "." || ext.includes("..") && ext.endsWith("..")) return { extensions: [], invalid: true };
    out.push(ext);
  }
  return { extensions: [...new Set(out)], invalid: false };
}

/** 规范化新后缀：留空表示保持原后缀；否则必须以点开头（自动补点），不含空白与路径分隔符 */
export function normalizeNewSuffix(raw: string): { suffix: string; invalid: boolean } {
  const trimmed = (raw ?? "").trim();
  if (trimmed === "") return { suffix: "", invalid: false };
  const suffix = trimmed.startsWith(".") ? trimmed : `.${trimmed}`;
  if (suffix === "." || /[\\/:*?"<>|\s]/.test(suffix) || suffix.includes("..")) {
    return { suffix: "", invalid: true };
  }
  return { suffix, invalid: false };
}

export interface BatchReplaceFile {
  /** 相对路径（用 / 分隔），例如 sub/文章.txt */
  path: string;
  text: string;
}

export interface BatchReplaceOptions {
  /** 文件后缀过滤（原始输入，如 ".txt" 或 ".txt,.html"），留空表示全部 */
  filterExt?: string;
  replaceRules: BatchReplaceRule[];
  renameRules: BatchReplaceRule[];
  /** 新后缀（留空保持原后缀），如 ".html" */
  newSuffix?: string;
}

export type BatchReplaceError = "filter" | "suffix";

export interface BatchReplaceRow {
  index: number;
  path: string;
  newPath: string;
  text: string;
  newText: string;
  replacements: number;
  changedContent: boolean;
  changedName: boolean;
  changed: boolean;
}

export interface BatchReplaceResult {
  ok: boolean;
  rows: BatchReplaceRow[];
  /** 未通过后缀过滤而被跳过的文件数 */
  filteredOut: number;
  changedCount: number;
  totalReplacements: number;
  error?: BatchReplaceError;
}

function splitPath(path: string): { dir: string; leaf: string } {
  const normalized = path.replace(/\\/g, "/").replace(/^\/+/, "");
  const slash = normalized.lastIndexOf("/");
  if (slash < 0) return { dir: "", leaf: normalized };
  return { dir: normalized.slice(0, slash), leaf: normalized.slice(slash + 1) };
}

function uniqueNewPath(candidate: string, used: Set<string>): string {
  let result = candidate;
  if (!used.has(result.toLowerCase())) {
    used.add(result.toLowerCase());
    return result;
  }
  const { dir, leaf } = splitPath(candidate);
  const dot = leaf.lastIndexOf(".");
  const base = dot > 0 ? leaf.slice(0, dot) : leaf;
  const ext = dot > 0 ? leaf.slice(dot) : "";
  let n = 2;
  while (true) {
    const nextLeaf = `${base}-${n}${ext}`;
    const next = dir === "" ? nextLeaf : `${dir}/${nextLeaf}`;
    if (!used.has(next.toLowerCase())) {
      used.add(next.toLowerCase());
      return next;
    }
    n += 1;
  }
}

/** 对文件列表执行内容替换与重命名规划；结果按 path 升序，未命中后缀的文件不进入 rows */
export function planBatchReplace(files: BatchReplaceFile[], options: BatchReplaceOptions): BatchReplaceResult {
  const ext = parseExtensionFilter(options.filterExt ?? "");
  if (ext.invalid) return { ok: false, rows: [], filteredOut: 0, changedCount: 0, totalReplacements: 0, error: "filter" };
  const suffixInfo = normalizeNewSuffix(options.newSuffix ?? "");
  if (suffixInfo.invalid) {
    return { ok: false, rows: [], filteredOut: 0, changedCount: 0, totalReplacements: 0, error: "suffix" };
  }
  const suffix = suffixInfo.suffix;
  const replaceRules = options.replaceRules.filter((rule) => rule.from !== "");
  const renameRules = options.renameRules.filter((rule) => rule.from !== "");
  const ordered = [...files].sort((a, b) => {
    const pa = a.path.replace(/\\/g, "/");
    const pb = b.path.replace(/\\/g, "/");
    return pa < pb ? -1 : pa > pb ? 1 : 0;
  });

  const rows: BatchReplaceRow[] = [];
  const used = new Set<string>();
  let filteredOut = 0;
  let totalReplacements = 0;

  for (const file of ordered) {
    const normalizedPath = file.path.replace(/\\/g, "/").replace(/^\/+/, "");
    const { dir, leaf } = splitPath(normalizedPath);
    if (ext.extensions.length > 0 && !ext.extensions.some((item) => leaf.toLowerCase().endsWith(item))) {
      filteredOut += 1;
      continue;
    }
    let newText = file.text;
    let replacements = 0;
    for (const rule of replaceRules) {
      if (rule.from === rule.to) continue;
      const parts = newText.split(rule.from);
      const count = parts.length - 1;
      if (count > 0) {
        replacements += count;
        newText = parts.join(rule.to);
      }
    }

    let newLeaf = leaf;
    for (const rule of renameRules) {
      if (newLeaf.startsWith(rule.from)) {
        newLeaf = `${rule.to}${newLeaf.slice(rule.from.length)}`;
        break;
      }
    }
    if (suffix !== "") {
      const dot = newLeaf.lastIndexOf(".");
      newLeaf = `${dot > 0 ? newLeaf.slice(0, dot) : newLeaf}${suffix}`;
    }
    if (newLeaf.trim() === "" || newLeaf === "." || newLeaf === "..") newLeaf = "_";
    const candidate = dir === "" ? newLeaf : `${dir}/${newLeaf}`;
    const newPath = uniqueNewPath(candidate, used);

    const changedContent = newText !== file.text;
    const changedName = newPath !== normalizedPath;
    totalReplacements += replacements;
    rows.push({
      index: rows.length,
      path: normalizedPath,
      newPath,
      text: file.text,
      newText,
      replacements,
      changedContent,
      changedName,
      changed: changedContent || changedName,
    });
  }

  return {
    ok: true,
    rows,
    filteredOut,
    changedCount: rows.filter((row) => row.changed).length,
    totalReplacements,
  };
}
