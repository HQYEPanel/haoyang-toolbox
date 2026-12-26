/**
 * Shamir 阈值共享教学演示（纯函数）：
 * 在固定有限域 F_257 上使用固定公开系数构造小多项式，生成教学份额，
 * 并用拉格朗日插值在 x=0 处重建秘密。固定公开系数不可保护真实秘密。
 */

import { modInverse } from "./ecc-lab";

export const SHAMIR_FIELD_PRIME = 257;
/** 固定公开的教学多项式系数（a1..a4），按阈值截取前 threshold−1 个。 */
export const SHAMIR_TEACHING_COEFFICIENTS: readonly number[] = [7, 3, 11, 5];
export const SHAMIR_MIN_THRESHOLD = 2;
export const SHAMIR_MAX_THRESHOLD = SHAMIR_TEACHING_COEFFICIENTS.length + 1;
export const SHAMIR_MAX_SHARES = 8;

export interface ShamirShare {
  x: number;
  y: number;
}

function mod(value: number, m: number): number {
  return ((value % m) + m) % m;
}

/** 多项式求值（系数从常数项 a0 起，Horner 法，模 mod）。 */
export function polyEvalMod(coefficients: readonly number[], x: number, mod: number): number {
  let result = 0;
  for (let i = coefficients.length - 1; i >= 0; i -= 1) {
    result = (result * x + (coefficients[i] ?? 0)) % mod;
  }
  return ((result % mod) + mod) % mod;
}

/**
 * 构造教学多项式 f(x) = secret + a1·x + … + a_{k−1}·x^{k−1} (mod 257)。
 * secret 须为 0..256 的整数，threshold 须为 2..5。
 */
export function shamirPolynomial(secret: number, threshold: number): number[] {
  if (!Number.isInteger(secret) || secret < 0 || secret >= SHAMIR_FIELD_PRIME) throw new Error("input");
  if (!Number.isInteger(threshold) || threshold < SHAMIR_MIN_THRESHOLD || threshold > SHAMIR_MAX_THRESHOLD) {
    throw new Error("input");
  }
  return [secret, ...SHAMIR_TEACHING_COEFFICIENTS.slice(0, threshold - 1)];
}

/** 生成份额 (x, f(x) mod 257)，x = 1..count；count 须为 threshold..8。 */
export function shamirShares(secret: number, threshold: number, count: number): ShamirShare[] {
  if (!Number.isInteger(count) || count < threshold || count > SHAMIR_MAX_SHARES) throw new Error("input");
  const coefficients = shamirPolynomial(secret, threshold);
  const shares: ShamirShare[] = [];
  for (let x = 1; x <= count; x += 1) {
    shares.push({ x, y: polyEvalMod(coefficients, x, SHAMIR_FIELD_PRIME) });
  }
  return shares;
}

export interface LagrangeTerm {
  x: number;
  y: number;
  /** ∏_{j≠i} (0 − x_j) mod p */
  numerator: number;
  /** ∏_{j≠i} (x_i − x_j) mod p */
  denominator: number;
  /** denominator 的模逆 */
  inverse: number;
  /** 拉格朗日基在 0 处的取值 l_i(0) = numerator · inverse mod p */
  weight: number;
  /** y_i · weight mod p */
  contribution: number;
}

function validateShares(shares: readonly ShamirShare[]): void {
  const seen = new Set<number>();
  for (const share of shares) {
    if (
      !Number.isInteger(share.x) ||
      !Number.isInteger(share.y) ||
      share.x < 0 ||
      share.x >= SHAMIR_FIELD_PRIME ||
      share.y < 0 ||
      share.y >= SHAMIR_FIELD_PRIME
    ) {
      throw new Error("input");
    }
    if (seen.has(share.x)) throw new Error("input");
    seen.add(share.x);
  }
}

/** 计算各份额在 x=0 处的拉格朗日基权重与贡献（空列表返回 []，重复 x 抛 "input"）。 */
export function lagrangeTermsAtZero(shares: readonly ShamirShare[]): LagrangeTerm[] {
  validateShares(shares);
  const p = SHAMIR_FIELD_PRIME;
  return shares.map((share, i) => {
    let numerator = 1;
    let denominator = 1;
    for (let j = 0; j < shares.length; j += 1) {
      if (i === j) continue;
      const other = shares[j]!;
      numerator = mod(numerator * -other.x, p);
      denominator = mod(denominator * (share.x - other.x), p);
    }
    const inverse = modInverse(denominator, p);
    if (inverse === null) throw new Error("input");
    const weight = mod(numerator * inverse, p);
    const contribution = mod(share.y * weight, p);
    return { x: share.x, y: share.y, numerator, denominator, inverse, weight, contribution };
  });
}

/** 拉格朗日插值求 f(0) mod 257；空份额返回 null，重复 x 抛 "input"。 */
export function lagrangeAtZero(shares: readonly ShamirShare[]): number | null {
  if (shares.length === 0) return null;
  const terms = lagrangeTermsAtZero(shares);
  const sum = terms.reduce((acc, term) => acc + term.contribution, 0);
  return sum % SHAMIR_FIELD_PRIME;
}
