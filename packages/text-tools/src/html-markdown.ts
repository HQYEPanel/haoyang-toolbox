/**
 * HTML → Markdown 转换（纯函数，无 DOM 依赖）。
 * 支持常见结构：h1–h6、p/div、ul/ol/li、blockquote、pre/code、a、img、strong/em/del、hr、br、table、实体解码；
 * script / style / head 等非正文内容会被跳过。Markdown → HTML 直接使用 renderMarkdown。
 */

import { decodeHtml } from "./escape";
import { renderMarkdown } from "./markdown";

interface TextNode {
  type: "text";
  text: string;
}

interface ElementNode {
  type: "el";
  tag: string;
  attrs: Record<string, string>;
  children: HNode[];
}

type HNode = TextNode | ElementNode;

const VOID_TAGS = new Set([
  "area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr",
]);
const RAW_TAGS = new Set(["script", "style", "noscript", "template", "svg", "math"]);

function parseAttrs(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(source))) {
    const name = m[1].toLowerCase();
    const value = m[2] ?? m[3] ?? m[4] ?? "";
    if (!Object.prototype.hasOwnProperty.call(attrs, name)) attrs[name] = decodeHtml(value);
  }
  return attrs;
}

function parseHtml(html: string): HNode[] {
  const root: ElementNode = { type: "el", tag: "#root", attrs: {}, children: [] };
  const stack: ElementNode[] = [root];
  const tokenRe =
    /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<![^>]*>|<\?[\s\S]*?\?>|<\/\s*([a-zA-Z][\w:-]*)\s*>|<\s*([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/g;
  let last = 0;
  let m: RegExpExecArray | null;
  const pushText = (raw: string): void => {
    if (!raw) return;
    stack[stack.length - 1].children.push({ type: "text", text: raw });
  };
  while ((m = tokenRe.exec(html))) {
    if (m.index > last) pushText(html.slice(last, m.index));
    last = tokenRe.lastIndex;
    if (m[1]) {
      const tag = m[1].toLowerCase();
      for (let i = stack.length - 1; i >= 1; i -= 1) {
        if (stack[i].tag === tag) {
          stack.length = i;
          break;
        }
      }
      continue;
    }
    if (!m[2]) continue;
    const tag = m[2].toLowerCase();
    const attrSource = m[3] ?? "";
    if (RAW_TAGS.has(tag)) {
      // 跳过原始文本标签的内容（脚本 / 样式可能包含尖括号）
      const closeRe = new RegExp(`</\\s*${tag}\\s*>`, "i");
      const rest = html.slice(tokenRe.lastIndex);
      const close = closeRe.exec(rest);
      if (close) {
        tokenRe.lastIndex += close.index + close[0].length;
        last = tokenRe.lastIndex;
      } else {
        last = html.length;
        tokenRe.lastIndex = html.length;
      }
      continue;
    }
    const node: ElementNode = {
      type: "el",
      tag,
      attrs: parseAttrs(attrSource),
      children: [],
    };
    stack[stack.length - 1].children.push(node);
    const selfClosing = /\/\s*$/.test(attrSource) || VOID_TAGS.has(tag);
    if (!selfClosing) stack.push(node);
  }
  if (last < html.length) pushText(html.slice(last));
  return root.children;
}

function rawText(nodes: HNode[]): string {
  let out = "";
  for (const node of nodes) {
    if (node.type === "text") out += decodeHtml(node.text);
    else if (node.tag === "br") out += "\n";
    else out += rawText(node.children);
  }
  return out;
}

function collapse(text: string): string {
  return text.replace(/[\t\r\n ]+/g, " ");
}

function inline(nodes: HNode[]): string {
  return nodes.map(renderNode).join("");
}

function wrapCode(text: string): string {
  const ticks = text.includes("`") ? "``" : "`";
  return `${ticks}${text}${ticks}`;
}

const CONTROL_RE = /[\u0000-\u001f\u007f]/g;
const SAFE_IMAGE_DATA_RE = /^data:image\/(?:png|jpe?g|gif|webp|avif);base64,/i;

/** 过滤可执行或嵌入脚本的链接目标；data: 仅允许 img 使用位图 base64。 */
function safeUrl(raw: string, allowImageData = false): string {
  const cleaned = raw.replace(CONTROL_RE, "").trim();
  if (!cleaned) return "";
  const lower = cleaned.toLowerCase();
  if (lower.startsWith("javascript:") || lower.startsWith("vbscript:")) return "";
  if (lower.startsWith("data:")) {
    return allowImageData && SAFE_IMAGE_DATA_RE.test(cleaned) ? cleaned : "";
  }
  return cleaned;
}

/** Markdown 链接目标：含空白或括号时用尖括号包裹，避免被截断。 */
function mdUrl(url: string): string {
  if (/[\s()<>]/.test(url)) return `<${url.replace(/</g, "%3C").replace(/>/g, "%3E")}>`;
  return url;
}

function renderList(node: ElementNode, ordered: boolean): string {
  const lines: string[] = [];
  let index = 1;
  for (const child of node.children) {
    if (child.type !== "el" || child.tag !== "li") {
      if (child.type === "el" && (child.tag === "ul" || child.tag === "ol")) {
        lines.push(renderList(child, child.tag === "ol").trimEnd());
      }
      continue;
    }
    const mainParts: HNode[] = [];
    const nested: ElementNode[] = [];
    for (const c of child.children) {
      if (c.type === "el" && (c.tag === "ul" || c.tag === "ol")) nested.push(c);
      else mainParts.push(c);
    }
    const text = inline(mainParts).replace(/[ \t]*\n[\s]*/g, " ").replace(/\s+/g, " ").trim();
    lines.push(`${ordered ? `${index}.` : "-"} ${text}`);
    for (const sub of nested) {
      const subText = renderList(sub, sub.tag === "ol").trim();
      for (const line of subText.split("\n")) {
        if (line.trim()) lines.push(`  ${line}`);
      }
    }
    index += 1;
  }
  return `\n\n${lines.join("\n")}\n\n`;
}

function renderTable(node: ElementNode): string {
  const rows: string[][] = [];
  const walk = (n: ElementNode): void => {
    if (n.tag === "tr") {
      const cells: string[] = [];
      for (const c of n.children) {
        if (c.type === "el" && (c.tag === "td" || c.tag === "th")) {
          cells.push(inline(c.children).replace(/\s+/g, " ").replace(/\|/g, "\\|").trim());
        }
      }
      if (cells.length > 0) rows.push(cells);
      return;
    }
    for (const c of n.children) if (c.type === "el") walk(c);
  };
  walk(node);
  if (rows.length === 0) return "";
  const width = Math.max(...rows.map((row) => row.length));
  const padded = rows.map((row) => [...row, ...Array.from({ length: width - row.length }, () => "")]);
  const lines = [
    `| ${padded[0].join(" | ")} |`,
    `| ${Array.from({ length: width }, () => "---").join(" | ")} |`,
    ...padded.slice(1).map((row) => `| ${row.join(" | ")} |`),
  ];
  return `\n\n${lines.join("\n")}\n\n`;
}

function renderNode(node: HNode): string {
  if (node.type === "text") {
    return collapse(decodeHtml(node.text))
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }
  const tag = node.tag;

  if (/^h[1-6]$/.test(tag)) {
    const level = Number(tag[1]);
    const text = inline(node.children).replace(/\s+/g, " ").trim();
    if (!text) return "";
    return `\n\n${"#".repeat(level)} ${text}\n\n`;
  }
  switch (tag) {
    case "br":
      return "\n";
    case "hr":
      return "\n\n---\n\n";
    case "strong":
    case "b": {
      const text = inline(node.children).trim();
      return text ? `**${text}**` : "";
    }
    case "em":
    case "i": {
      const text = inline(node.children).trim();
      return text ? `*${text}*` : "";
    }
    case "del":
    case "s":
    case "strike": {
      const text = inline(node.children).trim();
      return text ? `~~${text}~~` : "";
    }
    case "code": {
      const text = rawText(node.children);
      return text ? wrapCode(text) : "";
    }
    case "pre": {
      const code = rawText(node.children).replace(/\n+$/, "");
      if (!code) return "";
      return `\n\n\`\`\`\n${code}\n\`\`\`\n\n`;
    }
    case "a": {
      const href = safeUrl(node.attrs.href ?? "");
      const text = inline(node.children).replace(/\s+/g, " ").trim();
      if (!href) return text;
      return `[${text || href}](${mdUrl(href)})`;
    }
    case "img": {
      const src = safeUrl(node.attrs.src ?? "", true);
      const alt = (node.attrs.alt ?? "").replace(/\s+/g, " ").trim().replace(/[\[\]]/g, "\\$&");
      if (!src) return alt;
      return `![${alt}](${mdUrl(src)})`;
    }
    case "ul":
      return renderList(node, false);
    case "ol":
      return renderList(node, true);
    case "blockquote": {
      const inner = inline(node.children).trim();
      if (!inner) return "";
      const quoted = inner
        .split("\n")
        .map((line) => (line.trim() ? `> ${line.trim()}` : ">"))
        .join("\n");
      return `\n\n${quoted}\n\n`;
    }
    case "table":
      return renderTable(node);
    case "p":
    case "div":
    case "section":
    case "article":
    case "main":
    case "header":
    case "footer":
    case "aside":
    case "figure":
    case "figcaption":
    case "form":
    case "fieldset":
    case "details":
    case "summary": {
      const inner = inline(node.children);
      return inner.trim() ? `\n\n${inner.trim()}\n\n` : "";
    }
    case "head":
    case "meta":
    case "link":
    case "title":
    case "script":
    case "style":
    case "noscript":
    case "template":
    case "svg":
    case "math":
      return "";
    default:
      return inline(node.children);
  }
}

function findBody(nodes: HNode[]): ElementNode | null {
  for (const node of nodes) {
    if (node.type !== "el") continue;
    if (node.tag === "body") return node;
    const found = findBody(node.children);
    if (found) return found;
  }
  return null;
}

/** 把 HTML 片段（或整页）转成 Markdown 文本；结果以单个换行结尾，空输入返回空串。 */
export function htmlToMarkdown(html: string): string {
  if (!html.trim()) return "";
  let nodes = parseHtml(html);
  const body = findBody(nodes);
  if (body) nodes = body.children;
  let out = inline(nodes);
  out = out
    .replace(/\u00a0/g, " ")
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/g, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return out ? `${out}\n` : "";
}

/** Markdown → HTML（复用 renderMarkdown 的安全渲染）。 */
export function markdownToHtml(markdown: string): string {
  return renderMarkdown(markdown);
}
