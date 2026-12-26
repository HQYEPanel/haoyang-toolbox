import { describe, expect, it } from "vitest";
import {
  AES_SBOX,
  addFinite,
  addReal,
  aesExpandKey,
  aesTrace,
  bytesToHex,
  chacha20Block,
  curveOrder,
  gaussReduce,
  hexToBytes,
  isOnCurveFinite,
  isOnCurveReal,
  listCurvePoints,
  mulFinite,
  pointOrder,
  rsaLab,
  schnorrTranscript,
  shamirShares,
  lagrangeAtZero,
  lagrangeTermsAtZero,
  shamirPolynomial,
} from "./index";

describe("ecc-lab: real and finite-field point arithmetic", () => {
  it("adds and doubles points on the real curve", () => {
    expect(isOnCurveReal({ x: 0, y: 1 }, -1, 1)).toBe(true);
    expect(isOnCurveReal({ x: 1, y: 0 }, -1, 1)).toBe(false);
    const sum = addReal({ x: 0, y: 1 }, { x: 1, y: 1 }, -1, 1);
    expect(sum?.x).toBeCloseTo(-1, 10);
    expect(sum?.y).toBeCloseTo(-1, 10);
    const doubled = addReal({ x: 0, y: 1 }, { x: 0, y: 1 }, -1, 1);
    expect(doubled?.x).toBeCloseTo(0.25, 10);
    expect(doubled?.y).toBeCloseTo(-0.875, 10);
    // 互为相反数的点相加得到无穷远点（null）
    expect(addReal({ x: 0, y: 1 }, { x: 0, y: -1 }, -1, 1)).toBeNull();
    expect(addReal(null, { x: 0, y: 1 }, -1, 1)).toEqual({ x: 0, y: 1 });
    expect(() => addReal({ x: 1, y: 2 }, null, -1, 1)).toThrow("input");
  });

  it("enumerates F_17 points and computes additions, scalar multiples and orders", () => {
    const points = listCurvePoints(2, 3, 17);
    expect(points).toHaveLength(21); // 仿射点 21 + 无穷远点 = 22
    expect(curveOrder(2, 3, 17)).toBe(22);
    expect(isOnCurveFinite({ x: 2, y: 7 }, 2, 3, 17)).toBe(true);
    expect(isOnCurveFinite({ x: 2, y: 8 }, 2, 3, 17)).toBe(false);
    expect(addFinite({ x: 2, y: 7 }, { x: 5, y: 6 }, 2, 3, 17)).toEqual({ x: 12, y: 2 });
    expect(addFinite({ x: 2, y: 7 }, { x: 2, y: 7 }, 2, 3, 17)).toEqual({ x: 14, y: 15 });
    expect(mulFinite(3, { x: 2, y: 7 }, 2, 3, 17)).toEqual({ x: 9, y: 11 });
    expect(mulFinite(5, { x: 2, y: 7 }, 2, 3, 17)).toEqual({ x: 13, y: 13 });
    expect(mulFinite(0, { x: 2, y: 7 }, 2, 3, 17)).toBeNull();
    expect(mulFinite(22, { x: 2, y: 7 }, 2, 3, 17)).toBeNull();
    expect(pointOrder({ x: 2, y: 7 }, 2, 3, 17)).toBe(22);
    expect(pointOrder({ x: 3, y: 6 }, 2, 3, 17)).toBe(11);
    expect(pointOrder({ x: 16, y: 0 }, 2, 3, 17)).toBe(2);
    // 自加 y=0 的点（二阶点）得到无穷远点
    expect(addFinite({ x: 16, y: 0 }, { x: 16, y: 0 }, 2, 3, 17)).toBeNull();
  });

  it("rejects singular curves, composite moduli and oversized primes", () => {
    expect(() => listCurvePoints(0, 0, 17)).toThrow("singular");
    expect(() => listCurvePoints(2, 3, 15)).toThrow("input");
    expect(() => listCurvePoints(2, 3, 2)).toThrow("input");
    expect(() => listCurvePoints(2, 3, 101)).toThrow("toolarge");
    expect(() => mulFinite(-1, { x: 2, y: 7 }, 2, 3, 17)).toThrow("input");
    expect(() => addFinite({ x: 1, y: 1 }, { x: 2, y: 7 }, 2, 3, 17)).toThrow("input");
  });
});

