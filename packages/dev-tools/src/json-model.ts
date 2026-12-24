/**
 * JSON → 实体类代码（C# / Java / Go，纯函数）。
 * 数组中的多个对象会合并字段：缺失的键标记为可选；数值区分整数与浮点（混用升级为浮点）。
 */

export type ModelLanguage = "csharp" | "java" | "go";

export const MODEL_LANGUAGES: ModelLanguage[] = ["csharp", "java", "go"];

export interface ModelOptions {
  language: ModelLanguage;
  /** 根类名（默认 Root） */
  rootName?: string;
}

type Scalar = "string" | "int" | "double" | "bool" | "any";

interface ModelField {
  key: string;
  type: TypeNode;
  optional: boolean;
}

type TypeNode =
  | { kind: "scalar"; scalar: Scalar }
  | { kind: "array"; item: TypeNode }
  | { kind: "object"; name: string; fields: ModelField[] };

const MAX_INPUT = 200_000;
const MAX_DEPTH = 15;

function toPascal(raw: string): string {
  const words = raw.replace(/[^A-Za-z0-9]+/g, " ").trim().split(/\s+/).filter(Boolean);
  const tokens: string[] = [];
  for (const word of words) tokens.push(...word.split(/(?=[A-Z])/).filter(Boolean));
  let name = tokens.map((t) => t.charAt(0).toUpperCase() + t.slice(1)).join("");
  if (!name) name = "Field";
  if (/^[0-9]/.test(name)) name = `F${name}`;
  return name;
}

function toCamel(pascal: string): string {
  if (!pascal) return pascal;
  return pascal.charAt(0).toLowerCase() + pascal.slice(1);
}

function uniqueName(base: string, used: Set<string>): string {
  let name = base;
  let i = 2;
  while (used.has(name)) {
    name = `${base}${i}`;
    i += 1;
  }
  used.add(name);
  return name;
}

interface Ctx {
  usedTypeNames: Set<string>;
  depth: number;
}

function scalarOf(value: unknown): Scalar {
  if (typeof value === "string") return "string";
  if (typeof value === "number") return Number.isInteger(value) ? "int" : "double";
  if (typeof value === "boolean") return "bool";
  return "any";
}

function mergeScalar(a: Scalar, b: Scalar): Scalar {
  if (a === "any" || b === "any") return a === "any" ? b : a;
  if (a === b) return a;
  if ((a === "int" && b === "double") || (a === "double" && b === "int")) return "double";
  return "any";
}

function mergeTypes(nodes: TypeNode[], ctx: Ctx): TypeNode {
  if (nodes.length === 0) return { kind: "scalar", scalar: "any" };
  let acc = nodes[0];
  for (let i = 1; i < nodes.length; i += 1) acc = mergePair(acc, nodes[i], ctx);
  return acc;
}

function mergePair(a: TypeNode, b: TypeNode, ctx: Ctx): TypeNode {
  if (a.kind === "scalar" && b.kind === "scalar") {
    return { kind: "scalar", scalar: mergeScalar(a.scalar, b.scalar) };
  }
  if (a.kind === "array" && b.kind === "array") {
    return { kind: "array", item: mergePair(a.item, b.item, ctx) };
  }
  if (a.kind === "object" && b.kind === "object") {
    const bByKey = new Map(b.fields.map((field) => [field.key, field]));
    const keys = new Set<string>();
    const fields: ModelField[] = a.fields.map((field) => {
      keys.add(field.key);
      const other = bByKey.get(field.key);
      return {
        key: field.key,
        type: other ? mergePair(field.type, other.type, ctx) : field.type,
        optional: field.optional || !other,
      };
    });
    for (const field of b.fields) {
      if (!keys.has(field.key)) fields.push({ key: field.key, type: field.type, optional: true });
    }
    return { kind: "object", name: a.name, fields };
  }
  return { kind: "scalar", scalar: "any" };
}

