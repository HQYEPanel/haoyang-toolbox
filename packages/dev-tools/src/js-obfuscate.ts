/**
 * JS 代码混淆（纯本地）：JSFuck（仅用 `[]()!+` 六个字符表示任意 JS 代码）、
 * Base64 包装与十六进制转义。全部代码只在本地处理，不上传。
 *
 * JSFuck 字符表与生成逻辑改写自 JSFuck 0.5.0（http://jsfuck.com，MIT License，
 * Copyright (c) JSFuck contributors），并整理为 TypeScript。
 */

export type JsObfuscateMode = "jsfuck" | "base64" | "hex" | "aaencode" | "jjencode";

export type JsObfuscateError = "empty" | "too-large" | "failed";

export interface JsObfuscateOptions {
  mode: JsObfuscateMode;
  /** JSFuck：生成可执行代码（默认 true）；false 时输出求值为原源码字符串的表达式 */
  wrapWithEval?: boolean;
  /** JSFuck + 可执行：在当前作用域 eval 而非 Function 构造器 */
  runInParentScope?: boolean;
}

export interface JsObfuscateResult {
  ok: boolean;
  text: string;
  error?: JsObfuscateError;
  /** JSFuck 输出长度（字符） */
  length?: number;
}

export const JS_OBFUSCATE_MAX_INPUT = 20000;
export const JSFUCK_MAX_INPUT = 4000;

const MIN_CHAR = 32;
const MAX_CHAR = 126;

const SIMPLE: Record<string, string> = {
  false: "![]",
  true: "!![]",
  undefined: "[][[]]",
  NaN: "+[![]]",
  Infinity: "+(+!+[]+(!+[]+[])[!+[]+!+[]+!+[]]+[+!+[]]+[+[]]+[+[]]+[+[]])",
};

const CONSTRUCTORS: Record<string, string> = {
  Array: "[]",
  Number: "(+[])",
  String: "([]+[])",
  Boolean: "(![])",
  Function: '[]["at"]',
  RegExp: 'Function("return/"+false+"/")()',
};

