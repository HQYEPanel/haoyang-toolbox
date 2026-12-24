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
});
