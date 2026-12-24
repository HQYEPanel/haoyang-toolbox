/** XML 整理与 XML ↔ JSON 转换（解析使用浏览器 DOMParser，仅在本地运行）。 */

function escapeXml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const XML_TOKEN_RE = /<!\[CDATA\[[\s\S]*?\]\]>|<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<![^>]*>|<\/?[^>]+>/g;

/** 按标签层级把 XML 整理成缩进文本；注释 / CDATA / 处理指令整体保留，不再按 > 截断。空输入返回空串。 */
export function formatXml(input: string): string {
  const text = input.trim();
  if (!text) return "";
  const lines: string[] = [];
  let indent = 0;
  let last = 0;
  const pushText = (raw: string): void => {
    const piece = raw.trim();
    if (piece) lines.push(`${"  ".repeat(indent)}${piece}`);
  };
  for (const match of text.matchAll(XML_TOKEN_RE)) {
    const index = match.index ?? 0;
    if (index > last) pushText(text.slice(last, index));
    const token = match[0];
    if (token.startsWith("</")) {
      indent = Math.max(0, indent - 1);
      lines.push(`${"  ".repeat(indent)}${token}`);
    } else if (token.startsWith("<?") || token.startsWith("<!") || token.endsWith("/>")) {
      lines.push(`${"  ".repeat(indent)}${token}`);
    } else {
      lines.push(`${"  ".repeat(indent)}${token}`);
      indent += 1;
    }
    last = index + token.length;
  }
  if (last < text.length) pushText(text.slice(last));
  return `${lines.join("\n")}\n`;
}

function jsonToXmlNode(name: string, value: unknown): string {
  const tag = name.replace(/[^A-Za-z0-9._-]/g, "_") || "item";
  if (value === null || value === undefined) return `<${tag}/>`;
  if (Array.isArray(value)) return value.map((item) => jsonToXmlNode(tag, item)).join("");
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const attrs = Object.entries(obj).filter(([key]) => key.startsWith("@"));
    const kids = Object.entries(obj).filter(([key]) => !key.startsWith("@") && key !== "#text");
    const attr = attrs.map(([key, val]) => ` ${key.slice(1)}="${escapeXml(String(val))}"`).join("");
    const text = obj["#text"] == null ? "" : escapeXml(String(obj["#text"]));
    const inner = kids.map(([key, val]) => jsonToXmlNode(key, val)).join("") + text;
    if (!inner) return `<${tag}${attr}/>`;
    return `<${tag}${attr}>${inner}</${tag}>`;
  }
  return `<${tag}>${escapeXml(String(value))}</${tag}>`;
}

/** JSON 文本 → 带声明与缩进的 XML；JSON 非法时抛错。对象里 `@attr` 作属性、`#text` 作文本。 */
export function jsonToXml(input: string, root = "root"): string {
  const value = JSON.parse(input) as unknown;
  return formatXml(`<?xml version="1.0" encoding="UTF-8"?>${jsonToXmlNode(root, value)}`);
}

function elementToJson(el: Element): unknown {
  const attrs = [...el.attributes];
  const children = [...el.children];
  const text = [...el.childNodes]
    .filter((node) => node.nodeType === 3)
    .map((node) => node.textContent ?? "")
    .join("")
    .trim();
  if (!children.length && !attrs.length) return text;
  const out: Record<string, unknown> = {};
  for (const attr of attrs) out[`@${attr.name}`] = attr.value;
  if (text) out["#text"] = text;
  const groups = new Map<string, unknown[]>();
  for (const child of children) {
    const list = groups.get(child.tagName) ?? [];
    list.push(elementToJson(child));
    groups.set(child.tagName, list);
  }
  for (const [key, list] of groups) out[key] = list.length === 1 ? list[0] : list;
  return out;
}

/** XML 文本 → 格式化 JSON；解析失败抛 "invalid"。同名子元素合并为数组，属性记为 `@name`。 */
export function xmlToJson(input: string): string {
  if (typeof DOMParser === "undefined") throw new Error("invalid");
  const doc = new DOMParser().parseFromString(input.trim(), "application/xml");
  if (doc.querySelector("parsererror") || !doc.documentElement) throw new Error("invalid");
  return JSON.stringify({ [doc.documentElement.tagName]: elementToJson(doc.documentElement) }, null, 2);
}
