/** UTM 推广链接：在保留原有参数与锚点的基础上设置 utm_source / medium / campaign / term / content。 */

export interface UtmFields {
  source: string;
  medium: string;
  campaign: string;
  term: string;
  content: string;
}

/** 原始网址为空抛 "empty"；补全协议后交给 URL 解析（非法地址会抛错）；字段为空会移除同名 utm 参数。 */
export function buildUtm(base: string, fields: UtmFields): string {
  const raw = base.trim();
  if (!raw) throw new Error("empty");
  const href = /^[a-zA-Z][a-zA-Z\d+.-]*:/.test(raw) ? raw : `https://${raw}`;
  const url = new URL(href);
  const pairs: [string, string][] = [
    ["utm_source", fields.source],
    ["utm_medium", fields.medium],
    ["utm_campaign", fields.campaign],
    ["utm_term", fields.term],
    ["utm_content", fields.content],
  ];
  for (const [key, value] of pairs) {
    const trimmed = value.trim();
    if (trimmed) url.searchParams.set(key, trimmed);
    else url.searchParams.delete(key);
  }
  return url.toString();
}
