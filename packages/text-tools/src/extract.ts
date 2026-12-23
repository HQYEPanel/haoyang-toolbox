/** 从一段文字里提取邮箱与网址（只处理输入文本，不联网）。 */

function uniqueKeep(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const key = item.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
    if (out.length >= 200) break;
  }
  return out;
}

export interface ExtractedLinks {
  emails: string[];
  urls: string[];
}

/** 提取文本中的邮箱和网址（去重，最多各 200 条；www. 开头补齐 https://）。 */
export function extractFromText(text: string): ExtractedLinks {
  const emails = uniqueKeep(text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) ?? []);
  const urls = uniqueKeep(
    (text.match(/https?:\/\/[^\s<>"'，。]+|www\.[^\s<>"'，。]+/gi) ?? []).map((item) =>
      item.toLowerCase().startsWith("http") ? item : `https://${item}`,
    ),
  );
  return { emails, urls };
}
