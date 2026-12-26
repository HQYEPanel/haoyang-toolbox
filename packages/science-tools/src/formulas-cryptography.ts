
/** 数论与密码学类公式计算器（模幂、扩展欧几里得与模逆）。 */

import { ensureFinite, inputNumber, type FormulaSpec } from "./formula-core";

/** 读取安全整数（|value| ≤ 2⁵³ − 1 且为整数），否则抛 "input"。 */
function inputSafeInteger(raw: Record<string, string>, key: string): number {
  const value = inputNumber(raw, key);
  if (!Number.isInteger(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER) throw new Error("input");
  return value;
}

export const MODULAR_POWER_SPEC: FormulaSpec = {
  id: "modular-power",
  fields: [
    { key: "base", defaultValue: "2" },
    { key: "exponent", defaultValue: "10" },
    { key: "modulus", defaultValue: "1000" },
  ],
  outputs: [
    { key: "result", format: "integer" },
    { key: "modulusBits", format: "integer" },
  ],
  compute: (raw) => {
    const base = inputSafeInteger(raw, "base");
    const exponent = inputSafeInteger(raw, "exponent");
    const modulus = inputSafeInteger(raw, "modulus");
    if (exponent < 0 || modulus < 1) throw new Error("input");
    const m = BigInt(modulus);
    let result = 1n % m;
    let b = ((BigInt(base) % m) + m) % m;
    let e = BigInt(exponent);
    // 平方-乘快速模幂：O(log e) 次乘法
    while (e > 0n) {
      if (e & 1n) result = (result * b) % m;
      b = (b * b) % m;
      e >>= 1n;
    }
    const value = Number(result);
    ensureFinite(value);
    return { result: value, modulusBits: modulus.toString(2).length };
  },
};

export const EXTENDED_EUCLID_SPEC: FormulaSpec = {
  id: "extended-euclid",
  fields: [
    { key: "a", defaultValue: "17" },
    { key: "b", defaultValue: "3120" },
  ],
  outputs: [
    { key: "gcd", format: "integer" },
    { key: "inverseMod", format: "integer" },
    { key: "bezoutX", format: "integer" },
    { key: "bezoutY", format: "integer" },
  ],
  compute: (raw) => {
    const a = inputSafeInteger(raw, "a");
    const b = inputSafeInteger(raw, "b");
    if (a <= 0 || b <= 0) throw new Error("input");
    const A = BigInt(a);
    const B = BigInt(b);
    let oldR = A;
    let r = B;
    let oldS = 1n;
    let s = 0n;
    let oldT = 0n;
    let t = 1n;
    while (r !== 0n) {
      const q = oldR / r;
      [oldR, r] = [r, oldR - q * r];
      [oldS, s] = [s, oldS - q * s];
      [oldT, t] = [t, oldT - q * t];
    }
    const gcd = Number(oldR);
    const inverseMod = gcd === 1 ? Number(((oldS % B) + B) % B) : 0;
    const bezoutX = Number(oldS);
    const bezoutY = Number(oldT);
    ensureFinite(gcd, inverseMod, bezoutX, bezoutY);
    return { gcd, inverseMod, bezoutX, bezoutY };
  },
};

/** 经典密码、校验和与数论公式计算器（批次 34）。 */

import { inputText } from "./formula-core";

/** 读取必须为安全整数的输入，否则抛 "input"。 */
function cryptoInt(raw: Record<string, string>, key: string): number {
  const value = inputNumber(raw, key);
  if (!Number.isInteger(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER) throw new Error("input");
  return value;
}

/** 两非负整数最大公约数。 */
function gcdNumber(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    [x, y] = [y, x % y];
  }
  return x;
}

/** 大整数模幂（BigInt 平方-乘）。 */
function powModBig(base: bigint, exp: bigint, mod: bigint): bigint {
  let result = 1n % mod;
  let b = ((base % mod) + mod) % mod;
  let e = exp;
  while (e > 0n) {
    if (e & 1n) result = (result * b) % mod;
    b = (b * b) % mod;
    e >>= 1n;
  }
  return result;
}

/** 模逆（要求 gcd(a, m) = 1），返回 [0, m) 内的逆元。 */
function inverseModBig(a: bigint, m: bigint): bigint {
  let oldR = ((a % m) + m) % m;
  let r = m;
  let oldS = 1n;
  let s = 0n;
  while (r !== 0n) {
    const q = oldR / r;
    [oldR, r] = [r, oldR - q * r];
    [oldS, s] = [s, oldS - q * s];
  }
  if (oldR !== 1n) throw new Error("input");
  return ((oldS % m) + m) % m;
}

/** 正整数的不同素因子（试除到平方根）。 */
function distinctPrimeFactors(n: number): number[] {
  let rest = n;
  const out: number[] = [];
  for (const p of [2, 3]) {
    if (rest % p === 0) {
      out.push(p);
      while (rest % p === 0) rest /= p;
    }
  }
  for (let d = 5; d * d <= rest; d += 6) {
    for (const p of [d, d + 2]) {
      if (rest % p === 0) {
        out.push(p);
        while (rest % p === 0) rest /= p;
      }
    }
  }
  if (rest > 1) out.push(rest);
  return out;
}

/** 欧拉 φ 函数（n ≥ 1）。 */
function eulerPhi(n: number): number {
  let phi = n;
  for (const p of distinctPrimeFactors(n)) {
    phi = (phi / p) * (p - 1);
  }
  return phi;
}

/** 经典凯撒移位：A–Z、a–z 循环移位，其余字符原样保留。 */
export const CAESAR_CIPHER_SPEC: FormulaSpec = {
  id: "caesar-cipher",
  fields: [
    { key: "text", defaultValue: "Hello, World!", kind: "text" },
    { key: "shift", defaultValue: "3" },
  ],
  outputs: [
    { key: "cipherText" },
    { key: "effectiveShift", format: "integer" },
  ],
  compute: (raw) => {
    const text = inputText(raw, "text");
    const shift = cryptoInt(raw, "shift");
    const s = ((shift % 26) + 26) % 26;
    let out = "";
    for (const ch of text) {
      const code = ch.charCodeAt(0);
      if (code >= 65 && code <= 90) out += String.fromCharCode(65 + ((code - 65 + s) % 26));
      else if (code >= 97 && code <= 122) out += String.fromCharCode(97 + ((code - 97 + s) % 26));
      else out += ch;
    }
    return { cipherText: out, effectiveShift: s };
  },
};

/** 维吉尼亚密码：按关键字循环移位，非字母字符跳过且不消耗关键字位置。 */
export const VIGENERE_CIPHER_SPEC: FormulaSpec = {
  id: "vigenere-cipher",
  fields: [
    { key: "text", defaultValue: "Attack at dawn", kind: "text" },
    { key: "keyword", defaultValue: "LEMON", kind: "text" },
  ],
  outputs: [
    { key: "cipherText" },
    { key: "keywordLength", format: "integer" },
  ],
  compute: (raw) => {
    const text = inputText(raw, "text");
    const keyword = inputText(raw, "keyword").toUpperCase();
    if (!/^[A-Z]+$/.test(keyword)) throw new Error("input");
    const keys = Array.from(keyword, (ch) => ch.charCodeAt(0) - 65);
    let pos = 0;
    let out = "";
    for (const ch of text) {
      const code = ch.charCodeAt(0);
      const k = keys[pos % keys.length] ?? 0;
      if (code >= 65 && code <= 90) {
        out += String.fromCharCode(65 + ((code - 65 + k) % 26));
        pos += 1;
      } else if (code >= 97 && code <= 122) {
        out += String.fromCharCode(97 + ((code - 97 + k) % 26));
        pos += 1;
      } else {
        out += ch;
      }
    }
    return { cipherText: out, keywordLength: keys.length };
  },
};

/** 仿射密码 y = (a·x + b) mod 26，要求 a 与 26 互素。 */
export const AFFINE_CIPHER_SPEC: FormulaSpec = {
  id: "affine-cipher",
  fields: [
    { key: "text", defaultValue: "Affine Cipher", kind: "text" },
    { key: "multiplierA", defaultValue: "5" },
    { key: "shiftB", defaultValue: "8" },
  ],
  outputs: [
    { key: "cipherText" },
    { key: "inverseA", format: "integer" },
  ],
  compute: (raw) => {
    const text = inputText(raw, "text");
    const a = cryptoInt(raw, "multiplierA");
    const b = cryptoInt(raw, "shiftB");
    if (a < 1 || a > 25 || gcdNumber(a, 26) !== 1) throw new Error("input");
    const bMod = ((b % 26) + 26) % 26;
    let inverseA = 0;
    for (let cand = 1; cand < 26; cand += 1) {
      if ((a * cand) % 26 === 1) inverseA = cand;
    }
    let out = "";
    for (const ch of text) {
      const code = ch.charCodeAt(0);
      if (code >= 65 && code <= 90) out += String.fromCharCode(65 + (a * (code - 65) + bMod) % 26);
      else if (code >= 97 && code <= 122) out += String.fromCharCode(97 + (a * (code - 97) + bMod) % 26);
      else out += ch;
    }
    return { cipherText: out, inverseA };
  },
};

/** Atbash 字母镜像（A↔Z、a↔z）。 */
export const ATBASH_CIPHER_SPEC: FormulaSpec = {
  id: "atbash-cipher",
  fields: [{ key: "text", defaultValue: "Hello, World!", kind: "text" }],
  outputs: [{ key: "cipherText" }],
  compute: (raw) => {
    const text = inputText(raw, "text");
    let out = "";
    for (const ch of text) {
      const code = ch.charCodeAt(0);
      if (code >= 65 && code <= 90) out += String.fromCharCode(90 - (code - 65));
      else if (code >= 97 && code <= 122) out += String.fromCharCode(122 - (code - 97));
      else out += ch;
    }
    return { cipherText: out };
  },
};

/** 栅栏换位密码（之字形按行走线后逐行读出）。 */
export const RAIL_FENCE_SPEC: FormulaSpec = {
  id: "rail-fence",
  fields: [
    { key: "text", defaultValue: "WEAREDISCOVEREDFLEEATONCE", kind: "text" },
    { key: "rails", defaultValue: "3" },
  ],
  outputs: [
    { key: "cipherText" },
    { key: "railCount", format: "integer" },
  ],
  compute: (raw) => {
    const text = inputText(raw, "text");
    const rails = cryptoInt(raw, "rails");
    if (rails < 2 || rails > 20) throw new Error("input");
    const chars = Array.from(text);
    if (rails >= chars.length) return { cipherText: chars.join(""), railCount: rails };
    const rows: string[][] = Array.from({ length: rails }, () => []);
    let row = 0;
    let dir = 1;
    for (const ch of chars) {
      rows[row]?.push(ch);
      if (row + dir < 0 || row + dir >= rails) dir = -dir;
      row += dir;
    }
    return { cipherText: rows.map((r) => r.join("")).join(""), railCount: rails };
  },
};

/** 字母重合指数 IC = Σ c(c−1) / (n(n−1))，用于估计单表代换/维吉尼亚密钥长度。 */
export const INDEX_COINCIDENCE_SPEC: FormulaSpec = {
  id: "index-coincidence",
  fields: [{ key: "text", defaultValue: "The quick brown fox jumps over the lazy dog", kind: "text" }],
  outputs: [
    { key: "letters", format: "integer" },
    { key: "distinctLetters", format: "integer" },
    { key: "indexOfCoincidence" },
  ],
  compute: (raw) => {
    const text = inputText(raw, "text");
    const counts = new Array<number>(26).fill(0);
    for (const ch of text.toUpperCase()) {
      const code = ch.charCodeAt(0);
      if (code >= 65 && code <= 90) counts[code - 65] = (counts[code - 65] ?? 0) + 1;
    }
    let letters = 0;
    let distinctLetters = 0;
    let pairs = 0;
    for (const count of counts) {
      if (count > 0) distinctLetters += 1;
      letters += count;
      pairs += count * (count - 1);
    }
    if (letters < 2) throw new Error("input");
    const indexOfCoincidence = pairs / (letters * (letters - 1));
    ensureFinite(indexOfCoincidence);
    return { letters, distinctLetters, indexOfCoincidence };
  },
};

/** 两个字节的比特汉明距离（XOR 后 1 的个数）。 */
export const BIT_HAMMING_SPEC: FormulaSpec = {
  id: "bit-hamming",
  fields: [
    { key: "byteA", defaultValue: "170", inputMode: "numeric" },
    { key: "byteB", defaultValue: "85", inputMode: "numeric" },
  ],
  outputs: [
    { key: "hammingDistance", format: "integer" },
    { key: "commonBits", format: "integer" },
  ],
  compute: (raw) => {
    const a = cryptoInt(raw, "byteA");
    const b = cryptoInt(raw, "byteB");
    if (a < 0 || a > 255 || b < 0 || b > 255) throw new Error("input");
    let x = a ^ b;
    let distance = 0;
    for (let i = 0; i < 8; i += 1) {
      distance += x & 1;
      x >>= 1;
    }
    return { hammingDistance: distance, commonBits: 8 - distance };
  },
};

/** CRC-32（IEEE 802.3 反射多项式 0xEDB88320，UTF-8 字节）。 */
export const CRC32_CHECKSUM_SPEC: FormulaSpec = {
  id: "crc32-checksum",
  fields: [{ key: "text", defaultValue: "123456789", kind: "text" }],
  outputs: [
    { key: "crc32Hex" },
    { key: "crc32Decimal", format: "integer" },
  ],
  compute: (raw) => {
    const text = inputText(raw, "text");
    const bytes = new TextEncoder().encode(text);
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i += 1) {
      crc ^= bytes[i] ?? 0;
      for (let k = 0; k < 8; k += 1) {
        crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
      }
    }
    const value = (crc ^ 0xffffffff) >>> 0;
    return { crc32Hex: value.toString(16).padStart(8, "0"), crc32Decimal: value };
  },
};

