/**
 * URL 批量采集（纯计算部分）：从 HTML 中提取标题与 <a href> 链接，解析相对地址、
 * 过滤静态资源后缀、去重并生成结果行 / CSV / TXT；实际抓取由界面完成（桌面端走原生 HTTP，Web 端受跨域限制）。
 */

export const URL_COLLECT_STATIC_EXTENSIONS = [
  "gif",
  "jpg",
  "jpeg",
  "png",
  "zip",
  "tar",
  "tgz",
  "gz",
  "ra",
  "mov",
  "mgp",
  "mpeg",
  "avi",
  "asf",
  "mp",
  "css",
  "js",
  "pdf",
  "doc",
  "csv",
  "xls",
  "ppt",
] as const;

export const URL_COLLECT_DEFAULT_LIMIT = 500;
export const URL_COLLECT_MAX_LIMIT = 2000;

export interface UrlCollectOptions {
  /** 忽略图片 / 压缩包 / 音视频 / 样式脚本 / 文档等静态资源链接，默认 true */
  excludeStatic?: boolean;
  /** 去掉链接中的查询参数（?a=1），默认 false */
  stripQuery?: boolean;
  /** 只保留与起始页面相同域名的链接，默认 false */
  sameHostOnly?: boolean;
  /** 每个页面最多提取的链接数，默认 500，范围 1–2000 */
  limitPerPage?: number;
}

export interface UrlPageResult {
  title: string;
  links: string[];
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  copy: "©",
  reg: "®",
  middot: "·",
  hellip: "…",
  mdash: "—",
  ndash: "–",
  ldquo: "“",
  rdquo: "”",
  lsquo: "‘",
  rsquo: "’",
};

/** 解码常见 HTML 实体（命名实体与十进制 / 十六进制数字实体） */
export function decodeHtmlEntities(input: string): string {
  return input.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z][a-zA-Z0-9]+);/g, (match, body: string) => {
    if (body.startsWith("#")) {
      const code = body[1] === "x" || body[1] === "X" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return match;
      try {
        return String.fromCodePoint(code);
      } catch {
        return match;
      }
    }
    const named = NAMED_ENTITIES[body.toLowerCase()];
    return named ?? match;
  });
}

/** 提取页面标题（<title> 内容，解码实体并合并空白，最长 300 字符）；没有则返回空串 */
export function extractHtmlTitle(html: string): string {
  const match = /<title\b[^>]*>([\s\S]*?)<\/title\s*>/i.exec(html);
  if (!match) return "";
  const title = decodeHtmlEntities(match[1] ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return title.slice(0, 300);
}

/** 判断 URL 的路径是否以常见静态资源后缀结尾（忽略大小写与查询串） */
export function isStaticResourceUrl(url: URL | string): boolean {
  let pathname: string;
  try {
    pathname = typeof url === "string" ? new URL(url).pathname : url.pathname;
  } catch {
    pathname = typeof url === "string" ? url.split(/[?#]/)[0] ?? url : url.pathname;
  }
  const leaf = pathname.slice(pathname.lastIndexOf("/") + 1).toLowerCase();
  const dot = leaf.lastIndexOf(".");
  if (dot <= 0 || dot === leaf.length - 1) return false;
  const ext = leaf.slice(dot + 1);
  return (URL_COLLECT_STATIC_EXTENSIONS as readonly string[]).includes(ext);
}

function clampLimit(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) return URL_COLLECT_DEFAULT_LIMIT;
  return Math.min(URL_COLLECT_MAX_LIMIT, Math.max(1, Math.floor(value)));
}

/**
 * 从 HTML 中提取链接：解析相对地址为绝对地址（仅 http/https），去掉 #片段，
 * 跳过 javascript:/mailto:/tel:/data:/# 等非网页链接，可过滤静态资源、去查询参数、限同域并去重。
 */
export function extractHtmlLinks(html: string, pageUrl: string, options: UrlCollectOptions = {}): string[] {
  const excludeStatic = options.excludeStatic ?? true;
  const stripQuery = options.stripQuery ?? false;
  const sameHostOnly = options.sameHostOnly ?? false;
  const limit = clampLimit(options.limitPerPage);

  let base: URL | null = null;
  try {
    base = new URL(pageUrl);
  } catch {
    base = null;
  }
  const baseHost = base?.hostname.toLowerCase() ?? "";

  const cleaned = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, " ");
  const anchorRe = /<a\b([^>]*)>/gi;
  const hrefRe = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i;
  const seen = new Set<string>();
  const links: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = anchorRe.exec(cleaned)) !== null) {
    const attrs = match[1] ?? "";
    const hrefMatch = hrefRe.exec(attrs);
    if (!hrefMatch) continue;
    const rawHref = decodeHtmlEntities((hrefMatch[1] ?? hrefMatch[2] ?? hrefMatch[3] ?? "").trim());
    if (rawHref === "" || rawHref.startsWith("#")) continue;
    if (/^(javascript|mailto|tel|data|vbscript):/i.test(rawHref)) continue;
    let resolved: URL;
    try {
      resolved = base ? new URL(rawHref, base) : new URL(rawHref);
    } catch {
      continue;
    }
    if (resolved.protocol !== "http:" && resolved.protocol !== "https:") continue;
    if (!resolved.hostname) continue;
    resolved.hash = "";
    if (stripQuery) resolved.search = "";
    if (excludeStatic && isStaticResourceUrl(resolved)) continue;
    if (sameHostOnly && baseHost !== "" && resolved.hostname.toLowerCase() !== baseHost) continue;
    const normalized = resolved.toString();
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    links.push(normalized);
    if (links.length >= limit) break;
  }
  return links;
}

