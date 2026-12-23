/** JS / CSS / HTML 代码的缩进美化与压缩（基于字符状态机的轻量实现，不做语法校验）。 */

export type CodeKind = "js" | "css" | "html";

function indentLine(level: number): string {
  return "  ".repeat(Math.max(0, level));
}

/** 按语言美化代码；HTML 保留文本节点，JS 保留字符串、模板与注释内容。 */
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

function formatCss(src: string): string {
  const compact = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").trim();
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
  return out.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
}

function minifyCss(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, " ")
    .replace(/\s*([{}:;,>])\s*/g, "$1")
    .replace(/;}/g, "}")
    .trim();
}

function formatHtml(src: string): string {
  const tokens = src
    .replace(/>\s+</g, "><")
    .split(/(<[^>]+>)/)
    .filter((part) => part.length > 0);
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
    if (ch === "'" || ch === '"' || ch === "`") {
      quote = ch;
      out += ch;
      escape = false;
      i += 1;
      continue;
    }
    if (/\s/.test(ch)) {
      if (out && /[\w$]/.test(out[out.length - 1] ?? "") && /[\w$]/.test(next)) out += " ";
      i += 1;
      continue;
    }
    out += ch;
    i += 1;
  }
  return out.trim();
}