/** AES 有限域 GF(2⁸) 乘法，既约多项式 x⁸+x⁴+x³+x+1（0x11B）。 */
export const GF256_MULTIPLY_SPEC: FormulaSpec = {
  id: "gf256-multiply",
  fields: [
    { key: "a", defaultValue: "87", inputMode: "numeric" },
    { key: "b", defaultValue: "131", inputMode: "numeric" },
  ],
  outputs: [
    { key: "product", format: "integer" },
    { key: "productHex" },
  ],
  compute: (raw) => {
    const a = cryptoInt(raw, "a");
    const b = cryptoInt(raw, "b");
    if (a < 0 || a > 255 || b < 0 || b > 255) throw new Error("input");
    let x = a;
    let y = b;
    let result = 0;
    for (let i = 0; i < 8; i += 1) {
      if (y & 1) result ^= x;
      const carry = x & 0x80;
      x = (x << 1) & 0xff;
      if (carry) x ^= 0x1b;
      y >>= 1;
    }
    const product = result & 0xff;
    return { product, productHex: product.toString(16).padStart(2, "0") };
  },
};

/** 中国剩余定理（三个两两互素的模数，求 [0, M) 内唯一解）。 */
export const CHINESE_REMAINDER_SPEC: FormulaSpec = {
  id: "chinese-remainder",
  fields: [
    { key: "a1", defaultValue: "2" },
    { key: "m1", defaultValue: "3" },
    { key: "a2", defaultValue: "3" },
    { key: "m2", defaultValue: "5" },
    { key: "a3", defaultValue: "2" },
    { key: "m3", defaultValue: "7" },
  ],
  outputs: [
    { key: "solution", format: "integer" },
    { key: "modulus", format: "integer" },
  ],
  compute: (raw) => {
    const pairs: Array<[number, number]> = [
      [cryptoInt(raw, "a1"), cryptoInt(raw, "m1")],
      [cryptoInt(raw, "a2"), cryptoInt(raw, "m2")],
      [cryptoInt(raw, "a3"), cryptoInt(raw, "m3")],
    ];
    let total = 0n;
    let modulus = 1n;
    for (let i = 0; i < pairs.length; i += 1) {
      const [a, m] = pairs[i]!;
      if (m < 2 || a < 0 || a >= m) throw new Error("input");
      for (let j = 0; j < i; j += 1) {
        if (gcdNumber(m, pairs[j]![1]) !== 1) throw new Error("input");
      }
      modulus *= BigInt(m);
    }
    if (modulus > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("toolarge");
    for (const [a, m] of pairs) {
      const mi = modulus / BigInt(m);
      const inv = inverseModBig(mi % BigInt(m), BigInt(m));
      total += BigInt(a) * mi * inv;
    }
    const solution = ((total % modulus) + modulus) % modulus;
    return { solution: Number(solution), modulus: Number(modulus) };
  },
};

/** 有界（≤ 10¹²）整数的确定性试除素性检验与最小因子。 */
export const PRIME_CHECK_SPEC: FormulaSpec = {
  id: "prime-check",
  fields: [{ key: "n", defaultValue: "97", inputMode: "numeric" }],
  outputs: [
    { key: "isPrime", format: "integer" },
    { key: "smallestFactor", format: "integer" },
  ],
  compute: (raw) => {
    const n = cryptoInt(raw, "n");
    if (n < 0 || n > 1_000_000_000_000) throw new Error("input");
    if (n < 2) return { isPrime: 0, smallestFactor: 0 };
    if (n === 2 || n === 3) return { isPrime: 1, smallestFactor: n };
    let factor = 0;
    if (n % 2 === 0) factor = 2;
    else if (n % 3 === 0) factor = 3;
    else {
      for (let d = 5; d * d <= n; d += 6) {
        if (n % d === 0) {
          factor = d;
          break;
        }
        if (n % (d + 2) === 0) {
          factor = d + 2;
          break;
        }
      }
    }
    if (factor === 0) return { isPrime: 1, smallestFactor: n };
    return { isPrime: 0, smallestFactor: factor };
  },
};

/** 欧拉 φ 函数与不同素因子个数（n ≤ 10¹²）。 */
export const EULER_TOTIENT_SPEC: FormulaSpec = {
  id: "euler-totient",
  fields: [{ key: "n", defaultValue: "36", inputMode: "numeric" }],
  outputs: [
    { key: "totient", format: "integer" },
    { key: "distinctPrimes", format: "integer" },
  ],
  compute: (raw) => {
    const n = cryptoInt(raw, "n");
    if (n < 1 || n > 1_000_000_000_000) throw new Error("input");
    const primes = distinctPrimeFactors(n);
    let phi = n;
    for (const p of primes) phi = (phi / p) * (p - 1);
    return { totient: phi, distinctPrimes: primes.length };
  },
};

/** 模乘法阶：最小的 k ≥ 1 使 a^k ≡ 1 (mod m)，要求 gcd(a, m) = 1。 */
export const MULTIPLICATIVE_ORDER_SPEC: FormulaSpec = {
  id: "multiplicative-order",
  fields: [
    { key: "a", defaultValue: "2" },
    { key: "modulus", defaultValue: "9" },
  ],
  outputs: [
    { key: "order", format: "integer" },
    { key: "phi", format: "integer" },
  ],
  compute: (raw) => {
    const a = cryptoInt(raw, "a");
    const modulus = cryptoInt(raw, "modulus");
    if (modulus < 2 || modulus > 1_000_000_000) throw new Error("input");
    const m = BigInt(modulus);
    const aMod = ((BigInt(a) % m) + m) % m;
    if (aMod === 0n || gcdNumber(Number(aMod), modulus) !== 1) throw new Error("input");
    const phi = eulerPhi(modulus);
    let order = phi;
    for (const q of distinctPrimeFactors(phi)) {
      while (order % q === 0 && powModBig(aMod, BigInt(order / q), m) === 1n) {
        order /= q;
      }
    }
    return { order, phi };
  },
};

/** PKCS#7 填充：块大小 1–255，数据长度已整除时整块填充。 */
export const PKCS7_PADDING_SPEC: FormulaSpec = {
  id: "pkcs7-padding",
  fields: [
    { key: "dataLength", defaultValue: "20", inputMode: "numeric" },
    { key: "blockSize", defaultValue: "16", inputMode: "numeric" },
  ],
  outputs: [
    { key: "paddingLength", format: "integer" },
    { key: "paddedLength", format: "integer" },
    { key: "blocks", format: "integer" },
  ],
  compute: (raw) => {
    const dataLength = cryptoInt(raw, "dataLength");
    const blockSize = cryptoInt(raw, "blockSize");
    if (dataLength < 0 || blockSize < 1 || blockSize > 255) throw new Error("input");
    const paddingLength = blockSize - (dataLength % blockSize);
    const paddedLength = dataLength + paddingLength;
    if (!Number.isSafeInteger(paddedLength)) throw new Error("toolarge");
    return { paddingLength, paddedLength, blocks: paddedLength / blockSize };
  },
};

/** 文本 UTF-8 字节的经验熵（bits/byte，最大 8）。 */
export const BYTE_ENTROPY_SPEC: FormulaSpec = {
  id: "byte-entropy",
  fields: [{ key: "text", defaultValue: "hello entropy", kind: "text" }],
  outputs: [
    { key: "byteLength", format: "integer" },
    { key: "distinctBytes", format: "integer" },
    { key: "entropyBitsPerByte" },
  ],
  compute: (raw) => {
    const text = inputText(raw, "text");
    const bytes = new TextEncoder().encode(text);
    const counts = new Array<number>(256).fill(0);
    for (const byte of bytes) counts[byte] = (counts[byte] ?? 0) + 1;
    let distinctBytes = 0;
    let entropyBitsPerByte = 0;
    for (const count of counts) {
      if (count === 0) continue;
      distinctBytes += 1;
      const p = count / bytes.length;
      entropyBitsPerByte -= p * Math.log2(p);
    }
    ensureFinite(entropyBitsPerByte);
    return { byteLength: bytes.length, distinctBytes, entropyBitsPerByte };
  },
};

/** 编码与字母频率公式（批次 35）。 */

const BASE64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function encodeBase64(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] ?? 0;
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    const triple = (b0 << 16) | ((b1 ?? 0) << 8) | (b2 ?? 0);
    out += BASE64_ALPHABET[(triple >> 18) & 63] ?? "";
    out += BASE64_ALPHABET[(triple >> 12) & 63] ?? "";
    out += b1 === undefined ? "=" : (BASE64_ALPHABET[(triple >> 6) & 63] ?? "");
    out += b2 === undefined ? "=" : (BASE64_ALPHABET[triple & 63] ?? "");
  }
  return out;
}

