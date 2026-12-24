/**
 * 文件夹目录树生成（纯函数）：把多行路径列表整理成树形文本（├── └──）、Markdown 列表，或反过来把树还原为路径列表。
 * 目录在前、文件在后；同级按字符编码升序排列；同名冲突与非法路径计入 skipped。
 */

export interface TreeItem {
  name: string;
  type: "dir" | "file";
  children: TreeItem[];
}

export interface DirectoryTreeResult {
  root: TreeItem;
  dirs: number;
  files: number;
  /** 被忽略的冲突路径数量（同一路径既作文件又作目录等） */
  skipped: number;
}

interface RawDir {
  name: string;
  dirs: Map<string, RawDir>;
  files: Set<string>;
}

const MAX_NODES = 20000;

function compareNames(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function splitPath(rawLine: string): { segments: string[]; isDir: boolean } {
  let line = rawLine.trim();
  if (!line) return { segments: [], isDir: false };
  line = line.replace(/\\/g, "/");
  const isDir = line.endsWith("/");
  const segments = line
    .split("/")
    .map((part) => part.trim())
    .filter((part) => part && part !== "." && part !== "..");
  return { segments, isDir };
}

/** 把多行路径文本构建为目录树；输入行支持 / 或 \ 分隔，忽略空行与 # 注释，行尾 / 表示空目录。 */
export function buildDirectoryTree(input: string, options: { maxNodes?: number } = {}): DirectoryTreeResult {
  const limit = Math.min(MAX_NODES, Math.max(1, Math.round(options.maxNodes ?? MAX_NODES)));
  const root: RawDir = { name: "", dirs: new Map(), files: new Set() };
  let nodeCount = 0;
  let skipped = 0;

  for (const rawLine of input.replace(/\r\n?/g, "\n").split("\n")) {
    if (!rawLine.trim() || rawLine.trim().startsWith("#")) continue;
    const { segments, isDir } = splitPath(rawLine);
    if (segments.length === 0) {
      skipped += 1;
      continue;
    }
    let current = root;
    let conflict = false;
    const end = isDir ? segments.length : segments.length - 1;
    for (let i = 0; i < end; i += 1) {
      const seg = segments[i]!;
      if (current.files.has(seg)) {
        conflict = true;
        break;
      }
      let next = current.dirs.get(seg);
      if (!next) {
        if (nodeCount >= limit) throw new Error("toolarge");
        next = { name: seg, dirs: new Map(), files: new Set() };
        current.dirs.set(seg, next);
        nodeCount += 1;
      }
      current = next;
    }
    if (conflict) {
      skipped += 1;
      continue;
    }
    if (!isDir) {
      const name = segments[segments.length - 1]!;
      if (current.dirs.has(name)) {
        // 同名已经是目录，不能再作为文件
        skipped += 1;
        continue;
      }
      if (current.files.has(name)) {
        skipped += 1;
        continue;
      }
      if (nodeCount >= limit) throw new Error("toolarge");
      current.files.add(name);
      nodeCount += 1;
    }
  }

  let dirs = 0;
  let files = 0;
  const toItem = (dir: RawDir): TreeItem => {
    const children: TreeItem[] = [];
    const dirNames = [...dir.dirs.keys()].sort(compareNames);
    for (const name of dirNames) {
      children.push(toItem(dir.dirs.get(name)!));
    }
    const fileNames = [...dir.files].sort(compareNames);
    for (const name of fileNames) children.push({ name, type: "file", children: [] });
    return { name: dir.name, type: "dir", children };
  };
  const walk = (item: TreeItem): void => {
    if (item.type === "file") {
      files += 1;
      return;
    }
    if (item.name) dirs += 1;
    for (const child of item.children) walk(child);
  };
  const rootItem = toItem(root);
  walk(rootItem);
  return { root: rootItem, dirs, files, skipped };
}

export type TreeStyle = "box" | "ascii";

/** 输出树形文本；rootName 为根节点显示名（为空字符串时不显示根行）。 */
export function renderTreeText(tree: TreeItem, options: { rootName?: string; style?: TreeStyle } = {}): string {
  const style = options.style ?? "box";
  const chars =
    style === "ascii"
      ? { branch: "|-- ", last: "`-- ", pipe: "|   ", blank: "    " }
      : { branch: "├── ", last: "└── ", pipe: "│   ", blank: "    " };
  const lines: string[] = [];
  const rootName = options.rootName ?? ".";
  if (rootName) lines.push(rootName);
  const walk = (item: TreeItem, prefix: string): void => {
    item.children.forEach((child, index) => {
      const last = index === item.children.length - 1;
      const label = child.type === "dir" ? `${child.name}/` : child.name;
      lines.push(`${prefix}${last ? chars.last : chars.branch}${label}`);
      if (child.type === "dir") walk(child, prefix + (last ? chars.blank : chars.pipe));
    });
  };
  walk(tree, "");
  return lines.join("\n");
}

/** 输出 Markdown 嵌套列表（目录带 / 后缀）。 */
export function renderTreeMarkdown(tree: TreeItem, options: { rootName?: string } = {}): string {
  const lines: string[] = [];
  const rootName = options.rootName ?? ".";
  if (rootName) lines.push(`- ${rootName}`);
  const baseIndent = rootName ? "  " : "";
  const walk = (item: TreeItem, indent: string): void => {
    for (const child of item.children) {
      const label = child.type === "dir" ? `${child.name}/` : child.name;
      lines.push(`${indent}- ${label}`);
      if (child.type === "dir") walk(child, `${indent}  `);
    }
  };
  walk(tree, baseIndent);
  return lines.join("\n");
}

/** 把目录树还原为路径列表（目录以 / 结尾），用于校验与二次处理。 */
export function treeToPaths(tree: TreeItem, rootName = ""): string[] {
  const out: string[] = [];
  const walk = (item: TreeItem, prefix: string): void => {
    for (const child of item.children) {
      const path = prefix ? `${prefix}/${child.name}` : child.name;
      if (child.type === "dir") {
        out.push(`${path}/`);
        walk(child, path);
      } else {
        out.push(path);
      }
    }
  };
  const start = tree.name || rootName;
  walk(tree, start);
  return out;
}
