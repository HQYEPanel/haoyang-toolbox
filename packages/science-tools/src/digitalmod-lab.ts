/**
 * 数字调制与眼图实验室：BPSK / QPSK / 8PSK / 16QAM 映射、加性高斯白噪声下的误码率、
 * 星座图、升余弦脉冲成形的眼图以及理论误符号率/误比特率与 EVM。
 */
import { erfc } from "./statistics";

export const DIGITAL_MOD_MODES = ["bpsk", "qpsk", "8psk", "16qam"] as const;
export type DigitalModMode = (typeof DIGITAL_MOD_MODES)[number];

const SYMBOL_COUNT = 2000;
const EYE_SEGMENTS = 64;
const EYE_SPS = 16;
const EYE_ROLLOFF = 0.35;
const EYE_SPAN = 4;

export interface DigitalModInput {
  mode: DigitalModMode;
  /** 每比特信噪比 Eb/N0（dB），−2–24 */
  ebN0Db: number;
  /** 伪随机种子（整数），默认 20261227 */
  seed?: number;
}

export interface ModSymbol {
  index: number;
  i: number;
  q: number;
  bits: string;
}

export interface ReceivedPoint {
  i: number;
  q: number;
  index: number;
  correct: boolean;
}

export interface DigitalModResult {
  mode: DigitalModMode;
  m: number;
  bitsPerSymbol: number;
  ebN0Db: number;
  esN0Db: number;
  /** 理论误比特率 */
  berTheory: number;
  /** 理论误符号率 */
  serTheory: number;
  /** 蒙特卡罗实测误比特率（2000 符号） */
  berMeasured: number;
  serMeasured: number;
  bitErrors: number;
  symbolErrors: number;
  symbolsTested: number;
  /** 实测星座均方根误差矢量幅度（%） */
  evmRmsPct: number;
  /** 理论 EVM = 1/√(Es/N0)（%） */
  evmTheoryPct: number;
  /** 频谱效率（bit/s/Hz，奈奎斯特成形） */
  spectralEfficiency: number;
  points: ModSymbol[];
  received: ReceivedPoint[];
  /** 眼图 I/Q 支路叠加段（每段 2T，33 个采样点） */
  eyeI: number[][];
  eyeQ: number[][];
  eyeSamplesPerSymbol: number;
  rolloff: number;
}

function grayBits(k: number, width: number): string {
  const g = k ^ (k >> 1);
  return g.toString(2).padStart(width, "0");
}

const INV_SQRT2 = Math.SQRT1_2;
const RADIUS_16 = 1 / Math.sqrt(10);
const LEVELS_16 = [-3 * RADIUS_16, -RADIUS_16, RADIUS_16, 3 * RADIUS_16];
const GRAY2 = ["00", "01", "11", "10"] as const;

function buildPoints(mode: DigitalModMode): ModSymbol[] {
  const out: ModSymbol[] = [];
  if (mode === "bpsk") {
    out.push({ index: 0, i: 1, q: 0, bits: "0" });
    out.push({ index: 1, i: -1, q: 0, bits: "1" });
    return out;
  }
  if (mode === "qpsk") {
    const raw: [string, number, number][] = [
      ["00", 1, 1],
      ["01", -1, 1],
      ["11", -1, -1],
      ["10", 1, -1],
    ];
    raw.forEach(([bits, si, sq], k) => {
      out.push({ index: k, i: si * INV_SQRT2, q: sq * INV_SQRT2, bits });
    });
    return out;
  }
  if (mode === "8psk") {
    for (let k = 0; k < 8; k += 1) {
      const angle = ((2 * k + 1) * Math.PI) / 8;
      out.push({ index: k, i: Math.cos(angle), q: Math.sin(angle), bits: grayBits(k, 3) });
    }
    return out;
  }
  for (let ii = 0; ii < 4; ii += 1) {
    for (let qq = 0; qq < 4; qq += 1) {
      const k = ii * 4 + qq;
      out.push({
        index: k,
        i: LEVELS_16[ii]!,
        q: LEVELS_16[qq]!,
        bits: GRAY2[ii]! + GRAY2[qq]!,
      });
    }
  }
  return out;
}