export const BYTE_ENCODING_SPEC: FormulaSpec = {
  id: "byte-encoding",
  fields: [{ key: "text", defaultValue: "Hello, 世界", kind: "text" }],
  outputs: [
    { key: "hex" },
    { key: "base64" },
    { key: "byteLength", format: "integer" },
  ],
  compute: (raw) => {
    const text = inputText(raw, "text");
    const bytes = new TextEncoder().encode(text);
    let hex = "";
    for (const byte of bytes) hex += byte.toString(16).padStart(2, "0");
    return { hex, base64: encodeBase64(bytes), byteLength: bytes.length };
  },
};

export const LETTER_FREQUENCY_SPEC: FormulaSpec = {
  id: "letter-frequency",
  fields: [{ key: "text", defaultValue: "The quick brown fox jumps over the lazy dog", kind: "text" }],
  outputs: [
    { key: "topLetter" },
    { key: "topCount", format: "integer" },
    { key: "totalLetters", format: "integer" },
    { key: "letterEntropy" },
  ],
  compute: (raw) => {
    const text = inputText(raw, "text").toUpperCase();
    const counts = new Array<number>(26).fill(0);
    let totalLetters = 0;
    for (const ch of text) {
      const code = ch.charCodeAt(0);
      if (code >= 65 && code <= 90) {
        counts[code - 65] = (counts[code - 65] ?? 0) + 1;
        totalLetters += 1;
      }
    }
    if (totalLetters === 0) throw new Error("input");
    let topIndex = 0;
    let topCount = 0;
    counts.forEach((count, index) => {
      if (count > topCount) {
        topCount = count;
        topIndex = index;
      }
    });
    let letterEntropy = 0;
    for (const count of counts) {
      if (count === 0) continue;
      const p = count / totalLetters;
      letterEntropy -= p * Math.log2(p);
    }
    ensureFinite(letterEntropy);
    return {
      topLetter: String.fromCharCode(65 + topIndex),
      topCount,
      totalLetters,
      letterEntropy,
    };
  },
};

