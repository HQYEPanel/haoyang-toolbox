import { describe, expect, it } from "vitest";

import { calcScaledSize, formatToExtension, imageAspect, IMAGE_LIMITS } from "./index";

describe("calcScaledSize", () => {
  it("scales down keeping aspect ratio", () => {
    expect(calcScaledSize(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(calcScaledSize(3000, 4000, 1600)).toEqual({ width: 1200, height: 1600 });
  });

  it("never upscales smaller images", () => {
    expect(calcScaledSize(800, 600, 1600)).toEqual({ width: 800, height: 600 });
    expect(calcScaledSize(1000, 1000, 1000)).toEqual({ width: 1000, height: 1000 });
  });

  it("falls back safely for invalid dimensions", () => {
    expect(calcScaledSize(0, 0, 100)).toEqual({ width: 1, height: 1 });
    expect(calcScaledSize(500, 250, 0)).toEqual({ width: 500, height: 250 });
  });
});

describe("format helpers", () => {
  it("maps MIME types to extensions", () => {
    expect(formatToExtension("image/jpeg")).toBe("jpg");
    expect(formatToExtension("image/png")).toBe("png");
    expect(formatToExtension("image/webp")).toBe("webp");
  });

  it("exposes size limits in bytes", () => {
    expect(IMAGE_LIMITS.compress).toBe(20 * 1024 * 1024);
    expect(IMAGE_LIMITS.convert).toBe(8 * 1024 * 1024);
  });
});

describe("imageAspect", () => {
  it("simplifies common ratios and computes megapixels", () => {
    const hd = imageAspect(1920, 1080);
    expect(hd.ratio).toBe("16:9");
    expect(hd.mp).toBeCloseTo(2.0736, 4);
    expect(imageAspect(1024, 768).ratio).toBe("4:3");
    expect(imageAspect(1024, 1024).ratio).toBe("1:1");
    expect(imageAspect(1000, 700).ratio).toBe("10:7");
  });

  it("falls back safely for invalid dimensions", () => {
    expect(imageAspect(0, 0)).toEqual({ width: 1, height: 1, mp: 0.000001, ratio: "1:1" });
    expect(imageAspect(-5, 100).ratio).toBe("1:100");
  });
});
