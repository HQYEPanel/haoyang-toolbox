/**
 * 文件批量改名的纯计算逻辑：模板变量 {name} {ext} {n}、查找替换（普通 / 正则）、
 * 大小写转换、序号（起始 / 步进 / 补零）、保留扩展名与重名自动去重。
 */

export type RenameCaseMode = "keep" | "lower" | "upper";

export interface RenameOptions {
  /** 新文件名模板，支持 {name} 原名（不含扩展名）、{ext} 原扩展名、{n} 序号；留空视为 {name} */
  template: string;
  find: string;
  replace: string;
  useRegex: boolean;
  ignoreCase: boolean;
  caseMode: RenameCaseMode;
  start: number;
  step: number;
  pad: number;
  keepExt: boolean;
}

export const RENAME_DEFAULTS: RenameOptions = {
  template: "{name}",
  find: "",
  replace: "",
  useRegex: false,
  ignoreCase: false,
  caseMode: "keep",
  start: 1,
  step: 1,
  pad: 0,
  keepExt: true,
};

export type RenameError = "" | "template" | "regex" | "number";

export interface RenameRow {
  index: number;
  original: string;
  next: string;
  changed: boolean;
  /** 与前面的行或已有文件重名，已自动追加 -2 / -3 */
  conflict: boolean;
}

export interface RenamePlan {
  rows: RenameRow[];
  error: RenameError;
  changedCount: number;
}

export interface NameParts {
  base: string;
  ext: string;
}

const ILLEGAL_RE = /[<>:"/\\|?*\u0000-\u001f]/g;

/** 拆分最后一个路径段为「主名」与「扩展名」（无扩展名时 ext 为空串） */
export function splitFileName(name: string): NameParts {
  const slash = Math.max(name.lastIndexOf("/"), name.lastIndexOf("\\"));
  const leaf = slash >= 0 ? name.slice(slash + 1) : name;
  const dot = leaf.lastIndexOf(".");
  if (dot <= 0 || dot === leaf.length - 1) return { base: leaf, ext: "" };
  return { base: leaf.slice(0, dot), ext: leaf.slice(dot + 1) };
}

/** 去掉 Windows / macOS 不允许的字符并清理首尾，保证可作为文件名 */
export function sanitizeFileName(raw: string): string {
  let out = raw.replace(ILLEGAL_RE, "_").trim().replace(/[. ]+$/g, "");
  if (out === "") out = "_";
  return out;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** 对主名应用「查找 / 替换」：正则模式保留 $1 等捕获组；普通模式按字面量替换 */
export function applyRenameFind(
  base: string,
  options: Pick<RenameOptions, "find" | "replace" | "useRegex" | "ignoreCase">
): string {
  const { find, replace, useRegex, ignoreCase } = options;
  if (find === "") return base;
  if (useRegex) {
    const flags = ignoreCase ? "gi" : "g";
    return base.replace(new RegExp(find, flags), replace);
  }
  if (ignoreCase) {
    return base.replace(new RegExp(escapeRegExp(find), "gi"), () => replace);
  }
  return base.split(find).join(replace);
}

function padNumber(value: number, pad: number): string {
  const text = String(value);
  return pad > 0 ? text.padStart(pad, "0") : text;
}

/** 按模板生成单个文件名（不做重名去重） */
export function renameOne(original: string, index: number, options: RenameOptions): string {
  const { base, ext } = splitFileName(original);
  let name = applyRenameFind(base, options);
  if (options.caseMode === "lower") name = name.toLowerCase();
  else if (options.caseMode === "upper") name = name.toUpperCase();
  const number = padNumber(options.start + index * options.step, options.pad);
  const template = options.template.trim() === "" ? "{name}" : options.template;
  let next = template
    .replace(/\{name\}/g, name)
    .replace(/\{ext\}/g, ext)
    .replace(/\{n\}/g, number);
  if (options.keepExt && !template.includes("{ext}") && ext !== "") next = `${next}.${ext}`;
  return sanitizeFileName(next);
}

/** 为整批文件生成改名方案：校验正则 / 数值，重名自动追加 -2、-3（不区分大小写） */
export function planRename(names: string[], options: RenameOptions): RenamePlan {
  const fail = (error: RenameError): RenamePlan => ({ rows: [], error, changedCount: 0 });
  if (!Number.isInteger(options.start) || !Number.isInteger(options.step) || !Number.isInteger(options.pad)) {
    return fail("number");
  }
  if (options.pad < 0 || options.pad > 10) return fail("number");
  if (options.useRegex && options.find !== "") {
    try {
      new RegExp(options.find, options.ignoreCase ? "gi" : "g");
    } catch {
      return fail("regex");
    }
  }
  const template = options.template.trim();
  if (template === "{ext}" || template === "{ext}.") return fail("template");

  const used = new Set<string>();
  let changedCount = 0;
  const rows: RenameRow[] = names.map((original, index) => {
    const baseName = renameOne(original, index, options);
    let candidate = baseName;
    let conflict = false;
    if (used.has(candidate.toLowerCase())) {
      conflict = true;
      const parts = splitFileName(candidate);
      let suffix = 2;
      while (used.has(candidate.toLowerCase())) {
        candidate = `${parts.base}-${suffix}${parts.ext ? `.${parts.ext}` : ""}`;
        suffix += 1;
      }
    }
    used.add(candidate.toLowerCase());
    const changed = candidate !== original;
    if (changed) changedCount += 1;
    return { index, original, next: candidate, changed, conflict };
  });
  return { rows, error: "", changedCount };
}