/** SHAKE256（Keccak-f[1600] 海绵结构，rate 136 字节，域分隔 0x1F，批次 36）。 */

const KECCAK_MASK = (1n << 64n) - 1n;
const KECCAK_ROUND_CONSTANTS: readonly bigint[] = [
  0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an, 0x8000000080008000n,
  0x000000000000808bn, 0x0000000080000001n, 0x8000000080008081n, 0x8000000000008009n,
  0x000000000000008an, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
  0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n,
  0x8000000000008002n, 0x8000000000000080n, 0x000000000000800an, 0x800000008000000an,
  0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n,
];
/** 旋转偏移 r[x][y]，按 x + 5y 排列。 */
const KECCAK_ROTATION: readonly number[] = [
  0, 1, 62, 28, 27,
  36, 44, 6, 55, 20,
  3, 10, 43, 25, 39,
  41, 45, 15, 21, 8,
  18, 2, 61, 56, 14,
];

function keccakRotate(value: bigint, shift: number): bigint {
  if (shift === 0) return value & KECCAK_MASK;
  const s = BigInt(shift);
  return ((value << s) | (value >> (64n - s))) & KECCAK_MASK;
}

function keccakPermute(state: bigint[]): void {
  const b = new Array<bigint>(25).fill(0n);
  const c = new Array<bigint>(5).fill(0n);
  const d = new Array<bigint>(5).fill(0n);
  for (let round = 0; round < 24; round += 1) {
    // θ
    for (let x = 0; x < 5; x += 1) {
      c[x] = (state[x] ?? 0n) ^ (state[x + 5] ?? 0n) ^ (state[x + 10] ?? 0n) ^ (state[x + 15] ?? 0n) ^ (state[x + 20] ?? 0n);
    }
    for (let x = 0; x < 5; x += 1) {
      d[x] = (c[(x + 4) % 5] ?? 0n) ^ keccakRotate(c[(x + 1) % 5] ?? 0n, 1);
      for (let y = 0; y < 5; y += 1) {
        const index = x + 5 * y;
        state[index] = (state[index] ?? 0n) ^ (d[x] ?? 0n);
      }
    }
    // ρ 与 π
    for (let x = 0; x < 5; x += 1) {
      for (let y = 0; y < 5; y += 1) {
        const source = x + 5 * y;
        const target = y + 5 * ((2 * x + 3 * y) % 5);
        b[target] = keccakRotate(state[source] ?? 0n, KECCAK_ROTATION[source] ?? 0);
      }
    }
    // χ
    for (let x = 0; x < 5; x += 1) {
      for (let y = 0; y < 5; y += 1) {
        const current = b[x + 5 * y] ?? 0n;
        const next1 = b[((x + 1) % 5) + 5 * y] ?? 0n;
        const next2 = b[((x + 2) % 5) + 5 * y] ?? 0n;
        state[x + 5 * y] = current ^ ((~next1 & KECCAK_MASK) & next2);
      }
    }
    // ι
    state[0] = (state[0] ?? 0n) ^ (KECCAK_ROUND_CONSTANTS[round] ?? 0n);
  }
}

