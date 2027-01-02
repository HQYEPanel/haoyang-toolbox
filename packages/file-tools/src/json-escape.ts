/**
 * JSON 转义 / 反转义（纯本地文本处理）：
 * - 转义：校验并压缩 JSON，再转成可嵌入 Java / JS / Go / C# 等代码的双引号字符串字面量；
 * - 反转义：还原 `\" \\ \/ \b \f \n \r \t \v \0 \uXXXX \xXX` 等转义序列。
 */

export type JsonEscapeError = "empty" | "invalid" | "too-large";

export interface JsonEscapeResult {
  ok: boolean;
  text: string;
  error?: JsonEscapeError;
}

export const JSON_ESCAPE_MAX_INPUT = 1_000_000;

function escapeBody(text: string): string {
  let out = "";
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    switch (ch) {
      case "\\":
        out += "\\\\";
        break;
      case '"':
        out += '\\"';
        break;
      case "\n":
        out += "\\n";
        break;
      case "\r":
        out += "\\r";
        break;
      case "\t":
        out += "\\t";
        break;
      case "\b":
        out += "\\b";
        break;
      case "\f":
        out += "\\f";
        break;
      default:
        if (code < 0x20 || code === 0x2028 || code === 0x2029) {
          out += "\\u" + code.toString(16).padStart(4, "0");
        } else {
          out += ch;
        }
    }
  }
  return out;
}

/** 转义：输入合法 JSON，输出带双引号的转义字符串字面量（内部已压缩为单行）。 */
export function escapeJsonText(input: string): JsonEscapeResult {
  if (!input.trim()) return { ok: false, text: "", error: "empty" };
  if (input.length > JSON_ESCAPE_MAX_INPUT) return { ok: false, text: "", error: "too-large" };
  let compact: string;
  try {
    compact = JSON.stringify(JSON.parse(input));
  } catch {
    return { ok: false, text: "", error: "invalid" };
  }
  if (compact === undefined) return { ok: false, text: "", error: "invalid" };
  return { ok: true, text: '"' + escapeBody(compact) + '"' };
}

/** 反转义：接受带引号或不带引号的转义文本，还原为原始文本（不要求结果为合法 JSON）。 */
export function unescapeJsonText(input: string): JsonEscapeResult {
  if (!input.trim()) return { ok: false, text: "", error: "empty" };
  if (input.length > JSON_ESCAPE_MAX_INPUT) return { ok: false, text: "", error: "too-large" };
  let source = input.trim();
  if (
    source.length >= 2 &&
    ((source.startsWith('"') && source.endsWith('"')) ||
      (source.startsWith("'") && source.endsWith("'")) ||
      (source.startsWith("`") && source.endsWith("`")))
  ) {
    source = source.slice(1, -1);
  }
  let out = "";
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    if (ch !== "\\") {
      out += ch;
      continue;
    }
    i += 1;
    if (i >= source.length) return { ok: false, text: "", error: "invalid" };
    const esc = source[i];
    switch (esc) {
      case '"':
        out += '"';
        break;
      case "'":
        out += "'";
        break;
      case "`":
        out += "`";
        break;
      case "\\":
        out += "\\";
        break;
      case "/":
        out += "/";
        break;
      case "b":
        out += "\b";
        break;
      case "f":
        out += "\f";
        break;
      case "n":
        out += "\n";
        break;
      case "r":
        out += "\r";
        break;
      case "t":
        out += "\t";
        break;
      case "v":
        out += "\v";
        break;
      case "0":
        out += "\0";
        break;
      case "u": {
        const hex = source.slice(i + 1, i + 5);
        if (!/^[0-9a-fA-F]{4}$/.test(hex)) return { ok: false, text: "", error: "invalid" };
        out += String.fromCharCode(parseInt(hex, 16));
        i += 4;
        break;
      }
      case "x": {
        const hex = source.slice(i + 1, i + 3);
        if (!/^[0-9a-fA-F]{2}$/.test(hex)) return { ok: false, text: "", error: "invalid" };
        out += String.fromCharCode(parseInt(hex, 16));
        i += 2;
        break;
      }
      default:
        return { ok: false, text: "", error: "invalid" };
    }
  }
  return { ok: true, text: out };
}
