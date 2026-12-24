import { describe, expect, it } from "vitest";
import {
  generateRsaKeyPair,
  maxPlaintextBytes,
  rsaDecrypt,
  rsaDerToPem,
  rsaEncrypt,
  rsaPemToDer,
} from "./index";

describe("RSA PEM helpers", () => {
  it("converts between DER and PEM", () => {
    const der = Uint8Array.from([0x30, 0x82, 0x01, 0x0a, 1, 2, 3, 250, 251]);
    const pem = rsaDerToPem(der, "PUBLIC KEY");
    expect(pem.startsWith("-----BEGIN PUBLIC KEY-----\n")).toBe(true);
    expect(pem.trim().endsWith("-----END PUBLIC KEY-----")).toBe(true);
    expect(rsaPemToDer(pem, "PUBLIC KEY")).toEqual(der);
    expect(rsaPemToDer(pem.replace(/\n/g, "\r\n"), "PUBLIC KEY")).toEqual(der);
    expect(() => rsaPemToDer(pem, "PRIVATE KEY")).toThrow("pem");
    expect(() => rsaPemToDer("not a pem", "PUBLIC KEY")).toThrow("pem");
    expect(() => rsaPemToDer("-----BEGIN PUBLIC KEY-----\n!!!\n-----END PUBLIC KEY-----", "PUBLIC KEY")).toThrow("pem");
    expect(() => rsaPemToDer("-----BEGIN PUBLIC KEY-----\n\n-----END PUBLIC KEY-----", "PUBLIC KEY")).toThrow("pem");
    expect(maxPlaintextBytes(2048)).toBe(190);
    expect(maxPlaintextBytes(3072)).toBe(318);
    expect(maxPlaintextBytes(4096)).toBe(446);
    expect(maxPlaintextBytes(0)).toBe(0);
  });
});

describe("RSA-OAEP encryption", () => {
  it("generates a key pair and encrypts / decrypts text", async () => {
    await expect(generateRsaKeyPair(1024 as never)).rejects.toThrow("bits");
    const { publicKeyPem, privateKeyPem } = await generateRsaKeyPair(2048);
    expect(publicKeyPem).toContain("-----BEGIN PUBLIC KEY-----");
    expect(privateKeyPem).toContain("-----BEGIN PRIVATE KEY-----");

    const plain = "你好 RSA 🚀";
    const first = await rsaEncrypt(plain, publicKeyPem);
    const second = await rsaEncrypt(plain, publicKeyPem);
    expect(first).toMatch(/^[A-Za-z0-9+/]+=*$/);
    expect(second).not.toBe(first);
    expect(await rsaDecrypt(first, privateKeyPem)).toBe(plain);
    expect(await rsaDecrypt(second, privateKeyPem)).toBe(plain);

    await expect(rsaEncrypt("a".repeat(191), publicKeyPem)).rejects.toThrow("toolarge");
    await expect(rsaEncrypt("x", "-----BEGIN PUBLIC KEY-----\nAAAA\n-----END PUBLIC KEY-----")).rejects.toThrow("pem");
    const tampered = `${first.slice(0, 12)}${first[12] === "A" ? "B" : "A"}${first.slice(13)}`;
    await expect(rsaDecrypt(tampered, privateKeyPem)).rejects.toThrow("decrypt");
    await expect(rsaDecrypt("!!!not-base64!!!", privateKeyPem)).rejects.toThrow("cipher");
    await expect(rsaDecrypt("AAAA", "-----BEGIN PRIVATE KEY-----\nAAAA\n-----END PRIVATE KEY-----")).rejects.toThrow("pem");
  });
});
