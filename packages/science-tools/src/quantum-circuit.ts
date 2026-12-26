/**
 * 量子线路与 Bloch 球教学实验（纯函数）：
 * - 1–3 个量子比特的状态矢量模拟（最多 8 维复振幅）；
 * - 支持 H / X / Y / Z / S / T / Rx / Ry / Rz 单比特门与 CNOT 双比特门；
 * - 给出逐步状态、测量概率、单比特约化密度矩阵对应的 Bloch 矢量。
 * 约定：qubit 0 为最高位（基底顺序 |00⟩、|01⟩、|10⟩、|11⟩）。
 */

export type GateType = "h" | "x" | "y" | "z" | "s" | "t" | "rx" | "ry" | "rz" | "cnot";

export interface Gate {
  type: GateType;
  /** 作用的比特序号（0 起）：单比特门 1 个，CNOT 为 [控制位, 目标位] */
  qubits: number[];
  /** 仅 Rx / Ry / Rz 使用，弧度 */
  theta?: number;
}

export interface Complex {
  re: number;
  im: number;
}

export interface CircuitStep {
  /** 门标签（初始态为空串） */
  label: string;
  gate: Gate | null;
  state: Complex[];
  probabilities: number[];
}

export interface BlochVector {
  x: number;
  y: number;
  z: number;
}

export type PresetId = "bell" | "ghz" | "plus" | "s-phase" | "t-phase";

export interface CircuitPreset {
  qubits: number;
  gates: Gate[];
}

export const MAX_QUBITS = 3;
export const MIN_QUBITS = 1;
export const SINGLE_GATES: readonly GateType[] = ["h", "x", "y", "z", "s", "t", "rx", "ry", "rz"];
const HALF_PI = Math.PI / 2;

/** 内置线路预设：贝尔态、GHZ 态、叠加态、S/T 相位态。 */
export const PRESETS: Record<PresetId, CircuitPreset> = {
  bell: { qubits: 2, gates: [{ type: "h", qubits: [0] }, { type: "cnot", qubits: [0, 1] }] },
  ghz: {
    qubits: 3,
    gates: [{ type: "h", qubits: [0] }, { type: "cnot", qubits: [0, 1] }, { type: "cnot", qubits: [1, 2] }],
  },
  plus: { qubits: 1, gates: [{ type: "h", qubits: [0] }] },
  "s-phase": { qubits: 1, gates: [{ type: "h", qubits: [0] }, { type: "s", qubits: [0] }] },
  "t-phase": { qubits: 1, gates: [{ type: "h", qubits: [0] }, { type: "t", qubits: [0] }] },
};

export const PRESET_IDS: readonly PresetId[] = ["bell", "ghz", "plus", "s-phase", "t-phase"];

const SQRT1_2 = Math.SQRT1_2;

function add(a: Complex, b: Complex): Complex {
  return { re: a.re + b.re, im: a.im + b.im };
}

function mul(a: Complex, b: Complex): Complex {
  return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re };
}

/** 2×2 单比特门的四个元素，行优先 [m00, m01, m10, m11]。 */
function gateMatrix(gate: Gate): [Complex, Complex, Complex, Complex] {
  const zero = (re: number, im = 0): Complex => ({ re, im });
  switch (gate.type) {
    case "h":
      return [zero(SQRT1_2), zero(SQRT1_2), zero(SQRT1_2), zero(-SQRT1_2)];
    case "x":
      return [zero(0), zero(1), zero(1), zero(0)];
    case "y":
      return [zero(0), zero(0, -1), zero(0, 1), zero(0)];
    case "z":
      return [zero(1), zero(0), zero(0), zero(-1)];
    case "s":
      return [zero(1), zero(0), zero(0), zero(0, 1)];
    case "t": {
      const s = Math.SQRT1_2;
      return [zero(1), zero(0), zero(0), zero(s, s)];
    }
    case "rx": {
      const theta = gate.theta ?? 0;
      const c = Math.cos(theta / 2);
      const s = Math.sin(theta / 2);
      return [zero(c), zero(0, -s), zero(0, -s), zero(c)];
    }
    case "ry": {
      const theta = gate.theta ?? 0;
      const c = Math.cos(theta / 2);
      const s = Math.sin(theta / 2);
      return [zero(c), zero(-s), zero(s), zero(c)];
    }
    case "rz": {
      const theta = gate.theta ?? 0;
      return [zero(Math.cos(theta / 2), -Math.sin(theta / 2)), zero(0), zero(0), zero(Math.cos(theta / 2), Math.sin(theta / 2))];
    }
    default:
      throw new Error("input");
  }
}

function checkQubit(qubits: number, index: number): void {
  if (!Number.isInteger(index) || index < 0 || index >= qubits) throw new Error("input");
}

/** 校验量子比特数与门列表的合法性，非法抛 "input"。 */
export function validateCircuit(qubits: number, gates: readonly Gate[]): void {
  if (!Number.isInteger(qubits) || qubits < MIN_QUBITS || qubits > MAX_QUBITS) throw new Error("input");
  for (const gate of gates) {
    if (gate.type === "cnot") {
      if (gate.qubits.length !== 2) throw new Error("input");
      checkQubit(qubits, gate.qubits[0] as number);
      checkQubit(qubits, gate.qubits[1] as number);
      if (gate.qubits[0] === gate.qubits[1]) throw new Error("input");
    } else if ((SINGLE_GATES as readonly string[]).includes(gate.type)) {
      if (gate.qubits.length !== 1) throw new Error("input");
      checkQubit(qubits, gate.qubits[0] as number);
      if (gate.theta !== undefined && !Number.isFinite(gate.theta)) throw new Error("input");
    } else {
      throw new Error("input");
    }
  }
}