function infer(value: unknown, hint: string, ctx: Ctx): TypeNode {
  if (ctx.depth > MAX_DEPTH) return { kind: "scalar", scalar: "any" };
  if (value === null || value === undefined) return { kind: "scalar", scalar: "any" };
  if (typeof value !== "object") return { kind: "scalar", scalar: scalarOf(value) };

  ctx.depth += 1;
  try {
    if (Array.isArray(value)) {
      if (value.length === 0) return { kind: "array", item: { kind: "scalar", scalar: "any" } };
      const items = value.map((item) => infer(item, `${hint}Item`, ctx));
      return { kind: "array", item: mergeTypes(items, ctx) };
    }
    const entries = Object.entries(value as Record<string, unknown>);
    const name = uniqueName(toPascal(hint), ctx.usedTypeNames);
    const fields: ModelField[] = entries.map(([key, item]) => ({
      key,
      type: infer(item, toPascal(key), ctx),
      optional: false,
    }));
    return { kind: "object", name, fields };
  } finally {
    ctx.depth -= 1;
  }
}

function collectObjects(node: TypeNode, out: Map<TypeNode, true>): void {
  if (node.kind === "object") {
    if (out.has(node)) return;
    out.set(node, true);
    for (const field of node.fields) collectObjects(field.type, out);
  } else if (node.kind === "array") {
    collectObjects(node.item, out);
  }
}

const JAVA_KEYWORDS = new Set([
  "abstract", "assert", "boolean", "break", "byte", "case", "catch", "char", "class", "const", "continue", "default",
  "do", "double", "else", "enum", "extends", "final", "finally", "float", "for", "goto", "if", "implements", "import",
  "instanceof", "int", "interface", "long", "native", "new", "package", "private", "protected", "public", "return",
  "short", "static", "strictfp", "super", "switch", "synchronized", "this", "throw", "throws", "transient", "try",
  "void", "volatile", "while", "true", "false", "null", "var", "record", "yield",
]);

function typeHasArray(node: TypeNode): boolean {
  if (node.kind === "array") return true;
  if (node.kind === "object") return node.fields.some((field) => typeHasArray(field.type));
  return false;
}

function csType(node: TypeNode, optional = false): string {
  switch (node.kind) {
    case "scalar":
      switch (node.scalar) {
        case "string":
          return "string";
        case "int":
          return optional ? "int?" : "int";
        case "double":
          return optional ? "double?" : "double";
        case "bool":
          return optional ? "bool?" : "bool";
        default:
          return "object";
      }
    case "array":
      return `List<${csType(node.item)}>`;
    case "object":
      return node.name;
  }
}

function csName(key: string, used: Set<string>): string {
  return uniqueName(toPascal(key), used);
}

function generateCsharp(root: TypeNode, objects: TypeNode[]): string {
  const lines: string[] = [];
  const allTypes: TypeNode[] = root.kind === "object" ? objects : [root, ...objects];
  if (allTypes.some((node) => typeHasArray(node))) {
    lines.push("using System.Collections.Generic;", "");
  }
  for (const node of objects) {
    if (node.kind !== "object") continue;
    lines.push(`public class ${node.name}`, "{");
    const used = new Set<string>();
    for (const field of node.fields) {
      let prop = csName(field.key, used);
      // C# 不允许成员与所在类同名（CS0542）
      if (prop === node.name) prop = uniqueName(`${prop}Value`, used);
      const type = csType(field.type, field.optional);
      lines.push(`    public ${type} ${prop} { get; set; }`);
    }
    lines.push("}", "");
  }
  if (root.kind !== "object") {
    lines.push(`// Top-level type: ${csType(root)}`);
    lines.push("");
  }
  return `${lines.join("\n").trimEnd()}\n`;
}

function javaType(node: TypeNode, optional = false): string {
  switch (node.kind) {
    case "scalar":
      switch (node.scalar) {
        case "string":
          return "String";
        case "int":
          return optional ? "Integer" : "int";
        case "double":
          return optional ? "Double" : "double";
        case "bool":
          return optional ? "Boolean" : "boolean";
        default:
          return "Object";
      }
    case "array":
      return `List<${javaType(node.item)}>`;
    case "object":
      return node.name;
  }
}

function javaName(key: string, used: Set<string>): string {
  let name = toCamel(toPascal(key));
  if (JAVA_KEYWORDS.has(name)) name = `${name}_`;
  return uniqueName(name, used);
}

