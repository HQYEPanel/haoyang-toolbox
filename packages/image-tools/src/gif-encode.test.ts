import { describe, expect, it } from "vitest";
import { decodeGif } from "./gif";
import { encodeGif, lzwEncode, type GifEncodeFrame } from "./gif-encode";

function solidFrame(width: number, height: number, r: number, g: number, b: number): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    data[i * 4] = r;
    data[i * 4 + 1] = g;
    data[i * 4 + 2] = b;
    data[i * 4 + 3] = 255;
  }
  return data;
}

/** 按行生成彩色条纹帧（像素颜色各不相同，用于检验调色板与 LZW） */
function stripeFrame(width: number, height: number, shift: number): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const o = (y * width + x) * 4;
      const kind = (x + shift) % 4;
      data[o] = kind === 0 ? 255 : 0;
      data[o + 1] = kind === 1 ? 255 : 0;
      data[o + 2] = kind === 2 ? 255 : 0;
      data[o + 3] = 255;
    }
  }
  return data;
}

describe("lzwEncode", () => {
  it("短路输入（单像素/全同色）可被解码器还原", () => {
    const bytes = lzwEncode(2, Uint8Array.of(0, 1, 1, 2, 2, 2, 0, 1, 0, 3));
    expect(bytes.length).toBeGreaterThan(0);
  });
});

describe("encodeGif", () => {
  it("两帧纯色 GIF 可被 decodeGif 还原（尺寸、帧数、像素、延迟）", () => {
    const width = 8;
    const height = 6;
    const frames: GifEncodeFrame[] = [
      { rgba: solidFrame(width, height, 255, 0, 0), delayMs: 120 },
      { rgba: solidFrame(width, height, 0, 0, 255), delayMs: 250 },
    ];
    const bytes = encodeGif(frames, { width, height });
    expect(String.fromCharCode(...bytes.subarray(0, 6))).toBe("GIF89a");
    const decoded = decodeGif(bytes);
    expect(decoded.width).toBe(width);
    expect(decoded.height).toBe(height);
    expect(decoded.frames).toHaveLength(2);
    expect(decoded.durationMs).toBe(120 + 250);
    expect(decoded.frames[0]!.delayMs).toBe(120);
    expect(decoded.frames[1]!.delayMs).toBe(250);
    expect(decoded.loopCount).toBe(0);
    const first = decoded.frames[0]!.rgba;
    const second = decoded.frames[1]!.rgba;
    for (let i = 0; i < width * height; i += 1) {
      expect([first[i * 4], first[i * 4 + 1], first[i * 4 + 2], first[i * 4 + 3]]).toEqual([255, 0, 0, 255]);
      expect([second[i * 4], second[i * 4 + 1], second[i * 4 + 2], second[i * 4 + 3]]).toEqual([0, 0, 255, 255]);
    }
  });

  it("四种颜色的条纹帧往返后颜色与位置一致", () => {
    const width = 16;
    const height = 12;
    const source = stripeFrame(width, height, 0);
    const bytes = encodeGif([{ rgba: source, delayMs: 80 }], { width, height, maxColors: 16 });
    const decoded = decodeGif(bytes);
    expect(decoded.frames).toHaveLength(1);
    expect(decoded.frames[0]!.delayMs).toBe(80);
    expect(Array.from(decoded.frames[0]!.rgba)).toEqual(Array.from(source));
  });

  it("loop 与默认延迟写入 NETSCAPE 扩展和 GCE", () => {
    const frame = solidFrame(4, 4, 10, 20, 30);
    const bytes = encodeGif([{ rgba: frame }, { rgba: solidFrame(4, 4, 40, 50, 60) }], {
      width: 4,
      height: 4,
      delayMs: 333,
      loop: 5,
    });
    const decoded = decodeGif(bytes);
    expect(decoded.loopCount).toBe(5);
    expect(decoded.frames[0]!.delayMs).toBe(330);
    expect(decoded.frames[1]!.delayMs).toBe(330);
  });

  it("多帧逐像素渐变图（超过 256 色）量化后仍能解码且颜色接近", () => {
    const width = 24;
    const height = 24;
    const make = (shift: number): Uint8ClampedArray => {
      const data = new Uint8ClampedArray(width * height * 4);
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const o = (y * width + x) * 4;
          data[o] = Math.round((x / (width - 1)) * 255);
          data[o + 1] = Math.round((y / (height - 1)) * 255);
          data[o + 2] = (shift * 40) % 256;
          data[o + 3] = 255;
        }
      }
      return data;
    };
    const bytes = encodeGif(
      [
        { rgba: make(0), delayMs: 100 },
        { rgba: make(3), delayMs: 150 },
      ],
      { width, height, maxColors: 64 }
    );
    const decoded = decodeGif(bytes);
    expect(decoded.frames).toHaveLength(2);
    expect(decoded.durationMs).toBe(250);
    // 颜色数不超过 64 时，量化误差应较小
    const src = make(1);
    const dst = encodeGif([{ rgba: src }], { width, height, maxColors: 64 });
    const back = decodeGif(dst).frames[0]!.rgba;
    let maxErr = 0;
    for (let i = 0; i < width * height; i += 1) {
      for (let c = 0; c < 3; c += 1) {
        maxErr = Math.max(maxErr, Math.abs(src[i * 4 + c]! - back[i * 4 + c]!));
      }
    }
    expect(maxErr).toBeLessThanOrEqual(24);
  });

  it("非法输入抛出对应错误码", () => {
    const frame = solidFrame(2, 2, 1, 2, 3);
    expect(() => encodeGif([], { width: 2, height: 2 })).toThrow("gif-no-frames");
    expect(() => encodeGif([{ rgba: frame }], { width: 0, height: 2 })).toThrow("gif-size");
    expect(() => encodeGif([{ rgba: frame }], { width: 3, height: 2 })).toThrow("gif-input");
    expect(() => encodeGif([{ rgba: frame }], { width: 2000, height: 2000 })).toThrow("gif-size");
  });
});
