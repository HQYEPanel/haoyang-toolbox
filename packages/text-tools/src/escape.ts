/** URL / HTML 实体 / Unicode 转义 的编码与解码（纯本地文本处理）。 */

const HTML_NAMED: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: "\u00A0",
  copy: "©",
  reg: "®",
  trade: "™",
  hellip: "…",
  mdash: "—",
  ndash: "–",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  times: "×",
  divide: "÷",
  deg: "°",
  plusmn: "±",
};

/** URL 编码：encodeURIComponent，并把空格编码为 `+`。 */
export function encodeUrl(text: string): string {
  return encodeURIComponent(text).replace(/%20/g, "+");
}

/** URL 解码：`+` 视作空格；非法百分号转义抛错。 */
export function decodeUrl(text: string): string {
  return decodeURIComponent(text.replace(/\+/g, "%20"));
}

/** HTML 实体编码：转义 `& < > " '`。 */
export function encodeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** HTML 实体解码：支持十进制、十六进制与 20 个常见命名实体，未知实体会保留。 */
export function decodeHtml(text: string): string {
  return text.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (match, body: string) => {
    try {
      if (body[0] === "#") {
        const code = body[1] === "x" || body[1] === "X" ? parseInt(body.slice(2), 16) : Number(body.slice(1));
        if (!Number.isInteger(code) || code < 0 || code > 0x10ffff) return match;
        return String.fromCodePoint(code);
      }
      return Object.prototype.hasOwnProperty.call(HTML_NAMED, body) ? HTML_NAMED[body]! : match;
    } catch {
      return match;
    }
  });
}

/** Unicode 转义：非 ASCII 字符转 `\uXXXX`（辅助平面用 `\u{...}`），ASCII 原样保留。 */
export function encodeUnicode(text: string): string {
  return Array.from(text, (ch) => {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp < 128) return ch;
    if (cp <= 0xffff) return `\\u${cp.toString(16).padStart(4, "0")}`;
    return `\\u{${cp.toString(16)}}`;
  }).join("");
}

/** 还原 `\uXXXX`、`\u{...}` 与 `\xXX` 转义；其他字符保持原样。 */
export function decodeUnicode(text: string): string {
  return text
    .replace(/\\u\{([0-9a-fA-F]+)\}/g, (match, hex: string) => {
      const code = parseInt(hex, 16);
      if (!Number.isFinite(code) || code > 0x10ffff) return match;
      return String.fromCodePoint(code);
    })
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\x([0-9a-fA-F]{2})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)));
}
