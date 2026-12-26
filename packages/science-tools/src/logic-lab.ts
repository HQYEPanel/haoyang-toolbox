/**
 * 布尔逻辑最小化与卡诺图实验室（纯函数）：
 * - 支持 2–4 个变量，输入最小项（输出为 1 的编号）与任意项（输出为 x 的编号）；
 * - 采用 Quine–McCluskey 合并质蕴涵项，再在质蕴涵项表上做穷举最小覆盖（文字数优先，其次项数）；
 * - 输出最简与或式（SOP）、门电路数量与按格雷码排列的卡诺图，供组件高亮每个蕴涵项的覆盖格。
 */

export const LOGIC_MIN_VARS = 2;
export const LOGIC_MAX_VARS = 4;

export type LogicVarCount = 2 | 3 | 4;

export interface LogicRow {
  index: number;
  /** 按高位到低位排列的变量取值 */
  bits: number[];
  output: "0" | "1" | "x";
}

export interface LogicImplicant {
  /** 固定位掩码：位为 1 表示该变量被保留 */
  mask: number;
  /** 固定位的取值（仅在 mask 为 1 的位上有效） */
  value: number;
  /** 该蕴涵项覆盖的所有编号（含任意项） */
  covered: number[];
  /** 乘积项表达式，例如 A'BC */
  expression: string;
  /** 乘积项中的文字数 */
  literals: number;
}

export interface KMapCell {
  row: number;
  col: number;
  index: number;
  value: "0" | "1" | "x";
  /** 覆盖此格的最简覆盖项下标（下标对应 LogicResult.cover） */
  terms: number[];
}

export interface KMap {
  rowLabels: string[];
  colLabels: string[];
  cells: KMapCell[][];
}

export interface LogicResult {
  vars: LogicVarCount;
  minterms: number[];
  dontCares: number[];
  rows: LogicRow[];
  primes: LogicImplicant[];
  cover: LogicImplicant[];
  /** 最简与或式，无 1 项时为 "0"，全为 1 时为 "1" */
  expression: string;
  literalCount: number;
  gates: { not: number; and: number; or: number };
  kmap: KMap;
}

const VAR_NAMES = ["A", "B", "C", "D"] as const;

function checkVars(vars: number): asserts vars is LogicVarCount {
  if (!Number.isInteger(vars) || vars < LOGIC_MIN_VARS || vars > LOGIC_MAX_VARS) {
    throw new Error("input");
  }
}

function normalizeSet(list: number[], vars: LogicVarCount): number[] {
  const limit = 1 << vars;
  const seen = new Set<number>();
  for (const item of list) {
    if (!Number.isInteger(item) || item < 0 || item >= limit) throw new Error("input");
    seen.add(item);
  }
  return [...seen].sort((a, b) => a - b);
}

/** 解析最小项文本，支持逗号、空格、分号或顿号分隔；非法编号抛 "input"。 */
export function parseMinterms(text: string, vars: number): number[] {
  checkVars(vars);
  const raw = text.trim();
  if (!raw) return [];
  const cleaned = raw.replace(/^(?:Σ|sigma|sum|S)?\s*m?\s*\(?/i, "").replace(/\)\s*$/i, "");
  const parts = cleaned.split(/[\s,，;；、]+/).filter((part) => part.length > 0);
  const list: number[] = [];
  for (const part of parts) {
    if (!/^\d+$/.test(part)) throw new Error("input");
    list.push(Number(part));
  }
  return normalizeSet(list, vars);
}

function formatSet(list: number[], vars: LogicVarCount): number[] {
  return normalizeSet(list, vars);
}

function bitCount(value: number): number {
  let count = 0;
  let n = value;
  while (n > 0) {
    count += n & 1;
    n >>>= 1;
  }
  return count;
}

function termExpression(mask: number, value: number, vars: LogicVarCount): string {
  if (mask === 0) return "1";
  let out = "";
  for (let bit = vars - 1; bit >= 0; bit -= 1) {
    const flag = 1 << bit;
    if (mask & flag) {
      out += VAR_NAMES[vars - 1 - bit];
      if (!(value & flag)) out += "'";
    }
  }
  return out;
}

interface RawTerm {
  mask: number;
  value: number;
  covered: number[];
}