/** 初始字符映射（与 JSFuck 0.5.0 一致；null 表示需要后续转义或不可直接映射） */
const INITIAL_MAPPING: Record<string, string | null> = {
  a: '(false+"")[1]',
  b: '([]["entries"]()+"")[2]',
  c: '([]["at"]+"")[3]',
  d: '(undefined+"")[2]',
  e: '(true+"")[3]',
  f: '(false+"")[0]',
  g: "(false+[0]+String)[20]",
  h: '(+(101))["to"+String["name"]](21)[1]',
  i: "([false]+undefined)[10]",
  j: '([]["entries"]()+"")[3]',
  k: '(+(20))["to"+String["name"]](21)',
  l: '(false+"")[2]',
  m: '(Number+"")[11]',
  n: '(undefined+"")[1]',
  o: '(true+[]["at"])[10]',
  p: '(+(211))["to"+String["name"]](31)[1]',
  q: '("")["fontcolor"]([0]+false+")[20]',
  r: '(true+"")[1]',
  s: '(false+"")[3]',
  t: '(true+"")[0]',
  u: '(undefined+"")[0]',
  v: '(+(31))["to"+String["name"]](32)',
  w: '(+(32))["to"+String["name"]](33)',
  x: '(+(101))["to"+String["name"]](34)[1]',
  y: "(NaN+[Infinity])[10]",
  z: '(+(35))["to"+String["name"]](36)',
  A: '(NaN+[]["entries"]())[11]',
  B: "(+[]+Boolean)[10]",
  C: 'Function("return escape")()(("")["italics"]())[2]',
  D: 'Function("return escape")()([]["at"])["at"]("-1")',
  E: '(RegExp+"")[12]',
  F: "(+[]+Function)[10]",
  G: '(false+Function("return Date")()())[30]',
  H: null,
  I: '(Infinity+"")[0]',
  J: null,
  K: null,
  L: null,
  M: '(true+Function("return Date")()())[30]',
  N: '(NaN+"")[0]',
  O: null,
  P: null,
  Q: null,
  R: "(+[]+RegExp)[10]",
  S: "(+[]+String)[10]",
  T: '(NaN+Function("return Date")()())[30]',
  U: null,
  V: null,
  W: null,
  X: null,
  Y: null,
  Z: null,
  " ": '(NaN+[]["at"])[11]',
  "!": null,
  '"': '("")["fontcolor"]()[12]',
  "#": null,
  $: null,
  "%": 'Function("return escape")()([]["at"])[22]',
  "&": '("")["fontcolor"](")[13]',
  "'": null,
  "(": '([]["at"]+"")[11]',
  ")": '(""+[]["at"])[12]',
  "*": null,
  "+": "(+(+!+[]+(!+[]+[])[!+[]+!+[]+!+[]]+[+!+[]]+[+[]]+[+[]])+[])[2]",
  ",": '[[]]["concat"]([[]])+""',
  "-": '(+(.+[0000001])+"")[2]',
  ".": "(+(+!+[]+[+!+[]]+(!![]+[])[!+[]+!+[]+!+[]]+[!+[]+!+[]]+[+[]])+[])[+!+[]]",
  "/": '(false+[0])["italics"]()[10]',
  ":": '(RegExp()+"")[3]',
  ";": '("")["fontcolor"](NaN+")[21]',
  "<": '("")["italics"]()[0]',
  "=": '("")["fontcolor"]()[11]',
  ">": '("")["italics"]()[2]',
  "?": '(RegExp()+"")[2]',
  "@": null,
  "[": '([]["entries"]()+"")[0]',
  "\\": '(RegExp("/")+"")[1]',
  "]": '([]["entries"]()+"")[22]',
  "^": null,
  _: null,
  "`": null,
  "{": '([0]+false+[]["at"])[20]',
  "|": null,
  "}": '([]["at"]+"")["at"]("-1")',
  "~": null,
};

const GLOBAL_REF = 'Function("return this")()';

type Mapping = Record<string, string | null>;

let COMPILED_MAPPING: Mapping | null = null;

function digitReplacer(_match: string, digit: string, mapping: Mapping): string {
  return mapping[digit] ?? _match;
}

function numberReplacer(_match: string, digits: string, mapping: Mapping): string {
  const values = digits.split("");
  const head = Number(values.shift());
  let output = "+[]";
  if (head > 0) output = "+!" + output;
  for (let j = 1; j < head; j += 1) output = "+!+[]" + output;
  if (head > 1) output = output.slice(1);
  return [output, ...values]
    .join("+")
    .replace(/(\d)/g, (m: string, d: string) => digitReplacer(m, d, mapping));
}

function fillMissingDigits(mapping: Mapping): void {
  for (let number = 0; number < 10; number += 1) {
    let output = "+[]";
    if (number > 0) output = "+!" + output;
    for (let j = 1; j < number; j += 1) output = "+!+[]" + output;
    if (number > 1) output = output.slice(1);
    mapping[String(number)] = "[" + output + "]";
  }
}

function replaceMap(mapping: Mapping): void {
  for (let code = MIN_CHAR; code <= MAX_CHAR; code += 1) {
    const character = String.fromCharCode(code);
    const initial = mapping[character];
    if (!initial) continue;
    let value = initial;
    const replace = (pattern: string, replacement: string): void => {
      value = value.replace(new RegExp(pattern, "gi"), replacement);
    };
    const replaceFn = (pattern: string, replacer: (match: string, group: string) => string): void => {
      value = value.replace(new RegExp(pattern, "gi"), replacer as (substring: string, ...args: string[]) => string);
    };
    // 先替换 RegExp（其表达式里引用了 Function），再替换 Function，最后其余构造器
    for (const key of ["RegExp", "Function", "Array", "Number", "String", "Boolean"]) {
      replace("\\b" + key, CONSTRUCTORS[key]! + '["constructor"]');
    }
    for (const key of Object.keys(SIMPLE)) {
      replace(key, SIMPLE[key]!);
    }
    replaceFn("(\\d\\d+)", (m, d) => numberReplacer(m, d, mapping));
    replaceFn("\\((\\d)\\)", (m, d) => digitReplacer(m, d, mapping));
    replaceFn("\\[(\\d)\\]", (m, d) => digitReplacer(m, d, mapping));
    replace("GLOBAL", GLOBAL_REF);
    replace('\\+""', "+[]");
    replace('""', "[]+[]");
    mapping[character] = value;
  }
}

