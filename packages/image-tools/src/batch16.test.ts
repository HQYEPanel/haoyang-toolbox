import { describe, expect, it } from "vitest";
import { colorDistance, parseHexRgb, replaceBackground } from "./recolor";

describe("replaceBackground", () => {
  it("parses 3/6 digit hex colors", () => {
    expect(parseHexRgb("#fff")).toEqual([255, 255, 255]);
    expect(parseHexRgb("#2b5bd7")).toEqual([43, 91, 215]);
    expect(parseHexRgb("zzz")).toBeNull();
    expect(colorDistance([0, 0, 0], [255, 255, 255])).toBe(765);
  });

  it("replaces corner-sampled background pixels and keeps the subject", () => {
    // 5×5：白底 + 中心一个黑色像素
    const data = new Uint8ClampedArray(5 * 5 * 4).fill(255);
    const center = (2 * 5 + 2) * 4;
    data[center] = 0;
    data[center + 1] = 0;
    data[center + 2] = 0;
    expect(replaceBackground(data, 5, 5, "#2b5bd7")).toBe(24);
    expect([data[0], data[1], data[2]]).toEqual([43, 91, 215]);
    expect([data[center], data[center + 1], data[center + 2]]).toEqual([0, 0, 0]);
  });

  it("supports short hex, threshold and rejects bad input", () => {
    const data = new Uint8ClampedArray([250, 250, 250, 255, 250, 250, 250, 255, 240, 240, 240, 255, 250, 250, 250, 255]);
    expect(replaceBackground(data, 2, 2, "#fff", 40)).toBe(4);
    expect([data[0], data[1], data[2]]).toEqual([255, 255, 255]);
    expect(() => replaceBackground(data, 0, 2, "#fff")).toThrow("invalid");
    expect(() => replaceBackground(data, 2, 2, "bad")).toThrow("invalid");
  });
});
