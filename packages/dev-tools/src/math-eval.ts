/** 浏览器内算式求值：四则运算、括号、乘方与常用数学函数（纯本地，不执行任意代码）。 */

const PREC: Record<string, number> = { "+": 1, "-": 1, "*": 2, "/": 2, "%": 2, "^": 3, "u-": 4 };
const RIGHT = new Set(["^", "u-"]);
const FUNCS = new Set(["sqrt", "abs", "sin", "cos", "tan", "ln", "log", "floor", "ceil", "round"]);
const CONST: Record<string, number> = { pi: Math.PI, e: Math.E };

type Token = { kind: "num"; value: number } | { kind: "op"; value: string } | { kind: "id"; value: string };

/** 求值算式并返回格式化字符串；空串抛 "empty"、超长抛 "tooLong"、除以零抛 "divZero"、语法/函数错误抛 "invalid"。 */
export function evalMath(input: string): string {
  const text = input.trim().replace(/×/g, "*").replace(/÷/g, "/").replace(/π/g, "pi");
  if (!text) throw new Error("empty");
  if (text.length > 200) throw new Error("tooLong");
  const tokens = tokenize(text);
  const rpn = toRpn(tokens);
  const value = evalRpn(rpn);
  if (!Number.isFinite(value)) throw new Error("invalid");
  return formatNumber(value);
}

function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === " " || ch === "\t") {
      i += 1;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      const match = text.slice(i).match(/^\d+(\.\d+)?([eE][+-]?\d+)?/);
      if (!match) throw new Error("invalid");
      tokens.push({ kind: "num", value: Number(match[0]) });
      i += match[0].length;
      continue;
    }
    if (/[a-zA-Z]/.test(ch)) {
      const match = text.slice(i).match(/^[a-zA-Z]+/);
      const id = (match?.[0] ?? "").toLowerCase();
      if (!FUNCS.has(id) && !(id in CONST)) throw new Error("invalid");
      tokens.push({ kind: "id", value: id });
      i += id.length;
      continue;
    }
    if ("+-*/%^()".includes(ch)) {
      tokens.push({ kind: "op", value: ch });
      i += 1;
      continue;
    }
    throw new Error("invalid");
  }
  return tokens;
}

function toRpn(tokens: Token[]): Token[] {
  const out: Token[] = [];
  const ops: Token[] = [];
  let prev: Token | undefined;
  for (const token of tokens) {
    if (token.kind === "num") {
      out.push(token);
    } else if (token.kind === "id") {
      if (token.value in CONST) out.push({ kind: "num", value: CONST[token.value] ?? 0 });
      else ops.push(token);
    } else if (token.value === "(") {
      ops.push(token);
    } else if (token.value === ")") {
      while (ops.length && !(ops[ops.length - 1]?.kind === "op" && ops[ops.length - 1]?.value === "(")) {
        const top = ops.pop();
        if (top) out.push(top);
      }
      if (!ops.length) throw new Error("invalid");
      ops.pop();
      const top = ops[ops.length - 1];
      if (top && top.kind === "id") out.push(ops.pop() as Token);
    } else {
      let op = token.value;
      const unary = op === "-" && (!prev || (prev.kind === "op" && prev.value !== ")"));
      if (unary) op = "u-";
      const current: Token = { kind: "op", value: op };
      while (ops.length) {
        const top = ops[ops.length - 1];
        if (!top || top.kind !== "op" || top.value === "(") break;
        const tp = PREC[top.value] ?? 0;
        const cp = PREC[op] ?? 0;
        if (tp > cp || (tp === cp && !RIGHT.has(op))) {
          const popped = ops.pop();
          if (popped) out.push(popped);
        } else break;
      }
      ops.push(current);
    }
    prev = token;
  }
  while (ops.length) {
    const top = ops.pop() as Token;
    if (top.kind === "op" && (top.value === "(" || top.value === ")")) throw new Error("invalid");
    out.push(top);
  }
  return out;
}

function evalRpn(rpn: Token[]): number {
  const stack: number[] = [];
  for (const token of rpn) {
    if (token.kind === "num") {
      stack.push(token.value);
      continue;
    }
    if (token.kind === "id") {
      const a = stack.pop();
      if (a === undefined) throw new Error("invalid");
      stack.push(applyFn(token.value, a));
      continue;
    }
    if (token.value === "u-") {
      const a = stack.pop();
      if (a === undefined) throw new Error("invalid");
      stack.push(-a);
      continue;
    }
    const b = stack.pop();
    const a = stack.pop();
    if (a === undefined || b === undefined) throw new Error("invalid");
    stack.push(applyOp(token.value, a, b));
  }
  if (stack.length !== 1) throw new Error("invalid");
  return stack[0] ?? Number.NaN;
}

function applyFn(name: string, a: number): number {
  switch (name) {
    case "sqrt":
      if (a < 0) throw new Error("invalid");
      return Math.sqrt(a);
    case "abs":
      return Math.abs(a);
    case "sin":
      return Math.sin(a);
    case "cos":
      return Math.cos(a);
    case "tan":
      return Math.tan(a);
    case "ln":
      if (a <= 0) throw new Error("invalid");
      return Math.log(a);
    case "log":
      if (a <= 0) throw new Error("invalid");
      return Math.log10(a);
    case "floor":
      return Math.floor(a);
    case "ceil":
      return Math.ceil(a);
    case "round":
      return Math.round(a);
    default:
      throw new Error("invalid");
  }
}

function applyOp(op: string, a: number, b: number): number {
  switch (op) {
    case "+":
      return a + b;
    case "-":
      return a - b;
    case "*":
      return a * b;
    case "/":
      if (b === 0) throw new Error("divZero");
      return a / b;
    case "%":
      if (b === 0) throw new Error("divZero");
      return a % b;
    case "^":
      return a ** b;
    default:
      throw new Error("invalid");
  }
}

function formatNumber(value: number): string {
  if (Object.is(value, -0)) return "0";
  if (Number.isInteger(value) && Math.abs(value) < 1e12) return String(value);
  const text = value.toPrecision(12);
  const eIndex = text.search(/e/i);
  // 科学计数法只裁掉尾数的小数尾零，不能动指数部分（1e+20 的指数尾零不能被删）
  if (eIndex >= 0) return `${text.slice(0, eIndex).replace(/\.?0+$/, "")}${text.slice(eIndex)}`;
  return text.replace(/\.?0+$/, "");
}