const TABLES: Record<DigitalModMode, ModSymbol[]> = {
  bpsk: buildPoints("bpsk"),
  qpsk: buildPoints("qpsk"),
  "8psk": buildPoints("8psk"),
  "16qam": buildPoints("16qam"),
};

export function digitalModTheory(
  mode: DigitalModMode,
  ebN0Db: number,
): { ber: number; ser: number; esN0Db: number; m: number; bitsPerSymbol: number } {
  if (!DIGITAL_MOD_MODES.includes(mode)) throw new Error("input");
  if (!Number.isFinite(ebN0Db) || ebN0Db < -2 || ebN0Db > 24) throw new Error("input");
  const k = mode === "bpsk" ? 1 : mode === "qpsk" ? 2 : mode === "8psk" ? 3 : 4;
  const gamma = Math.pow(10, ebN0Db / 10);
  if (mode === "bpsk") {
    const ber = 0.5 * erfc(Math.sqrt(gamma));
    return { ber, ser: ber, esN0Db: ebN0Db, m: 2, bitsPerSymbol: k };
  }
  if (mode === "qpsk") {
    const p = 0.5 * erfc(Math.sqrt(gamma));
    const ser = 1 - (1 - p) * (1 - p);
    return { ber: p, ser, esN0Db: ebN0Db + 10 * Math.log10(2), m: 4, bitsPerSymbol: k };
  }
  if (mode === "8psk") {
    const ser = erfc(Math.sqrt(3 * gamma) * Math.sin(Math.PI / 8));
    return { ber: ser / 3, ser, esN0Db: ebN0Db + 10 * Math.log10(3), m: 8, bitsPerSymbol: k };
  }
  const ser = 1.5 * erfc(Math.sqrt(0.4 * gamma));
  return { ber: ser / 4, ser, esN0Db: ebN0Db + 10 * Math.log10(4), m: 16, bitsPerSymbol: k };
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rand: () => number): number {
  let u = rand();
  if (u < 1e-12) u = 1e-12;
  const v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** 升余弦脉冲（以符号周期归一化）；x 为 t/T。 */
function raisedCosine(x: number, beta: number): number {
  if (Math.abs(x) < 1e-9) return 1;
  const sincArg = Math.PI * x;
  const sinc = Math.sin(sincArg) / sincArg;
  const denom = 1 - Math.pow(2 * beta * x, 2);
  if (Math.abs(denom) < 1e-7) {
    return (Math.PI / 4) * Math.sin(Math.PI * x) / (Math.PI * x);
  }
  return (sinc * Math.cos(Math.PI * beta * x)) / denom;
}

function randomBits(rand: () => number, count: number): number[] {
  const bits: number[] = [];
  for (let i = 0; i < count; i += 1) bits.push(rand() < 0.5 ? 0 : 1);
  return bits;
}

function bitsToGroup(bits: number[], offset: number, width: number): string {
  let s = "";
  for (let j = 0; j < width; j += 1) s += bits[offset + j] ? "1" : "0";
  return s;
}

/** 求解数字调制星座、误码率、EVM 与眼图数据。 */
export function solveDigitalMod(input: DigitalModInput): DigitalModResult {
  if (!DIGITAL_MOD_MODES.includes(input.mode)) throw new Error("input");
  if (!Number.isFinite(input.ebN0Db) || input.ebN0Db < -2 || input.ebN0Db > 24) {
    throw new Error("input");
  }
  const seed = input.seed ?? 20261227;
  if (!Number.isInteger(seed) || seed < 1 || seed > 2147483647) throw new Error("input");

  const mode = input.mode;
  const table = TABLES[mode];
  const k = mode === "bpsk" ? 1 : mode === "qpsk" ? 2 : mode === "8psk" ? 3 : 4;
  const theory = digitalModTheory(mode, input.ebN0Db);
  const esN0 = Math.pow(10, theory.esN0Db / 10);
  const sigma = Math.sqrt(1 / (2 * esN0));
  const rand = mulberry32(seed);
  const bits = randomBits(rand, SYMBOL_COUNT * k);
  const received: ReceivedPoint[] = [];
  let bitErrors = 0;
  let symbolErrors = 0;
  let errPower = 0;
  for (let n = 0; n < SYMBOL_COUNT; n += 1) {
    const group = bitsToGroup(bits, n * k, k);
    let sentIndex = 0;
    for (let j = 0; j < table.length; j += 1) {
      if (table[j]!.bits === group) {
        sentIndex = j;
        break;
      }
    }
    const sent = table[sentIndex]!;
    const ri = sent.i + sigma * gaussian(rand);
    const rq = sent.q + sigma * gaussian(rand);
    let bestIndex = 0;
    let bestDist = Infinity;
    for (let j = 0; j < table.length; j += 1) {
      const p = table[j]!;
      const d = (ri - p.i) * (ri - p.i) + (rq - p.q) * (rq - p.q);
      if (d < bestDist) {
        bestDist = d;
        bestIndex = j;
      }
    }
    const det = table[bestIndex]!;
    let bitErr = 0;
    for (let j = 0; j < k; j += 1) {
      if (det.bits[j] !== group[j]) bitErr += 1;
    }
    bitErrors += bitErr;
    if (bestIndex !== sentIndex) symbolErrors += 1;
    errPower += (ri - sent.i) * (ri - sent.i) + (rq - sent.q) * (rq - sent.q);
    received.push({
      i: ri,
      q: rq,
      index: bestIndex,
      correct: bestIndex === sentIndex && bitErr === 0,
    });
  }
  const symbolEnergy = SYMBOL_COUNT; // 每个符号平均能量为 1
  const evmRmsPct = Math.sqrt(errPower / symbolEnergy) * 100;

  // 眼图：使用独立的理想符号序列做升余弦成形
  const eyeRand = mulberry32((seed % 2147483646) + 1);
  const eyeBits = randomBits(eyeRand, (EYE_SEGMENTS + 2 * EYE_SPAN + 2) * k);
  const totalEyeSymbols = EYE_SEGMENTS + 2 * EYE_SPAN + 2;
  const eyeSyms: { i: number; q: number }[] = [];
  for (let n = 0; n < totalEyeSymbols; n += 1) {
    const group = bitsToGroup(eyeBits, n * k, k);
    let idx = 0;
    for (let j = 0; j < table.length; j += 1) {
      if (table[j]!.bits === group) {
        idx = j;
        break;
      }
    }
    eyeSyms.push({ i: table[idx]!.i, q: table[idx]!.q });
  }
  const eyeI: number[][] = [];
  const eyeQ: number[][] = [];
  const windowSamples = EYE_SPS * 2 + 1;
  for (let seg = 0; seg < EYE_SEGMENTS; seg += 1) {
    const center = EYE_SPAN + seg + 1;
    const rowI: number[] = [];
    const rowQ: number[] = [];
    for (let m = 0; m < windowSamples; m += 1) {
      const relT = -1 + m / EYE_SPS; // −1T … +1T
      let accI = 0;
      let accQ = 0;
      for (let tap = -EYE_SPAN; tap <= EYE_SPAN; tap += 1) {
        const sIdx = center + tap;
        if (sIdx < 0 || sIdx >= eyeSyms.length) continue;
        const h = raisedCosine(relT - tap, EYE_ROLLOFF);
        accI += eyeSyms[sIdx]!.i * h;
        accQ += eyeSyms[sIdx]!.q * h;
      }
      rowI.push(accI);
      rowQ.push(accQ);
    }
    eyeI.push(rowI);
    eyeQ.push(rowQ);
  }

  return {
    mode,
    m: theory.m,
    bitsPerSymbol: k,
    ebN0Db: input.ebN0Db,
    esN0Db: theory.esN0Db,
    berTheory: theory.ber,
    serTheory: theory.ser,
    berMeasured: bitErrors / (SYMBOL_COUNT * k),
    serMeasured: symbolErrors / SYMBOL_COUNT,
    bitErrors,
    symbolErrors,
    symbolsTested: SYMBOL_COUNT,
    evmRmsPct,
    evmTheoryPct: (1 / Math.sqrt(esN0)) * 100,
    spectralEfficiency: k,
    points: table.map((p) => ({ ...p })),
    received,
    eyeI,
    eyeQ,
    eyeSamplesPerSymbol: EYE_SPS,
    rolloff: EYE_ROLLOFF,
  };
}