function replaceStrings(mapping: Mapping): void {
  const charRegex = /[^[\]()!+]{1}/g;
  // 先把映射中的字符串字面量拆成单字符相加，再逐轮把每个字符替换成它的表达式
  for (const key of Object.keys(mapping)) {
    const value = mapping[key];
    if (value) {
      mapping[key] = value.replace(/"([^"]+)"/gi, (_m: string, inner: string) => inner.split("").join("+"));
    }
  }
  let guard = 0;
  for (;;) {
    const missing: Record<string, string> = {};
    let done = false;
    for (const key of Object.keys(mapping)) {
      const value = mapping[key];
      if (value && new RegExp(charRegex.source).test(value)) {
        missing[key] = value;
        done = true;
      }
    }
    if (!done) break;
    guard += 1;
    if (guard > 200) throw new Error("jsfuck mapping did not converge");
    for (const key of Object.keys(missing)) {
      const value = mapping[key]!;
      const replaced = value.replace(charRegex, (c: string) => (missing[c] ? c : mapping[c] ?? c));
      mapping[key] = replaced;
      missing[key] = replaced;
    }
  }
}

function compiledMapping(): Mapping {
  if (COMPILED_MAPPING) return COMPILED_MAPPING;
  const mapping: Mapping = { ...INITIAL_MAPPING };
  fillMissingDigits(mapping);
  replaceMap(mapping);
  replaceStrings(mapping);
  COMPILED_MAPPING = mapping;
  return mapping;
}

function escapeRegExpChar(c: string): string {
  return /[\\\]^[.*+?^${}()|/-]/.test(c) ? "\\" + c : c;
}

/** 把单个 UTF-16 码元转成 JS 字符串字面量里的转义序列（八进制或 \uXXXX） */
function escapeSequence(c: string): string {
  const cc = c.charCodeAt(0);
  if (cc < 256) return "\\" + cc.toString(8);
  const cc16 = cc.toString(16);
  return "\\u" + ("0000" + cc16).substring(cc16.length);
}

function escapeSequenceForReplace(c: string): string {
  return escapeSequence(c).replace("\\", "t");
}

/**
 * 把任意 JS 源码编码为 JSFuck 表达式（只含 `[]()!+` 六个字符）。
 * 默认输出可直接执行的代码；`wrapWithEval: false` 时输出求值为源码字符串的表达式。
 */
