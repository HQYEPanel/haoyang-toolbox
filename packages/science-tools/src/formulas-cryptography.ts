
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