describe("block-cipher-lab: AES-128", () => {
  it("builds the standard S-box and matches FIPS-197 key expansion", () => {
    expect(AES_SBOX[0x00]).toBe(0x63);
    expect(AES_SBOX[0x01]).toBe(0x7c);
    expect(AES_SBOX[0x53]).toBe(0xed);
    const roundKeys = aesExpandKey(hexToBytes("2b7e151628aed2a6abf7158809cf4f3c"));
    expect(roundKeys).toHaveLength(11);
    expect(bytesToHex(roundKeys[1]!)).toBe("a0fafe1788542cb123a339392a6c7605");
    expect(bytesToHex(roundKeys[10]!)).toBe("d014f9a8c9ee2589e13f0cc8b6630ca6");
  });

  it("matches FIPS-197 Appendix C.1 ciphertext and intermediate states", () => {
    const trace = aesTrace(hexToBytes("00112233445566778899aabbccddeeff"), hexToBytes("000102030405060708090a0b0c0d0e0f"));
    expect(bytesToHex(trace.initialState)).toBe("00102030405060708090a0b0c0d0e0f0");
    expect(trace.rounds).toHaveLength(10);
    expect(bytesToHex(trace.rounds[0]!.subBytes)).toBe("63cab7040953d051cd60e0e7ba70e18c");
    expect(bytesToHex(trace.rounds[0]!.shiftRows)).toBe("6353e08c0960e104cd70b751bacad0e7");
    expect(trace.rounds[0]!.mixColumns).not.toBeNull();
    expect(trace.rounds[9]!.mixColumns).toBeNull();
    expect(bytesToHex(trace.ciphertext)).toBe("69c4e0d86a7b0430d8cdb78070b4c55a");
    // 末轮状态（AddRoundKey 之后）即密文
    expect(bytesToHex(trace.rounds[9]!.addRoundKey)).toBe("69c4e0d86a7b0430d8cdb78070b4c55a");
  });

  it("rejects malformed hex and block/key sizes", () => {
    expect(() => hexToBytes("00xz")).toThrow("input");
    expect(() => hexToBytes("abc")).toThrow("input");
    expect(hexToBytes("0011", 2)).toEqual([0x00, 0x11]);
    expect(() => hexToBytes("0011", 4)).toThrow("input");
    expect(() => aesTrace(new Array(15).fill(0), new Array(16).fill(0))).toThrow("input");
    expect(() => aesExpandKey(new Array(15).fill(0))).toThrow("input");
  });
});

describe("block-cipher-lab: ChaCha20 block", () => {
  it("matches the RFC 8439 section 2.3.2 block vector", () => {
    const key = hexToBytes("000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f");
    const nonce = hexToBytes("000000090000004a00000000");
    const trace = chacha20Block(key, 1, nonce);
    expect(trace.rounds).toHaveLength(10);
    expect(trace.rounds[9]).toEqual([
      0x837778ab, 0xe238d763, 0xa67ae21e, 0x5950bb2f,
      0xc4f2d0c7, 0xfc62bb2f, 0x8fa018fc, 0x3f5ec7b7,
      0x335271c2, 0xf29489f3, 0xeabda8fc, 0x82e46ebd,
      0xd19c12b4, 0xb04e16de, 0x9e83d0cb, 0x4e3c50a2,
    ]);
    expect(trace.finalState.slice(0, 4)).toEqual([0xe4e7f110, 0x15593bd1, 0x1fdd0f50, 0xc47120a3]);
    expect(trace.finalState.slice(12, 16)).toEqual([0xd19c12b5, 0xb94e16de, 0xe883d0cb, 0x4e3c50a2]);
    expect(bytesToHex(trace.block)).toBe(
      "10f1e7e4d13b5915500fdd1fa32071c4c7d1f4c733c068030422aa9ac3d46c4ed2826446079faa0914c2d705d98b02a2b5129cd1de164eb9cbd083e8a2503c4e"
    );
  });

  it("rejects invalid key/nonce/counter", () => {
    const key = new Array(32).fill(0);
    const nonce = new Array(12).fill(0);
    expect(() => chacha20Block(new Array(31).fill(0), 0, nonce)).toThrow("input");
    expect(() => chacha20Block(key, 0, new Array(11).fill(0))).toThrow("input");
    expect(() => chacha20Block(key, -1, nonce)).toThrow("input");
    expect(() => chacha20Block(key, 1.5, nonce)).toThrow("input");
    expect(() => chacha20Block(key, 0x100000000, nonce)).toThrow("input");
  });
});

