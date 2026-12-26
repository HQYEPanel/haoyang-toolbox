/**
 * 零知识证明与格基演示（纯函数）：
 * - Schnorr 交互证明：小型固定群（p=23, q=11, g=2）上的可复现教学 transcript，验证 g^s ≡ t·y^c (mod p)；
 * - 二维格基 Gauss（Lagrange–Gauss）约简：逐步记录交换与减去整数倍的操作。
 * 仅用于教学，不具备生产密码学安全性。
 */

/** Schnorr 教学用小型固定群：p = 23，q = 11（q | p−1），g = 2（阶为 q）。 */
export const SCHNORR_GROUP = { p: 23, q: 11, g: 2 } as const;

/** 模幂（非负整数指数，结果在 0..mod−1）；mod 与指数须为非负整数。 */
export function powMod(base: number, exponent: number, mod: number): number {
  if (!Number.isInteger(base) || !Number.isInteger(exponent) || !Number.isInteger(mod) || mod <= 0 || exponent < 0) {
    throw new Error("input");
  }
  let result = 1 % mod;
  let b = ((base % mod) + mod) % mod;
  let e = exponent;
  while (e > 0) {
    if (e & 1) result = (result * b) % mod;
    b = (b * b) % mod;
    e = Math.floor(e / 2);
  }
  return result;
}

export interface SchnorrInput {
  /** 私钥 x（0..q−1） */
  x: number;
  /** 随机数 k（0..q−1） */
  k: number;
  /** 挑战 c（0..q−1） */
  c: number;
  /** 是否篡改响应（s 改为 s+1）用于演示验证失败 */
  tamper: boolean;
}

export interface SchnorrTranscript {
  p: number;
  q: number;
  g: number;
  x: number;
  k: number;
  c: number;
  /** 公钥 y = g^x mod p */
  y: number;
  /** 承诺 t = g^k mod p */
  t: number;
  /** 响应 s = (k + c·x) mod q */
  s: number;
  /** 实际用于验证的响应（篡改时为 (s+1) mod q） */
  effectiveS: number;
  /** 等式左边 g^effectiveS mod p */
  left: number;
  /** 等式右边 t · y^c mod p */
  right: number;
  verified: boolean;
}

/** 生成 Schnorr 教学 transcript 并验证 g^s ≡ t·y^c (mod p)。参数须为 0..q−1 的整数。 */
export function schnorrTranscript(input: SchnorrInput): SchnorrTranscript {
  const { p, q, g } = SCHNORR_GROUP;
  const { x, k, c, tamper } = input;
  for (const value of [x, k, c]) {
    if (!Number.isInteger(value) || value < 0 || value >= q) throw new Error("input");
  }
  const y = powMod(g, x, p);
  const t = powMod(g, k, p);
  const s = (k + c * x) % q;
  const effectiveS = tamper ? (s + 1) % q : s;
  const left = powMod(g, effectiveS, p);
  const right = (t * powMod(y, c, p)) % p;
  return { p, q, g, x, k, c, y, t, s, effectiveS, left, right, verified: left === right };
}

export interface Vec2 {
  x: number;
  y: number;
}

export interface GaussStep {
  /** swap：交换两向量；reduce：b2 ← b2 − mu·b1 */
  op: "swap" | "reduce";
  /** reduce 时的整数倍 mu（swap 时为 0） */
  mu: number;
  b1: Vec2;
  b2: Vec2;
}

export interface GaussResult {
  /** 约简后的基 [b1, b2]，b1 为最短向量 */
  reduced: [Vec2, Vec2];
  steps: GaussStep[];
  /** 基的行列式绝对值（基本平行四边形面积） */
  determinant: number;
  /** 迭代步数（交换与减法合计） */
  iterations: number;
  /** 最短向量平方长度 */
  shortestNormSquared: number;
}

function isLatticeCoord(value: number): boolean {
  return Number.isInteger(value) && Math.abs(value) <= 1e6;
}

/**
 * 二维格基的 Lagrange–Gauss 约简。
 * 输入须为非零、线性无关的整数向量（|坐标| ≤ 1e6），否则抛 "input"。
 */
export function gaussReduce(b1: Vec2, b2: Vec2): GaussResult {
  if (!isLatticeCoord(b1.x) || !isLatticeCoord(b1.y) || !isLatticeCoord(b2.x) || !isLatticeCoord(b2.y)) {
    throw new Error("input");
  }
  const determinant = b1.x * b2.y - b1.y * b2.x;
  if (determinant === 0) throw new Error("input");
  let v1: Vec2 = { x: b1.x, y: b1.y };
  let v2: Vec2 = { x: b2.x, y: b2.y };
  const norm1 = (v: Vec2): number => v.x * v.x + v.y * v.y;
  const steps: GaussStep[] = [];
  for (let guard = 0; guard < 1000; guard += 1) {
    if (norm1(v2) < norm1(v1)) {
      [v1, v2] = [v2, v1];
      steps.push({ op: "swap", mu: 0, b1: { ...v1 }, b2: { ...v2 } });
    }
    const denom = norm1(v1);
    if (denom === 0) throw new Error("input");
    const mu = Math.round((v1.x * v2.x + v1.y * v2.y) / denom);
    if (mu === 0) {
      return {
        reduced: [{ ...v1 }, { ...v2 }],
        steps,
        determinant: Math.abs(determinant),
        iterations: steps.length,
        shortestNormSquared: norm1(v1),
      };
    }
    v2 = { x: v2.x - mu * v1.x, y: v2.y - mu * v1.y };
    steps.push({ op: "reduce", mu, b1: { ...v1 }, b2: { ...v2 } });
  }
  throw new Error("toolarge");
}
