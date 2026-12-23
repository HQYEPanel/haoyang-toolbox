/** 两段 JSON 的结构化比较：逐路径标出新增、删除与改动。 */

export type JsonDiffKind = "added" | "removed" | "changed";

export interface JsonDiffRow {
  path: string;
  kind: JsonDiffKind;
  left: string;
  right: string;
}

function jsonType(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value;
}

function jsonPreview(value: unknown): string {
  if (value === undefined) return "";
  try {
    const text = JSON.stringify(value) ?? "";
    return text.length > 120 ? `${text.slice(0, 117)}...` : text;
  } catch {
    return String(value);
  }
}

function walkJsonDiff(left: unknown, right: unknown, path: string, rows: JsonDiffRow[]): void {
  if (left === undefined && right === undefined) return;
  if (left === undefined) {
    rows.push({ path, kind: "added", left: "", right: jsonPreview(right) });
    return;
  }
  if (right === undefined) {
    rows.push({ path, kind: "removed", left: jsonPreview(left), right: "" });
    return;
  }
  const lt = jsonType(left);
  const rt = jsonType(right);
  if (lt !== rt || (lt !== "object" && lt !== "array")) {
    if (JSON.stringify(left) !== JSON.stringify(right)) {
      rows.push({ path, kind: "changed", left: jsonPreview(left), right: jsonPreview(right) });
    }
    return;
  }
  if (Array.isArray(left) && Array.isArray(right)) {
    const n = Math.max(left.length, right.length);
    for (let i = 0; i < n; i += 1) walkJsonDiff(left[i], right[i], `${path}[${i}]`, rows);
    return;
  }
  const lobj = left as Record<string, unknown>;
  const robj = right as Record<string, unknown>;
  const keys = [...new Set([...Object.keys(lobj), ...Object.keys(robj)])].sort();
  for (const key of keys) walkJsonDiff(lobj[key], robj[key], `${path}.${key}`, rows);
}

/** 比较左右两段 JSON 文本，返回最多 200 行差异；JSON 非法时抛错。 */
export function diffJson(leftText: string, rightText: string): JsonDiffRow[] {
  const left = JSON.parse(leftText) as unknown;
  const right = JSON.parse(rightText) as unknown;
  const rows: JsonDiffRow[] = [];
  walkJsonDiff(left, right, "$", rows);
  return rows.slice(0, 200);
}
