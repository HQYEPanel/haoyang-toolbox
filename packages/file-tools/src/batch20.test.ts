import { describe, expect, it } from "vitest";
import { compressText, decompressText } from "./compress";

describe("compressText / decompressText", () => {
  it("round-trips ASCII, Chinese and long text as Base64URL", async () => {
    const text = "昊炀开源工具箱 HAOYANG ".repeat(50);
    const packed = await compressText(text);
    expect(packed).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(packed.length).toBeLessThan(text.length);
    expect(await decompressText(packed)).toBe(text);
    const empty = await compressText("");
    expect(empty).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(await decompressText(empty)).toBe("");
  });

  it("rejects malformed payloads", async () => {
    await expect(decompressText("not a payload!!")).rejects.toThrow("invalid");
    await expect(decompressText("")).rejects.toThrow("invalid");
    await expect(decompressText("AAAA")).rejects.toThrow("invalid");
  });

  it("ignores whitespace when decoding and enforces the output limit", async () => {
    const packed = await compressText("昊炀".repeat(20));
    const wrapped = `${packed.slice(0, 10)}\n${packed.slice(10)}`;
    expect(await decompressText(wrapped)).toBe("昊炀".repeat(20));
    const huge = await compressText("a".repeat(4 * 1024 * 1024 + 1024));
    await expect(decompressText(huge)).rejects.toThrow("tooLarge");
  });
});
