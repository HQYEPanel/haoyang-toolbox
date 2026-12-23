import { describe, expect, it } from "vitest";
import {
  aesDecrypt,
  aesEncrypt,
  convertBytes,
  convertRadix,
  createUlid,
  decodeBase32,
  encodeBase32,
  hmacHex,
  parseHexColor,
  randomTotpSecret,
  rgbToHex,
  rgbToHsl,
  totpCode,
  totpRemain,
  totpUri,
} from "./index";

describe("convertRadix", () => {
  it("converts between bases 2 / 8 / 10 / 16", () => {
    expect(convertRadix("255", 10)).toEqual({ bin: "11111111", oct: "377", dec: "255", hex: "ff" });
    expect(convertRadix("0xFF", 16)).toEqual({ bin: "11111111", oct: "377", dec: "255", hex: "ff" });
    expect(convertRadix("11111111", 2).hex).toBe("ff");
    expect(convertRadix("0o377", 8).dec).toBe("255");
    expect(convertRadix("-10", 10)).toEqual({ bin: "-1010", oct: "-12", dec: "-10", hex: "-a" });
  });

  it("handles values beyond Number precision and rejects bad input", () => {
    expect(convertRadix("9007199254740993", 10).hex).toBe("20000000000001");
    expect(convertRadix(" 1_000 ", 10).dec).toBe("1000");
    expect(() => convertRadix("", 10)).toThrowError("empty");
    expect(() => convertRadix("2", 2)).toThrowError("invalid");
    expect(() => convertRadix("xyz", 16)).toThrowError("invalid");
    expect(() => convertRadix("-", 10)).toThrowError("invalid");
  });
});

describe("convertBytes", () => {
  it("converts between byte units (1024-based)", () => {
    const out = convertBytes(1, "MB");
    expect(out).not.toBeNull();
    expect(out!.B).toBe(1048576);
    expect(out!.KB).toBe(1024);
    expect(out!.MB).toBe(1);
    expect(out!.GB).toBeCloseTo(1 / 1024, 12);
    expect(convertBytes(0, "B")!.B).toBe(0);
  });

  it("returns null for invalid amounts", () => {
    expect(convertBytes(-1, "MB")).toBeNull();
    expect(convertBytes(Number.NaN, "MB")).toBeNull();
  });
});

describe("color conversion", () => {
  it("parses hex colors in short and long forms", () => {
    expect(parseHexColor("#fff")).toEqual({ r: 255, g: 255, b: 255, hex: "#ffffff" });
    expect(parseHexColor("16BAAA")).toEqual({ r: 22, g: 186, b: 170, hex: "#16baaa" });
    expect(parseHexColor("#12345")).toBeNull();
    expect(parseHexColor("#gggggg")).toBeNull();
  });

  it("converts rgb to hex and hsl", () => {
    expect(rgbToHex(22, 186, 170)).toBe("#16baaa");
    expect(rgbToHex(300, -5, 0)).toBe("#ff0000");
    expect(rgbToHsl(255, 0, 0)).toEqual({ h: 0, s: 1, l: 0.5 });
    expect(rgbToHsl(0, 255, 0)).toEqual({ h: 120, s: 1, l: 0.5 });
    expect(rgbToHsl(0, 0, 255)).toEqual({ h: 240, s: 1, l: 0.5 });
    expect(rgbToHsl(255, 255, 255)).toEqual({ h: 0, s: 0, l: 1 });
  });
});

describe("AES-GCM encryption", () => {
  it("encrypts and decrypts text with a password", async () => {
    const plain = "你好，Haoyang 开源工具箱 123 🚀";
    const cipher = await aesEncrypt(plain, "p@ssw0rd");
    expect(cipher).not.toBe(plain);
    expect(cipher).toMatch(/^[A-Za-z0-9+/]+=*$/);
    expect(await aesDecrypt(cipher, "p@ssw0rd")).toBe(plain);
    // 每次加密使用随机盐与 IV
    expect(await aesEncrypt(plain, "p@ssw0rd")).not.toBe(cipher);
  });

  it("fails with the wrong password or truncated payload", async () => {
    const cipher = await aesEncrypt("secret", "right");
    await expect(aesDecrypt(cipher, "wrong")).rejects.toBeTruthy();
    await expect(aesDecrypt("AAAA", "right")).rejects.toThrowError("short");
  });
});

describe("HMAC", () => {
  it("matches RFC 4231 test case 2", async () => {
    const key = "Jefe";
    const message = "what do ya want for nothing?";
    expect(await hmacHex("SHA-256", key, message)).toBe(
      "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843",
    );
    expect(await hmacHex("SHA-1", key, message)).toBe("effcdf6ae5eb2fa2d27416d5f184df9c259a7c79");
    expect(await hmacHex("SHA-512", key, message)).toBe(
      "164b7a7bfcf819e2e395fbe73b56e0a387bd64222e831fd610270cd7ea2505549758bf75c05a994a6d034f65f8f0e6fdcaeab1a34d4a6b4b636e070a38bce737",
    );
  });
});

describe("Base32", () => {
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  it("encodes RFC 4648 vectors without padding", () => {
    expect(encodeBase32(enc.encode("f"))).toBe("MY");
    expect(encodeBase32(enc.encode("fo"))).toBe("MZXQ");
    expect(encodeBase32(enc.encode("foo"))).toBe("MZXW6");
    expect(encodeBase32(enc.encode("foobar"))).toBe("MZXW6YTBOI");
    expect(encodeBase32(new Uint8Array())).toBe("");
  });

  it("decodes with optional padding and whitespace", () => {
    expect(dec.decode(decodeBase32("MZXW6YTBOI======"))).toBe("foobar");
    expect(dec.decode(decodeBase32("mzxw 6yt boi"))).toBe("foobar");
    expect(dec.decode(decodeBase32("MZXW6"))).toBe("foo");
    expect(() => decodeBase32("")).toThrowError("invalid");
    expect(() => decodeBase32("0189")).toThrowError("invalid");
  });
});

describe("TOTP", () => {
  // RFC 6238 测试密钥：ASCII "12345678901234567890" 的 Base32
  const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

  it("matches RFC 6238 test vectors", async () => {
    expect(await totpCode(secret, 59_000, 8)).toBe("94287082");
    expect(await totpCode(secret, 59_000, 6)).toBe("287082");
    expect(await totpCode(secret, 1_111_111_109_000, 8)).toBe("07081804");
    expect(await totpCode(secret, 2_000_000_000_000, 8)).toBe("69279037");
  });

  it("generates secrets, remaining seconds and otpauth URIs", () => {
    const generated = randomTotpSecret();
    expect(generated).toMatch(/^[A-Z2-7]{32}$/);
    expect(decodeBase32(generated)).toHaveLength(20);
    expect(totpRemain(30_000)).toBe(30);
    expect(totpRemain(31_000)).toBe(29);
    expect(totpUri("ABC DEF", "user", "Haoyang")).toBe(
      "otpauth://totp/user?secret=ABCDEF&issuer=Haoyang&digits=6&period=30",
    );
  });
});

describe("createUlid", () => {
  it("creates 26-char Crockford Base32 ids ordered by time", () => {
    const id = createUlid(1_700_000_000_000);
    expect(id).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
    expect(createUlid(1_700_000_000_000)).not.toBe(id);
    const earlier = createUlid(1_700_000_000_000);
    const later = createUlid(1_700_000_001_000);
    expect(earlier < later).toBe(true);
  });
});
