/**
 * 分组密码教学实验（纯函数）：
 * - AES-128 单块加密，逐轮输出 SubBytes / ShiftRows / MixColumns / AddRoundKey 的 4×4 状态；
 * - ChaCha20 块函数，逐双轮输出 16 字状态、加初始状态后的最终状态与 64 字节密钥流块。
 * 仅用于教学演示，不提供密钥管理或消息加解密。
 */

export type Bytes = number[];

/** 十六进制字符串转字节数组；长度须为偶数且符合 expectedBytes（若给出），否则抛 "input"。 */
export function hexToBytes(hex: string, expectedBytes?: number): Bytes {
  const text = hex.replace(/\s+/g, "");
  if (!/^[0-9a-fA-F]*$/.test(text) || text.length % 2 !== 0) throw new Error("input");
  if (expectedBytes !== undefined && text.length !== expectedBytes * 2) throw new Error("input");
  const out: Bytes = [];
  for (let i = 0; i < text.length; i += 2) out.push(parseInt(text.slice(i, i + 2), 16));
  return out;
}

/** 字节数组转小写十六进制（每字节两位）。 */
export function bytesToHex(bytes: readonly number[]): string {
  return bytes.map((byte) => (byte & 0xff).toString(16).padStart(2, "0")).join("");
}

// ---------------------------------------------------------------- AES-128

/** GF(2^8) 乘法（模多项式 x⁸ + x⁴ + x³ + x + 1，即 0x11b）。 */
function gfMultiply(a: number, b: number): number {
  let x = a & 0xff;
  let y = b & 0xff;
  let product = 0;
  for (let i = 0; i < 8; i += 1) {
    if (y & 1) product ^= x;
    const high = x & 0x80;
    x = (x << 1) & 0xff;
    if (high) x ^= 0x1b;
    y >>= 1;
  }
  return product;
}

function gfInverse(value: number): number {
  let base = value & 0xff;
  if (base === 0) return 0;
  let exponent = 254;
  let result = 1;
  while (exponent > 0) {
    if (exponent & 1) result = gfMultiply(result, base);
    base = gfMultiply(base, base);
    exponent >>= 1;
  }
  return result;
}

function rotl8(value: number, shift: number): number {
  return ((value << shift) | (value >> (8 - shift))) & 0xff;
}

/** 由 GF 逆元加仿射变换生成 AES S 盒（FIPS-197 5.1.1）。 */
function buildSBox(): number[] {
  const sbox: number[] = [];
  for (let x = 0; x < 256; x += 1) {
    const inv = gfInverse(x);
    sbox.push((inv ^ rotl8(inv, 1) ^ rotl8(inv, 2) ^ rotl8(inv, 3) ^ rotl8(inv, 4) ^ 0x63) & 0xff);
  }
  return sbox;
}

export const AES_SBOX: readonly number[] = buildSBox();

const AES_RCON = [0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80, 0x1b, 0x36];

/** AES-128 轮密钥扩展：16 字节密钥 → 11 组 16 字节轮密钥（列主序状态布局）。 */
export function aesExpandKey(key: Bytes): Bytes[] {
  if (key.length !== 16) throw new Error("input");
  const words: number[][] = [];
  for (let i = 0; i < 4; i += 1) words.push([key[4 * i]!, key[4 * i + 1]!, key[4 * i + 2]!, key[4 * i + 3]!]);
  for (let i = 4; i < 44; i += 1) {
    let temp = [...(words[i - 1] ?? [])];
    if (i % 4 === 0) {
      temp = [temp[1]!, temp[2]!, temp[3]!, temp[0]!].map((byte) => AES_SBOX[byte] ?? 0);
      temp[0] = (temp[0] ?? 0) ^ (AES_RCON[i / 4 - 1] ?? 0);
    }
    const prev = words[i - 4] ?? [];
    words.push(prev.map((byte, idx) => byte ^ (temp[idx] ?? 0)));
  }
  const roundKeys: Bytes[] = [];
  for (let round = 0; round <= 10; round += 1) {
    const flat: Bytes = [];
    for (let c = 0; c < 4; c += 1) {
      const word = words[4 * round + c] ?? [];
      flat.push(...word);
    }
    roundKeys.push(flat);
  }
  return roundKeys;
}

export interface AesRoundTrace {
  round: number;
  /** 本轮输入状态（16 字节，索引 = 行 + 4×列） */
  input: Bytes;
  subBytes: Bytes;
  shiftRows: Bytes;
  /** 末轮没有 MixColumns，此处为 null */
  mixColumns: Bytes | null;
  addRoundKey: Bytes;
  roundKey: Bytes;
}

export interface AesTrace {
  /** 初始 AddRoundKey 后的状态 */
  initialState: Bytes;
  rounds: AesRoundTrace[];
  ciphertext: Bytes;
}

function subBytes(state: Bytes): Bytes {
  return state.map((byte) => AES_SBOX[byte & 0xff] ?? 0);
}

function shiftRows(state: Bytes): Bytes {
  const out = new Array<number>(16).fill(0);
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      out[r + 4 * c] = state[r + 4 * ((c + r) % 4)] ?? 0;
    }
  }
  return out;
}

function mixColumns(state: Bytes): Bytes {
  const out = new Array<number>(16).fill(0);
  for (let c = 0; c < 4; c += 1) {
    const a0 = state[4 * c] ?? 0;
    const a1 = state[4 * c + 1] ?? 0;
    const a2 = state[4 * c + 2] ?? 0;
    const a3 = state[4 * c + 3] ?? 0;
    out[4 * c] = gfMultiply(a0, 2) ^ gfMultiply(a1, 3) ^ a2 ^ a3;
    out[4 * c + 1] = a0 ^ gfMultiply(a1, 2) ^ gfMultiply(a2, 3) ^ a3;
    out[4 * c + 2] = a0 ^ a1 ^ gfMultiply(a2, 2) ^ gfMultiply(a3, 3);
    out[4 * c + 3] = gfMultiply(a0, 3) ^ a1 ^ a2 ^ gfMultiply(a3, 2);
  }
  return out;
}

