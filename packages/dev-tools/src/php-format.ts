/**
 * PHP 代码基础格式化（纯函数，轻量 tokenizer，不做语法校验）。
 * 保留字符串与注释内容，按大括号缩进、语句换行、控制结构空格与常见二元运算符空格整理；
 * 适合排版常见 PHP 片段，不处理 heredoc / 复杂模板混排。
 */

type TokenType = "ws" | "str" | "comment" | "word" | "var" | "num" | "op";

interface Token {
  type: TokenType;
  value: string;
}

const CONTROL_WORDS = new Set(["if", "elseif", "for", "foreach", "while", "switch", "catch", "match"]);
const CONTINUATION_WORDS = new Set(["else", "elseif", "catch", "finally"]);
const SPACED_OPS = new Set([
  "=", "+", "-", "*", "/", "%", ".", "==", "===", "!=", "!==", "<", ">", "<=", ">=", "&&", "||", "??", "**",
  "<<", ">>", "=>", ".=", "+=", "-=", "*=", "/=", "%=", "&", "|", "^",
]);
const MULTI_OPS = [
  "===", "!==", "<=>", "**=", "...", "<<=", ">>=", "??=", "?->",
  "==", "!=", "<=", ">=", "&&", "||", "->", "::", "=>", "++", "--", "+=", "-=", "*=", "/=", ".=", "%=", "??",
  "<<", ">>", "**", "#[",
];

function isIdentStart(ch: string): boolean {
  return /[A-Za-z_\u0080-\uffff]/.test(ch);
}

function isIdentPart(ch: string): boolean {
  return /[A-Za-z0-9_\u0080-\uffff]/.test(ch);
}

function tokenize(src: string): Token[] {
  const out: Token[] = [];
  const n = src.length;
  let i = 0;
  const push = (type: TokenType, value: string): void => {
    out.push({ type, value });
  };
  while (i < n) {
    const ch = src[i] ?? "";
    const next = src[i + 1] ?? "";
    if (/\s/.test(ch)) {
      let j = i + 1;
      while (j < n && /\s/.test(src[j] ?? "")) j += 1;
      push("ws", src.slice(i, j));
      i = j;
      continue;
    }
    if (src.startsWith("<?php", i) || src.startsWith("<?=", i) || src.startsWith("<?", i)) {
      const value = src.startsWith("<?php", i) ? "<?php" : src.startsWith("<?=", i) ? "<?=" : "<?";
      push("op", value);
      i += value.length;
      continue;
    }
    if (src.startsWith("?>", i)) {
      push("op", "?>");
      i += 2;
      continue;
    }
    if ((ch === "/" && next === "/") || (ch === "#" && next !== "[")) {
      let j = i;
      while (j < n && src[j] !== "\n") j += 1;
      push("comment", src.slice(i, j));
      i = j;
      continue;
    }
    if (ch === "/" && next === "*") {
      const end = src.indexOf("*/", i + 2);
      const j = end === -1 ? n : end + 2;
      push("comment", src.slice(i, j));
      i = j;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === "`") {
      let j = i + 1;
      let escaped = false;
      while (j < n) {
        const c = src[j] ?? "";
        if (!escaped && c === ch) {
          j += 1;
          break;
        }
        escaped = !escaped && c === "\\";
        j += 1;
      }
      push("str", src.slice(i, j));
      i = j;
      continue;
    }
    if (ch === "$" && isIdentStart(next)) {
      let j = i + 2;
      while (j < n && isIdentPart(src[j] ?? "")) j += 1;
      push("var", src.slice(i, j));
      i = j;
      continue;
    }
    if (isIdentStart(ch)) {
      let j = i + 1;
      while (j < n && isIdentPart(src[j] ?? "")) j += 1;
      push("word", src.slice(i, j));
      i = j;
      continue;
    }
    if (/[0-9]/.test(ch)) {
      let j = i + 1;
      while (j < n && /[0-9A-Za-z_.]/.test(src[j] ?? "")) j += 1;
      push("num", src.slice(i, j));
      i = j;
      continue;
    }
    const multi = MULTI_OPS.find((op) => src.startsWith(op, i));
    if (multi) {
      push("op", multi);
      i += multi.length;
      continue;
    }
    push("op", ch);
    i += 1;
  }
  return out;
}

function pad(level: number): string {
  return "  ".repeat(Math.max(0, level));
}

