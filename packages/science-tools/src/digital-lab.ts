/**
 * 同步时序逻辑与有限状态机实验室（纯函数）：
 * - 提供 4 个预设 Moore 型状态机：3 位二进制加法计数器（带使能）、模 3 计数器、3 位约翰逊计数器、可重叠 1011 序列检测器；
 * - 输入单比特 x 在每个时钟上升沿采样，次态由转移表决定，输出只与现态有关；
 * - 提供逐拍仿真轨迹、位串解析（仅 0 与 1，可含空格/逗号/下划线，最多 64 位）、可达状态图（含边表）与状态二进制展开。
 */

export const DIGITAL_MACHINE_IDS = ["seq1011", "binary-counter", "mod3", "johnson"] as const;
export type MachineId = (typeof DIGITAL_MACHINE_IDS)[number];

export interface MachineTransition {
  state: number;
  input: 0 | 1;
  next: number;
}

export interface MachineDefinition {
  id: MachineId;
  stateBits: number;
  /** 输入是否影响转移与输出（约翰逊计数器不使用输入） */
  usesInput: boolean;
  initial: number;
  /** 可达有效状态（按设计顺序） */
  states: number[];
  outputs: Record<number, 0 | 1>;
  transitions: MachineTransition[];
}

export interface MachineSimulation {
  inputs: (0 | 1)[];
  /** 长度比 inputs 多 1：索引 0 为初始状态，之后为每拍上升沿后的状态 */
  states: number[];
  outputs: (0 | 1)[];
  bits: number[][];
}

export interface GraphState {
  state: number;
  bits: number[];
  output: 0 | 1;
}

export interface GraphEdge {
  from: number;
  to: number;
  /** 不使用输入的状态机为 null */
  input: 0 | 1 | null;
}

export interface StateGraph {
  states: GraphState[];
  edges: GraphEdge[];
}

function makeTransitions(
  states: number[],
  table: Record<number, [number, number]>,
): MachineTransition[] {
  const out: MachineTransition[] = [];
  for (const state of states) {
    const pair = table[state];
    if (!pair) throw new Error("input");
    out.push({ state, input: 0, next: pair[0] });
    out.push({ state, input: 1, next: pair[1] });
  }
  return out;
}

function makeOutputs(states: number[], ones: number[]): Record<number, 0 | 1> {
  const out: Record<number, 0 | 1> = {};
  for (const state of states) out[state] = ones.includes(state) ? 1 : 0;
  return out;
}

function buildMachines(): Record<MachineId, MachineDefinition> {
  const counterStates = [0, 1, 2, 3, 4, 5, 6, 7];
  const counterTable: Record<number, [number, number]> = {};
  for (const s of counterStates) counterTable[s] = [s, (s + 1) % 8];

  const mod3States = [0, 1, 2];
  const mod3Table: Record<number, [number, number]> = {
    0: [0, 1],
    1: [1, 2],
    2: [2, 0],
  };

  const johnsonStates = [0, 1, 3, 7, 6, 4];
  const johnsonNext: Record<number, number> = { 0: 1, 1: 3, 3: 7, 7: 6, 6: 4, 4: 0 };
  const johnsonTable: Record<number, [number, number]> = {};
  for (const s of johnsonStates) johnsonTable[s] = [johnsonNext[s]!, johnsonNext[s]!];

  const seqStates = [0, 1, 2, 3, 4];
  // S0 初始，S1 已收 1，S2 已收 10，S3 已收 101，S4 已收 1011（输出 1）
  const seqTable: Record<number, [number, number]> = {
    0: [0, 1],
    1: [2, 1],
    2: [0, 3],
    3: [2, 4],
    4: [2, 1],
  };

  return {
    "binary-counter": {
      id: "binary-counter",
      stateBits: 3,
      usesInput: true,
      initial: 0,
      states: counterStates,
      outputs: makeOutputs(counterStates, [7]),
      transitions: makeTransitions(counterStates, counterTable),
    },
    mod3: {
      id: "mod3",
      stateBits: 2,
      usesInput: true,
      initial: 0,
      states: mod3States,
      outputs: makeOutputs(mod3States, [2]),
      transitions: makeTransitions(mod3States, mod3Table),
    },
    johnson: {
      id: "johnson",
      stateBits: 3,
      usesInput: false,
      initial: 0,
      states: johnsonStates,
      outputs: makeOutputs(johnsonStates, [7, 6, 4]),
      transitions: makeTransitions(johnsonStates, johnsonTable),
    },
    seq1011: {
      id: "seq1011",
      stateBits: 3,
      usesInput: true,
      initial: 0,
      states: seqStates,
      outputs: makeOutputs(seqStates, [4]),
      transitions: makeTransitions(seqStates, seqTable),
    },
  };
}

export const MACHINES: Record<MachineId, MachineDefinition> = buildMachines();

export const DEFAULT_INPUT_PATTERNS: Record<MachineId, string> = {
  "binary-counter": "11101111",
  mod3: "1111111",
  johnson: "111111111111",
  seq1011: "1011011",
};

