/**
 * 传统对称加密（纯函数）：DES / 3DES（ECB / CBC，PKCS#7 填充）与 RC4 流加密。
 * 仅用于学习、兼容旧系统与数据转换，不应用于新的安全设计（DES / 3DES / RC4 均已过时）。
 */

export type SymAlgorithm = "des" | "3des" | "rc4";
export type SymMode = "ecb" | "cbc";
export type SymEncoding = "base64" | "hex";

export interface SymCipherSpec {
  algorithm: SymAlgorithm;
  /** DES / 3DES 的模式，默认 ecb；RC4 忽略 */
  mode?: SymMode;
  key: string;
  keyFormat?: "text" | "hex";
  /** CBC 的初始向量（8 字节，不足补零、超出截断）；默认全零 */
  iv?: string;
  ivFormat?: "text" | "hex";
  /** 输出与解密输入的编码，默认 base64 */
  encoding?: SymEncoding;
}

const DES_IP = [
  58, 50, 42, 34, 26, 18, 10, 2, 60, 52, 44, 36, 28, 20, 12, 4,
  62, 54, 46, 38, 30, 22, 14, 6, 64, 56, 48, 40, 32, 24, 16, 8,
  57, 49, 41, 33, 25, 17, 9, 1, 59, 51, 43, 35, 27, 19, 11, 3,
  61, 53, 45, 37, 29, 21, 13, 5, 63, 55, 47, 39, 31, 23, 15, 7,
];
const DES_FP = [
  40, 8, 48, 16, 56, 24, 64, 32, 39, 7, 47, 15, 55, 23, 63, 31,
  38, 6, 46, 14, 54, 22, 62, 30, 37, 5, 45, 13, 53, 21, 61, 29,
  36, 4, 44, 12, 52, 20, 60, 28, 35, 3, 43, 11, 51, 19, 59, 27,
  34, 2, 42, 10, 50, 18, 58, 26, 33, 1, 41, 9, 49, 17, 57, 25,
];
const DES_E = [
  32, 1, 2, 3, 4, 5, 4, 5, 6, 7, 8, 9, 8, 9, 10, 11, 12, 13,
  12, 13, 14, 15, 16, 17, 16, 17, 18, 19, 20, 21, 20, 21, 22, 23, 24, 25,
  24, 25, 26, 27, 28, 29, 28, 29, 30, 31, 32, 1,
];
const DES_P = [
  16, 7, 20, 21, 29, 12, 28, 17, 1, 15, 23, 26, 5, 18, 31, 10,
  2, 8, 24, 14, 32, 27, 3, 9, 19, 13, 30, 6, 22, 11, 4, 25,
];
const DES_PC1 = [
  57, 49, 41, 33, 25, 17, 9, 1, 58, 50, 42, 34, 26, 18,
  10, 2, 59, 51, 43, 35, 27, 19, 11, 3, 60, 52, 44, 36,
  63, 55, 47, 39, 31, 23, 15, 7, 62, 54, 46, 38, 30, 22,
  14, 6, 61, 53, 45, 37, 29, 21, 13, 5, 28, 20, 12, 4,
];
const DES_PC2 = [
  14, 17, 11, 24, 1, 5, 3, 28, 15, 6, 21, 10,
  23, 19, 12, 4, 26, 8, 16, 7, 27, 20, 13, 2,
  41, 52, 31, 37, 47, 55, 30, 40, 51, 45, 33, 48,
  44, 49, 39, 56, 34, 53, 46, 42, 50, 36, 29, 32,
];
const DES_SHIFTS = [1, 1, 2, 2, 2, 2, 2, 2, 1, 2, 2, 2, 2, 2, 2, 1];
const DES_SBOX: number[][] = [
  [
    14, 4, 13, 1, 2, 15, 11, 8, 3, 10, 6, 12, 5, 9, 0, 7,
    0, 15, 7, 4, 14, 2, 13, 1, 10, 6, 12, 11, 9, 5, 3, 8,
    4, 1, 14, 8, 13, 6, 2, 11, 15, 12, 9, 7, 3, 10, 5, 0,
    15, 12, 8, 2, 4, 9, 1, 7, 5, 11, 3, 14, 10, 0, 6, 13,
  ],
  [
    15, 1, 8, 14, 6, 11, 3, 4, 9, 7, 2, 13, 12, 0, 5, 10,
    3, 13, 4, 7, 15, 2, 8, 14, 12, 0, 1, 10, 6, 9, 11, 5,
    0, 14, 7, 11, 10, 4, 13, 1, 5, 8, 12, 6, 9, 3, 2, 15,
    13, 8, 10, 1, 3, 15, 4, 2, 11, 6, 7, 12, 0, 5, 14, 9,
  ],
  [
    10, 0, 9, 14, 6, 3, 15, 5, 1, 13, 12, 7, 11, 4, 2, 8,
    13, 7, 0, 9, 3, 4, 6, 10, 2, 8, 5, 14, 12, 11, 15, 1,
    13, 6, 4, 9, 8, 15, 3, 0, 11, 1, 2, 12, 5, 10, 14, 7,
    1, 10, 13, 0, 6, 9, 8, 7, 4, 15, 14, 3, 11, 5, 2, 12,
  ],
  [
    7, 13, 14, 3, 0, 6, 9, 10, 1, 2, 8, 5, 11, 12, 4, 15,
    13, 8, 11, 5, 6, 15, 0, 3, 4, 7, 2, 12, 1, 10, 14, 9,
    10, 6, 9, 0, 12, 11, 7, 13, 15, 1, 3, 14, 5, 2, 8, 4,
    3, 15, 0, 6, 10, 1, 13, 8, 9, 4, 5, 11, 12, 7, 2, 14,
  ],
  [
    2, 12, 4, 1, 7, 10, 11, 6, 8, 5, 3, 15, 13, 0, 14, 9,
    14, 11, 2, 12, 4, 7, 13, 1, 5, 0, 15, 10, 3, 9, 8, 6,
    4, 2, 1, 11, 10, 13, 7, 8, 15, 9, 12, 5, 6, 3, 0, 14,
    11, 8, 12, 7, 1, 14, 2, 13, 6, 15, 0, 9, 10, 4, 5, 3,
  ],
  [
    12, 1, 10, 15, 9, 2, 6, 8, 0, 13, 3, 4, 14, 7, 5, 11,
    10, 15, 4, 2, 7, 12, 9, 5, 6, 1, 13, 14, 0, 11, 3, 8,
    9, 14, 15, 5, 2, 8, 12, 3, 7, 0, 4, 10, 1, 13, 11, 6,
    4, 3, 2, 12, 9, 5, 15, 10, 11, 14, 1, 7, 6, 0, 8, 13,
  ],
  [
    4, 11, 2, 14, 15, 0, 8, 13, 3, 12, 9, 7, 5, 10, 6, 1,
    13, 0, 11, 7, 4, 9, 1, 10, 14, 3, 5, 12, 2, 15, 8, 6,
    1, 4, 11, 13, 12, 3, 7, 14, 10, 15, 6, 8, 0, 5, 9, 2,
    6, 11, 13, 8, 1, 4, 10, 7, 9, 5, 0, 15, 14, 2, 3, 12,
  ],
  [
    13, 2, 8, 4, 6, 15, 11, 1, 10, 9, 3, 14, 5, 0, 12, 7,
    1, 15, 13, 8, 10, 3, 7, 4, 12, 5, 6, 11, 0, 14, 9, 2,
    7, 11, 4, 1, 9, 12, 14, 2, 0, 6, 10, 13, 15, 3, 5, 8,
    2, 1, 14, 7, 4, 10, 8, 13, 15, 12, 9, 0, 3, 5, 6, 11,
  ],
];