/** 格式化 PHP 代码；空白或无有效 token 时返回空串。 */
export function formatPhp(input: string): string {
  if (!input.trim()) return "";
  const tokens = tokenize(input).filter((tok) => tok.type !== "ws");
  const lines: string[] = [];
  let cur = "";
  let indent = 0;
  let prev: Token | null = null;
  const parenStack: ("control" | "call")[] = [];

  const trimCur = (): void => {
    cur = cur.replace(/[ \t]+$/g, "");
  };
  const ensureSpace = (): void => {
    if (cur && !/[ (\[\]]$/.test(cur) && !/\s$/.test(cur)) cur += " ";
  };
  const newline = (): void => {
    lines.push(cur.replace(/[ \t]+$/g, ""));
    cur = pad(indent);
  };
  const isAtom = (tok: Token): boolean => tok.type === "word" || tok.type === "var" || tok.type === "num" || tok.type === "str";

  for (let index = 0; index < tokens.length; index += 1) {
    const tok = tokens[index]!;
    const value = tok.value;
    const lower = tok.type === "word" ? value.toLowerCase() : value;

    // 右大括号之后：只有 else / elseif / catch / finally 或闭合符号留在同一行
    if (prev && prev.value === "}" && prev.type === "op") {
      const continues =
        (tok.type === "word" && CONTINUATION_WORDS.has(lower)) || value === ";" || value === "," || value === ")" || value === "]" || value === "->";
      if (!continues) newline();
    }

    if (value === "<?php" || value === "<?") {
      if (cur.trim()) newline();
      trimCur();
      cur = `${pad(indent)}<?php`;
      prev = tok;
      newline();
      continue;
    }
    if (value === "<?=") {
      ensureSpace();
      cur += "<?=";
      prev = tok;
      continue;
    }
    if (value === "?>") {
      trimCur();
      ensureSpace();
      cur += "?>";
      prev = tok;
      newline();
      continue;
    }
    if (tok.type === "comment") {
      if (cur.trim()) ensureSpace();
      cur += value;
      prev = tok;
      newline();
      continue;
    }
    if (value === "{") {
      trimCur();
      if (cur.trim()) cur += " ";
      cur += "{";
      indent += 1;
      prev = tok;
      newline();
      continue;
    }
    if (value === "}") {
      trimCur();
      if (cur.trim()) newline();
      indent = Math.max(0, indent - 1);
      cur = `${pad(indent)}}`;
      prev = tok;
      continue;
    }
    if (value === ";") {
      trimCur();
      cur += ";";
      prev = tok;
      if (parenStack[parenStack.length - 1] === "control") cur += " ";
      else {
        const nextTok = tokens[index + 1];
        if (nextTok && nextTok.type === "comment" && !nextTok.value.includes("\n")) cur += " ";
        else newline();
      }
      continue;
    }
    if (value === "(") {
      const control = prev !== null && prev.type === "word" && CONTROL_WORDS.has(prev.value.toLowerCase());
      trimCur();
      if (control) ensureSpace();
      cur += "(";
      parenStack.push(control ? "control" : "call");
      prev = tok;
      continue;
    }
    if (value === ")") {
      trimCur();
      cur += ")";
      parenStack.pop();
      prev = tok;
      continue;
    }
    if (value === "[") {
      trimCur();
      cur += "[";
      prev = tok;
      continue;
    }
    if (value === "]") {
      trimCur();
      cur += "]";
      prev = tok;
      continue;
    }
    if (value === ",") {
      trimCur();
      cur += ", ";
      prev = tok;
      continue;
    }
    if (value === "->" || value === "::" || value === "\\" || value === "?->") {
      trimCur();
      cur += value;
      prev = tok;
      continue;
    }
    if (value === "=>") {
      trimCur();
      ensureSpace();
      cur += "=> ";
      prev = tok;
      continue;
    }
    if (value === "?") {
      trimCur();
      ensureSpace();
      cur += "? ";
      prev = tok;
      continue;
    }
    if (value === ":") {
      trimCur();
      const trimmedLine = cur.trimStart();
      const isLabel = /^(?:case\b|default\b)/.test(trimmedLine);
      cur += ":";
      if (!isLabel) cur += " ";
      else cur += " ";
      prev = tok;
      continue;
    }
    if (tok.type === "op" && SPACED_OPS.has(value)) {
      trimCur();
      ensureSpace();
      cur += `${value} `;
      prev = tok;
      continue;
    }
    if (tok.type === "op" && (value === "++" || value === "--")) {
      trimCur();
      cur += value;
      prev = tok;
      continue;
    }
    if (tok.type === "op" && value === "#[") {
      trimCur();
      ensureSpace();
      cur += "#[";
      prev = tok;
      continue;
    }
    if (isAtom(tok)) {
      // 紧贴前一个词 / 变量 / 字面量时补空格；右括号 / 冒号 / 右大括号之后补一个空格
      if (prev && isAtom(prev)) ensureSpace();
      else if (prev && (prev.value === ")" || prev.value === "]" || prev.value === ":" || prev.value === "?" || prev.value === "}")) {
        ensureSpace();
      }
      cur += value;
      prev = tok;
      continue;
    }
    // 其余运算符（!, ~, @, ...）紧贴输出
    trimCur();
    cur += value;
    prev = tok;
  }

  trimCur();
  if (cur.trim()) lines.push(cur);
  while (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
  return lines.length > 0 ? `${lines.join("\n")}\n` : "";
}
