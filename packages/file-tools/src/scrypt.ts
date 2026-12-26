/**
 * scrypt 密钥派生（RFC 7914）纯 TypeScript 同步实现：
 * 内含 SHA-256、HMAC-SHA256、PBKDF2-HMAC-SHA256、Salsa20/8 核心、BlockMix 与 ROMix。
 * 输出与 RFC 7914 第 12 节测试向量一致；为浏览器/桌面端即时计算设置内存与计算量上限。
 */

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr(value: number, shift: number): number {
  return (value >>> shift) | (value << (32 - shift));
}

function rotl(value: number, shift: number): number {
  return (value << shift) | (value >>> (32 - shift));
}

/** 同步 SHA-256（输入字节数组，输出 32 字节摘要）。 */
export function sha256(data: Uint8Array): Uint8Array {
  const h = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const bitLength = data.length * 8;
  const paddedLength = Math.ceil((data.length + 9) / 64) * 64;
  const buffer = new Uint8Array(paddedLength);
  buffer.set(data);
  buffer[data.length] = 0x80;
  const view = new DataView(buffer.buffer);
  view.setUint32(paddedLength - 8, Math.floor(bitLength / 0x100000000));
  view.setUint32(paddedLength - 4, bitLength >>> 0);
  const w = new Uint32Array(64);
  for (let offset = 0; offset < paddedLength; offset += 64) {
    for (let i = 0; i < 16; i += 1) w[i] = view.getUint32(offset + i * 4);
    for (let i = 16; i < 64; i += 1) {
      const w15 = w[i - 15] ?? 0;
      const w2 = w[i - 2] ?? 0;
      const s0 = rotr(w15, 7) ^ rotr(w15, 18) ^ (w15 >>> 3);
      const s1 = rotr(w2, 17) ^ rotr(w2, 19) ^ (w2 >>> 10);
      w[i] = ((w[i - 16] ?? 0) + s0 + (w[i - 7] ?? 0) + s1) >>> 0;
    }
    let a = h[0] ?? 0;
    let b = h[1] ?? 0;
    let c = h[2] ?? 0;
    let d = h[3] ?? 0;
    let e = h[4] ?? 0;
    let f = h[5] ?? 0;
    let g = h[6] ?? 0;
    let hh = h[7] ?? 0;
    for (let i = 0; i < 64; i += 1) {
      const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + s1 + ch + (SHA256_K[i] ?? 0) + (w[i] ?? 0)) >>> 0;
      const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (s0 + maj) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = (d + t1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) >>> 0;
    }
    h[0] = ((h[0] ?? 0) + a) >>> 0;
    h[1] = ((h[1] ?? 0) + b) >>> 0;
    h[2] = ((h[2] ?? 0) + c) >>> 0;
    h[3] = ((h[3] ?? 0) + d) >>> 0;
    h[4] = ((h[4] ?? 0) + e) >>> 0;
    h[5] = ((h[5] ?? 0) + f) >>> 0;
    h[6] = ((h[6] ?? 0) + g) >>> 0;
    h[7] = ((h[7] ?? 0) + hh) >>> 0;
  }
  const out = new Uint8Array(32);
  for (let i = 0; i < 8; i += 1) {
    const word = h[i] ?? 0;
    out[i * 4] = (word >>> 24) & 0xff;
    out[i * 4 + 1] = (word >>> 16) & 0xff;
    out[i * 4 + 2] = (word >>> 8) & 0xff;
    out[i * 4 + 3] = word & 0xff;
  }
  return out;
}

/** 同步 HMAC-SHA256（密钥超过 64 字节时先做 SHA-256）。 */
export function hmacSha256(key: Uint8Array, message: Uint8Array): Uint8Array {
  const block = new Uint8Array(64);
  block.set(key.length > 64 ? sha256(key) : key);
  const inner = new Uint8Array(64 + message.length);
  for (let i = 0; i < 64; i += 1) inner[i] = (block[i] ?? 0) ^ 0x36;
  inner.set(message, 64);
  const innerDigest = sha256(inner);
  const outer = new Uint8Array(64 + 32);
  for (let i = 0; i < 64; i += 1) outer[i] = (block[i] ?? 0) ^ 0x5c;
  outer.set(innerDigest, 64);
  return sha256(outer);
}

/** PBKDF2-HMAC-SHA256（RFC 2898 / RFC 8018）。 */
export function pbkdf2Sha256(
  password: Uint8Array,
  salt: Uint8Array,
  iterations: number,
  dkLen: number
): Uint8Array {
  if (!Number.isInteger(iterations) || iterations < 1) throw new Error("input");
  if (!Number.isInteger(dkLen) || dkLen < 1 || dkLen > 1 << 20) throw new Error("input");
  const blocks = Math.ceil(dkLen / 32);
  const output = new Uint8Array(blocks * 32);
  const counter = new Uint8Array(4);
  const counterView = new DataView(counter.buffer);
  for (let b = 0; b < blocks; b += 1) {
    counterView.setUint32(0, b + 1);
    const firstInput = new Uint8Array(salt.length + 4);
    firstInput.set(salt);
    firstInput.set(counter, salt.length);
    let u = hmacSha256(password, firstInput);
    const t = new Uint8Array(u);
    for (let i = 1; i < iterations; i += 1) {
      u = hmacSha256(password, u);
      for (let k = 0; k < 32; k += 1) t[k] = (t[k] ?? 0) ^ (u[k] ?? 0);
    }
    output.set(t, b * 32);
  }
  return output.slice(0, dkLen);
}

