/** robots.txt 生成（纯函数）：按 User-agent 规则组输出 Allow / Disallow / Crawl-delay 与 Sitemap，内置常见预设。 */

export interface RobotsGroup {
  userAgent: string;
  allow: string[];
  disallow: string[];
  crawlDelay: number | null;
}

export interface RobotsConfig {
  groups: RobotsGroup[];
  sitemaps: string[];
}

export type RobotsPresetId = "allow-all" | "block-all" | "wordpress";

/** 规范化路径：只为非空值补前导 /；去首尾空白，保留通配符 * 与结尾 $。 */
export function normalizeRobotsPath(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

/** 解析多行路径（忽略空行与 # 注释），逐行规范化并去重。 */
export function parsePathList(input: string): string[] {
  const out: string[] = [];
  for (const rawLine of input.replace(/\r\n?/g, "\n").split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const path = normalizeRobotsPath(line);
    if (path && !out.includes(path)) out.push(path);
  }
  return out;
}

/** 解析多行 Sitemap 地址，忽略空行与注释并去重。 */
export function parseSitemapList(input: string): string[] {
  const out: string[] = [];
  for (const rawLine of input.replace(/\r\n?/g, "\n").split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    if (!out.includes(line)) out.push(line);
  }
  return out;
}

/** User-agent 名称去空白；留空回退为 *。 */
export function normalizeUserAgent(value: string): string {
  const compact = value.trim().replace(/\s+/g, "");
  return compact || "*";
}

/** 生成 robots.txt 文本（组间空行分隔，末尾保留单个换行）。 */
export function buildRobotsTxt(config: RobotsConfig): string {
  const blocks: string[] = [];
  for (const group of config.groups) {
    const lines: string[] = [`User-agent: ${normalizeUserAgent(group.userAgent)}`];
    for (const allow of group.allow) {
      const path = normalizeRobotsPath(allow);
      if (path) lines.push(`Allow: ${path}`);
    }
    for (const disallow of group.disallow) {
      const path = normalizeRobotsPath(disallow);
      if (path) lines.push(`Disallow: ${path}`);
    }
    if (group.crawlDelay !== null && Number.isFinite(group.crawlDelay) && group.crawlDelay > 0) {
      lines.push(`Crawl-delay: ${Math.max(1, Math.trunc(group.crawlDelay))}`);
    }
    blocks.push(lines.join("\n"));
  }
  const sitemaps = config.sitemaps.map((item) => item.trim()).filter(Boolean);
  if (sitemaps.length > 0) {
    blocks.push(sitemaps.map((url) => `Sitemap: ${url}`).join("\n"));
  }
  return blocks.length > 0 ? `${blocks.join("\n\n")}\n` : "User-agent: *\nAllow: /\n";
}

/** 常见预设：全部允许、全部禁止、WordPress 常见优化。 */
export function robotsPreset(id: RobotsPresetId): RobotsConfig {
  if (id === "block-all") {
    return { groups: [{ userAgent: "*", allow: [], disallow: ["/"], crawlDelay: null }], sitemaps: [] };
  }
  if (id === "wordpress") {
    return {
      groups: [
        {
          userAgent: "*",
          allow: ["/wp-admin/admin-ajax.php"],
          disallow: ["/wp-admin/", "/wp-login.php", "/readme.html", "/xmlrpc.php", "/wp-content/plugins/", "/trackback/"],
          crawlDelay: null,
        },
      ],
      sitemaps: [],
    };
  }
  return { groups: [{ userAgent: "*", allow: ["/"], disallow: [], crawlDelay: null }], sitemaps: [] };
}