const encoder = new TextEncoder();

function bytesToBits(bytes: Uint8Array): number[] {
  const bits: number[] = [];
  for (const byte of bytes) {
    for (let i = 7; i >= 0; i -= 1) bits.push((byte >> i) & 1);
  }
  return bits;
}

function bitsToBytes(bits: number[]): Uint8Array {
  const out = new Uint8Array(Math.floor(bits.length / 8));
  for (let i = 0; i < out.length; i += 1) {
    let value = 0;
    for (let j = 0; j < 8; j += 1) value = (value << 1) | (bits[i * 8 + j] ?? 0);
    out[i] = value;
  }
  return out;
}

function permute(bits: number[], table: number[]): number[] {
  return table.map((pos) => bits[pos - 1] ?? 0);
}

function xorBits(a: number[], b: number[]): number[] {
  return a.map((value, index) => value ^ (b[index] ?? 0));
}

type BlockCipher = (block: Uint8Array, decrypt: boolean) => Uint8Array;

function makeDes(key: Uint8Array): BlockCipher {
  const keyBits = permute(bytesToBits(key), DES_PC1);
  let c = keyBits.slice(0, 28);
  let d = keyBits.slice(28, 56);
  const subkeys: number[][] = [];
  for (const shift of DES_SHIFTS) {
    c = [...c.slice(shift), ...c.slice(0, shift)];
    d = [...d.slice(shift), ...d.slice(0, shift)];
    subkeys.push(permute([...c, ...d], DES_PC2));
  }
  const feistel = (r: number[], k: number[]): number[] => {
    const mixed = xorBits(permute(r, DES_E), k);
    const out: number[] = [];
    for (let i = 0; i < 8; i += 1) {
      const block = mixed.slice(i * 6, i * 6 + 6);
      const row = ((block[0] ?? 0) << 1) | (block[5] ?? 0);
      const col = ((block[1] ?? 0) << 3) | ((block[2] ?? 0) << 2) | ((block[3] ?? 0) << 1) | (block[4] ?? 0);
      const value = DES_SBOX[i]?.[row * 16 + col] ?? 0;
      for (let b = 3; b >= 0; b -= 1) out.push((value >> b) & 1);
    }
    return permute(out, DES_P);
  };
  return (block, decrypt) => {
    const bits = permute(bytesToBits(block), DES_IP);
    let left = bits.slice(0, 32);
    let right = bits.slice(32, 64);
    const keys = decrypt ? [...subkeys].reverse() : subkeys;
    for (const k of keys) {
      const nextLeft = right;
      const nextRight = xorBits(left, feistel(right, k));
      left = nextLeft;
      right = nextRight;
    }
    return bitsToBytes(permute([...right, ...left], DES_FP));
  };
}