export function jsfuckEncode(
  input: string,
  options: { wrapWithEval?: boolean; runInParentScope?: boolean } = {}
): string {
  const wrapWithEval = options.wrapWithEval ?? false;
  const runInParentScope = options.runInParentScope ?? false;
  if (!input) return "";
  const mapping = compiledMapping();
  const mappedChars = Object.keys(mapping)
    .filter((key) => mapping[key])
    .map(escapeRegExpChar)
    .join("");
  const unmappedSource = "[^" + mappedChars + "]";
  let source = input;
  const unmappedCount = (source.match(new RegExp(unmappedSource, "g")) ?? []).length;

  if (unmappedCount > 1) {
    // 未映射字符过多时：把整段源码转成转义序列，再由 split/join 还原反斜杠
    source = source.replace(/[^0123456789.adefilnrsuN]/g, escapeSequenceForReplace);
  } else if (unmappedCount > 0) {
    source = source.replace(/["\\]/g, escapeSequence);
    source = source.replace(new RegExp(unmappedSource, "g"), escapeSequence);
  }

  let pattern = "";
  for (const key of Object.keys(SIMPLE)) pattern += key + "|";
  pattern += ".";
  const output: string[] = [];
  source.replace(new RegExp(pattern, "g"), (c: string) => {
    const simple = SIMPLE[c];
    if (simple !== undefined) {
      output.push("(" + simple + "+[])");
    } else {
      const mapped = mapping[c];
      if (mapped) output.push(mapped);
      else throw new Error("unmapped character: " + c);
    }
    return c;
  });

  let result = output.join("+");
  if (/^\d$/.test(source)) result += "+[]";

  if (unmappedCount > 1) {
    result =
      "(" +
      result +
      ")[" +
      jsfuckEncode("split") +
      "](" +
      jsfuckEncode("t") +
      ")[" +
      jsfuckEncode("join") +
      "](" +
      jsfuckEncode("\\") +
      ")";
  }
  if (unmappedCount > 0) {
    result =
      "[][" +
      jsfuckEncode("at") +
      "][" +
      jsfuckEncode("constructor") +
      "](" +
      jsfuckEncode('return"') +
      "+" +
      result +
      "+" +
      jsfuckEncode('"') +
      ")()";
  }
  if (wrapWithEval) {
    if (runInParentScope) {
      result =
        "[][" +
        jsfuckEncode("at") +
        "][" +
        jsfuckEncode("constructor") +
        "](" +
        jsfuckEncode("return eval") +
        ")()(" +
        result +
        ")";
    } else {
      result =
        "[][" + jsfuckEncode("at") + "][" + jsfuckEncode("constructor") + "](" + result + ")()";
    }
  }
  return result;
}

const BASE64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function utf8Bytes(text: string): number[] {
  const out: number[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp < 0x80) out.push(cp);
    else if (cp < 0x800) out.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
    else if (cp < 0x10000) out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    else
      out.push(
        0xf0 | (cp >> 18),
        0x80 | ((cp >> 12) & 0x3f),
        0x80 | ((cp >> 6) & 0x3f),
        0x80 | (cp & 0x3f)
      );
  }
  return out;
}

function base64FromBytes(bytes: number[]): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] ?? 0;
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    const triple = (b0 << 16) | ((b1 ?? 0) << 8) | (b2 ?? 0);
    out += BASE64_ALPHABET[(triple >> 18) & 0x3f];
    out += BASE64_ALPHABET[(triple >> 12) & 0x3f];
    out += b1 === undefined ? "=" : BASE64_ALPHABET[(triple >> 6) & 0x3f];
    out += b2 === undefined ? "=" : BASE64_ALPHABET[triple & 0x3f];
  }
  return out;
}

/** Base64 + eval 包装：`eval(decodeURIComponent(escape(atob("..."))))`，支持 UTF-8。 */
export function wrapBase64(code: string): string {
  const encoded = base64FromBytes(utf8Bytes(code));
  return 'eval(decodeURIComponent(escape(atob("' + encoded + '"))))';
}

/** 十六进制转义包装：把全部 UTF-16 码元转成 \xXX / \uXXXX 后交给 eval。 */
export function wrapHex(code: string): string {
  let escaped = "";
  for (let i = 0; i < code.length; i += 1) {
    const unit = code.charCodeAt(i);
    escaped += unit < 256 ? "\\x" + unit.toString(16).padStart(2, "0") : "\\u" + unit.toString(16).padStart(4, "0");
  }
  return 'eval("' + escaped + '")';
}

