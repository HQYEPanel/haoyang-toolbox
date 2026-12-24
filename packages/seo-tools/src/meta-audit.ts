/**
 * Meta 标签优化分析（纯函数，SEO）：解析 HTML 源码，检查标题 / 描述 / H1 / canonical / 视口 / 编码 /
 * 语言 / Open Graph / Twitter Card / 图片 alt / 结构化数据（JSON-LD），给出逐项结论与评分。
 */

export type AuditStatus = "pass" | "warn" | "fail";

export interface AuditCheck {
  /** 检查项 id：title | description | h1 | canonical | viewport | charset | lang | og | twitter | imgAlt | jsonld */
  id: string;
  status: AuditStatus;
  /** 供展示的简短值：标题 / 描述为字符数，h1 为数量，imgAlt 为「缺失数/总数」，其余为原始值或逗号分隔的标记 */
  value: string;
  /** 原始文本（标题 / 描述内容等，可能为空），仅供展示 */
  detail: string;
}

export interface MetaAuditResult {
  score: number;
  checks: AuditCheck[];
  stats: {
    titleLength: number;
    descriptionLength: number;
    h1: number;
    images: number;
    missingAlt: number;
    links: number;
    externalLinks: number;
  };
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

function decodeEntities(text: string): string {
  return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, body: string) => {
    if (body.startsWith("#x") || body.startsWith("#X")) {
      const code = parseInt(body.slice(2), 16);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    if (body.startsWith("#")) {
      const code = Number(body.slice(1));
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    const key = body.toLowerCase();
    return Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, key) ? NAMED_ENTITIES[key]! : match;
  });
}

function parseAttributes(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(source))) {
    const name = m[1].toLowerCase();
    if (Object.prototype.hasOwnProperty.call(attrs, name)) continue;
    attrs[name] = decodeEntities((m[2] ?? m[3] ?? m[4] ?? "").trim());
  }
  return attrs;
}

/** 返回指定标签的全部属性源串；引号内的 > 不会截断标签。 */
function tagSources(source: string, tag: string): string[] {
  const re = new RegExp(`<${tag}\\b((?:"[^"]*"|'[^']*'|[^'">])*)>`, "gi");
  const out: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(source))) out.push(m[1] ?? "");
  return out;
}

/** 去掉注释与脚本 / 样式等非正文块，避免其中的伪标签参与统计。 */
function stripNonContent(source: string): string {
  return source
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|noscript|template)\b(?:"[^"]*"|'[^']*'|[^'">])*>[\s\S]*?<\/\1\s*>/gi, "");
}

function charLength(text: string): number {
  return [...text].length;
}

function hostOf(url: string): string {
  try {
    const absolute = url.startsWith("//") ? `https:${url}` : url;
    return new URL(absolute).host.toLowerCase();
  } catch {
    return "";
  }
}

function checkTitle(title: string): AuditCheck {
  const length = charLength(title);
  if (length === 0) return { id: "title", status: "fail", value: "0", detail: "" };
  const status: AuditStatus = length >= 10 && length <= 60 ? "pass" : "warn";
  return { id: "title", status, value: String(length), detail: title };
}

function checkDescription(description: string): AuditCheck {
  const length = charLength(description);
  if (length === 0) return { id: "description", status: "fail", value: "0", detail: "" };
  const status: AuditStatus = length >= 50 && length <= 160 ? "pass" : "warn";
  return { id: "description", status, value: String(length), detail: description };
}

