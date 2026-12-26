import { describe, expect, it } from "vitest";
import { SCRYPT_LIMITS, hmacSha256, pbkdf2Sha256, scrypt, sha256 } from "./scrypt";

const encoder = new TextEncoder();

function hex(bytes: Uint8Array): string {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

describe("sync sha256 / hmac / pbkdf2", () => {
  it("matches standard SHA-256 digests", () => {
    expect(hex(sha256(encoder.encode("")))).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    expect(hex(sha256(encoder.encode("abc")))).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    );
    // 跨 64 字节分块边界（55/56/64 字节填充）与多块输入
    expect(hex(sha256(encoder.encode("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq")))).toBe(
      "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1"
    );
    expect(hex(sha256(new Uint8Array(64)))).toBe(
      "f5a5fd42d16a20302798ef6ed309979b43003d2320d9f0e8ea9831a92759fb4b"
    );
  });

  it("matches RFC 4231 HMAC-SHA256 test cases", () => {
    expect(hex(hmacSha256(encoder.encode("Jefe"), encoder.encode("what do ya want for nothing?")))).toBe(
      "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843"
    );
    // case 6：超过 64 字节的密钥先做 SHA-256
    const key = new Uint8Array(131).fill(0xaa);
    const data = encoder.encode("Test Using Larger Than Block-Size Key - Hash Key First");
    expect(hex(hmacSha256(key, data))).toBe("60e431591ee0b67f0d8a26aacbf5b77f8e0bc6213728c5140546040f0ee37f54");
  });

  it("matches PBKDF2-HMAC-SHA256 vectors", () => {
    const password = encoder.encode("password");
    const salt = encoder.encode("salt");
    expect(hex(pbkdf2Sha256(password, salt, 1, 32))).toBe(
      "120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b"
    );
    expect(hex(pbkdf2Sha256(password, salt, 4096, 32))).toBe(
      "c5e478d59288c841aa530db6845c4c8d962893a001ce4e11a4963873aa98134a"
    );
    // 多块输出（40 字节 = 2 个 HMAC 块，第二块截断到 8 字节）
    expect(hex(pbkdf2Sha256(password, salt, 1, 40))).toBe(
      "120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b4dbf3a2f3dad3377"
    );
    expect(() => pbkdf2Sha256(password, salt, 0, 32)).toThrow("input");
    expect(() => pbkdf2Sha256(password, salt, 1, 0)).toThrow("input");
  });
});

describe("scrypt (RFC 7914 test vectors)", () => {
  it("matches vector 1 (empty password and salt, N=16, r=1, p=1)", () => {
    const out = scrypt("", "", { N: 16, r: 1, p: 1, dkLen: 64 });
    expect(hex(out)).toBe(
      "77d6576238657b203b19ca42c18a0497f16b4844e3074ae8dfdffa3fede21442" +
        "fcd0069ded0948f8326a753a0fc81f17e8d3e0fb2e0d3628cf35e20c38d18906"
    );
  });

  it("matches vector 2 (N=1024, r=8, p=16) and accepts byte inputs", () => {
    const out = scrypt(encoder.encode("password"), encoder.encode("NaCl"), { N: 1024, r: 8, p: 16, dkLen: 64 });
    expect(hex(out)).toBe(
      "fdbabe1c9d3472007856e7190d01e9fe7c6ad7cbc8237830e77376634b373162" +
        "2eaf30d92e22a3886ff109279d9830dac727afb94a83ee6d8360cbdfa2cc0640"
    );
  }, 20000);

  it("matches vector 3 (N=16384, r=8, p=1) with truncated output length", () => {
    const out = scrypt("pleaseletmein", "SodiumChloride", { N: 16384, r: 8, p: 1, dkLen: 64 });
    expect(hex(out)).toBe(
      "7023bdcb3afd7348461c06cd81fd38ebfda8fbba904f8e3ea9b543f6545da1f2" +
        "d5432955613f0fcf62d49705242a9af9e61e85dc0d651e40dfcf017b45575887"
    );
    const short = scrypt("pleaseletmein", "SodiumChloride", { N: 16384, r: 8, p: 1, dkLen: 16 });
    expect(hex(short)).toBe("7023bdcb3afd7348461c06cd81fd38eb");
  }, 20000);

  it("rejects invalid parameters and enforces resource caps", () => {
    expect(() => scrypt("a", "b", { N: 1, r: 8, p: 1, dkLen: 32 })).toThrow("input");
    expect(() => scrypt("a", "b", { N: 1000, r: 8, p: 1, dkLen: 32 })).toThrow("input");
    expect(() => scrypt("a", "b", { N: 1024, r: 0, p: 1, dkLen: 32 })).toThrow("input");
    expect(() => scrypt("a", "b", { N: 1024, r: 8, p: 1.5, dkLen: 32 })).toThrow("input");
    expect(() => scrypt("a", "b", { N: 1024, r: 8, p: 1, dkLen: 0 })).toThrow("input");
    // 超过上限：N > maxN、r > maxR、p > maxP、dkLen > maxDkLen
    expect(() => scrypt("a", "b", { N: 131072, r: 1, p: 1, dkLen: 32 })).toThrow("toolarge");
    expect(() => scrypt("a", "b", { N: 16, r: 33, p: 1, dkLen: 32 })).toThrow("toolarge");
    expect(() => scrypt("a", "b", { N: 16, r: 1, p: 17, dkLen: 32 })).toThrow("toolarge");
    expect(() => scrypt("a", "b", { N: 16, r: 1, p: 1, dkLen: 257 })).toThrow("toolarge");
    // 内存：128·N·r ≤ 32 MiB → N·r ≤ 262144；计算量：N·r·p ≤ 1048576
    expect(() => scrypt("a", "b", { N: 65536, r: 8, p: 1, dkLen: 32 })).toThrow("toolarge");
    expect(() => scrypt("a", "b", { N: 16384, r: 8, p: 16, dkLen: 32 })).toThrow("toolarge");
    expect(SCRYPT_LIMITS.maxMemoryBytes).toBe(32 * 1024 * 1024);
  });
});