/** Salsa20/8 核心（64 字节 = 16 个小端 32 位字，原地变换）；z 为 16 字临时缓冲。 */
function salsa208Core(x: Uint32Array, z: Uint32Array): void {
  z.set(x);
  for (let round = 8; round > 0; round -= 2) {
    z[4] = (z[4] ?? 0) ^ rotl((z[0] ?? 0) + (z[12] ?? 0), 7);
    z[8] = (z[8] ?? 0) ^ rotl((z[4] ?? 0) + (z[0] ?? 0), 9);
    z[12] = (z[12] ?? 0) ^ rotl((z[8] ?? 0) + (z[4] ?? 0), 13);
    z[0] = (z[0] ?? 0) ^ rotl((z[12] ?? 0) + (z[8] ?? 0), 18);
    z[9] = (z[9] ?? 0) ^ rotl((z[5] ?? 0) + (z[1] ?? 0), 7);
    z[13] = (z[13] ?? 0) ^ rotl((z[9] ?? 0) + (z[5] ?? 0), 9);
    z[1] = (z[1] ?? 0) ^ rotl((z[13] ?? 0) + (z[9] ?? 0), 13);
    z[5] = (z[5] ?? 0) ^ rotl((z[1] ?? 0) + (z[13] ?? 0), 18);
    z[14] = (z[14] ?? 0) ^ rotl((z[10] ?? 0) + (z[6] ?? 0), 7);
    z[2] = (z[2] ?? 0) ^ rotl((z[14] ?? 0) + (z[10] ?? 0), 9);
    z[6] = (z[6] ?? 0) ^ rotl((z[2] ?? 0) + (z[14] ?? 0), 13);
    z[10] = (z[10] ?? 0) ^ rotl((z[6] ?? 0) + (z[2] ?? 0), 18);
    z[3] = (z[3] ?? 0) ^ rotl((z[15] ?? 0) + (z[11] ?? 0), 7);
    z[7] = (z[7] ?? 0) ^ rotl((z[3] ?? 0) + (z[15] ?? 0), 9);
    z[11] = (z[11] ?? 0) ^ rotl((z[7] ?? 0) + (z[3] ?? 0), 13);
    z[15] = (z[15] ?? 0) ^ rotl((z[11] ?? 0) + (z[7] ?? 0), 18);
    z[1] = (z[1] ?? 0) ^ rotl((z[0] ?? 0) + (z[3] ?? 0), 7);
    z[2] = (z[2] ?? 0) ^ rotl((z[1] ?? 0) + (z[0] ?? 0), 9);
    z[3] = (z[3] ?? 0) ^ rotl((z[2] ?? 0) + (z[1] ?? 0), 13);
    z[0] = (z[0] ?? 0) ^ rotl((z[3] ?? 0) + (z[2] ?? 0), 18);
    z[6] = (z[6] ?? 0) ^ rotl((z[5] ?? 0) + (z[4] ?? 0), 7);
    z[7] = (z[7] ?? 0) ^ rotl((z[6] ?? 0) + (z[5] ?? 0), 9);
    z[4] = (z[4] ?? 0) ^ rotl((z[7] ?? 0) + (z[6] ?? 0), 13);
    z[5] = (z[5] ?? 0) ^ rotl((z[4] ?? 0) + (z[7] ?? 0), 18);
    z[11] = (z[11] ?? 0) ^ rotl((z[10] ?? 0) + (z[9] ?? 0), 7);
    z[8] = (z[8] ?? 0) ^ rotl((z[11] ?? 0) + (z[10] ?? 0), 9);
    z[9] = (z[9] ?? 0) ^ rotl((z[8] ?? 0) + (z[11] ?? 0), 13);
    z[10] = (z[10] ?? 0) ^ rotl((z[9] ?? 0) + (z[8] ?? 0), 18);
    z[12] = (z[12] ?? 0) ^ rotl((z[15] ?? 0) + (z[14] ?? 0), 7);
    z[13] = (z[13] ?? 0) ^ rotl((z[12] ?? 0) + (z[15] ?? 0), 9);
    z[14] = (z[14] ?? 0) ^ rotl((z[13] ?? 0) + (z[12] ?? 0), 13);
    z[15] = (z[15] ?? 0) ^ rotl((z[14] ?? 0) + (z[13] ?? 0), 18);
  }
  for (let i = 0; i < 16; i += 1) x[i] = ((x[i] ?? 0) + (z[i] ?? 0)) >>> 0;
}

