/** JSON → TypeScript 类型定义（纯函数，无 DOM 依赖）。 */

const MAX_INPUT = 200_000;
const MAX_DEPTH = 15;

const RESERVED = new Set([
  "any", "boolean", "never", "number", "object", "string", "symbol", "unknown",
  "break", "case", "catch", "class", "const", "continue", "default", "delete",
  "do", "else", "enum", "export", "extends", "false", "finally", "for",
  "function", "if", "import", "in", "instanceof", "interface", "let", "new",
  "null", "return", "super", "switch", "this", "throw", "true", "try", "typeof",
  "var", "void", "while", "with", "yield",
]);

type Ctx = {
  /** 已生成的 interface（按创建顺序）。 */
  emitted: { name: string; body: string[] }[];
  /** 结构签名（键 + 可选性 + 解析后的类型名）→ interface 名称。 */
  bySignature: Map<string, string>;
  usedNames: Set<string>;
};

function pascal(raw: string, ctx: Ctx): string {
  const parts = raw
    .replace(/[^A-Za-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1));
  let name = parts.join("");
  if (!name || /^\d/.test(name)) name = `Item${name}`;
  if (RESERVED.has(name.toLowerCase())) name = `I${name}`;
  if (ctx.usedNames.has(name)) {
    let counter = 2;
    while (ctx.usedNames.has(`${name}${counter}`)) counter += 1;
    name = `${name}${counter}`;
  }
  ctx.usedNames.add(name);
  return name;
}

function union(types: string[]): string {
  const unique: string[] = [];
  for (const item of types) {
    if (!unique.includes(item)) unique.push(item);
  }
  return unique.length === 1 ? unique[0] : unique.join(" | ");
}

/** 把一组对象值合并成一个具名 interface，返回 interface 名称。 */
function mergeObjects(items: Record<string, unknown>[], hint: string, depth: number, ctx: Ctx): string {
  const keyTypes = new Map<string, string[]>();
  for (const item of items) {
    for (const [key, value] of Object.entries(item)) {
      const expr = typeFor(value, key, depth + 1, ctx);
      const list = keyTypes.get(key);
      if (list) {
        if (!list.includes(expr)) list.push(expr);
      } else {
        keyTypes.set(key, [expr]);
      }
    }
  }

  const body: string[] = [];
  const signatureParts: string[] = [];
  for (const [key, types] of keyTypes) {
    const optional = items.some((item) => !Object.prototype.hasOwnProperty.call(item, key));
    const expr = union(types);
    signatureParts.push(`${key}${optional ? "?" : ""}:${expr}`);
    const safeKey = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key) ? key : JSON.stringify(key);
    body.push(`  ${safeKey}${optional ? "?" : ""}: ${expr};`);
  }

  const signature = signatureParts.join("\u0001");
  const existing = ctx.bySignature.get(signature);
  if (existing) return existing;

  const name = pascal(hint, ctx);
  ctx.emitted.push({ name, body });
  ctx.bySignature.set(signature, name);
  return name;
}

function typeFor(value: unknown, hint: string, depth: number, ctx: Ctx): string {
  if (value === null) return "null";
  if (depth > MAX_DEPTH) return "unknown";
  if (typeof value === "string") return "string";
  if (typeof value === "number") return "number";
  if (typeof value === "boolean") return "boolean";

  if (Array.isArray(value)) {
    if (value.length === 0) return "unknown[]";
    const itemHint = `${hint}Item`;
    const parts: string[] = [];
    const primitives: string[] = [];
    const objects: Record<string, unknown>[] = [];
    for (const item of value) {
      if (item !== null && typeof item === "object" && !Array.isArray(item)) {
        objects.push(item as Record<string, unknown>);
      } else {
        const expr = typeFor(item, itemHint, depth + 1, ctx);
        if (!primitives.includes(expr)) primitives.push(expr);
      }
    }
    if (objects.length > 0) parts.push(mergeObjects(objects, itemHint, depth, ctx));
    if (primitives.length > 0) parts.push(union(primitives));
    const expr = union(parts);
    return /\s/.test(expr) ? `(${expr})[]` : `${expr}[]`;
  }

  if (typeof value === "object") {
    return mergeObjects([value as Record<string, unknown>], hint, depth, ctx);
  }
  return "unknown";
}

/**
 * 把 JSON 文档转成 `export interface` 代码块。
 * JSON 无效时抛出 Error("invalid")，超过大小上限抛出 Error("tooLarge")。
 */
export function jsonToTypeScript(input: string): string {
  if (input.trim().length > MAX_INPUT) throw new Error("tooLarge");
  let data: unknown;
  try {
    data = JSON.parse(input);
  } catch {
    throw new Error("invalid");
  }

  const ctx: Ctx = { emitted: [], bySignature: new Map(), usedNames: new Set() };
  const expr = typeFor(data, "Root", 0, ctx);

  const lines: string[] = [];
  for (const slot of ctx.emitted) {
    lines.push(`export interface ${slot.name} {`, ...slot.body, "}", "");
  }

  // 根节点本身就是一个具名 interface 时直接输出 interface 块。
  const rootIsInterface = /^[A-Z][A-Za-z0-9]*$/.test(expr);
  const interfaceBlock = lines.join("\n").trimEnd();
  if (rootIsInterface) {
    return `${interfaceBlock}\n`;
  }
  const rootLine = `export type Root = ${expr};`;
  return interfaceBlock ? `${interfaceBlock}\n\n${rootLine}\n` : `${rootLine}\n`;
}
