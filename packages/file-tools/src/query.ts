/**
 * JSON ↔ GET 查询串互转（纯函数）：
 * - queryToJson：解析 a=1&b[]=2&c[d]=3 形式的查询串为格式化 JSON（值保持字符串）
 * - jsonToQuery：把 JSON 对象 / 数组扁平化为带方括号的查询串，数组使用下标（a[0]=1）
 */

type PathSegment = string | number | null;

/** 把 a[b][0][] 拆成路径段；null 表示 [] 追加。 */
function parseKeyPath(key: string): PathSegment[] {
  const segments: PathSegment[] = [];
  let i = 0;
  let base = "";
  while (i < key.length && key[i] !== "[") {
    base += key[i];
    i += 1;
  }
  if (base) segments.push(base);
  while (i < key.length) {
    if (key[i] !== "[") break;
    const end = key.indexOf("]", i + 1);
    if (end === -1) {
      segments.push(key.slice(i + 1));
      break;
    }
    const raw = key.slice(i + 1, end);
    if (raw === "") segments.push(null);
    else if (/^\d+$/.test(raw)) segments.push(Number(raw));
    else segments.push(raw);
    i = end + 1;
  }
  if (segments.length === 0) segments.push(key);
  return segments;
}

function isContainer(value: unknown): value is Record<string, unknown> | unknown[] {
  return typeof value === "object" && value !== null;
}

function assignPath(root: Record<string, unknown>, segments: PathSegment[], value: string): void {
  let current: Record<string, unknown> | unknown[] = root;
  for (let i = 0; i < segments.length; i += 1) {
    const segment = segments[i]!;
    const last = i === segments.length - 1;
    const nextSegment = segments[i + 1];
    if (Array.isArray(current)) {
      if (segment === null) {
        if (last) {
          current.push(value);
          return;
        }
        const child: unknown = nextSegment === null || typeof nextSegment === "number" ? [] : {};
        current.push(child);
        current = child as Record<string, unknown> | unknown[];
        continue;
      }
      const index = typeof segment === "number" ? segment : Number(segment);
      if (!Number.isInteger(index) || index < 0 || index > 10000) return;
      if (last) {
        current[index] = value;
        return;
      }
      const child = Array.isArray(current[index])
        ? current[index]
        : typeof current[index] === "object" && current[index] !== null
          ? current[index]
          : nextSegment === null || typeof nextSegment === "number"
            ? []
            : {};
      current[index] = child;
      current = child as Record<string, unknown> | unknown[];
      continue;
    }
    // 对象容器
    let key: string;
    if (segment === null) {
      let next = 0;
      while (Object.prototype.hasOwnProperty.call(current, String(next))) next += 1;
      key = String(next);
    } else {
      key = String(segment);
    }
    if (last) {
      current[key] = value;
      return;
    }
    const existing = current[key];
    let child: unknown;
    if (segment === null) {
      child = isContainer(existing) ? existing : [];
    } else {
      child = isContainer(existing) ? existing : nextSegment === null || typeof nextSegment === "number" ? [] : {};
    }
    current[key] = child;
    current = child as Record<string, unknown> | unknown[];
  }
}

/** 解析查询串为格式化 JSON 文本（2 空格缩进）；空串返回 "{}"。 */
export function queryToJson(query: string): string {
  const params = new URLSearchParams(query.replace(/^\?/, ""));
  const root: Record<string, unknown> = {};
  for (const [rawKey, value] of params) {
    const key = rawKey.trim();
    if (!key) continue;
    assignPath(root, parseKeyPath(key), value);
  }
  return JSON.stringify(root, null, 2);
}

function scalarText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

function flatten(value: unknown, prefix: string, out: [string, string][]): void {
  if (!isContainer(value)) {
    if (prefix) out.push([prefix, scalarText(value)]);
    return;
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return;
    value.forEach((item, index) => {
      flatten(item, `${prefix}[${index}]`, out);
    });
    return;
  }
  const entries = Object.entries(value);
  for (const [key, item] of entries) {
    const rawKey = key.replace(/[=&\s]/g, "");
    if (!rawKey) continue;
    flatten(item, prefix ? `${prefix}[${rawKey}]` : rawKey, out);
  }
}

function encodeKey(key: string): string {
  return encodeURIComponent(key).replace(/%5B/g, "[").replace(/%5D/g, "]");
}

/** 把 JSON 对象或数组转成查询串；JSON 无效抛 "invalid"，根不是对象 / 数组抛 "root"。 */
export function jsonToQuery(input: string): string {
  let data: unknown;
  try {
    data = JSON.parse(input);
  } catch {
    throw new Error("invalid");
  }
  if (!isContainer(data)) throw new Error("root");
  if (Array.isArray(data) && data.length === 0) return "";
  const pairs: [string, string][] = [];
  flatten(data, "", pairs);
  return pairs.map(([key, value]) => `${encodeKey(key)}=${encodeURIComponent(value)}`).join("&");
}
