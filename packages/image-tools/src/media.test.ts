import { describe, expect, it } from "vitest";
import {
  coverCropRect,
  gridRects,
  ID_PHOTO_SIZES,
  idPhotoPixels,
  joinLayout,
  mosaicImageData,
  qrMatrix,
  splitRects,
  wifiQrPayload,
} from "./index";

describe("wifiQrPayload", () => {
  it("builds a standard WIFI payload and escapes special characters", () => {
    expect(wifiQrPayload("Haoyang 5G", "p@ss;word", "WPA", false)).toBe("WIFI:T:WPA;S:Haoyang 5G;P:p@ss\\;word;;");
    expect(wifiQrPayload("Home", "12345678", "WPA", true)).toBe("WIFI:T:WPA;S:Home;P:12345678;H:true;;");
    expect(wifiQrPayload("Open", "", "nopass", false)).toBe("WIFI:T:nopass;S:Open;;");
    expect(wifiQrPayload("a:b,c\"d\\e", "", "nopass", false)).toBe("WIFI:T:nopass;S:a\\:b\\,c\\\"d\\\\e;;");
  });

  it("rejects missing ssid or password", () => {
    expect(() => wifiQrPayload("  ", "x", "WPA", false)).toThrowError("ssid");
    expect(() => wifiQrPayload("net", "", "WEP", false)).toThrowError("password");
  });
});

describe("qrMatrix", () => {
  it("encodes text into a square boolean matrix with quiet zone", () => {
    const qr = qrMatrix("https://hqyepanel.github.io/haoyang-toolbox/");
    expect(qr.data.length).toBe(qr.size);
    expect(qr.data[0].every((cell) => cell === false)).toBe(true);
    expect(qr.data.flat().some((cell) => cell === true)).toBe(true);
    expect(qr.size).toBeGreaterThan(21);
    expect(qr.ecc).toBe("M");
  });

  it("supports different error correction levels and rejects empty input", () => {
    const low = qrMatrix("haoyang", "L");
    const high = qrMatrix("haoyang", "H");
    expect(high.size).toBeGreaterThanOrEqual(low.size);
    expect(() => qrMatrix("")).toThrowError("empty");
  });
});

describe("idPhotoPixels / coverCropRect", () => {
  it("converts millimetres at DPI to print pixels", () => {
    expect(idPhotoPixels(25, 35, 300)).toEqual({ pxW: 295, pxH: 413 });
    expect(idPhotoPixels(35, 45, 300)).toEqual({ pxW: 413, pxH: 531 });
    expect(ID_PHOTO_SIZES.map((s) => s.id)).toContain("inch1");
    expect(() => idPhotoPixels(5, 35, 300)).toThrowError("size");
    expect(() => idPhotoPixels(25, 35, 72)).toThrowError("dpi");
  });

  it("crops to the target ratio and shifts along the slack axis", () => {
    expect(coverCropRect(1000, 500, 100, 100, 0)).toEqual({ sx: 250, sy: 0, sw: 500, sh: 500 });
    expect(coverCropRect(1000, 500, 100, 100, 1)).toEqual({ sx: 500, sy: 0, sw: 500, sh: 500 });
    expect(coverCropRect(1000, 500, 100, 100, -1)).toEqual({ sx: 0, sy: 0, sw: 500, sh: 500 });
    expect(coverCropRect(400, 800, 400, 400, 0)).toEqual({ sx: 0, sy: 200, sw: 400, sh: 400 });
    expect(coverCropRect(400, 800, 400, 400, -1).sy).toBe(0);
    expect(() => coverCropRect(0, 100, 10, 10)).toThrowError("size");
  });
});

describe("gridRects / splitRects / joinLayout", () => {
  it("splits into 9 tiles covering the image", () => {
    const rects = gridRects(301, 299, 3, 3);
    expect(rects).toHaveLength(9);
    expect(rects[0]).toEqual({ sx: 0, sy: 0, sw: 100, sh: 100 });
    expect(rects[8].sx + rects[8].sw).toBe(301);
    expect(rects[8].sy + rects[8].sh).toBe(299);
  });

  it("splits vertically and horizontally with validation", () => {
    const v = splitRects(100, 300, 3, "v");
    expect(v.map((r) => [r.sy, r.sh])).toEqual([[0, 100], [100, 100], [200, 100]]);
    const h = splitRects(300, 100, 3, "h");
    expect(h.map((r) => [r.sx, r.sw])).toEqual([[0, 100], [100, 100], [200, 100]]);
    expect(() => splitRects(100, 100, 1, "v")).toThrowError("count");
    expect(() => splitRects(100, 100, 9, "h")).toThrowError("count");
  });

  it("computes join layout scaled to the longest side", () => {
    const horizontal = joinLayout([{ width: 100, height: 100 }, { width: 50, height: 100 }], "h");
    expect(horizontal).toMatchObject({ width: 150, height: 100 });
    expect(horizontal.rects[1]).toMatchObject({ dx: 100, dw: 50, dh: 100 });

    const vertical = joinLayout([{ width: 100, height: 100 }, { width: 100, height: 50 }], "v");
    expect(vertical).toMatchObject({ width: 100, height: 150 });
    expect(vertical.rects[1]).toMatchObject({ dy: 100, dw: 100, dh: 50 });
  });
});

describe("mosaicImageData", () => {
  it("averages each block and leaves pixels outside the rect untouched", () => {
    const width = 8;
    const height = 8;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const i = (y * width + x) * 4;
        data[i] = x < 4 ? 0 : 200;
        data[i + 1] = 100;
        data[i + 2] = 50;
        data[i + 3] = 255;
      }
    }
    const block = mosaicImageData({ data, width, height }, 0, 0, 4, 4, 4);
    expect(block).toBe(4);
    expect(data[(0 * width + 0) * 4]).toBe(0);
    expect(data[(1 * width + 1) * 4]).toBe(0);
    // 覆盖左右两半的大块（8px）取平均 → 100
    mosaicImageData({ data, width, height }, 0, 4, 8, 4, 8);
    expect(data[(5 * width + 2) * 4]).toBe(100);
    expect(data[(7 * width + 7) * 4]).toBe(100);
    // 矩形之外的像素保持不变
    expect(data[(0 * width + 5) * 4]).toBe(200);
  });
});
