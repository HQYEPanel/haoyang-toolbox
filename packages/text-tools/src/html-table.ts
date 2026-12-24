/** CSV / TSV 转 HTML 表格（纯函数）：自动识别逗号 / 制表符 / 分号分隔，支持引号转义与引号内换行，输出转义后的表格 HTML。 */

export function escapeHtmlText(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function detectDelimiter(text: string): string {
  const firstLine = text.split("\n").find((line) => line.trim() !== "") ?? "";
  // 忽略双引号内的内容："a,b";c 应按分号切分，而不是把引号里的逗号当分隔符
  const bare = firstLine.replace(/"(?:[^"]|"")*"/g, "");
  if (bare.includes("\t")) return "\t";
  if (bare.includes(",")) return ",";
  if (bare.includes(";")) return ";";
  return ",";
}

/** 解析分隔文本为二维数组；空行忽略，支持 `"a,b"`、`""` 转义与引号内换行。 */
export function parseDelimited(text: string, delimiter?: string): string[][] {
  const normalized = text.replace(/\r\n?/g, "\n");
  if (!normalized.trim()) return [];
  // 自定义分隔符只支持单个字符（多字符或空串时回退自动识别）
  const sep = delimiter && delimiter.length === 1 ? delimiter : detectDelimiter(normalized);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  const endField = (): void => {
    row.push(field);
    field = "";
  };
  const endRow = (): void => {
    endField();
    rows.push(row);
    row = [];
  };

  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (normalized[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"' && field === "") {
      inQuotes = true;
    } else if (ch === sep) {
      endField();
    } else if (ch === "\n") {
      endRow();
    } else {
      field += ch;
    }
  }
  if (field !== "" || row.length > 0) endRow();
  return rows.filter((item) => item.some((cell) => cell.trim() !== ""));
}

export interface HtmlTableOptions {
  /** 首行作为表头（thead / th），默认 true */
  header?: boolean;
  /** 可选表格标题（caption） */
  caption?: string;
  /** 可选 class 名 */
  className?: string;
  /** 单元格内换行转为 <br>，默认 true */
  lineBreaks?: boolean;
}

function cellContent(value: string, lineBreaks: boolean): string {
  const escaped = escapeHtmlText(value);
  return lineBreaks ? escaped.replace(/\n/g, "<br>") : escaped;
}

/** 生成缩进良好的 HTML 表格；各行列数不一致时按最多列补空单元格。 */
export function buildHtmlTable(rows: string[][], options: HtmlTableOptions = {}): string {
  if (rows.length === 0) return "";
  const header = options.header ?? true;
  const lineBreaks = options.lineBreaks ?? true;
  const columns = rows.reduce((max, row) => Math.max(max, row.length), 0);
  if (columns === 0) return "";
  const cell = (tag: string, value: string): string => `<${tag}>${cellContent(value, lineBreaks)}</${tag}>`;

  const lines: string[] = [];
  const classAttr = options.className ? ` class="${escapeHtmlText(options.className.trim())}"` : "";
  lines.push(`<table${classAttr}>`);
  if (options.caption && options.caption.trim()) lines.push(`  <caption>${escapeHtmlText(options.caption.trim())}</caption>`);

  const toRows = (list: string[][]): string[] => {
    const out: string[] = [];
    for (const row of list) {
      const padded = Array.from({ length: columns }, (_, index) => row[index] ?? "");
      out.push(`    <tr>${padded.map((value) => cell("td", value)).join("")}</tr>`);
    }
    return out;
  };

  if (header) {
    lines.push("  <thead>");
    const head = rows[0]!;
    const padded = Array.from({ length: columns }, (_, index) => head[index] ?? "");
    lines.push(`    <tr>${padded.map((value) => cell("th", value)).join("")}</tr>`);
    lines.push("  </thead>");
    const body = rows.slice(1);
    if (body.length > 0) {
      lines.push("  <tbody>");
      for (const line of toRows(body)) lines.push(line);
      lines.push("  </tbody>");
    }
  } else {
    lines.push("  <tbody>");
    for (const line of toRows(rows)) lines.push(line);
    lines.push("  </tbody>");
  }
  lines.push("</table>");
  return lines.join("\n");
}