/** 生成 2–4 变量的 Quine–McCluskey 质蕴涵项（内部使用）。 */
function primeImplicants(vars: LogicVarCount, onSet: number[]): LogicImplicant[] {
  const fullMask = (1 << vars) - 1;
  let current: RawTerm[] = onSet.map((index) => ({ mask: fullMask, value: index, covered: [index] }));
  const primes: RawTerm[] = [];
  let guard = 0;
  while (current.length > 0 && guard < 16) {
    guard += 1;
    const used = new Array<boolean>(current.length).fill(false);
    const merged = new Map<string, RawTerm>();
    for (let i = 0; i < current.length; i += 1) {
      for (let j = i + 1; j < current.length; j += 1) {
        const a = current[i]!;
        const b = current[j]!;
        if (a.mask !== b.mask) continue;
        const diff = a.value ^ b.value;
        if (diff === 0 || (diff & (diff - 1)) !== 0) continue;
        used[i] = true;
        used[j] = true;
        const mask = a.mask & ~diff;
        const value = a.value & mask;
        const key = `${mask}:${value}`;
        const covered = [...new Set([...a.covered, ...b.covered])].sort((x, y) => x - y);
        const existing = merged.get(key);
        if (existing) {
          existing.covered = [...new Set([...existing.covered, ...covered])].sort((x, y) => x - y);
        } else {
          merged.set(key, { mask, value, covered });
        }
      }
    }
    for (let i = 0; i < current.length; i += 1) {
      if (!used[i]) primes.push(current[i]!);
    }
    current = [...merged.values()];
  }
  for (const term of current) primes.push(term);
  const unique = new Map<string, RawTerm>();
  for (const term of primes) {
    const key = `${term.mask}:${term.value}`;
    const existing = unique.get(key);
    if (existing) {
      existing.covered = [...new Set([...existing.covered, ...term.covered])].sort((x, y) => x - y);
    } else {
      unique.set(key, term);
    }
  }
  return [...unique.values()]
    .map((term) => ({
      mask: term.mask,
      value: term.value,
      covered: term.covered,
      expression: termExpression(term.mask, term.value, vars),
      literals: bitCount(term.mask),
    }))
    .sort(
      (a, b) =>
        a.literals - b.literals ||
        b.covered.length - a.covered.length ||
        a.expression.localeCompare(b.expression),
    );
}

function chooseCover(primes: LogicImplicant[], required: number[]): LogicImplicant[] {
  const target = required.reduce((acc, m) => acc | (1 << m), 0);
  if (target === 0) return [];
  const candidates = primes
    .map((term) => {
      const coverMask = term.covered.reduce((acc, m) => (required.includes(m) ? acc | (1 << m) : acc), 0);
      return { term, coverMask };
    })
    .filter((item) => item.coverMask !== 0)
    .sort((a, b) => a.term.expression.localeCompare(b.term.expression));

  let bestCost = Number.POSITIVE_INFINITY;
  let bestCount = Number.POSITIVE_INFINITY;
  let best: number[] | null = null;
  let bestKey = "";

  const search = (covered: number, picked: number[], literalSum: number): void => {
    if (covered === target) {
      const key = picked
        .map((i) => candidates[i]!.term.expression)
        .sort()
        .join("+");
      if (
        literalSum < bestCost ||
        (literalSum === bestCost && (picked.length < bestCount || (picked.length === bestCount && key < bestKey)))
      ) {
        best = [...picked];
        bestCost = literalSum;
        bestCount = picked.length;
        bestKey = key;
      }
      return;
    }
    if (literalSum > bestCost) return;
    if (literalSum === bestCost && picked.length >= bestCount) return;

    // 选择可选质蕴涵项最少的未覆盖最小项分支
    let chosenMinterm = -1;
    let chosenOptions: number[] = [];
    for (let m = 0; m < 16; m += 1) {
      const bit = 1 << m;
      if (!(target & bit) || covered & bit) continue;
      const options: number[] = [];
      for (let i = 0; i < candidates.length; i += 1) {
        if (picked.includes(i)) continue;
        if (candidates[i]!.coverMask & bit) options.push(i);
      }
      if (chosenMinterm === -1 || options.length < chosenOptions.length) {
        chosenMinterm = m;
        chosenOptions = options;
        if (options.length <= 1) break;
      }
    }
    if (chosenMinterm === -1 || chosenOptions.length === 0) return;
    for (const index of chosenOptions) {
      const item = candidates[index]!;
      search(covered | item.coverMask, [...picked, index], literalSum + item.term.literals);
    }
  };

  search(0, [], 0);
  if (!best) throw new Error("input");
  const chosen = best as number[];
  return chosen
    .map((index) => candidates[index]!.term)
    .sort(
      (a, b) =>
        a.literals - b.literals ||
        a.expression.localeCompare(b.expression),
    );
}