function makeTripleDes(key: Uint8Array): BlockCipher {
  const k1 = makeDes(key.subarray(0, 8));
  const k2 = makeDes(key.subarray(8, 16));
  const k3 = makeDes(key.subarray(16, 24));
  return (block, decrypt) => {
    if (!decrypt) return k3(k2(k1(block, false), true), false);
    return k1(k2(k3(block, true), false), true);
  };
}

function pkcs7Pad(data: Uint8Array, blockSize: number): Uint8Array {
  const padLen = blockSize - (data.length % blockSize);
  const out = new Uint8Array(data.length + padLen);
  out.set(data);
  out.fill(padLen, data.length);
  return out;
}

function pkcs7Unpad(data: Uint8Array, blockSize: number): Uint8Array {
  if (data.length === 0 || data.length % blockSize !== 0) throw new Error("invalid");
  const pad = data[data.length - 1] ?? 0;
  if (pad < 1 || pad > blockSize) throw new Error("invalid");
  for (let i = data.length - pad; i < data.length; i += 1) {
    if (data[i] !== pad) throw new Error("invalid");
  }
  return data.subarray(0, data.length - pad);
}

function runBlockMode(cipher: BlockCipher, data: Uint8Array, mode: SymMode, iv: Uint8Array, decrypt: boolean): Uint8Array {
  const blockSize = 8;
  if (data.length === 0 || data.length % blockSize !== 0) throw new Error("invalid");
  const out = new Uint8Array(data.length);
  let prev = iv;
  for (let offset = 0; offset < data.length; offset += blockSize) {
    const block = data.subarray(offset, offset + blockSize);
    if (mode === "ecb") {
      out.set(cipher(block, decrypt), offset);
      continue;
    }
    if (!decrypt) {
      const xored = new Uint8Array(blockSize);
      for (let i = 0; i < blockSize; i += 1) xored[i] = (block[i] ?? 0) ^ (prev[i] ?? 0);
      const encrypted = cipher(xored, false);
      out.set(encrypted, offset);
      prev = encrypted;
    } else {
      const decrypted = cipher(block, true);
      for (let i = 0; i < blockSize; i += 1) out[offset + i] = (decrypted[i] ?? 0) ^ (prev[i] ?? 0);
      prev = block;
    }
  }
  return out;
}

function rc4(key: Uint8Array, data: Uint8Array): Uint8Array {
  const s = new Uint8Array(256);
  for (let i = 0; i < 256; i += 1) s[i] = i;
  let j = 0;
  for (let i = 0; i < 256; i += 1) {
    j = (j + (s[i] ?? 0) + (key[i % key.length] ?? 0)) & 0xff;
    const tmp = s[i] ?? 0;
    s[i] = s[j] ?? 0;
    s[j] = tmp;
  }
  const out = new Uint8Array(data.length);
  let i = 0;
  j = 0;
  for (let k = 0; k < data.length; k += 1) {
    i = (i + 1) & 0xff;
    j = (j + (s[i] ?? 0)) & 0xff;
    const tmp = s[i] ?? 0;
    s[i] = s[j] ?? 0;
    s[j] = tmp;
    out[k] = (data[k] ?? 0) ^ (s[((s[i] ?? 0) + (s[j] ?? 0)) & 0xff] ?? 0);
  }
  return out;
}

