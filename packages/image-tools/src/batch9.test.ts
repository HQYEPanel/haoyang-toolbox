import { describe, expect, it } from "vitest";
import { ASPECT_PRESETS, aspectFromSize, sizeFromAspect } from "./index";

describe("aspectFromSize / sizeFromAspect 宽高比", () => {
  it("reduces pixel sizes to simplest ratio and decimal", () => {
    expect(aspectFromSize(1920, 1080)).toEqual({ ratio: "16:9", decimal: 1920 / 1080 });
    expect(aspectFromSize(1080, 1920).ratio).toBe("9:16");
    expect(aspectFromSize(1000, 1000).ratio).toBe("1:1");
    expect(aspectFromSize(2560, 1440).ratio).toBe("16:9");
    expect(aspectFromSize(1920, 1200).ratio).toBe("8:5");
    expect(aspectFromSize(1366, 768).ratio).toBe("683:384");
  });

  it("scales height from a ratio and rejects invalid values", () => {
    expect(sizeFromAspect(1920, 16, 9)).toBe(1080);
    expect(sizeFromAspect(1280, 4, 3)).toBe(960);
    expect(sizeFromAspect(1080, 9, 16)).toBe(1920);
    expect(() => aspectFromSize(0, 1080)).toThrow("invalid");
    expect(() => aspectFromSize(1920, 0)).toThrow("invalid");
    expect(() => aspectFromSize(Number.NaN, 10)).toThrow("invalid");
    expect(() => sizeFromAspect(0, 16, 9)).toThrow("invalid");
    expect(() => sizeFromAspect(1920, 0, 9)).toThrow("invalid");
    expect(ASPECT_PRESETS).toHaveLength(5);
  });
});
