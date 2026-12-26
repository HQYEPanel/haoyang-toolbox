/**
 * 小整数 RSA 教学实验（纯函数）：
 * 由小素数 p、q 与公钥指数 e 计算 n、φ(n)、私钥指数 d，并验证加解密一致性。
 * 教学裸 RSA（无填充），不安全，不用于真实消息加密。
 */

/** 教学实验中允许的最大素数。 */
export const RSA_MAX_PRIME = 1000000;

/** 试除法判断素数（n ≤ 1e6 级别时足够快）。 */
export function isPrimeTrial(n: number): boolean {
  if (!Number.isInteger(n) || n < 2) return false;
  if (n % 2 === 0) return n === 2;
  if (n % 3 === 0) return n === 3;
  for (let d = 5; d * d <= n; d += 6) {
    if (n % d === 0 || n % (d + 2) === 0) return false;
  }
  return true;
}

function modPowBig(base: bigint, exponent: bigint, mod: bigint): bigint {
  let result = 1n;
  let b = base % mod;
  if (b < 0n) b += mod;
  let e = exponent;
  while (e > 0n) {
    if (e & 1n) result = (result * b) % mod;
    b = (b * b) % mod;
    e >>= 1n;
  }
  return result;
}

function modInverseBig(a: bigint, mod: bigint): bigint | null {
  let t = 0n;
  let newT = 1n;
  let r = mod;
  let newR = ((a % mod) + mod) % mod;
  while (newR !== 0n) {
    const q = r / newR;
    [t, newT] = [newT, t - q * newT];
    [r, newR] = [newR, r - q * newR];
  }
  if (r !== 1n) return null;
  return ((t % mod) + mod) % mod;
}

export interface RsaLabResult {
  p: number;
  q: number;
  e: number;
  n: number;
  phi: number;
  d: number;
  message: number;
  ciphertext: number;
  decrypted: number;
  /** 解密结果是否等于原文 */
  consistent: boolean;
  /** e·d mod φ(n)，应为 1 */
  productMod: number;
}

/**
 * 计算小整数 RSA 参数并验证 m^(e·d) ≡ m (mod n)。
 * 错误码：notPrimeP / notPrimeQ / samePrime / primeTooLarge / expRange / expCoprime / messageRange / input。
 */
export function rsaLab(p: number, q: number, e: number, message: number): RsaLabResult {
  if (![p, q, e, message].every((value) => Number.isInteger(value))) throw new Error("input");
  if (p > RSA_MAX_PRIME || q > RSA_MAX_PRIME) throw new Error("primeTooLarge");
  if (!isPrimeTrial(p)) throw new Error("notPrimeP");
  if (!isPrimeTrial(q)) throw new Error("notPrimeQ");
  if (p === q) throw new Error("samePrime");
  const n = p * q;
  const phi = (p - 1) * (q - 1);
  if (e <= 1 || e >= phi) throw new Error("expRange");
  if (gcdNumber(e, phi) !== 1) throw new Error("expCoprime");
  if (message < 0 || message >= n) throw new Error("messageRange");
  const bigE = BigInt(e);
  const bigPhi = BigInt(phi);
  const dBig = modInverseBig(bigE, bigPhi);
  if (dBig === null) throw new Error("expCoprime");
  const bigN = BigInt(n);
  const ciphertextBig = modPowBig(BigInt(message), bigE, bigN);
  const decryptedBig = modPowBig(ciphertextBig, dBig, bigN);
  const productMod = Number((bigE * dBig) % bigPhi);
  const d = Number(dBig);
  const ciphertext = Number(ciphertextBig);
  const decrypted = Number(decryptedBig);
  return {
    p,
    q,
    e,
    n,
    phi,
    d,
    message,
    ciphertext,
    decrypted,
    consistent: decrypted === message,
    productMod,
  };
}

function gcdNumber(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    [x, y] = [y, x % y];
  }
  return x;
}