function generateJava(root: TypeNode, objects: TypeNode[]): string {
  const lines: string[] = [];
  const allTypes: TypeNode[] = root.kind === "object" ? objects : [root, ...objects];
  if (allTypes.some((node) => typeHasArray(node))) lines.push("import java.util.List;", "");
  for (const node of objects) {
    if (node.kind !== "object") continue;
    lines.push(`public class ${node.name} {`);
    const used = new Set<string>();
    const fields = node.fields.map((field) => ({
      field,
      name: javaName(field.key, used),
      type: javaType(field.type, field.optional),
    }));
    for (const item of fields) {
      lines.push(`    private ${item.type} ${item.name};`);
    }
    if (fields.length > 0) lines.push("");
    for (const item of fields) {
      const cap = item.name.charAt(0).toUpperCase() + item.name.slice(1);
      lines.push(`    public ${item.type} get${cap}() {`);
      lines.push(`        return this.${item.name};`);
      lines.push("    }");
      lines.push("");
      lines.push(`    public void set${cap}(${item.type} ${item.name}) {`);
      lines.push(`        this.${item.name} = ${item.name};`);
      lines.push("    }");
      lines.push("");
    }
    if (lines[lines.length - 1] === "") lines.pop();
    lines.push("}", "");
  }
  if (root.kind !== "object") {
    lines.push(`// Top-level type: ${javaType(root)}`);
    lines.push("");
  }
  return `${lines.join("\n").trimEnd()}\n`;
}

function goType(node: TypeNode): string {
  switch (node.kind) {
    case "scalar":
      switch (node.scalar) {
        case "string":
          return "string";
        case "int":
          return "int";
        case "double":
          return "float64";
        case "bool":
          return "bool";
        default:
          return "interface{}";
      }
    case "array":
      return `[]${goType(node.item)}`;
    case "object":
      return node.name;
  }
}

function goStructTag(key: string, optional: boolean): string {
  const name = `${key.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}${optional ? ",omitempty" : ""}`;
  const text = `json:"${name}"`;
  // 含反引号时无法用原始字符串标签，改用双引号字符串字面量
  return text.includes("`") ? JSON.stringify(text) : `\`${text}\``;
}

function generateGo(root: TypeNode, objects: TypeNode[]): string {
  const blocks: string[] = [];
  for (const node of objects) {
    if (node.kind !== "object") continue;
    const used = new Set<string>();
    const body: string[] = [];
    for (const field of node.fields) {
      let fieldName = uniqueName(toPascal(field.key), used);
      if (fieldName === "Field") fieldName = uniqueName("FieldValue", used);
      body.push(`\t${fieldName} ${goType(field.type)} ${goStructTag(field.key, field.optional)}`);
    }
    blocks.push(body.length > 0 ? `type ${node.name} struct {\n${body.join("\n")}\n}\n` : `type ${node.name} struct {\n}\n`);
  }
  if (root.kind !== "object") {
    blocks.push(`// Top-level type: ${goType(root)}\n`);
  }
  return `${blocks.join("\n").trimEnd()}\n`;
}

/**
 * 把 JSON 文档转成 C# / Java / Go 实体类代码。
 * JSON 无效时抛出 Error("invalid")，超过大小上限抛出 Error("tooLarge")。
 */
export function jsonToModel(input: string, options: ModelOptions): string {
  if (input.trim().length > MAX_INPUT) throw new Error("tooLarge");
  let data: unknown;
  try {
    data = JSON.parse(input);
  } catch {
    throw new Error("invalid");
  }
  const language = options.language;
  if (!MODEL_LANGUAGES.includes(language)) throw new Error("language");
  const rootName = toPascal(options.rootName?.trim() || "Root");

  // 根为对象时使用用户指定的根类名
  const ctx: Ctx = { usedTypeNames: new Set<string>(), depth: 0 };
  let root: TypeNode;
  if (data !== null && typeof data === "object" && !Array.isArray(data)) {
    ctx.usedTypeNames.add(rootName);
    const fields: ModelField[] = Object.entries(data as Record<string, unknown>).map(([key, item]) => ({
      key,
      type: infer(item, toPascal(key), ctx),
      optional: false,
    }));
    root = { kind: "object", name: rootName, fields };
  } else {
    root = infer(data, rootName, ctx);
  }

  const objectMap = new Map<TypeNode, true>();
  collectObjects(root, objectMap);
  const objects = [...objectMap.keys()].filter((node): node is Extract<TypeNode, { kind: "object" }> => node.kind === "object");

  if (language === "csharp") return generateCsharp(root, objects);
  if (language === "java") return generateJava(root, objects);
  return generateGo(root, objects);
}
