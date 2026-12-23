export type DiffLineType = "same" | "add" | "del";

export interface DiffLine {
  type: DiffLineType;
  text: string;
}

function lcsTable(a: string[], b: string[]): Uint16Array[] {
  const rows = a.length;
  const cols = b.length;
  const table = Array.from({ length: rows + 1 }, () => new Uint16Array(cols + 1));
  for (let i = 1; i <= rows; i += 1) {
    for (let j = 1; j <= cols; j += 1) {
      table[i][j] =
        a[i - 1] === b[j - 1] ? table[i - 1][j - 1] + 1 : Math.max(table[i - 1][j], table[i][j - 1]);
    }
  }
  return table;
}

/**
 * 按行比较两段文本（基于 LCS）。
 * 超大输入（行数乘积 > 250000）退化为逐行对齐比较，避免内存暴涨。
 */
export function diffLines(left: string, right: string): DiffLine[] {
  if (left === right) return left === "" ? [] : left.split(/\r?\n/).map((text) => ({ type: "same", text }));
  const a = left.split(/\r?\n/);
  const b = right.split(/\r?\n/);
  if (a.length * b.length > 250_000) {
    const max = Math.max(a.length, b.length);
    const out: DiffLine[] = [];
    for (let i = 0; i < max; i += 1) {
      if (a[i] === b[i]) out.push({ type: "same", text: a[i] ?? "" });
      else {
        if (i < a.length) out.push({ type: "del", text: a[i] });
        if (i < b.length) out.push({ type: "add", text: b[i] });
      }
    }
    return out;
  }
  const table = lcsTable(a, b);
  const out: DiffLine[] = [];
  let i = a.length;
  let j = b.length;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && a[i - 1] === b[j - 1]) {
      out.push({ type: "same", text: a[i - 1] });
      i -= 1;
      j -= 1;
    } else if (j > 0 && (i === 0 || table[i][j - 1] >= table[i - 1][j])) {
      out.push({ type: "add", text: b[j - 1] });
      j -= 1;
    } else {
      out.push({ type: "del", text: a[i - 1] });
      i -= 1;
    }
  }
  return out.reverse();
}

export interface RegexHit {
  index: number;
  value: string;
  groups: string[];
}

/**
 * 在文本上执行正则并返回全部匹配（最多 2000 条）。
 * pattern/flags 非法时抛出 SyntaxError；flags 缺少 g 时自动补上。
 */
export function testRegex(pattern: string, flags: string, text: string): RegexHit[] {
  const uniqueFlags = Array.from(new Set(flags)).filter((flag) => flag !== "y").join("");
  const regex = new RegExp(pattern, uniqueFlags.includes("g") ? uniqueFlags : `${uniqueFlags}g`);
  const hits: RegexHit[] = [];
  let match: RegExpExecArray | null;
  let guard = 0;
  while ((match = regex.exec(text))) {
    hits.push({ index: match.index, value: match[0], groups: match.slice(1) });
    if (match[0] === "") regex.lastIndex += 1;
    guard += 1;
    if (guard > 2000) break;
  }
  return hits;
}
