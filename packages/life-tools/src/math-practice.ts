/** 口算练习与乘法口诀（纯函数）：加减乘除出题、判分与九九乘法表。 */

export type MathOp = "add" | "sub" | "mul" | "div";

export interface MathQuestion {
  a: number;
  b: number;
  op: MathOp;
  answer: number;
  /** 题目文本，如 "12 + 7 =" */
  text: string;
}

export interface MathQuizScore {
  correct: number;
  total: number;
  wrong: { index: number; question: MathQuestion; given: string }[];
}

export const MATH_OPS: MathOp[] = ["add", "sub", "mul", "div"];
export const MATH_MAX_OPTIONS = [10, 20, 50, 100];

function pickInt(rand: () => number, count: number): number {
  if (count <= 0) return 0;
  const value = Math.floor(rand() * count);
  return Math.min(count - 1, Math.max(0, Number.isFinite(value) ? value : 0));
}

function normalizeMax(max: number): number {
  if (!Number.isFinite(max)) return 10;
  return Math.min(1000, Math.max(2, Math.trunc(max)));
}

const OP_SYMBOLS: Record<MathOp, string> = { add: "+", sub: "-", mul: "×", div: "÷" };

function makeQuestion(op: MathOp, a: number, b: number, answer: number): MathQuestion {
  return { a, b, op, answer, text: `${a} ${OP_SYMBOLS[op]} ${b} =` };
}

/** 生成一道题：加 / 减不超过 max，乘 / 除为 2–9 的表内乘除（结果均为正整数）。 */
export function generateQuestion(op: MathOp, max: number, rand: () => number = Math.random): MathQuestion {
  const limit = normalizeMax(max);
  if (op === "add") {
    const a = 1 + pickInt(rand, limit - 1);
    const b = 1 + pickInt(rand, limit - a);
    return makeQuestion("add", a, b, a + b);
  }
  if (op === "sub") {
    const a = 2 + pickInt(rand, limit - 1);
    const b = 1 + pickInt(rand, a - 1);
    return makeQuestion("sub", a, b, a - b);
  }
  if (op === "mul") {
    const a = 2 + pickInt(rand, 8);
    const b = 2 + pickInt(rand, 8);
    return makeQuestion("mul", a, b, a * b);
  }
  // div：先选 2–9 的除数与商，再还原被除数，保证整除
  const divisor = 2 + pickInt(rand, 8);
  const quotient = 2 + pickInt(rand, 8);
  return makeQuestion("div", divisor * quotient, divisor, quotient);
}

/** 生成一组题目；kinds 为空抛 "kinds"，题量限制 1–100。 */
export function generateQuiz(
  kinds: MathOp[],
  max: number,
  count: number,
  rand: () => number = Math.random,
): MathQuestion[] {
  const valid = MATH_OPS.filter((op) => kinds.includes(op));
  if (valid.length === 0) throw new Error("kinds");
  if (!Number.isFinite(count)) throw new Error("count");
  const total = Math.min(100, Math.max(1, Math.trunc(count)));
  const out: MathQuestion[] = [];
  for (let i = 0; i < total; i += 1) {
    const op = valid[pickInt(rand, valid.length)]!;
    out.push(generateQuestion(op, max, rand));
  }
  return out;
}

/** 把全角数字与空白规范化后的作答字符串；非纯数字返回空串。 */
export function normalizeMathInput(input: string): string {
  const half = input.replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0)).trim();
  return /^\d{1,4}$/.test(half) ? half : "";
}

/** 判断作答是否正确（支持全角数字；非数字或空串视为错误）。 */
export function checkMathAnswer(question: MathQuestion, input: string): boolean {
  const normalized = normalizeMathInput(input);
  return normalized !== "" && Number(normalized) === question.answer;
}

/** 逐题判分并列出错题。 */
export function scoreMathQuiz(questions: MathQuestion[], answers: string[]): MathQuizScore {
  const wrong: MathQuizScore["wrong"] = [];
  let correct = 0;
  questions.forEach((question, index) => {
    const given = answers[index] ?? "";
    if (checkMathAnswer(question, given)) correct += 1;
    else wrong.push({ index, question, given: given.trim() });
  });
  return { correct, total: questions.length, wrong };
}

export interface MultiplicationFact {
  a: number;
  b: number;
  product: number;
}

/** 九九乘法表（下三角，a ≥ b，共 45 条）。 */
export const MULTIPLICATION_TABLE: MultiplicationFact[] = (() => {
  const table: MultiplicationFact[] = [];
  for (let a = 1; a <= 9; a += 1) {
    for (let b = 1; b <= a; b += 1) table.push({ a, b, product: a * b });
  }
  return table;
})();

/** 某一行口诀（如 3 → [1×3, 2×3, 3×3]）。 */
export function multiplicationRow(a: number): MultiplicationFact[] {
  return MULTIPLICATION_TABLE.filter((item) => item.a === a);
}
