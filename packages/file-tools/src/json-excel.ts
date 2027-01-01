/**
 * JSON → XLSX：在浏览器本地把 JSON 数组/对象转换为单个工作表的 Excel 文件。
 * 不依赖第三方库：手写最小 OOXML（workbook / styles / worksheet，内联字符串）并用 STORE 模式 ZIP 打包。
 */
import { zipStore, type ZipEntry } from "./zip-write";

export const JSON_EXCEL_MAX_INPUT_BYTES = 2 * 1024 * 1024;
export const JSON_EXCEL_MAX_ROWS = 20000;
export const JSON_EXCEL_MAX_COLUMNS = 100;
const NESTED_MAX_DEPTH = 4;
const CELL_TEXT_LIMIT = 32767;

export type JsonExcelCell = string | number | boolean | null;
export type JsonExcelErrorCode =
  | "empty"
  | "invalid"
  | "unsupported"
  | "nodata"
  | "too-large"
  | "too-many-columns"
  | "too-many-rows";

export interface JsonExcelOptions {
  /** 工作表名称（非法字符会被替换，最长 31 字符） */
  sheetName?: string;
  /** 把嵌套对象展开为点路径列（如 a.b），数组仍按 JSON 文本写入 */
  expandNested?: boolean;
}

export interface JsonExcelTable {
  sheetName: string;
  columns: string[];
  rows: JsonExcelCell[][];
}

export type JsonExcelBuildResult = { ok: true; table: JsonExcelTable } | { ok: false; error: JsonExcelErrorCode };
export type JsonExcelResult = { ok: true; table: JsonExcelTable; bytes: Uint8Array<ArrayBuffer> } | { ok: false; error: JsonExcelErrorCode };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** 清理工作表名称：替换 Excel 不允许的字符，去掉首尾单引号，限制 31 个字符，空则回退 Sheet1 */
export function sanitizeSheetName(name: string): string {
  const cleaned = Array.from((name ?? "").replace(/[\[\]:*?\/\\]/g, "_").trim())
    .join("")
    .replace(/^'+|'+$/g, "")
    .trim();
  const limited = Array.from(cleaned).slice(0, 31).join("");
  return limited || "Sheet1";
}

function truncateCell(text: string): string {
  return text.length > CELL_TEXT_LIMIT ? `${text.slice(0, CELL_TEXT_LIMIT - 1)}…` : text;
}

function toCell(value: unknown): JsonExcelCell {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") return truncateCell(value);
  if (typeof value === "number") return Number.isFinite(value) ? value : String(value);
  if (typeof value === "boolean") return value;
  try {
    return truncateCell(JSON.stringify(value) ?? "");
  } catch {
    return null;
  }
}

function flattenEntries(
  obj: Record<string, unknown>,
  prefix: string,
  depth: number,
  out: Array<[string, unknown]>
): void {
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    // 最多展开到 4 段路径（如 a.b.c.d），更深的子对象保留为 JSON 文本
    if (isPlainObject(value) && Object.keys(value).length > 0 && depth < NESTED_MAX_DEPTH - 1) {
      flattenEntries(value, path, depth + 1, out);
    } else {
      out.push([path, value]);
    }
  }
}

function recordEntries(obj: Record<string, unknown>, expandNested: boolean): Array<[string, unknown]> {
  if (!expandNested) return Object.entries(obj);
  const out: Array<[string, unknown]> = [];
  flattenEntries(obj, "", 0, out);
  return out;
}

function finalizeTable(
  sheetName: string,
  records: Array<Array<[string, unknown]>>
): JsonExcelBuildResult {
  const columns: string[] = [];
  const seen = new Set<string>();
  for (const record of records) {
    for (const [key] of record) {
      if (seen.has(key)) continue;
      seen.add(key);
      columns.push(key);
      if (columns.length > JSON_EXCEL_MAX_COLUMNS) return { ok: false, error: "too-many-columns" };
    }
  }
  if (columns.length === 0) return { ok: false, error: "nodata" };
  const index = new Map(columns.map((column, i) => [column, i]));
  const rows = records.map((record) => {
    const row: JsonExcelCell[] = new Array<JsonExcelCell>(columns.length).fill(null);
    for (const [key, value] of record) row[index.get(key)!] = toCell(value);
    return row;
  });
  return { ok: true, table: { sheetName, columns, rows } };
}

/** 把已解析的 JSON 值整理为表格（对象数组 → 字段并集的表格；标量数组 → 单列 value；单对象 → 单行） */
export function buildJsonExcelTable(value: unknown, options: JsonExcelOptions = {}): JsonExcelBuildResult {
  const sheetName = sanitizeSheetName(options.sheetName ?? "Sheet1");
  const expandNested = options.expandNested === true;

  if (Array.isArray(value)) {
    if (value.length === 0) return { ok: false, error: "nodata" };
    if (value.length > JSON_EXCEL_MAX_ROWS) return { ok: false, error: "too-many-rows" };
    if (value.every((item) => isPlainObject(item))) {
      const records = value.map((item) => recordEntries(item as Record<string, unknown>, expandNested));
      return finalizeTable(sheetName, records);
    }
    const rows: JsonExcelCell[][] = value.map((item) => [toCell(item)]);
    return { ok: true, table: { sheetName, columns: ["value"], rows } };
  }

  if (isPlainObject(value)) {
    const record = recordEntries(value, expandNested);
    if (record.length === 0) return { ok: false, error: "nodata" };
    return finalizeTable(sheetName, [record]);
  }

  return { ok: false, error: "unsupported" };
}