describe("proof-lattice: Schnorr transcript and Gauss reduction", () => {
  it("verifies the Schnorr equation and detects a tampered response", () => {
    const transcript = schnorrTranscript({ x: 7, k: 4, c: 5, tamper: false });
    expect(transcript).toMatchObject({ p: 23, q: 11, g: 2, y: 13, t: 16, s: 6, left: 18, right: 18, verified: true });
    const tampered = schnorrTranscript({ x: 7, k: 4, c: 5, tamper: true });
    expect(tampered.effectiveS).toBe(7);
    expect(tampered.left).toBe(13);
    expect(tampered.right).toBe(18);
    expect(tampered.verified).toBe(false);
    // 另一个能通过验证的参数组合：x=3, k=9, c=2
    const other = schnorrTranscript({ x: 3, k: 9, c: 2, tamper: false });
    expect(other.verified).toBe(true);
    expect(() => schnorrTranscript({ x: 11, k: 0, c: 0, tamper: false })).toThrow("input");
    expect(() => schnorrTranscript({ x: -1, k: 0, c: 0, tamper: false })).toThrow("input");
  });

  it("reduces 2D lattice bases with Lagrange–Gauss and reports steps", () => {
    const result = gaussReduce({ x: 105, y: 33 }, { x: 74, y: 13 });
    expect(result.reduced).toEqual([{ x: 12, y: -27 }, { x: 31, y: 20 }]);
    expect(result.determinant).toBe(1077);
    expect(result.iterations).toBe(5);
    expect(result.steps.map((step) => step.op)).toEqual(["swap", "reduce", "swap", "reduce", "swap"]);
    expect(result.steps[3]).toMatchObject({ mu: 2 });
    expect(result.shortestNormSquared).toBe(873);
    // 已经约简的基不再变化
    const already = gaussReduce({ x: 1, y: 0 }, { x: 0, y: 1 });
    expect(already.reduced).toEqual([{ x: 1, y: 0 }, { x: 0, y: 1 }]);
    expect(already.iterations).toBe(0);
    // 第一向量比第二向量长时交换
    const swapped = gaussReduce({ x: 0, y: 5 }, { x: 1, y: 0 });
    expect(swapped.reduced).toEqual([{ x: 1, y: 0 }, { x: 0, y: 5 }]);
    expect(() => gaussReduce({ x: 2, y: 4 }, { x: 1, y: 2 })).toThrow("input");
    expect(() => gaussReduce({ x: 1.5, y: 0 }, { x: 0, y: 1 })).toThrow("input");
    expect(() => gaussReduce({ x: 0, y: 0 }, { x: 0, y: 1 })).toThrow("input");
  });
});

