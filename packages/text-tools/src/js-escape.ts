/**
 * 传统 JavaScript escape / unescape 编码（纯本地）：
 * 保留 A-Z a-z 0-9 与 @ * _ + - . /，其余字符按 %XX（≤0xFF）或 %uXXXX 输出；
 * 解码时按 UTF-16 码元还原，非法序列原样保留。
 */

const SAFE_PATTERN = /^[A-Za-z0-9@*_+\-./]$/;

/** JS 旧版 escape()：把字符串编码为 %XX 与 %uXXXX 形式。 */
export function jsEscape(text: string): string {
  let out = "";
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;
    if (SAFE_PATTERN.test(ch)) {
      out += ch;
      continue;
    }
    const code = text.charCodeAt(i);
    if (code < 256) out += "%" + code.toString(16).toUpperCase().padStart(2, "0");
    else out += "%u" + code.toString(16).toUpperCase().padStart(4, "0");
  }
  return out;
}

/** JS 旧版 unescape()：还原 %XX 与 %uXXXX；不完整或非法转义保持原样。 */
export function jsUnescape(text: string): string {
  return text.replace(/%u([0-9a-fA-F]{4})|%([0-9a-fA-F]{2})/g, (_match, unicode: string | undefined, byte: string | undefined) =>
    String.fromCharCode(parseInt(unicode ?? byte ?? "0", 16))
  );
}

export const JS_ESCAPE_MAX_INPUT = 200_000;