/** 分析一段 HTML 源码的 Meta / SEO 基础项；不完整 HTML 也可工作。 */
export function auditMeta(html: string): MetaAuditResult {
  const source = html ?? "";

  const titleOpen = /<title\b[^>]*>/i.exec(source);
  const titleRest = titleOpen ? source.slice(titleOpen.index + titleOpen[0].length) : "";
  const titleClose = titleRest ? /^([\s\S]*?)<\/title\s*>/i.exec(titleRest) : null;
  const title = titleClose ? decodeEntities(titleClose[1]).replace(/\s+/g, " ").trim() : "";

  const metas: Record<string, string>[] = tagSources(source, "meta").map(parseAttributes);

  const metaContent = (key: string): string => {
    const lower = key.toLowerCase();
    for (const attrs of metas) {
      const name = (attrs.name ?? "").toLowerCase();
      const property = (attrs.property ?? "").toLowerCase();
      if (name === lower || property === lower) return attrs.content ?? "";
    }
    return "";
  };

  const description = metaContent("description").trim();
  const charsetMeta = metas.find((attrs) => attrs.charset)?.charset ?? "";
  const httpEquiv = metas.find((attrs) => (attrs["http-equiv"] ?? "").toLowerCase() === "content-type")?.content ?? "";
  const charsetFromEquiv = /charset\s*=\s*([\w-]+)/i.exec(httpEquiv)?.[1] ?? "";
  const charset = (charsetMeta || charsetFromEquiv).trim();

  const htmlAttrSource = tagSources(source, "html")[0];
  const lang = htmlAttrSource ? (parseAttributes(htmlAttrSource).lang ?? "").trim() : "";

  const canonicalLink = (() => {
    for (const attrSource of tagSources(source, "link")) {
      const attrs = parseAttributes(attrSource);
      if ((attrs.rel ?? "").toLowerCase().split(/\s+/).includes("canonical")) return (attrs.href ?? "").trim();
    }
    return "";
  })();

  const viewport = metaContent("viewport").trim();

  // 统计类检查先剥离注释 / 脚本 / 样式，避免其中的伪标签被计入
  const visible = stripNonContent(source);
  const h1Count = (visible.match(/<h1\b/gi) ?? []).length;
  const imgTags = tagSources(visible, "img");
  let missingAlt = 0;
  for (const attrSource of imgTags) {
    const attrs = parseAttributes(attrSource);
    if (!(attrs.alt ?? "").trim()) missingAlt += 1;
  }

  const ogTitle = metaContent("og:title").trim();
  const ogDescription = metaContent("og:description").trim();
  const ogImage = metaContent("og:image").trim();
  const twitterCard = metaContent("twitter:card").trim();
  let jsonLdCount = 0;
  for (const attrSource of tagSources(source, "script")) {
    const type = (parseAttributes(attrSource).type ?? "").split(";")[0].trim().toLowerCase();
    if (type === "application/ld+json") jsonLdCount += 1;
  }

  // 链接统计：以 canonical / og:url 的 host 作为站内基准；无基准时 http(s) 外链全部记为外部
  const baseHost = hostOf(canonicalLink) || hostOf(metaContent("og:url").trim());
  let links = 0;
  let externalLinks = 0;
  for (const attrSource of tagSources(visible, "a")) {
    const href = (parseAttributes(attrSource).href ?? "").trim();
    if (!href) continue;
    links += 1;
    if (/^https?:\/\//i.test(href) || href.startsWith("//")) {
      const absolute = href.startsWith("//") ? `https:${href}` : href;
      const host = hostOf(absolute);
      if (!baseHost || host !== baseHost) externalLinks += 1;
    }
  }

  const ogParts = [ogTitle ? "title" : "", ogDescription ? "description" : "", ogImage ? "image" : ""].filter(Boolean);
  const ogCheck: AuditCheck = {
    id: "og",
    status: ogParts.length === 3 ? "pass" : "warn",
    value: ogParts.join(","),
    detail: ogTitle,
  };

  const checks: AuditCheck[] = [
    checkTitle(title),
    checkDescription(description),
    {
      id: "h1",
      status: h1Count === 1 ? "pass" : h1Count === 0 ? "fail" : "warn",
      value: String(h1Count),
      detail: "",
    },
    { id: "canonical", status: canonicalLink ? "pass" : "warn", value: canonicalLink, detail: "" },
    { id: "viewport", status: viewport ? "pass" : "fail", value: viewport, detail: "" },
    { id: "charset", status: charset ? "pass" : "warn", value: charset, detail: "" },
    { id: "lang", status: lang ? "pass" : "warn", value: lang, detail: "" },
    ogCheck,
    { id: "twitter", status: twitterCard ? "pass" : "warn", value: twitterCard, detail: "" },
    {
      id: "imgAlt",
      status: imgTags.length === 0 || missingAlt === 0 ? "pass" : "warn",
      value: `${missingAlt}/${imgTags.length}`,
      detail: "",
    },
    { id: "jsonld", status: jsonLdCount > 0 ? "pass" : "warn", value: String(jsonLdCount), detail: "" },
  ];

  const points = checks.reduce((sum, item) => sum + (item.status === "pass" ? 1 : item.status === "warn" ? 0.5 : 0), 0);
  const score = Math.round((points / checks.length) * 100);

  return {
    score,
    checks,
    stats: {
      titleLength: charLength(title),
      descriptionLength: charLength(description),
      h1: h1Count,
      images: imgTags.length,
      missingAlt,
      links,
      externalLinks,
    },
  };
}