function graySequence(bits: number): number[] {
  if (bits === 1) return [0, 1];
  return [0, 1, 3, 2];
}

function padBits(value: number, width: number): string {
  return value.toString(2).padStart(width, "0");
}

function buildKMap(
  vars: LogicVarCount,
  minterms: number[],
  dontCares: number[],
  cover: LogicImplicant[],
): KMap {
  const rowBits = vars === 4 ? 2 : 1;
  const colBits = vars - rowBits;
  const rowSeq = graySequence(rowBits);
  const colSeq = graySequence(colBits);
  const rowLabels = rowSeq.map((v) => padBits(v, rowBits));
  const colLabels = colSeq.map((v) => padBits(v, colBits));
  const cells: KMapCell[][] = [];
  for (let r = 0; r < rowSeq.length; r += 1) {
    const row: KMapCell[] = [];
    for (let c = 0; c < colSeq.length; c += 1) {
      const index = (rowSeq[r]! << colBits) | colSeq[c]!;
      const value: "0" | "1" | "x" = minterms.includes(index)
        ? "1"
        : dontCares.includes(index)
          ? "x"
          : "0";
      const terms: number[] = [];
      if (value === "1") {
        cover.forEach((term, i) => {
          if (term.covered.includes(index)) terms.push(i);
        });
      }
      row.push({ row: r, col: c, index, value, terms });
    }
    cells.push(row);
  }
  return { rowLabels, colLabels, cells };
}

/** 对 2–4 变量布尔函数求最简与或式、质蕴涵项、卡诺图与门电路数量。 */
export function minimizeLogic(vars: number, minterms: number[], dontCares: number[] = []): LogicResult {
  checkVars(vars);
  const ones = normalizeSet(minterms, vars);
  const xs = normalizeSet(dontCares, vars);
  const overlap = ones.some((m) => xs.includes(m));
  if (overlap) throw new Error("input");
  const onSet = [...ones, ...xs].sort((a, b) => a - b);
  const primes = primeImplicants(vars, onSet);
  const cover = chooseCover(primes, ones);
  const expression = cover.length === 0 ? "0" : cover.map((term) => term.expression).join(" + ");
  const literalCount = cover.reduce((acc, term) => acc + term.literals, 0);

  const negatedVars = new Set<number>();
  let andGates = 0;
  for (const term of cover) {
    if (term.mask === 0) continue;
    if (term.literals >= 2) andGates += 1;
    for (let bit = 0; bit < vars; bit += 1) {
      const flag = 1 << bit;
      if (term.mask & flag && !(term.value & flag)) negatedVars.add(bit);
    }
  }
  const orGates = cover.length > 1 ? 1 : 0;
  const gates = { not: negatedVars.size, and: andGates, or: orGates };

  const rows: LogicRow[] = [];
  for (let index = 0; index < 1 << vars; index += 1) {
    const bits: number[] = [];
    for (let bit = vars - 1; bit >= 0; bit -= 1) bits.push((index >> bit) & 1);
    rows.push({
      index,
      bits,
      output: ones.includes(index) ? "1" : xs.includes(index) ? "x" : "0",
    });
  }

  const kmap = buildKMap(vars, ones, xs, cover);
  return { vars, minterms: ones, dontCares: xs, rows, primes, cover, expression, literalCount, gates, kmap };
}

/** 对输入变量赋值（按 A、B、C、D 顺序，未使用变量忽略）评估表达式结果。 */
export function evaluateCover(cover: LogicImplicant[], vars: number, assignment: number[]): boolean {
  checkVars(vars);
  if (assignment.length !== vars || assignment.some((b) => b !== 0 && b !== 1)) throw new Error("input");
  for (const term of cover) {
    let ok = true;
    for (let i = 0; i < vars; i += 1) {
      const bit = 1 << (vars - 1 - i);
      if (term.mask & bit) {
        const expected = term.value & bit ? 1 : 0;
        if (assignment[i] !== expected) {
          ok = false;
          break;
        }
      }
    }
    if (ok) return true;
  }
  return false;
}

export { formatSet as sortMinterms };
