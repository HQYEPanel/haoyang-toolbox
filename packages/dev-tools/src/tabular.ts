/** CSV / JSON / Markdown 表格互转（纯函数）。 */

function splitCsvRow(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        quoted = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === delimiter) {
      cells.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current);
  return cells;
}

function csvEscape(value: string, delimiter: string): string {
  if (/["\n\r]/.test(value) || value.includes(delimiter)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function csvToJson(text: string, delimiter = ","): string {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.length > 0);
  if (lines.length === 0) return "[]";
  const headers = splitCsvRow(lines[0], delimiter).map((cell, index) => cell || `col${index + 1}`);
  const rows = lines.slice(1).map((line) => {
    const cells = splitCsvRow(line, delimiter);
    const row: Record<string, string> = {};
    headers.forEach((header, index) => {
      row[header] = cells[index] ?? "";
    });
    return row;
  });
  return JSON.stringify(rows, null, 2);
}

export function jsonToCsv(text: string, delimiter = ","): string {
  const data = JSON.parse(text) as unknown;
  const rows = Array.isArray(data) ? data : [data];
  if (rows.length === 0) return "";
  const keys = Array.from(
    new Set(rows.flatMap((row) => (row && typeof row === "object" ? Object.keys(row as object) : ["value"]))),
  );
  const header = keys.map((key) => csvEscape(key, delimiter)).join(delimiter);
  const body = rows.map((row) => {
    if (!row || typeof row !== "object") {
      return keys.map((key) => csvEscape(key === "value" ? String(row) : "", delimiter)).join(delimiter);
    }
    const record = row as Record<string, unknown>;
    return keys.map((key) => csvEscape(record[key] == null ? "" : String(record[key]), delimiter)).join(delimiter);
  });
  return [header, ...body].join("\n");
}

/**
 * 把逗号 / 制表符 / 竖线分隔的表格转成 Markdown 表格（第一行当表头）。
 * 输入为空时抛出 Error("empty")。
 */
export function textToMarkdownTable(text: string): string {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (!lines.length) throw new Error("empty");
  const delimiter = lines.some((line) => line.includes("\t")) ? "\t" : lines.some((line) => line.includes("|")) ? "|" : ",";
  const rows = lines.map((line) => {
    const cells =
      delimiter === "|"
        ? line.replace(/^\|/, "").replace(/\|$/, "").split("|")
        : delimiter === "\t"
          ? line.split("\t")
          : splitCsvRow(line, ",");
    return cells.map((cell) => cell.trim().replaceAll("|", "\\|"));
  });
  const cols = Math.max(...rows.map((row) => row.length), 1);
  const padded = rows.map((row) => [...row, ...Array.from({ length: cols - row.length }, () => "")]);
  const format = (row: string[]) => `| ${row.join(" | ")} |`;
  const header = padded[0];
  const body = padded.slice(1);
  return [format(header), format(header.map(() => "---")), ...body.map(format)].join("\n");
}