/** JS 混淆入口：按模式编码；空输入、超长输入或异常返回错误码。 */
export function obfuscateJs(code: string, options: JsObfuscateOptions): JsObfuscateResult {
  if (!code.trim()) return { ok: false, text: "", error: "empty" };
  const mode = options.mode;
  const limit = mode === "jsfuck" ? JSFUCK_MAX_INPUT : JS_OBFUSCATE_MAX_INPUT;
  if (code.length > limit) return { ok: false, text: "", error: "too-large" };
  try {
    if (mode === "jsfuck") {
      const text = jsfuckEncode(code, {
        wrapWithEval: options.wrapWithEval ?? true,
        runInParentScope: options.runInParentScope ?? false,
      });
      return { ok: true, text, length: text.length };
    }
    if (mode === "base64") {
      const text = wrapBase64(code);
      return { ok: true, text, length: text.length };
    }
    if (mode === "aaencode") {
      const text = aaencode(code);
      return { ok: true, text, length: text.length };
    }
    if (mode === "jjencode") {
      const text = jjencode(code);
      return { ok: true, text, length: text.length };
    }
    const text = wrapHex(code);
    return { ok: true, text, length: text.length };
  } catch {
    return { ok: false, text: "", error: "failed" };
  }
}

/* -------------------------------------------------------------------------- */
/* AAEncode（颜文字混淆）                                                     */
/* 改写自 aaencode.js（https://github.com/jamtg/aaencode-and-aadecode，MIT，   */
/* Copyright (c) 2018 jamtg；原算法来自 Yosuke Hasegawa 的 aaencode）。       */
/* -------------------------------------------------------------------------- */

/** 把 JS 源码编码为 AAEncode 颜文字程序（可执行，无返回值）。 */
export function aaencode(text: string): string {
  const b = [
    "(c^_^o)",
    "(ﾟΘﾟ)",
    "((o^_^o) - (ﾟΘﾟ))",
    "(o^_^o)",
    "(ﾟｰﾟ)",
    "((ﾟｰﾟ) + (ﾟΘﾟ))",
    "((o^_^o) +(o^_^o))",
    "((ﾟｰﾟ) + (o^_^o))",
    "((ﾟｰﾟ) + (ﾟｰﾟ))",
    "((ﾟｰﾟ) + (ﾟｰﾟ) + (ﾟΘﾟ))",
    "(ﾟДﾟ) .ﾟωﾟﾉ",
    "(ﾟДﾟ) .ﾟΘﾟﾉ",
    "(ﾟДﾟ) ['c']",
    "(ﾟДﾟ) .ﾟｰﾟﾉ",
    "(ﾟДﾟ) .ﾟДﾟﾉ",
    "(ﾟДﾟ) [ﾟΘﾟ]",
  ];
  let r =
    "ﾟωﾟﾉ= /｀ｍ´）ﾉ ~┻━┻   //*´∇｀*/ ['_']; o=(ﾟｰﾟ)  =_=3; c=(ﾟΘﾟ) =(ﾟｰﾟ)-(ﾟｰﾟ); ";
  r +=
    "(ﾟДﾟ) =(ﾟΘﾟ)= (o^_^o)/ (o^_^o);" +
    "(ﾟДﾟ)={ﾟΘﾟ: '_' ,ﾟωﾟﾉ : ((ﾟωﾟﾉ==3) +'_') [ﾟΘﾟ] " +
    ",ﾟｰﾟﾉ :(ﾟωﾟﾉ+ '_')[o^_^o -(ﾟΘﾟ)] " +
    ",ﾟДﾟﾉ:((ﾟｰﾟ==3) +'_')[ﾟｰﾟ] }; (ﾟДﾟ) [ﾟΘﾟ] =((ﾟωﾟﾉ==3) +'_') [c^_^o];" +
    "(ﾟДﾟ) ['c'] = ((ﾟДﾟ)+'_') [ (ﾟｰﾟ)+(ﾟｰﾟ)-(ﾟΘﾟ) ];" +
    "(ﾟДﾟ) ['o'] = ((ﾟДﾟ)+'_') [ﾟΘﾟ];" +
    "(ﾟoﾟ)=(ﾟДﾟ) ['c']+(ﾟДﾟ) ['o']+(ﾟωﾟﾉ +'_')[ﾟΘﾟ]+ ((ﾟωﾟﾉ==3) +'_') [ﾟｰﾟ] + " +
    "((ﾟДﾟ) +'_') [(ﾟｰﾟ)+(ﾟｰﾟ)]+ ((ﾟｰﾟ==3) +'_') [ﾟΘﾟ]+" +
    "((ﾟｰﾟ==3) +'_') [(ﾟｰﾟ) - (ﾟΘﾟ)]+(ﾟДﾟ) ['c']+" +
    "((ﾟДﾟ)+'_') [(ﾟｰﾟ)+(ﾟｰﾟ)]+ (ﾟДﾟ) ['o']+" +
    "((ﾟｰﾟ==3) +'_') [ﾟΘﾟ];(ﾟДﾟ) ['_'] =(o^_^o) [ﾟoﾟ] [ﾟoﾟ];" +
    "(ﾟεﾟ)=((ﾟｰﾟ==3) +'_') [ﾟΘﾟ]+ (ﾟДﾟ) .ﾟДﾟﾉ+" +
    "((ﾟДﾟ)+'_') [(ﾟｰﾟ) + (ﾟｰﾟ)]+((ﾟｰﾟ==3) +'_') [o^_^o -ﾟΘﾟ]+" +
    "((ﾟｰﾟ==3) +'_') [ﾟΘﾟ]+ (ﾟωﾟﾉ +'_') [ﾟΘﾟ]; " +
    "(ﾟｰﾟ)+=(ﾟΘﾟ); (ﾟДﾟ)[ﾟεﾟ]='\\\\'; " +
    "(ﾟДﾟ).ﾟΘﾟﾉ=(ﾟДﾟ+ ﾟｰﾟ)[o^_^o -(ﾟΘﾟ)];" +
    "(oﾟｰﾟo)=(ﾟωﾟﾉ +'_')[c^_^o];" +
    "(ﾟДﾟ) [ﾟoﾟ]='\\\"';" +
    "(ﾟДﾟ) ['_'] ( (ﾟДﾟ) ['_'] (ﾟεﾟ+";
  r += "(ﾟДﾟ)[ﾟoﾟ]+ ";
  for (let i = 0; i < text.length; i += 1) {
    const n = text.charCodeAt(i);
    let t = "(ﾟДﾟ)[ﾟεﾟ]+";
    if (n <= 127) {
      t += n.toString(8).replace(/[0-7]/g, (c) => b[Number(c)]! + "+ ");
    } else {
      const m = /[0-9a-f]{4}$/.exec("000" + n.toString(16))![0];
      t += "(oﾟｰﾟo)+ " + m.replace(/[0-9a-f]/gi, (c) => b[parseInt(c, 16)]! + "+ ");
    }
    r += t;
  }
  r += "(ﾟДﾟ)[ﾟoﾟ]) (ﾟΘﾟ)) ('_');";
  return r;
}