describe("rsa-lab: small-integer RSA", () => {
  it("computes the classic p=61, q=53 example", () => {
    const result = rsaLab(61, 53, 17, 65);
    expect(result).toMatchObject({
      n: 3233,
      phi: 3120,
      d: 2753,
      ciphertext: 2790,
      decrypted: 65,
      consistent: true,
      productMod: 1,
    });
    // 另一组合：p=17, q=23, e=13 → φ=352, d= 13⁻¹ mod 352 = 217? 13·217=2821=352·8+5 不成立；用程序断言一致性即可
    const other = rsaLab(17, 23, 13, 100);
    expect(other.consistent).toBe(true);
    expect((other.e * other.d) % other.phi).toBe(1);
    expect(other.decrypted).toBe(100);
  });

  it("validates primes, exponents and message range", () => {
    expect(() => rsaLab(60, 53, 17, 65)).toThrow("notPrimeP");
    expect(() => rsaLab(61, 52, 17, 65)).toThrow("notPrimeQ");
    expect(() => rsaLab(61, 61, 17, 65)).toThrow("samePrime");
    expect(() => rsaLab(1000003, 61, 17, 65)).toThrow("primeTooLarge");
    expect(() => rsaLab(61, 53, 1, 65)).toThrow("expRange");
    expect(() => rsaLab(61, 53, 3120, 65)).toThrow("expRange");
    expect(() => rsaLab(61, 53, 4, 65)).toThrow("expCoprime"); // gcd(4, 3120) ≠ 1
    expect(() => rsaLab(61, 53, 17, 3233)).toThrow("messageRange");
    expect(() => rsaLab(61, 53, 17, -1)).toThrow("messageRange");
    expect(() => rsaLab(61.5, 53, 17, 65)).toThrow("input");
  });
});

describe("shamir-lab: threshold sharing in F_257", () => {
  it("builds the teaching polynomial and shares deterministically", () => {
    expect(shamirPolynomial(42, 3)).toEqual([42, 7, 3]);
    expect(shamirPolynomial(0, 5)).toEqual([0, 7, 3, 11, 5]);
    expect(shamirShares(42, 3, 5)).toEqual([
      { x: 1, y: 52 },
      { x: 2, y: 68 },
      { x: 3, y: 90 },
      { x: 4, y: 118 },
      { x: 5, y: 152 },
    ]);
    // 模 257 的回绕：secret=250, k=2 → f(1)=250+7=257≡0；f(2)=250+14=264≡7
    expect(shamirShares(250, 2, 2)).toEqual([
      { x: 1, y: 0 },
      { x: 2, y: 7 },
    ]);
  });

  it("reconstructs the secret with any threshold shares and shows weights", () => {
    const shares = shamirShares(42, 3, 5);
    expect(lagrangeAtZero([shares[0]!, shares[1]!, shares[2]!])).toBe(42);
    expect(lagrangeAtZero([shares[0]!, shares[2]!, shares[4]!])).toBe(42);
    expect(lagrangeAtZero([shares[1]!, shares[3]!, shares[4]!])).toBe(42);
    // 少于阈值时插值得到别的值
    expect(lagrangeAtZero([shares[0]!, shares[1]!])).toBe(36);
    expect(lagrangeAtZero([])).toBeNull();
    const terms = lagrangeTermsAtZero([shares[0]!, shares[1]!, shares[2]!]);
    expect(terms.map((term) => term.weight)).toEqual([3, 254, 1]);
    expect(terms.map((term) => term.contribution)).toEqual([156, 53, 90]);
    expect(terms.map((term) => term.weight).reduce((a, b) => a + b, 0) % 257).toBe(1);
    expect(() => lagrangeAtZero([shares[0]!, { x: 1, y: 9 }])).toThrow("input");
    expect(() => lagrangeAtZero([{ x: 257, y: 1 }])).toThrow("input");
  });

  it("validates secret, threshold and share count", () => {
    expect(() => shamirShares(257, 2, 3)).toThrow("input");
    expect(() => shamirShares(-1, 2, 3)).toThrow("input");
    expect(() => shamirShares(42, 1, 3)).toThrow("input");
    expect(() => shamirShares(42, 6, 7)).toThrow("input");
    expect(() => shamirShares(42, 3, 2)).toThrow("input");
    expect(() => shamirShares(42, 3, 9)).toThrow("input");
    expect(() => shamirShares(42.5, 3, 3)).toThrow("input");
  });
});
