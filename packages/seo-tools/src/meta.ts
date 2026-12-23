/** 网页分享标签：按标题、摘要、链接、预览图与站点名生成 title / description / Open Graph / Twitter Card。 */

export interface MetaFields {
  title: string;
  description: string;
  url: string;
  image: string;
  site: string;
}

function escapeAttr(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** 生成可直接粘贴进 `<head>` 的 meta 标签（每行一个，空字段跳过；twitter:card 始终输出）。 */
export function buildMetaTags(fields: MetaFields): string {
  const title = fields.title.trim();
  const description = fields.description.trim();
  const url = fields.url.trim();
  const image = fields.image.trim();
  const site = fields.site.trim();
  const lines = [
    title ? `<title>${escapeAttr(title)}</title>` : "",
    description ? `<meta name="description" content="${escapeAttr(description)}" />` : "",
    title ? `<meta property="og:title" content="${escapeAttr(title)}" />` : "",
    description ? `<meta property="og:description" content="${escapeAttr(description)}" />` : "",
    url ? `<meta property="og:url" content="${escapeAttr(url)}" />` : "",
    image ? `<meta property="og:image" content="${escapeAttr(image)}" />` : "",
    site ? `<meta property="og:site_name" content="${escapeAttr(site)}" />` : "",
    `<meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}" />`,
    title ? `<meta name="twitter:title" content="${escapeAttr(title)}" />` : "",
    description ? `<meta name="twitter:description" content="${escapeAttr(description)}" />` : "",
    image ? `<meta name="twitter:image" content="${escapeAttr(image)}" />` : "",
  ];
  return lines.filter(Boolean).join("\n");
}