/* -------------------------------------------------------------------------- */
/* JJEncode                                                                   */
/* 改写自 grunt-jjencode（https://github.com/blaiprat/grunt-jjencode，MIT，    */
/* Copyright (c) 2013 Blai Pratdesaba；算法来自 http://utf-8.jp/public/jjencode.html）。 */
/* -------------------------------------------------------------------------- */

/** 把 JS 源码编码为 JJEncode 程序（可执行，无返回值）；gv 为变量前缀，默认 `$`。 */
export function jjencode(text: string, gv = "$"): string {
  let r = "";
  let s = "";
  const b = [
    "___",
    "__$",
    "_$_",
    "_$$",
    "$__",
    "$_$",
    "$$_",
    "$$$",
    "$___",
    "$__$",
    "$_$_",
    "$_$$",
    "$$__",
    "$$_$",
    "$$$_",
    "$$$$",
  ];
  for (let i = 0; i < text.length; i += 1) {
    const n = text.charCodeAt(i);
    if (n === 0x22 || n === 0x5c) {
      s += "\\\\\\" + text.charAt(i);
    } else if (
      (0x21 <= n && n <= 0x2f) ||
      (0x3a <= n && n <= 0x40) ||
      (0x5b <= n && n <= 0x60) ||
      (0x7b <= n && n <= 0x7f)
    ) {
      s += text.charAt(i);
    } else if ((0x30 <= n && n <= 0x39) || (0x61 <= n && n <= 0x66)) {
      if (s) r += '"' + s + '"' + '+';
      r += gv + "." + b[n < 0x40 ? n - 0x30 : n - 0x57]! + "+";
      s = "";
    } else if (n === 0x6c) {
      if (s) r += '"' + s + '"' + '+';
      r += '(![]+"")[' + gv + "._$_]+";
      s = "";
    } else if (n === 0x6f) {
      if (s) r += '"' + s + '"' + '+';
      r += gv + "._$+";
      s = "";
    } else if (n === 0x74) {
      if (s) r += '"' + s + '"' + '+';
      r += gv + ".__+";
      s = "";
    } else if (n === 0x75) {
      if (s) r += '"' + s + '"' + '+';
      r += gv + "._+";
      s = "";
    } else if (n < 128) {
      if (s) r += '"' + s;
      else r += '"';
      r += '\\\\"+' + n.toString(8).replace(/[0-7]/g, (c) => gv + "." + b[Number(c)]! + "+");
      s = "";
    } else {
      if (s) r += '"' + s;
      else r += '"';
      r +=
        '\\\\"+' +
        gv +
        "._+" +
        n.toString(16).replace(/[0-9a-f]/gi, (c) => gv + "." + b[parseInt(c, 16)]! + "+");
      s = "";
    }
  }
  if (s) r += '"' + s + '"' + '+';

  r =
    gv +
    "=~[];" +
    gv +
    "={___:++" +
    gv +
    ",$$$$:(![]+\"\")[" +
    gv +
    "],__$:++" +
    gv +
    ",$_$_:(![]+\"\")[" +
    gv +
    "],_$_:++" +
    gv +
    ",$_$$:({}+\"\")[" +
    gv +
    "],$$_$:(" +
    gv +
    "[" +
    gv +
    "]+\"\")[" +
    gv +
    "],_$$:++" +
    gv +
    ",$$$_:(!\"\"+\"\")[" +
    gv +
    "],$__:++" +
    gv +
    ",$_$:++" +
    gv +
    ",$$__:({}+\"\")[" +
    gv +
    "],$$_:++" +
    gv +
    ",$$$:++" +
    gv +
    ",$___:++" +
    gv +
    ",$__$:++" +
    gv +
    "};" +
    gv +
    ".$_=" +
    "(" +
    gv +
    ".$_=" +
    gv +
    "+\"\")[" +
    gv +
    ".$_$]+" +
    "(" +
    gv +
    "._$=" +
    gv +
    ".$_[" +
    gv +
    ".__$])+" +
    "(" +
    gv +
    ".$$=(" +
    gv +
    ".$+\"\")[" +
    gv +
    ".__$])+" +
    "((!" +
    gv +
    ")+\"\")[" +
    gv +
    "._$$]+" +
    "(" +
    gv +
    ".__=" +
    gv +
    ".$_[" +
    gv +
    ".$$_])+" +
    "(" +
    gv +
    ".$=(!\"\"+\"\")[" +
    gv +
    ".__$])+" +
    "(" +
    gv +
    "._=(!\"\"+\"\")[" +
    gv +
    "._$_])+" +
    gv +
    ".$_[" +
    gv +
    ".$_$]+" +
    gv +
    ".__+" +
    gv +
    "._$+" +
    gv +
    ".$;" +
    gv +
    ".$$=" +
    gv +
    ".$+" +
    "(!\"\"+\"\")[" +
    gv +
    "._$$]+" +
    gv +
    ".__+" +
    gv +
    "._+" +
    gv +
    ".$+" +
    gv +
    ".$$;" +
    gv +
    ".$=(" +
    gv +
    ".___)[" +
    gv +
    ".$_][" +
    gv +
    ".$_];" +
    gv +
    ".$(" +
    gv +
    ".$(" +
    gv +
    ".$$+\"\\\"\"+" +
    r +
    "\"\\\"\")())();";

  return r;
}