function bitMask(qubits: number, index: number): number {
  return 1 << (qubits - 1 - index);
}

/** 对状态矢量施加单个门，返回新数组（不修改输入）。 */
export function applyGate(state: readonly Complex[], qubits: number, gate: Gate): Complex[] {
  validateCircuit(qubits, [gate]);
  if (state.length !== 1 << qubits) throw new Error("input");
  const next = state.map((amp) => ({ re: amp.re, im: amp.im }));
  if (gate.type === "cnot") {
    const control = bitMask(qubits, gate.qubits[0] as number);
    const target = bitMask(qubits, gate.qubits[1] as number);
    for (let i = 0; i < next.length; i += 1) {
      if ((i & control) !== 0 && (i & target) === 0) {
        const j = i | target;
        next[i] = state[j] as Complex;
        next[j] = state[i] as Complex;
      }
    }
    return next;
  }
  const bit = bitMask(qubits, gate.qubits[0] as number);
  const [m00, m01, m10, m11] = gateMatrix(gate);
  for (let i = 0; i < next.length; i += 1) {
    if ((i & bit) !== 0) continue;
    const j = i | bit;
    const a = state[i] as Complex;
    const b = state[j] as Complex;
    next[i] = add(mul(m00, a), mul(m01, b));
    next[j] = add(mul(m10, a), mul(m11, b));
  }
  return next;
}

/** 门的显示标签，如 "H q0"、"CNOT q0→q1"、"Rx(θ) q0"。 */
export function gateLabel(gate: Gate): string {
  if (gate.type === "cnot") return `CNOT q${gate.qubits[0]}→q${gate.qubits[1]}`;
  const upper = gate.type.length === 1 ? gate.type.toUpperCase() : `R${gate.type[1]}`;
  if (gate.type === "rx" || gate.type === "ry" || gate.type === "rz") return `${upper}(θ) q${gate.qubits[0]}`;
  return `${upper} q${gate.qubits[0]}`;
}

/** 测量概率：|amp|²，按基底顺序返回（保证非负，数值误差可能略超 [0,1] 范围时截断）。 */
export function measureProbabilities(state: readonly Complex[]): number[] {
  return state.map((amp) => Math.min(1, Math.max(0, amp.re * amp.re + amp.im * amp.im)));
}

/** 运行线路：返回 [初始态, 每施加一个门后的状态]。 */
export function runCircuit(qubits: number, gates: readonly Gate[]): CircuitStep[] {
  validateCircuit(qubits, gates);
  const dim = 1 << qubits;
  let state: Complex[] = Array.from({ length: dim }, (_, index) => ({ re: index === 0 ? 1 : 0, im: 0 }));
  const steps: CircuitStep[] = [{ label: "", gate: null, state, probabilities: measureProbabilities(state) }];
  for (const gate of gates) {
    state = applyGate(state, qubits, gate);
    steps.push({ label: gateLabel(gate), gate, state, probabilities: measureProbabilities(state) });
  }
  return steps;
}

/** 基底标签，如 "|01⟩"。 */
export function basisLabel(index: number, qubits: number): string {
  let bits = "";
  for (let q = qubits - 1; q >= 0; q -= 1) bits += (index >> q) & 1 ? "1" : "0";
  return `|${bits}⟩`;
}

/**
 * 单比特的约化密度矩阵 → Bloch 矢量 (x, y, z)：
 * ρ = [[ρ00, ρ01], [ρ10, ρ11]]，x = 2 Re ρ01，y = 2 Im ρ01，z = ρ00 − ρ11。
 */
export function blochVector(state: readonly Complex[], qubits: number, qubit: number): BlochVector {
  if (!Number.isInteger(qubits) || qubits < MIN_QUBITS || qubits > MAX_QUBITS) throw new Error("input");
  if (state.length !== 1 << qubits) throw new Error("input");
  checkQubit(qubits, qubit);
  const bit = bitMask(qubits, qubit);
  let rho00 = 0;
  let rho11 = 0;
  let rho01Re = 0;
  let rho01Im = 0;
  for (let i = 0; i < state.length; i += 1) {
    // 只对「仅目标位不同」的基底对累加；i 为目标位 0 的项
    if ((i & bit) !== 0) continue;
    const j = i | bit;
    const a = state[i] as Complex;
    const b = state[j] as Complex;
    rho00 += a.re * a.re + a.im * a.im;
    rho11 += b.re * b.re + b.im * b.im;
    // ρ01 = a · conj(b)
    rho01Re += a.re * b.re + a.im * b.im;
    rho01Im += a.im * b.re - a.re * b.im;
  }
  return { x: 2 * rho01Re, y: 2 * rho01Im, z: rho00 - rho11 };
}

/** 按预设 ID 生成线路。 */
export function presetCircuit(id: PresetId): CircuitPreset {
  const preset = PRESETS[id];
  if (!preset) throw new Error("input");
  return { qubits: preset.qubits, gates: preset.gates.map((gate) => ({ ...gate, qubits: [...gate.qubits] })) };
}

/** 单比特门默认角度（仅 Rx/Ry/Rz 用）：π/2。 */
export const DEFAULT_GATE_THETA = HALF_PI;