function xorBytes(left: Bytes, right: Bytes): Bytes {
  return left.map((byte, index) => byte ^ (right[index] ?? 0));
}

/** 对单块（16 字节）明文与 16 字节密钥执行 AES-128 加密并记录每一轮中间状态。 */
export function aesTrace(plaintext: Bytes, key: Bytes): AesTrace {
  if (plaintext.length !== 16 || key.length !== 16) throw new Error("input");
  const roundKeys = aesExpandKey(key);
  const initialState = xorBytes(plaintext, roundKeys[0] ?? []);
  const rounds: AesRoundTrace[] = [];
  let state = initialState;
  for (let round = 1; round <= 10; round += 1) {
    const input = [...state];
    const afterSub = subBytes(input);
    const afterShift = shiftRows(afterSub);
    const afterMix = round < 10 ? mixColumns(afterShift) : null;
    const roundKey = roundKeys[round] ?? [];
    const afterAdd = xorBytes(afterMix ?? afterShift, roundKey);
    rounds.push({
      round,
      input,
      subBytes: afterSub,
      shiftRows: afterShift,
      mixColumns: afterMix,
      addRoundKey: afterAdd,
      roundKey,
    });
    state = afterAdd;
  }
  return { initialState, rounds, ciphertext: state };
}

// --------------------------------------------------------------- ChaCha20

export const CHACHA_CONSTANTS = [0x61707865, 0x3320646e, 0x79622d32, 0x6b206574] as const;

function rotl32(value: number, shift: number): number {
  return ((value << shift) | (value >>> (32 - shift))) >>> 0;
}

/** 引擎内部状态用 number[]（每个字按 32 位无符号处理）。 */
function quarterRound(x: number[], a: number, b: number, c: number, d: number): void {
  x[a] = ((x[a] ?? 0) + (x[b] ?? 0)) >>> 0;
  x[d] = rotl32((x[d] ?? 0) ^ (x[a] ?? 0), 16);
  x[c] = ((x[c] ?? 0) + (x[d] ?? 0)) >>> 0;
  x[b] = rotl32((x[b] ?? 0) ^ (x[c] ?? 0), 12);
  x[a] = ((x[a] ?? 0) + (x[b] ?? 0)) >>> 0;
  x[d] = rotl32((x[d] ?? 0) ^ (x[a] ?? 0), 8);
  x[c] = ((x[c] ?? 0) + (x[d] ?? 0)) >>> 0;
  x[b] = rotl32((x[b] ?? 0) ^ (x[c] ?? 0), 7);
}

function chachaDoubleRound(x: number[]): void {
  quarterRound(x, 0, 4, 8, 12);
  quarterRound(x, 1, 5, 9, 13);
  quarterRound(x, 2, 6, 10, 14);
  quarterRound(x, 3, 7, 11, 15);
  quarterRound(x, 0, 5, 10, 15);
  quarterRound(x, 1, 6, 11, 12);
  quarterRound(x, 2, 7, 8, 13);
  quarterRound(x, 3, 4, 9, 14);
}

function readUint32LE(bytes: readonly number[], offset: number): number {
  return (
    (((bytes[offset] ?? 0) |
      ((bytes[offset + 1] ?? 0) << 8) |
      ((bytes[offset + 2] ?? 0) << 16) |
      ((bytes[offset + 3] ?? 0) << 24)) >>>
      0)
  );
}

function writeUint32LE(word: number, out: number[], offset: number): void {
  out[offset] = word & 0xff;
  out[offset + 1] = (word >>> 8) & 0xff;
  out[offset + 2] = (word >>> 16) & 0xff;
  out[offset + 3] = (word >>> 24) & 0xff;
}

export interface ChaChaTrace {
  /** 初始 16 字状态 */
  initial: number[];
  /** 每个双轮结束后的 16 字状态（共 10 个快照，最后一个是加初始状态之前） */
  rounds: number[][];
  /** 加回初始状态后的 16 字 */
  finalState: number[];
  /** 64 字节密钥流块（按小端序列化） */
  block: Bytes;
}

/** ChaCha20 块函数（RFC 8439 2.3）：32 字节密钥、32 位计数器、12 字节 nonce。 */
export function chacha20Block(key: Bytes, counter: number, nonce: Bytes): ChaChaTrace {
  if (key.length !== 32 || nonce.length !== 12) throw new Error("input");
  if (!Number.isInteger(counter) || counter < 0 || counter > 0xffffffff) throw new Error("input");
  const initial = [
    ...CHACHA_CONSTANTS,
    readUint32LE(key, 0),
    readUint32LE(key, 4),
    readUint32LE(key, 8),
    readUint32LE(key, 12),
    readUint32LE(key, 16),
    readUint32LE(key, 20),
    readUint32LE(key, 24),
    readUint32LE(key, 28),
    counter >>> 0,
    readUint32LE(nonce, 0),
    readUint32LE(nonce, 4),
    readUint32LE(nonce, 8),
  ];
  const working = [...initial];
  const rounds: number[][] = [];
  for (let i = 0; i < 10; i += 1) {
    chachaDoubleRound(working);
    rounds.push([...working]);
  }
  const finalState = working.map((word, index) => ((word + (initial[index] ?? 0)) >>> 0));
  const block: Bytes = new Array<number>(64).fill(0);
  finalState.forEach((word, index) => writeUint32LE(word, block, index * 4));
  return { initial, rounds, finalState, block };
}