/** scryptBlockMix：输入 2r 个 64 字节块（32r 个字），按偶后奇重排写入 y。 */
function blockMix(x: Uint32Array, y: Uint32Array, r: number, scratch: Uint32Array, salsaScratch: Uint32Array): void {
  scratch.set(x.subarray((2 * r - 1) * 16, 2 * r * 16));
  for (let b = 0; b < 2 * r; b += 1) {
    const base = b * 16;
    for (let i = 0; i < 16; i += 1) scratch[i] = ((scratch[i] ?? 0) ^ (x[base + i] ?? 0)) >>> 0;
    salsa208Core(scratch, salsaScratch);
    const dest = (b & 1) === 0 ? b >> 1 : r + (b >> 1);
    y.set(scratch, dest * 16);
  }
}

/** scryptROMix：x 为 32r 个字（128r 字节），原地完成 N 轮 V 表填充与混合。 */
function romix(
  x: Uint32Array,
  y: Uint32Array,
  n: number,
  r: number,
  scratch: Uint32Array,
  salsaScratch: Uint32Array
): void {
  const words = 32 * r;
  const v = new Uint32Array(n * words);
  for (let i = 0; i < n; i += 1) {
    v.set(x, i * words);
    blockMix(x, y, r, scratch, salsaScratch);
    x.set(y);
  }
  const lastBase = (2 * r - 1) * 16;
  for (let i = 0; i < n; i += 1) {
    // Integerify：取最后一个 64 字节块首字（小端低 32 位）对 N 取模（N 为 2 的幂）
    const j = (x[lastBase] ?? 0) & (n - 1);
    const base = j * words;
    for (let k = 0; k < words; k += 1) x[k] = ((x[k] ?? 0) ^ (v[base + k] ?? 0)) >>> 0;
    blockMix(x, y, r, scratch, salsaScratch);
    x.set(y);
  }
}

export interface ScryptOptions {
  /** CPU/内存代价参数，必须为 2 的幂（≥ 2） */
  N: number;
  /** 块大小（每个块 128 字节） */
  r: number;
  /** 并行度 */
  p: number;
  /** 派生密钥长度（字节） */
  dkLen: number;
}

/** 浏览器/桌面端即时计算的资源上限。 */
export const SCRYPT_LIMITS = {
  maxN: 65536,
  maxR: 32,
  maxP: 16,
  maxDkLen: 256,
  /** V 表内存上限 32 MiB = 128·N·r 字节 */
  maxMemoryBytes: 32 * 1024 * 1024,
  /** N·r·p 上限，限制总计算量 */
  maxWork: 1048576,
} as const;

function validateOptions(options: ScryptOptions): void {
  const { N, r, p, dkLen } = options;
  if (![N, r, p, dkLen].every((value) => Number.isInteger(value) && value >= 1)) throw new Error("input");
  if (N > SCRYPT_LIMITS.maxN || r > SCRYPT_LIMITS.maxR || p > SCRYPT_LIMITS.maxP || dkLen > SCRYPT_LIMITS.maxDkLen) {
    throw new Error("toolarge");
  }
  if (N < 2 || (N & (N - 1)) !== 0) throw new Error("input");
  if (N * r > SCRYPT_LIMITS.maxMemoryBytes / 128) throw new Error("toolarge");
  if (N * r * p > SCRYPT_LIMITS.maxWork) throw new Error("toolarge");
}

/**
 * scrypt（RFC 7914）：由口令与盐派生 dkLen 字节密钥。
 * 口令/盐可为字符串（按 UTF-8 编码）或字节数组，允许空串（与 RFC 测试向量 1 一致）。
 * 参数非法抛 "input"，超过资源上限抛 "toolarge"。
 */
export function scrypt(password: string | Uint8Array, salt: string | Uint8Array, options: ScryptOptions): Uint8Array {
  validateOptions(options);
  const encoder = new TextEncoder();
  const pw = typeof password === "string" ? encoder.encode(password) : password;
  const sa = typeof salt === "string" ? encoder.encode(salt) : salt;
  const { N, r, p, dkLen } = options;
  const blockBytes = 128 * r;
  const words = 32 * r;
  const b = pbkdf2Sha256(pw, sa, 1, p * blockBytes);
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const x = new Uint32Array(words);
  const y = new Uint32Array(words);
  const scratch = new Uint32Array(16);
  const salsaScratch = new Uint32Array(16);
  for (let i = 0; i < p; i += 1) {
    const offset = i * blockBytes;
    for (let w = 0; w < words; w += 1) x[w] = view.getUint32(offset + w * 4, true);
    romix(x, y, N, r, scratch, salsaScratch);
    for (let w = 0; w < words; w += 1) view.setUint32(offset + w * 4, x[w] ?? 0, true);
  }
  return pbkdf2Sha256(pw, b, 1, dkLen);
}