/** 校验状态机定义的数据一致性（状态编码、转移完整性与输出表）。 */
export function validateMachine(def: MachineDefinition): void {
  if (!Number.isInteger(def.stateBits) || def.stateBits < 1 || def.stateBits > 3) throw new Error("input");
  if (!Array.isArray(def.states) || def.states.length < 2 || def.states.length > 8) throw new Error("input");
  const limit = 1 << def.stateBits;
  const seen = new Set<number>();
  for (const s of def.states) {
    if (!Number.isInteger(s) || s < 0 || s >= limit || seen.has(s)) throw new Error("input");
    seen.add(s);
  }
  if (!seen.has(def.initial)) throw new Error("input");
  for (const s of def.states) {
    const o = def.outputs[s];
    if (o !== 0 && o !== 1) throw new Error("input");
    for (const input of [0, 1] as const) {
      const edges = def.transitions.filter((t) => t.state === s && t.input === input);
      if (edges.length !== 1) throw new Error("input");
      if (!seen.has(edges[0]!.next)) throw new Error("input");
    }
  }
}

for (const def of Object.values(MACHINES)) validateMachine(def);

export function getMachine(id: string): MachineDefinition {
  if (!Object.hasOwn(MACHINES, id)) throw new Error("input");
  return MACHINES[id as MachineId];
}

/** 解析 0/1 位串（允许空格、逗号、下划线分隔），最多 64 位；非法则抛 "input"。 */
export function parseBitString(text: string, maxBits = 64): (0 | 1)[] {
  if (!Number.isInteger(maxBits) || maxBits < 1 || maxBits > 256) throw new Error("input");
  const compact = text.replace(/[\s,_，]+/g, "");
  if (compact.length === 0 || compact.length > maxBits) throw new Error("input");
  if (!/^[01]+$/.test(compact)) throw new Error("input");
  return compact.split("").map((ch) => (ch === "1" ? 1 : 0));
}

export function stateBits(state: number, bits: number): number[] {
  if (!Number.isInteger(state) || !Number.isInteger(bits) || bits < 1 || bits > 8) throw new Error("input");
  if (state < 0 || state >= 1 << bits) throw new Error("input");
  const out: number[] = [];
  for (let bit = bits - 1; bit >= 0; bit -= 1) out.push((state >> bit) & 1);
  return out;
}

export function stateBitsText(state: number, bits: number): string {
  return stateBits(state, bits).join("");
}

/** 单拍状态转移：返回上升沿后的次态及其 Moore 输出。 */
export function stepMachine(id: string, state: number, input: 0 | 1): { state: number; output: 0 | 1 } {
  const def = getMachine(id);
  if (!def.states.includes(state)) throw new Error("input");
  if (input !== 0 && input !== 1) throw new Error("input");
  const edge = def.transitions.find((t) => t.state === state && t.input === input);
  if (!edge) throw new Error("input");
  return { state: edge.next, output: def.outputs[edge.next]! };
}

/** 按输入位串逐拍仿真，返回初始状态与每一拍之后的轨迹。 */
export function simulateMachine(id: string, inputs: (0 | 1)[]): MachineSimulation {
  const def = getMachine(id);
  if (!Array.isArray(inputs) || inputs.length > 64) throw new Error("input");
  for (const bit of inputs) if (bit !== 0 && bit !== 1) throw new Error("input");
  const states = [def.initial];
  const outputs: (0 | 1)[] = [def.outputs[def.initial]!];
  let current = def.initial;
  for (const input of inputs) {
    const step = stepMachine(id, current, input);
    current = step.state;
    states.push(current);
    outputs.push(step.output);
  }
  return {
    inputs: [...inputs],
    states,
    outputs,
    bits: states.map((s) => stateBits(s, def.stateBits)),
  };
}

/** 从初始状态出发做可达性搜索，返回状态图节点（按发现顺序）与边（不使用输入时每状态一条边）。 */
export function buildStateGraph(id: string): StateGraph {
  const def = getMachine(id);
  const order: number[] = [];
  const seen = new Set<number>();
  const queue: number[] = [def.initial];
  seen.add(def.initial);
  while (queue.length > 0) {
    const s = queue.shift()!;
    order.push(s);
    const inputs: (0 | 1)[] = def.usesInput ? [0, 1] : [0];
    for (const input of inputs) {
      const edge = def.transitions.find((t) => t.state === s && t.input === input);
      if (!edge) throw new Error("input");
      if (!seen.has(edge.next)) {
        seen.add(edge.next);
        queue.push(edge.next);
      }
    }
  }
  const states: GraphState[] = order.map((state) => ({
    state,
    bits: stateBits(state, def.stateBits),
    output: def.outputs[state]!,
  }));
  const edges: GraphEdge[] = [];
  for (const s of order) {
    const inputs: (0 | 1)[] = def.usesInput ? [0, 1] : [0];
    for (const input of inputs) {
      const edge = def.transitions.find((t) => t.state === s && t.input === input)!;
      edges.push({ from: s, to: edge.next, input: def.usesInput ? input : null });
    }
  }
  return { states, edges };
}

/** 从状态图判断某状态是否在环上（用于组件高亮终止计数状态，可选辅助）。 */
export function isStateOnCycle(graph: StateGraph, state: number): boolean {
  const from = new Map<number, number[]>();
  for (const e of graph.edges) {
    const list = from.get(e.from) ?? [];
    list.push(e.to);
    from.set(e.from, list);
  }
  const canReach = (start: number): boolean => {
    const visited = new Set<number>();
    const stack = [...(from.get(state) ?? [])];
    while (stack.length > 0) {
      const cur = stack.pop()!;
      if (cur === start) return true;
      if (visited.has(cur)) continue;
      visited.add(cur);
      for (const nxt of from.get(cur) ?? []) stack.push(nxt);
    }
    return false;
  };
  return canReach(state);
}
