/**
 * 文章自动排版（纯函数）：清理空行、段首缩进、段间空行、中英文加空格、中文标点规范。
 * 代码围栏内的内容、以 Markdown 标记开头的特殊行（标题 / 引用 / 列表）会被保留，不参与缩进与软换行合并。
 */

const CJK = "\\u3400-\\u4dbf\\u4e00-\\u9fff\\uf900-\\ufaff";
const CJK_RE = new RegExp(`[${CJK}]`);
const SPECIAL_LINE_RE = /^(?:#{1,6}\s|>|[-*+]\s|\d{1,3}[.)、]\s|\||(?:-{3,}|\*{3,}|_{3,})$)/;
const FENCE_END_RE = /^(?:`{3,}|~{3,})$/;

export interface ArticleFormatOptions {
  /** 普通段落段首缩进两个全角空格（默认 true） */
  indent: boolean;
  /** 段落之间空一行（默认 true） */
  paragraphSpacing: boolean;
  /** 汉字与英文 / 数字之间补一个空格（默认 true） */
  cjkSpacing: boolean;
  /** 中文句子里的英文标点转中文标点（默认 true） */
  punctuation: boolean;
}

export const ARTICLE_FORMAT_DEFAULTS: ArticleFormatOptions = {
  indent: true,
  paragraphSpacing: true,
  cjkSpacing: true,
  punctuation: true,
};

/** 中文句子里的英文标点转全角；不改小数、URL、换行与行首链接。 */
export function toCjkPunctuation(line: string): string {
  if (/^(?:https?|ftp):\/\//i.test(line.trim()) || !CJK_RE.test(line)) return line;
  return line
    .replace(new RegExp(`([${CJK}])\\s*,\\s*`, "g"), "$1，")
    .replace(new RegExp(`,\\s*([${CJK}])`, "g"), "，$1")
    .replace(new RegExp(`([${CJK}])\\s*!(?!=)`, "g"), "$1！")
    .replace(new RegExp(`([${CJK}])\\s*\\?(?!=)`, "g"), "$1？")
    .replace(new RegExp(`([${CJK}])\\s*;(?!\\w)`, "g"), "$1；")
    .replace(new RegExp(`([${CJK}])\\s*:(?![/\\d])`, "g"), "$1：")
    .replace(new RegExp(`([${CJK}])\\s*\\.(?!\\d)(\\s|$)`, "g"), "$1。$2")
    .replace(new RegExp(`([${CJK}])\\s*\\.\\s*([${CJK}])`, "g"), "$1。$2");
}

/** 汉字与英文 / 数字之间补一个空格，并压缩连续空格；不改行首链接。 */
export function addCjkSpacing(line: string): string {
  if (/^(?:https?|ftp):\/\//i.test(line.trim())) return line;
  return line
    .replace(new RegExp(`([${CJK}])([A-Za-z0-9])`, "g"), "$1 $2")
    .replace(new RegExp(`([A-Za-z0-9])([${CJK}])`, "g"), "$1 $2")
    .replace(/ {2,}/g, " ");
}

function joinSoftLines(parts: string[]): string {
  let out = "";
  for (const part of parts) {
    if (!part) continue;
    if (!out) {
      out = part;
      continue;
    }
    const prev = out[out.length - 1] ?? "";
    const next = part[0] ?? "";
    const ascii = /[A-Za-z0-9]/;
    out += ascii.test(prev) || ascii.test(next) ? ` ${part}` : part;
  }
  return out;
}

function restyle(line: string, opts: ArticleFormatOptions): string {
  let s = line;
  if (opts.punctuation) s = toCjkPunctuation(s);
  if (opts.cjkSpacing) s = addCjkSpacing(s);
  if (opts.punctuation || opts.cjkSpacing) {
    s = s.replace(new RegExp(`([，。！？；：])\\s+(?=[${CJK}])`, "g"), "$1");
  }
  return s;
}

type Block = { kind: "code" | "special" | "paragraph"; lines: string[] };

function splitBlocks(lines: string[]): Block[] {
  const blocks: Block[] = [];
  let inCode = false;
  let fenceChar: "`" | "~" | "" = "";
  let fenceLen = 0;
  let codeLines: string[] = [];
  let buffer: string[] = [];

  const flushParagraph = (): void => {
    if (buffer.length > 0) {
      blocks.push({ kind: "paragraph", lines: buffer });
      buffer = [];
    }
  };

  for (const raw of lines) {
    const line = raw.replace(/[ \t]+$/g, "");
    const trimmed = line.trim();
    if (inCode) {
      codeLines.push(line);
      if (FENCE_END_RE.test(trimmed) && trimmed[0] === fenceChar && trimmed.length >= fenceLen) {
        blocks.push({ kind: "code", lines: codeLines });
        inCode = false;
        fenceChar = "";
        fenceLen = 0;
        codeLines = [];
      }
      continue;
    }
    if (trimmed.startsWith("```") || trimmed.startsWith("~~~")) {
      flushParagraph();
      inCode = true;
      fenceChar = trimmed[0] as "`" | "~";
      fenceLen = 0;
      while (fenceLen < trimmed.length && trimmed[fenceLen] === fenceChar) fenceLen += 1;
      codeLines = [line];
      continue;
    }
    if (trimmed === "") {
      flushParagraph();
      continue;
    }
    if (SPECIAL_LINE_RE.test(trimmed)) {
      flushParagraph();
      blocks.push({ kind: "special", lines: [trimmed] });
      continue;
    }
    buffer.push(trimmed);
  }
  if (inCode) blocks.push({ kind: "code", lines: codeLines });
  flushParagraph();
  return blocks;
}

/**
 * 文章自动排版。返回以单个换行结尾的文本；空白输入返回空串。
 * 说明：连续的非空普通行视为同一段并合并（中文直接拼接，英文之间补空格）；
 * 以 `#`、`>`、`-`、`*`、`+`、数字加标点开头的行与代码围栏按原样保留（仅做标点 / 间距整理）。
 */
export function formatArticle(input: string, options: Partial<ArticleFormatOptions> = {}): string {
  const opts: ArticleFormatOptions = { ...ARTICLE_FORMAT_DEFAULTS, ...options };
  const source = input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (!source.trim()) return "";

  const blocks = splitBlocks(source.split("\n"));
  const out: string[] = [];

  for (const block of blocks) {
    if (block.kind === "code") {
      out.push(block.lines.join("\n"));
      continue;
    }
    if (block.kind === "special") {
      out.push(restyle(block.lines[0], opts));
      continue;
    }
    const merged = joinSoftLines(block.lines.map((line) => restyle(line, opts)));
    out.push(opts.indent ? `\u3000\u3000${merged}` : merged);
  }

  const result: string[] = [];
  for (let i = 0; i < out.length; i += 1) {
    if (i === 0) {
      result.push(out[i]);
      continue;
    }
    const prevBlock = blocks[i - 1];
    const curBlock = blocks[i];
    let sep: string;
    if (prevBlock.kind === "code" || curBlock.kind === "code") {
      sep = "\n\n";
    } else if (prevBlock.kind === "special" && curBlock.kind === "special") {
      sep = "\n";
    } else if (prevBlock.kind === "special" && curBlock.kind === "paragraph") {
      sep = "\n\n";
    } else {
      sep = opts.paragraphSpacing ? "\n\n" : "\n";
    }
    result.push(sep, out[i]);
  }
  return `${result.join("")}\n`;
}
