/** JS / CSS / HTML 代码的缩进美化与压缩（基于字符状态机的轻量实现，不做语法校验）。 */

export type CodeKind = "js" | "css" | "html";

function indentLine(level: number): string {
  return "  ".repeat(Math.max(0, level));
}

/** 按语言美化代码；HTML 保留文本节点，JS 保留字符串、模板、注释与正则字面量内容。 */
export function formatCode(text: string, kind: CodeKind): string {
  if (kind === "html") return formatHtml(text);
  if (kind === "css") return formatCss(text);
  return formatJs(text);
}

/** 按语言压缩代码；JS 去掉注释与字面量外空白，CSS/HTML 去掉注释与折叠空白。 */
export function minifyCode(text: string, kind: CodeKind): string {
  if (kind === "html") return minifyHtml(text);
  if (kind === "css") return minifyCss(text);
  return minifyJs(text);
}

/** 用私用区占位符保护 CSS 字符串字面量并去掉注释，避免引号内的符号被当作结构。 */
function maskCss(src: string): { text: string; strings: string[] } {
  const strings: string[] = [];
  let out = "";
  let i = 0;
  while (i < src.length) {
    const ch = src[i] ?? "";
    const next = src[i + 1] ?? "";
    if (ch === "/" && next === "*") {
      const end = src.indexOf("*/", i + 2);
      i = end === -1 ? src.length : end + 2;
      continue;
    }
    if (ch === '"' || ch === "'") {
      let j = i + 1;
      let escape = false;
      while (j < src.length) {
        const c = src[j] ?? "";
        if (!escape && c === ch) {
          j += 1;
          break;
        }
        if (!escape && c === "\n") break;
        escape = !escape && c === "\\";
        j += 1;
      }
      out += `\uE000${strings.length}\uE001`;
      strings.push(src.slice(i, j));
      i = j;
      continue;
    }
    out += ch;
    i += 1;
  }
  return { text: out, strings };
}

function unmaskCss(text: string, strings: string[]): string {
  return text.replace(/\uE000(\d+)\uE001/g, (_, index: string) => strings[Number(index)] ?? "");
}

function formatCss(src: string): string {
  const { text, strings } = maskCss(src);
  const compact = text.replace(/\s+/g, " ").trim();
  let out = "";
  let indent = 0;
  for (const ch of compact) {
    if (ch === "{") {
      out += " {\n";
      indent += 1;
      out += indentLine(indent);
    } else if (ch === "}") {
      indent = Math.max(0, indent - 1);
      out = out.replace(/\s+$/, "");
      out += `\n${indentLine(indent)}}\n${indentLine(indent)}`;
    } else if (ch === ";") {
      out += ";\n" + indentLine(indent);
    } else if (ch === ",") {
      out += ", ";
    } else {
      out += ch;
    }
  }
  return unmaskCss(out.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim(), strings) + "\n";
}

function minifyCss(src: string): string {
  const { text, strings } = maskCss(src);
  const compact = text
    .replace(/\s+/g, " ")
    .replace(/\s*([{}:;,>])\s*/g, "$1")
    .replace(/;}/g, "}")
    .trim();
  return unmaskCss(compact, strings);
}

/** HTML 分词：标签内引号中的 `>` 不结束标签，文本中的 `<` 不当作标签起点。 */
function htmlTokens(src: string): string[] {
  const tokens: string[] = [];
  let text = "";
  let i = 0;
  const flush = () => {
    if (text) {
      tokens.push(text);
      text = "";
    }
  };
  while (i < src.length) {
    const ch = src[i] ?? "";
    const next = src[i + 1] ?? "";
    if (ch !== "<" || !/[A-Za-z/!?]/.test(next)) {
      text += ch;
      i += 1;
      continue;
    }
    flush();
    let j = i + 1;
    let quote: string | null = null;
    while (j < src.length) {
      const c = src[j] ?? "";
      if (quote) {
        if (c === quote) quote = null;
      } else if (c === '"' || c === "'") {
        quote = c;
      } else if (c === ">") {
        j += 1;
        break;
      }
      j += 1;
    }
    tokens.push(src.slice(i, j));
    i = j;
  }
  flush();
  return tokens;
}

function formatHtml(src: string): string {
  const tokens = htmlTokens(src);
  const voidTags = /<(!DOCTYPE|area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)\b/i;
  let indent = 0;
  const lines: string[] = [];
  for (const token of tokens) {
    if (token.startsWith("</")) {
      indent = Math.max(0, indent - 1);
      lines.push(indentLine(indent) + token);
    } else if (
      token.startsWith("<") &&
      !token.startsWith("<!") &&
      !token.startsWith("<?") &&
      !token.endsWith("/>") &&
      !voidTags.test(token)
    ) {
      lines.push(indentLine(indent) + token);
      indent += 1;
    } else if (token.startsWith("<")) {
      lines.push(indentLine(indent) + token);
    } else {
      const text = token.trim();
      if (text) lines.push(indentLine(indent) + text);
    }
  }
  return lines.join("\n") + "\n";
}

