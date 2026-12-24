/** 剪贴板查看辅助（纯函数）：文本统计、摘要截断与剪贴板条目类型选择。 */

export type ClipboardItemKind = "text" | "image" | "none";

export interface ClipboardTextStats {
  /** 字符数（按 Unicode 码点） */
  chars: number;
  /** 去掉空白后的字符数 */
  charsNoSpace: number;
  lines: number;
  words: number;
  /** UTF-8 字节数 */
  bytes: number;
}

const encoder = new TextEncoder();

export function clipboardTextStats(text: string): ClipboardTextStats {
  if (!text) return { chars: 0, charsNoSpace: 0, lines: 0, words: 0, bytes: 0 };
  const chars = [...text];
  let charsNoSpace = 0;
  for (const ch of chars) if (!/\s/.test(ch)) charsNoSpace += 1;
  const trimmed = text.trim();
  return {
    chars: chars.length,
    charsNoSpace,
    lines: text.split(/\r\n|\r|\n/).length,
    words: trimmed ? trimmed.split(/\s+/).length : 0,
    bytes: encoder.encode(text).length,
  };
}

/** 生成单行摘要：折叠空白，超出 max 个字符时截断并追加省略号。 */
export function clipboardSnippet(text: string, max = 80): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (max <= 0) return "";
  const chars = [...flat];
  if (chars.length <= max) return flat;
  return `${chars.slice(0, max).join("")}…`;
}

/** 从 ClipboardItem.types 中挑选要读取的类型：优先纯文本，其次 PNG 图片。 */
export function pickClipboardKind(types: readonly string[]): ClipboardItemKind {
  const lower = types.map((item) => item.toLowerCase());
  if (lower.includes("text/plain")) return "text";
  if (lower.includes("image/png")) return "image";
  return "none";
}