/** Keccak 海绵：吸收消息块后按需挤出 outputBytes 字节。 */
function keccakSponge(rateBytes: number, suffix: number, message: Uint8Array, outputBytes: number): Uint8Array {
  const state = new Array<bigint>(25).fill(0n);
  const absorbBlock = (block: Uint8Array): void => {
    for (let i = 0; i < rateBytes; i += 1) {
      const lane = Math.floor(i / 8);
      const shift = BigInt((i % 8) * 8);
      state[lane] = (state[lane] ?? 0n) ^ (BigInt(block[i] ?? 0) << shift);
    }
    keccakPermute(state);
  };
  let offset = 0;
  while (message.length - offset >= rateBytes) {
    absorbBlock(message.subarray(offset, offset + rateBytes));
    offset += rateBytes;
  }
  const finalBlock = new Uint8Array(rateBytes);
  finalBlock.set(message.subarray(offset));
  const padIndex = message.length - offset;
  finalBlock[padIndex] = (finalBlock[padIndex] ?? 0) ^ suffix;
  finalBlock[rateBytes - 1] = (finalBlock[rateBytes - 1] ?? 0) ^ 0x80;
  absorbBlock(finalBlock);
  const output = new Uint8Array(outputBytes);
  let outPos = 0;
  while (outPos < outputBytes) {
    for (let i = 0; i < rateBytes && outPos < outputBytes; i += 1) {
      const lane = state[Math.floor(i / 8)] ?? 0n;
      output[outPos] = Number((lane >> BigInt((i % 8) * 8)) & 0xffn);
      outPos += 1;
    }
    if (outPos < outputBytes) keccakPermute(state);
  }
  return output;
}

export const SHAKE256_XOF_SPEC: FormulaSpec = {
  id: "shake256-xof",
  fields: [
    { key: "text", defaultValue: "abc", kind: "text" },
    { key: "outputBytes", defaultValue: "32" },
  ],
  outputs: [
    { key: "digestHex" },
    { key: "outputBits", format: "integer" },
    { key: "inputBytes", format: "integer" },
  ],
  compute: (raw) => {
    const text = raw["text"] ?? "";
    const outputBytes = inputNumber(raw, "outputBytes");
    if (!Number.isInteger(outputBytes) || outputBytes < 1 || outputBytes > 512) throw new Error("input");
    const bytes = new TextEncoder().encode(text);
    const digest = keccakSponge(136, 0x1f, bytes, outputBytes);
    let digestHex = "";
    for (const byte of digest) digestHex += byte.toString(16).padStart(2, "0");
    return { digestHex, outputBits: outputBytes * 8, inputBytes: bytes.length };
  },
};