function minifyHtml(src: string): string {
  return src
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/>\s+</g, "><")
    .replace(/\s+/g, " ")
    .trim();
}

const REGEX_AFTER_CHAR = "=(:,[!&|?{};+-*%^~<>";
const REGEX_AFTER_WORD =
  /(?:^|[^\w$])(return|typeof|instanceof|in|of|new|delete|void|throw|case|do|else|yield|await)$/;

/** 根据已输出内容推断 `/` 是正则字面量起点还是除号。 */
function canStartRegex(out: string): boolean {
  const trimmed = out.replace(/\s+$/, "");
  if (!trimmed) return true;
  const last = trimmed[trimmed.length - 1] ?? "";
  if (REGEX_AFTER_CHAR.includes(last)) return true;
  return REGEX_AFTER_WORD.test(trimmed);
}

/** 从 src[start] 的 `/` 开始消费一个正则字面量，返回结束下标（不含标志位）。 */
function scanRegex(src: string, start: number): number {
  let j = start + 1;
  let inClass = false;
  while (j < src.length) {
    const c = src[j] ?? "";
    if (c === "\\") {
      j += 2;
      continue;
    }
    if (c === "\n" || c === "\r") break;
    if (c === "[") inClass = true;
    else if (c === "]") inClass = false;
    else if (c === "/" && !inClass) return j + 1;
    j += 1;
  }
  return j;
}

function formatJs(src: string): string {
  let out = "";
  let indent = 0;
  let i = 0;
  let quote: string | null = null;
  let escape = false;
  let lineStart = true;

  function pushNewline(): void {
    out += "\n" + indentLine(indent);
    lineStart = true;
  }

  while (i < src.length) {
    const ch = src[i] ?? "";
    const next = src[i + 1] ?? "";
    if (quote) {
      out += ch;
      if (!escape && ch === quote) quote = null;
      escape = !escape && ch === "\\";
      i += 1;
      continue;
    }
    if (ch === "/" && next === "/") {
      const end = src.indexOf("\n", i);
      out += src.slice(i, end === -1 ? src.length : end).trimEnd();
      i = end === -1 ? src.length : end;
      continue;
    }
    if (ch === "/" && next === "*") {
      const end = src.indexOf("*/", i + 2);
      out += src.slice(i, end === -1 ? src.length : end + 2);
      i = end === -1 ? src.length : end + 2;
      continue;
    }
    if (ch === "/" && canStartRegex(out)) {
      const end = scanRegex(src, i);
      out += src.slice(i, end);
      i = end;
      lineStart = false;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === "`") {
      quote = ch;
      out += ch;
      escape = false;
      lineStart = false;
      i += 1;
      continue;
    }
    if (ch === "{") {
      out = out.trimEnd();
      out += " {";
      indent += 1;
      i += 1;
      pushNewline();
      continue;
    }
    if (ch === "}") {
      indent = Math.max(0, indent - 1);
      out = out.trimEnd();
      out += "\n" + indentLine(indent) + "}";
      i += 1;
      if (src[i] === ";") {
        out += ";";
        i += 1;
      }
      pushNewline();
      continue;
    }
    if (ch === ";") {
      out += ";";
      i += 1;
      pushNewline();
      continue;
    }
    if (ch === "\n" || ch === "\r") {
      i += 1;
      continue;
    }
    if (ch === " " || ch === "\t") {
      if (!lineStart && !out.endsWith(" ") && !out.endsWith("\n")) out += " ";
      i += 1;
      continue;
    }
    out += ch;
    lineStart = false;
    i += 1;
  }
  return out.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
}

function minifyJs(src: string): string {
  let out = "";
  let i = 0;
  let quote: string | null = null;
  let escape = false;
  while (i < src.length) {
    const ch = src[i] ?? "";
    const next = src[i + 1] ?? "";
    if (quote) {
      out += ch;
      if (!escape && ch === quote) quote = null;
      escape = !escape && ch === "\\";
      i += 1;
      continue;
    }
    if (ch === "/" && next === "/") {
      const end = src.indexOf("\n", i);
      i = end === -1 ? src.length : end;
      continue;
    }
    if (ch === "/" && next === "*") {
      const end = src.indexOf("*/", i + 2);
      i = end === -1 ? src.length : end + 2;
      continue;
    }
    if (ch === "/" && canStartRegex(out)) {
      const end = scanRegex(src, i);
      if (/[\w$]$/.test(out)) out += " ";
      out += src.slice(i, end);
      i = end;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === "`") {
      quote = ch;
      out += ch;
      escape = false;
      i += 1;
      continue;
    }
    if (/\s/.test(ch)) {
      const prev = out[out.length - 1] ?? "";
      if (out && /[\w$]/.test(prev) && /[\w$]/.test(next)) out += " ";
      else if ((prev === "+" || prev === "-") && next === prev) out += " ";
      i += 1;
      continue;
    }
    out += ch;
    i += 1;
  }
  return out.trim();
}