function escapeXml(text: string): string {
  return text
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** 0 基列序号 → Excel 列名（0→A，25→Z，26→AA） */
export function columnLetter(index: number): string {
  let n = index + 1;
  let out = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function displayWidth(text: string): number {
  let width = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0)!;
    width +=
      (code >= 0x1100 && code <= 0x115f) ||
      (code >= 0x2e80 && code <= 0xa4cf) ||
      (code >= 0xac00 && code <= 0xd7a3) ||
      (code >= 0xf900 && code <= 0xfaff) ||
      (code >= 0xfe30 && code <= 0xfe4f) ||
      (code >= 0xff00 && code <= 0xff60) ||
      (code >= 0xffe0 && code <= 0xffe6)
        ? 2
        : 1;
  }
  return width;
}

function cellDisplayText(value: JsonExcelCell): string {
  if (value === null) return "";
  return typeof value === "string" ? value : String(value);
}

function columnWidths(table: JsonExcelTable): number[] {
  const widths = table.columns.map((column) => Math.max(8, displayWidth(column)));
  const sample = table.rows.slice(0, 200);
  for (const row of sample) {
    for (let c = 0; c < widths.length; c += 1) {
      const text = cellDisplayText(row[c] ?? null);
      const len = displayWidth(text.length > 80 ? text.slice(0, 80) : text);
      if (len + 2 > widths[c]!) widths[c] = Math.min(42, len + 2);
    }
  }
  return widths.map((width) => Math.min(42, Math.max(8, width)));
}

function cellXml(ref: string, value: JsonExcelCell, style = ""): string {
  const styleAttr = style ? ` s="${style}"` : "";
  if (value === null) return `<c r="${ref}"${styleAttr}/>`;
  if (typeof value === "number") return `<c r="${ref}"${styleAttr}><v>${value}</v></c>`;
  if (typeof value === "boolean") return `<c r="${ref}"${styleAttr} t="b"><v>${value ? 1 : 0}</v></c>`;
  return `<c r="${ref}"${styleAttr} t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
}

function sheetXml(table: JsonExcelTable): string {
  const parts: string[] = [];
  parts.push('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>');
  parts.push('<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">');
  parts.push(
    '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews>'
  );
  parts.push('<sheetFormatPr defaultRowHeight="15"/>');

  const widths = columnWidths(table);
  if (widths.length > 0) {
    parts.push("<cols>");
    widths.forEach((width, i) => {
      const n = i + 1;
      parts.push(`<col min="${n}" max="${n}" width="${width}" customWidth="1"/>`);
    });
    parts.push("</cols>");
  }

  parts.push("<sheetData>");
  // 表头（加粗样式 s=1）
  const headerCells = table.columns.map((column, c) => cellXml(`${columnLetter(c)}1`, column, "1")).join("");
  parts.push(`<row r="1">${headerCells}</row>`);
  for (let r = 0; r < table.rows.length; r += 1) {
    const row = table.rows[r]!;
    const rowNumber = r + 2;
    let cells = "";
    for (let c = 0; c < table.columns.length; c += 1) {
      cells += cellXml(`${columnLetter(c)}${rowNumber}`, row[c] ?? null);
    }
    parts.push(`<row r="${rowNumber}">${cells}</row>`);
  }
  parts.push("</sheetData>");
  parts.push("</worksheet>");
  return parts.join("");
}

const XML_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS_MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const NS_REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const NS_PKG_REL = "http://schemas.openxmlformats.org/package/2006/relationships";

function contentTypesXml(): string {
  return (
    XML_HEAD +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    "</Types>"
  );
}

function rootRelsXml(): string {
  return (
    XML_HEAD +
    `<Relationships xmlns="${NS_PKG_REL}">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
    "</Relationships>"
  );
}

function workbookXml(sheetName: string): string {
  return (
    XML_HEAD +
    `<workbook xmlns="${NS_MAIN}" xmlns:r="${NS_REL}">` +
    `<sheets><sheet name="${escapeXml(sheetName)}" sheetId="1" r:id="rId1"/></sheets>` +
    "</workbook>"
  );
}

function workbookRelsXml(): string {
  return (
    XML_HEAD +
    `<Relationships xmlns="${NS_PKG_REL}">` +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
    "</Relationships>"
  );
}

function stylesXml(): string {
  return (
    XML_HEAD +
    `<styleSheet xmlns="${NS_MAIN}">` +
    '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
    '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
    '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>' +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
    "</styleSheet>"
  );
}

/** 把表格写成最小 XLSX（单工作表 + 加粗表头 + 冻结首行 + 估算列宽） */
export function buildXlsx(table: JsonExcelTable): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder();
  const entries: ZipEntry[] = [
    { name: "[Content_Types].xml", data: encoder.encode(contentTypesXml()) },
    { name: "_rels/.rels", data: encoder.encode(rootRelsXml()) },
    { name: "xl/workbook.xml", data: encoder.encode(workbookXml(table.sheetName)) },
    { name: "xl/_rels/workbook.xml.rels", data: encoder.encode(workbookRelsXml()) },
    { name: "xl/styles.xml", data: encoder.encode(stylesXml()) },
    { name: "xl/worksheets/sheet1.xml", data: encoder.encode(sheetXml(table)) },
  ];
  return zipStore(entries);
}

/** JSON 文本 → XLSX 字节（全流程：校验、解析、建表、打包） */
export function jsonToExcel(input: string, options: JsonExcelOptions = {}): JsonExcelResult {
  if (!input.trim()) return { ok: false, error: "empty" };
  if (new TextEncoder().encode(input).length > JSON_EXCEL_MAX_INPUT_BYTES) {
    return { ok: false, error: "too-large" };
  }
  let value: unknown;
  try {
    value = JSON.parse(input);
  } catch {
    return { ok: false, error: "invalid" };
  }
  const built = buildJsonExcelTable(value, options);
  if (!built.ok) return built;
  return { ok: true, table: built.table, bytes: buildXlsx(built.table) };
}