/** 解析一页 HTML：返回标题与链接列表 */
export function parseCollectedPage(html: string, pageUrl: string, options: UrlCollectOptions = {}): UrlPageResult {
  return { title: extractHtmlTitle(html), links: extractHtmlLinks(html, pageUrl, options) };
}

export interface UrlCollectPage {
  /** 页面地址（抓取后的最终 URL 或用户填写的地址） */
  url: string;
  title: string;
  links: string[];
}

export interface UrlCollectRow {
  index: number;
  kind: "page" | "link";
  url: string;
  title: string;
  source: string;
}

/** 把多个页面的解析结果合并为表格行（页面行在前，链接行在后；链接全局去重，已作为页面出现的地址不再重复列为链接） */
export function buildUrlCollectRows(pages: UrlCollectPage[], options: { includeLinks?: boolean } = {}): UrlCollectRow[] {
  const includeLinks = options.includeLinks ?? true;
  const seenLinks = new Set<string>();
  for (const page of pages) seenLinks.add(page.url);
  const raw: Array<Omit<UrlCollectRow, "index">> = [];
  for (const page of pages) {
    raw.push({ kind: "page", url: page.url, title: page.title, source: "" });
  }
  if (includeLinks) {
    for (const page of pages) {
      for (const link of page.links) {
        if (seenLinks.has(link)) continue;
        seenLinks.add(link);
        raw.push({ kind: "link", url: link, title: "", source: page.url });
      }
    }
  }
  return raw.map((row, i) => ({ ...row, index: i + 1 }));
}

function csvCell(value: string | number): string {
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** 结果行导出 CSV：header 为 5 列（序号 / 类型 / URL / 标题 / 来源）的本地化列名 */
export function urlCollectRowsToCsv(rows: UrlCollectRow[], header: string[]): string {
  const lines = [header.map(csvCell).join(",")];
  for (const row of rows) {
    lines.push([row.index, row.kind, row.url, row.title, row.source].map(csvCell).join(","));
  }
  return lines.join("\n");
}

/** 结果行导出 TXT：每行一个 URL（按出现顺序，已去重） */
export function urlCollectRowsToTxt(rows: UrlCollectRow[]): string {
  return rows.map((row) => row.url).join("\n");
}
