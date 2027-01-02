/**
 * JSON 语法着色（纯本地）：校验 JSON 并重新格式化后，按词法切分为带类型的词元与行，
 * 供界面渲染彩色高亮；不生成 HTML 字符串，避免注入风险。
 */

export type JsonTokenKind = "key" | "string" | "number" | "boolean" | "null" | "punct" | "plain";

export interface JsonHighlightToken {
  kind: JsonTokenKind;
  text: string;
}

export interface JsonHighlightLine {
  number: number;
  tokens: JsonHighlightToken[];
}

export interface JsonHighlightStats {
  lines: number;
  keys: number;
  strings: number;
  numbers: number;
  booleans: number;
  nulls: number;
}

export type JsonIndent = 0 | 2 | 4;

export type JsonHighlightError = "empty" | "invalid" | "too-large";

export interface JsonHighlightResult {
  ok: boolean;
  /** 格式化后的 JSON 文本（失败时为空串） */
  text: string;
  lines: JsonHighlightLine[];
  stats?: JsonHighlightStats;
  error?: JsonHighlightError;
  /** JSON.parse 的原始错误信息（仅 invalid 时提供） */
  message?: string;
}

export const JSON_HIGHLIGHT_MAX_INPUT = 2_000_000;

function tokenize(text: string): JsonHighlightToken[] {
  const tokens: JsonHighlightToken[] = [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i]!;
    if (ch === '"') {
      let j = i + 1;
      while (j < text.length) {
        if (text[j] === "\\") {
          j += 2;
          continue;
        }
        if (text[j] === '"') {
          j += 1;
          break;
        }
        j += 1;
      }
      let k = j;
      while (k < text.length && /\s/.test(text[k]!)) k += 1;
      tokens.push({ kind: text[k] === ":" ? "key" : "string", text: text.slice(i, j) });
      i = j;
      continue;
    }
    if (ch === "-" || (ch >= "0" && ch <= "9")) {
      let j = i + 1;
      while (j < text.length && /[0-9eE+\-.]/.test(text[j]!)) j += 1;
      tokens.push({ kind: "number", text: text.slice(i, j) });
      i = j;
      continue;
    }
    if (ch === "t" && text.startsWith("true", i)) {
      tokens.push({ kind: "boolean", text: "true" });
      i += 4;
      continue;
    }
    if (ch === "f" && text.startsWith("false", i)) {
      tokens.push({ kind: "boolean", text: "false" });
      i += 5;
      continue;
    }
    if (ch === "n" && text.startsWith("null", i)) {
      tokens.push({ kind: "null", text: "null" });
      i += 4;
      continue;
    }
    if (ch === "{" || ch === "}" || ch === "[" || ch === "]" || ch === "," || ch === ":") {
      tokens.push({ kind: "punct", text: ch });
      i += 1;
      continue;
    }
    // 空白（含换行）
    let j = i + 1;
    while (j < text.length && /\s/.test(text[j]!) && text[j] !== '"') j += 1;
    tokens.push({ kind: "plain", text: text.slice(i, j) });
    i = j;
  }
  return tokens;
}

function splitLines(tokens: JsonHighlightToken[]): JsonHighlightLine[] {
  const lines: JsonHighlightLine[] = [{ number: 1, tokens: [] }];
  for (const token of tokens) {
    const parts = token.text.split("\n");
    parts.forEach((part, index) => {
      if (index > 0) lines.push({ number: lines.length + 1, tokens: [] });
      if (part.length > 0) lines[lines.length - 1]!.tokens.push({ kind: token.kind, text: part });
    });
  }
  return lines;
}

/**
 * 校验并格式化 JSON，再切分为带类型词元与行（indent：0 压缩、2 或 4 空格缩进）。
 * 空输入 / 非法 JSON / 超过 2 MB 分别返回 empty / invalid / too-large。
 */
export function highlightJson(input: string, indent: JsonIndent = 2): JsonHighlightResult {
  if (!input.trim()) return { ok: false, text: "", lines: [], error: "empty" };
  if (input.length > JSON_HIGHLIGHT_MAX_INPUT) return { ok: false, text: "", lines: [], error: "too-large" };
  let value: unknown;
  try {
    value = JSON.parse(input);
  } catch (error) {
    return {
      ok: false,
      text: "",
      lines: [],
      error: "invalid",
      message: error instanceof Error ? error.message : String(error),
    };
  }
  const gap = indent === 0 ? undefined : indent;
  const text = JSON.stringify(value, null, gap) ?? "";
  const lines = splitLines(tokenize(text));
  const stats: JsonHighlightStats = {
    lines: lines.length,
    keys: 0,
    strings: 0,
    numbers: 0,
    booleans: 0,
    nulls: 0,
  };
  for (const line of lines) {
    for (const token of line.tokens) {
      if (token.kind === "key") stats.keys += 1;
      else if (token.kind === "string") stats.strings += 1;
      else if (token.kind === "number") stats.numbers += 1;
      else if (token.kind === "boolean") stats.booleans += 1;
      else if (token.kind === "null") stats.nulls += 1;
    }
  }
  return { ok: true, text, lines, stats };
}
