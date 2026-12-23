/** 名单转换：每行一项 / 逗号分隔 / JSON 数组 → JSON、CSV、SQL 列表或逐行文本。 */

export type ListMode = "json" | "csv" | "sql" | "lines";

/** 解析名单：以 [ 开头按 JSON 数组解析；含换行按行拆分；否则按中英文逗号、分号、竖线拆分。 */
export function parseList(input: string): string[] {
  const text = input.trim();
  if (!text) return [];
  if (text.startsWith("[")) {
    const value = JSON.parse(text) as unknown;
    if (!Array.isArray(value)) throw new Error("invalid");
    return value.map((item) => String(item));
  }
  if (/[\n\r]/.test(text)) return text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  return text.split(/[,，;；|]/).map((item) => item.trim()).filter(Boolean);
}

/** 把名单格式化为指定输出格式（CSV 字段与 SQL 字符串按标准转义）。 */
export function formatList(items: string[], mode: ListMode): string {
  if (mode === "json") return JSON.stringify(items, null, 2);
  if (mode === "csv") return items.map((item) => `"${item.replace(/"/g, '""')}"`).join(",");
  if (mode === "sql") return `(${items.map((item) => `'${item.replace(/'/g, "''")}'`).join(", ")})`;
  return items.join("\n");
}
