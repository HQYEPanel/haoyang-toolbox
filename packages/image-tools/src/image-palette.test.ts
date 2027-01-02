import { describe, expect, it } from "vitest";
import { extractPalette, pickPixel, rgbToHexString } from "./image-palette";

/** 生成 width×height 的 RGBA 数组，像素由 (x, y) 回调给出 */
function makeImage(
  width: number,
  height: number,
  paint: (x: number, y: number) => [number, number, number, number]
): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [r, g, b, a] = paint(x, y);
      const o = (y * width + x) * 4;
      data[o] = r;
      data[o + 1] = g;
      data[o + 2] = b;
      data[o + 3] = a;
    }
  }
  return data;
}

describe("rgbToHexString", () => {
  it("输出小写六位 HEX 并截断越界值", () => {
    expect(rgbToHexString(255, 0, 16)).toBe("#ff0010");
    expect(rgbToHexString(300, -5, 15.6)).toBe("#ff0010");
  });
});

describe("extractPalette", () => {
  it("四个纯色象限得到四个等比例主色", () => {
    const data = makeImage(4, 4, (x, y) => {
      if (x < 2 && y < 2) return [255, 0, 0, 255];
      if (x >= 2 && y < 2) return [0, 255, 0, 255];
      if (x < 2 && y >= 2) return [0, 0, 255, 255];
      return [255, 255, 255, 255];
    });
    const palette = extractPalette(data, { maxColors: 8 });
    expect(palette).toHaveLength(4);
    const hexes = palette.map((c) => c.hex).sort();
    expect(hexes).toEqual(["#0000ff", "#00ff00", "#ff0000", "#ffffff"].sort());
    for (const c of palette) {
      expect(c.count).toBe(4);
      expect(c.ratio).toBeCloseTo(0.25, 10);
    }
  });

  it("相近颜色合并、透明像素被忽略", () => {
    // 一半区域为两种相近的红色，一半透明；主色应合并为一种红色且比例只算有效像素
    const data = makeImage(4, 2, (x) => {
      if (x < 2) return [200, 30, 30, 255];
      if (x === 2) return [206, 34, 32, 255];
      return [0, 0, 0, 0];
    });
    const palette = extractPalette(data, { maxColors: 8, alphaThreshold: 128 });
    expect(palette).toHaveLength(1);
    expect(palette[0]!.count).toBe(6);
    expect(palette[0]!.ratio).toBe(1);
    expect(palette[0]!.hex.startsWith("#c")).toBe(true);
  });

  it("按比例降序并遵守 maxColors 与采样步长", () => {
    // 3×1 图像：两列蓝、一列黄 → 蓝 2/3、黄 1/3
    const data = makeImage(3, 1, (x) => (x < 2 ? [0, 0, 255, 255] : [255, 255, 0, 255]));
    const palette = extractPalette(data);
    expect(palette.map((c) => c.hex)).toEqual(["#0000ff", "#ffff00"]);
    expect(palette[0]!.ratio).toBeCloseTo(2 / 3, 10);
    expect(palette[1]!.ratio).toBeCloseTo(1 / 3, 10);
    expect(extractPalette(data, { maxColors: 1 })).toHaveLength(1);
    // step=2 只采样第 0、2 个像素：蓝 1、黄 1
    const sampled = extractPalette(data, { step: 2 });
    expect(sampled.map((c) => c.hex).sort()).toEqual(["#0000ff", "#ffff00"]);
    expect(sampled[0]!.count).toBe(1);
  });

  it("全透明、空数组或非法输入返回空数组", () => {
    const data = makeImage(2, 2, () => [12, 34, 56, 0]);
    expect(extractPalette(data)).toEqual([]);
    expect(extractPalette(new Uint8ClampedArray(0))).toEqual([]);
    expect(extractPalette([1, 2, 3])).toEqual([]);
  });
});

describe("pickPixel", () => {
  it("按行列读取像素并处理越界", () => {
    const data = makeImage(2, 2, (x, y) => [x * 100, y * 100, 50, x === 0 && y === 0 ? 255 : 128]);
    expect(pickPixel(data, 2, 2, 0, 0)).toEqual({ r: 0, g: 0, b: 50, a: 255 });
    expect(pickPixel(data, 2, 2, 1, 1)).toEqual({ r: 100, g: 100, b: 50, a: 128 });
    expect(pickPixel(data, 2, 2, 2, 0)).toBeNull();
    expect(pickPixel(data, 2, 2, -1, 0)).toBeNull();
    expect(pickPixel(data, 2, 2, 0.5, 0)).toBeNull();
    expect(pickPixel(data, 0, 2, 0, 0)).toBeNull();
  });
});
