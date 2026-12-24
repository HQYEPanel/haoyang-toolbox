/**
 * 正则表达式 → 各语言代码片段（纯函数）：JavaScript / Python / PHP / Java / Go。
 * flags 使用 JS 习惯（g i m s u y）：g 表示全局；y（sticky）在 Python / PHP / Java / Go 中无直接对应，会被忽略。
 */

export type RegexCodeLang = "javascript" | "python" | "php" | "java" | "go";

export const REGEX_CODE_LANGS: RegexCodeLang[] = ["javascript", "python", "php", "java", "go"];

export interface RegexCodeOptions {
  pattern: string;
  flags?: string;
  lang: RegexCodeLang;
  /** 示例文本（默认 example） */
  sample?: string;
}

const ALLOWED_FLAGS = /^[gimsuy]*$/;

function escapeRegexLiteral(pattern: string): string {
  let out = "";
  let escaped = false;
  for (const ch of pattern) {
    if (escaped) {
      out += ch;
      escaped = false;
      continue;
    }
    if (ch === "\\") {
      out += ch;
      escaped = true;
      continue;
    }
    if (ch === "/") {
      out += "\\/";
      continue;
    }
    out += ch;
  }
  return out;
}

function phpSingleQuoted(value: string): string {
  return `'${value.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;
}

function pythonPatternLiteral(pattern: string): string {
  if (!pattern.includes('"') && !pattern.endsWith("\\")) return `r"${pattern}"`;
  return JSON.stringify(pattern);
}

function goPatternLiteral(pattern: string): string {
  if (!pattern.includes("`")) return `\`${pattern}\``;
  return JSON.stringify(pattern);
}

function flagList(flags: string, mapping: Record<string, string>): string[] {
  const out: string[] = [];
  for (const ch of flags) {
    const mapped = mapping[ch];
    if (mapped && !out.includes(mapped)) out.push(mapped);
  }
  return out;
}

function generateJs(pattern: string, flags: string, sample: string): string {
  const literal = `/${escapeRegexLiteral(pattern)}/${flags}`;
  return [
    `const re = ${literal};`,
    `const text = ${JSON.stringify(sample)};`,
    `const match = text.match(re);`,
    `console.log(match);`,
    "",
  ].join("\n");
}

function generatePython(pattern: string, flags: string, sample: string): string {
  const pyFlags = flagList(flags, { i: "re.IGNORECASE", m: "re.MULTILINE", s: "re.DOTALL" });
  const compileArgs = [pythonPatternLiteral(pattern), ...pyFlags].join(", ");
  return [
    "import re",
    "",
    `pattern = re.compile(${compileArgs})`,
    `text = ${JSON.stringify(sample)}`,
    "matches = pattern.findall(text)",
    "print(matches)",
    "",
  ].join("\n");
}

function generatePhp(pattern: string, flags: string, sample: string): string {
  const phpFlags = flagList(flags, { i: "i", m: "m", s: "s", u: "u" }).join("");
  const delimited = `/${escapeRegexLiteral(pattern)}/${phpFlags}`;
  return [
    "<?php",
    `$pattern = ${phpSingleQuoted(delimited)};`,
    `$text = ${phpSingleQuoted(sample)};`,
    "if (preg_match_all($pattern, $text, $matches)) {",
    "    print_r($matches[0]);",
    "}",
    "",
  ].join("\n");
}

function generateJava(pattern: string, flags: string, sample: string): string {
  const javaFlags = flagList(flags, {
    i: "Pattern.CASE_INSENSITIVE",
    m: "Pattern.MULTILINE",
    s: "Pattern.DOTALL",
    u: "Pattern.UNICODE_CASE",
  });
  const compileArgs = [JSON.stringify(pattern), ...javaFlags].join(", ");
  return [
    "import java.util.regex.Matcher;",
    "import java.util.regex.Pattern;",
    "",
    "public class Main {",
    "    public static void main(String[] args) {",
    `        Pattern pattern = Pattern.compile(${compileArgs});`,
    `        Matcher matcher = pattern.matcher(${JSON.stringify(sample)});`,
    "        while (matcher.find()) {",
    "            System.out.println(matcher.group());",
    "        }",
    "    }",
    "}",
    "",
  ].join("\n");
}

function generateGo(pattern: string, flags: string, sample: string): string {
  const prefix = flagList(flags, { i: "(?i)", m: "(?m)", s: "(?s)" }).join("");
  const body = `${prefix}${pattern}`;
  return [
    "package main",
    "",
    "import (",
    '    "fmt"',
    '    "regexp"',
    ")",
    "",
    "func main() {",
    `    re := regexp.MustCompile(${goPatternLiteral(body)})`,
    `    text := ${JSON.stringify(sample)}`,
    "    fmt.Println(re.FindAllString(text, -1))",
    "}",
    "",
  ].join("\n");
}

/**
 * 生成指定语言的正则使用代码。pattern 为空抛 "empty"，flags 非法抛 "flags"，正则无法编译抛 "invalid"。
 * Go 使用 RE2 语法，不支持环视与反向引用（生成的代码交给 Go 编译时会报错，可在组件说明中提示）。
 */
export function regexSnippets(options: RegexCodeOptions): string {
  const pattern = options.pattern;
  const flags = options.flags ?? "g";
  const sample = options.sample ?? "example";
  if (!pattern) throw new Error("empty");
  if (!ALLOWED_FLAGS.test(flags)) throw new Error("flags");
  try {
    // 仅用于校验表达式能否编译；生成的代码按语言单独输出
    new RegExp(pattern, flags.replace(/y/g, ""));
  } catch {
    throw new Error("invalid");
  }
  switch (options.lang) {
    case "javascript":
      return generateJs(pattern, flags, sample);
    case "python":
      return generatePython(pattern, flags, sample);
    case "php":
      return generatePhp(pattern, flags, sample);
    case "java":
      return generateJava(pattern, flags, sample);
    case "go":
      return generateGo(pattern, flags, sample);
    default:
      throw new Error("language");
  }
}