function parseKeyMaterial(text: string, format: "text" | "hex"): Uint8Array {
  if (format === "hex") {
    const clean = text.replace(/[\s:]/g, "").replace(/^0x/i, "");
    if (!clean || !/^[0-9a-fA-F]+$/.test(clean) || clean.length % 2 !== 0) throw new Error("hex");
    const out = new Uint8Array(clean.length / 2);
    for (let i = 0; i < out.length; i += 1) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
    return out;
  }
  return encoder.encode(text);
}

/** 对单个 8 字节分组执行 DES 加 / 解密（用于测试向量或底层调用）；密钥或分组长度不是 8 抛 "invalid"。 */
export function desEncryptBlock(key: Uint8Array, block: Uint8Array, decrypt = false): Uint8Array {
  if (key.length !== 8 || block.length !== 8) throw new Error("invalid");
  return makeDes(key)(block, decrypt);
}

function fitLength(bytes: Uint8Array, length: number): Uint8Array {
  if (bytes.length === length) return bytes;
  const out = new Uint8Array(length);
  out.set(bytes.subarray(0, Math.min(length, bytes.length)));
  return out;
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i] ?? 0);
  return btoa(binary);
}

function fromBase64(text: string): Uint8Array {
  const clean = text.replace(/\s+/g, "");
  if (!clean || !/^[A-Za-z0-9+/]+={0,2}$/.test(clean)) throw new Error("invalid");
  const padded = clean + "=".repeat((4 - (clean.length % 4)) % 4);
  try {
    const binary = atob(padded);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
    return out;
  } catch {
    throw new Error("invalid");
  }
}

function toHex(bytes: Uint8Array): string {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function fromHex(text: string): Uint8Array {
  const clean = text.replace(/\s+/g, "").replace(/^0x/i, "");
  if (!clean || !/^[0-9a-fA-F]+$/.test(clean) || clean.length % 2 !== 0) throw new Error("invalid");
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function transform(data: Uint8Array, spec: SymCipherSpec, encrypt: boolean): Uint8Array {
  const keyFormat = spec.keyFormat ?? "text";
  if (spec.key.trim() === "") throw new Error("key");
  if (spec.algorithm === "rc4") {
    const key = parseKeyMaterial(spec.key, keyFormat);
    if (key.length === 0) throw new Error("key");
    return rc4(key, data);
  }
  if (spec.algorithm !== "des" && spec.algorithm !== "3des") throw new Error("algorithm");
  const keyLength = spec.algorithm === "des" ? 8 : 24;
  const key = fitLength(parseKeyMaterial(spec.key, keyFormat), keyLength);
  const mode: SymMode = spec.mode === "cbc" ? "cbc" : "ecb";
  let iv: Uint8Array = new Uint8Array(8);
  if (mode === "cbc") {
    const ivFormat = spec.ivFormat ?? "text";
    if ((spec.iv ?? "").trim() !== "") iv = fitLength(parseKeyMaterial(spec.iv ?? "", ivFormat), 8);
  }
  const cipher = spec.algorithm === "des" ? makeDes(key) : makeTripleDes(key);
  if (encrypt) return runBlockMode(cipher, pkcs7Pad(data, 8), mode, iv, false);
  return pkcs7Unpad(runBlockMode(cipher, data, mode, iv, true), 8);
}

function formatOutput(bytes: Uint8Array, encoding: SymEncoding): string {
  return encoding === "hex" ? toHex(bytes) : toBase64(bytes);
}

function parsePayload(payload: string, encoding: SymEncoding): Uint8Array {
  return encoding === "hex" ? fromHex(payload) : fromBase64(payload);
}

/** 加密文本，返回 Base64 或十六进制串。 */
export function encryptText(text: string, spec: SymCipherSpec): string {
  const data = encoder.encode(text);
  const out = transform(data, spec, true);
  return formatOutput(out, spec.encoding ?? "base64");
}

/** 解密编码串并还原为 UTF-8 文本；输入非法、填充错误或结果不是有效 UTF-8 时抛 "invalid"。 */
export function decryptText(payload: string, spec: SymCipherSpec): string {
  const raw = payload.trim();
  if (!raw) return "";
  const bytes = parsePayload(raw, spec.encoding ?? "base64");
  const out = transform(bytes, spec, false);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(out);
  } catch {
    throw new Error("invalid");
  }
}
