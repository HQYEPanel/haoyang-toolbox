import { describe, expect, it } from "vitest";
import {
  PNG_SIGNATURE,
  buildPngWithText,
  decodeGif,
  parsePng,
  parseSvgSize,
  parseTextEntryLines,
  pixelAvatar,
  pixelAvatarSvg,
  pngCrc32,
  pngDpi,
  rasterizeAvatar,
  svgExportSize,
} from "./index";

function u32(value: number): number[] {
  return [(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff];
}

function chunk(type: string, data: number[]): number[] {
  const body = [...type].map((ch) => ch.charCodeAt(0)).concat(data);
  return [...u32(data.length), ...body, ...u32(pngCrc32(Uint8Array.from(body)))];
}

function ascii(text: string): number[] {
  return [...text].map((ch) => ch.charCodeAt(0));
}

function makeTestPng(textChunks: { type: "tEXt" | "iTXt"; data: number[] }[] = []): Uint8Array {
  const ihdr = chunk("IHDR", [...u32(2), ...u32(3), 8, 6, 0, 0, 0]);
  const idat = chunk("IDAT", [0x78, 0x9c, 0x03, 0x00, 0x00, 0x00, 0x00, 0x01]);
  const chunks: number[] = [...PNG_SIGNATURE, ...ihdr];
  for (const item of textChunks) chunks.push(...chunk(item.type, item.data));
  chunks.push(...chunk("pHYs", [...u32(2835), ...u32(2835), 1]));
  chunks.push(...chunk("gAMA", u32(45455)));
  chunks.push(...chunk("tIME", [0x07, 0xea, 12, 24, 18, 30, 5]));
  chunks.push(...idat);
  chunks.push(...chunk("IEND", []));
  return Uint8Array.from(chunks);
}

describe("png metadata and text editing", () => {
  it("parses IHDR, chunks, pHYs, gAMA, tIME and text entries", () => {
    const png = makeTestPng([{ type: "tEXt", data: [...ascii("Software"), 0, ...ascii("haoyang test")] }]);
    const info = parsePng(png);
    expect(info.width).toBe(2);
    expect(info.height).toBe(3);
    expect(info.bitDepth).toBe(8);
    expect(info.colorTypeName).toBe("rgba");
    expect(info.texts).toEqual([{ keyword: "Software", text: "haoyang test" }]);
    expect(info.phys).toEqual({ xDensity: 2835, yDensity: 2835, unit: "meter" });
    expect(pngDpi(info)).toEqual({ x: 72.01, y: 72.01 });
    expect(info.gamma).toBe(0.45455);
    expect(info.lastModified).toBe("2026-12-24 18:30:05");
    expect(info.crcErrors).toBe(0);
    expect(info.chunkCounts.find((item) => item.type === "IDAT")).toEqual({ type: "IDAT", count: 1, bytes: 8 });
  });

  it("reports CRC errors, bad signatures and truncated files", () => {
    const png = makeTestPng([{ type: "tEXt", data: [...ascii("Author"), 0, ...ascii("alice")] }]);
    const broken = png.slice();
    const index = [...broken].findIndex((b, i) => b === 0x61 && broken[i + 1] === 0x6c && broken[i + 2] === 0x69);
    broken[index] = 0x62;
    const info = parsePng(broken);
    expect(info.crcErrors).toBe(1);
    expect(info.texts[0]?.text).toBe("blice");
    expect(() => parsePng(Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8, 9]))).toThrow("signature");
    expect(() => parsePng(png.slice(0, 40))).toThrow("truncated");
  });

  it("parses text entry lines and replaces text chunks while keeping pixel chunks intact", () => {
    expect(parseTextEntryLines("Author = 张三\nComment=a=b\n\nInvalidLine\n= x\nKeywords=haoyang")).toEqual([
      { keyword: "Author", text: "张三" },
      { keyword: "Comment", text: "a=b" },
      { keyword: "Keywords", text: "haoyang" },
    ]);

    const original = makeTestPng([{ type: "tEXt", data: [...ascii("Old"), 0, ...ascii("removed")] }]);
    const rebuilt = buildPngWithText(original, [
      { keyword: "Software", text: "haoyang-toolbox" },
      { keyword: "Description", text: "中文描述 OK" },
    ]);
    const info = parsePng(rebuilt);
    expect(info.width).toBe(2);
    expect(info.height).toBe(3);
    expect(info.texts).toEqual([
      { keyword: "Software", text: "haoyang-toolbox" },
      { keyword: "Description", text: "中文描述 OK", language: "", translatedKeyword: "" },
    ]);
    expect(info.chunkCounts.find((item) => item.type === "tEXt")?.count).toBe(1);
    expect(info.chunkCounts.find((item) => item.type === "iTXt")?.count).toBe(1);
    // IDAT 数据块原样保留
    const originalIdat = parsePng(original).chunkCounts.find((item) => item.type === "IDAT")!;
    const rebuiltIdat = info.chunkCounts.find((item) => item.type === "IDAT")!;
    expect(rebuiltIdat.count).toBe(originalIdat.count);

    const cleared = parsePng(buildPngWithText(rebuilt, []));
    expect(cleared.texts).toEqual([]);
    expect(() => buildPngWithText(original, [{ keyword: "bad\u0001key", text: "x" }])).toThrow("keyword");
    expect(() => buildPngWithText(original, [{ keyword: "   ", text: "x" }])).toThrow("keyword");
    expect(() => buildPngWithText(original, [{ keyword: "中文", text: "x" }])).toThrow("keyword");
    expect(() => buildPngWithText(Uint8Array.from([0, 1, 2, 3, 4, 5, 6, 7]), [])).toThrow("signature");
  });
});

function base64Bytes(text: string): Uint8Array {
  const binary = atob(text);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

function packCodes(codes: number[], codeSize: number): number[] {
  const out: number[] = [];
  let acc = 0;
  let bits = 0;
  for (const code of codes) {
    acc |= code << bits;
    bits += codeSize;
    while (bits >= 8) {
      out.push(acc & 0xff);
      acc >>>= 8;
      bits -= 8;
    }
  }
  if (bits > 0) out.push(acc & 0xff);
  return out;
}

/** 每个像素前都发 CLEAR，码长固定为 minCodeSize+1，便于构造测试 GIF。 */
function encodePixelData(pixels: number[], minCodeSize = 2): number[] {
  const clear = 1 << minCodeSize;
  const codes = [clear];
  for (const pixel of pixels) codes.push(pixel, clear);
  codes.push(clear + 1);
  return packCodes(codes, minCodeSize + 1);
}

function u16(value: number): number[] {
  return [value & 0xff, (value >>> 8) & 0xff];
}

interface TestFrame {
  left: number;
  top: number;
  width: number;
  height: number;
  pixels: number[];
  disposal?: number;
  transparent?: number;
  delayCs?: number;
}

function makeGif(frames: TestFrame[], width: number, height: number, loop = 0): Uint8Array {
  const palette = [
    [255, 0, 0],
    [0, 255, 0],
    [0, 0, 255],
    [255, 255, 255],
  ];
  const bytes: number[] = [...ascii("GIF89a"), ...u16(width), ...u16(height), 0x81, 0, 0];
  for (const color of palette) bytes.push(...color);
  if (loop >= 0) {
    bytes.push(0x21, 0xff, 0x0b, ...ascii("NETSCAPE2.0"), 0x03, 0x01, ...u16(loop), 0x00);
  }
  for (const frame of frames) {
    const disposal = frame.disposal ?? 0;
    const transparent = frame.transparent ?? -1;
    const packed = ((disposal & 7) << 2) | (transparent >= 0 ? 1 : 0);
    bytes.push(0x21, 0xf9, 0x04, packed, ...u16(frame.delayCs ?? 0), transparent >= 0 ? transparent : 0, 0x00);
    bytes.push(0x2c, ...u16(frame.left), ...u16(frame.top), ...u16(frame.width), ...u16(frame.height), 0x00, 0x02);
    const data = encodePixelData(frame.pixels, 2);
    for (let i = 0; i < data.length; i += 255) {
      const slice = data.slice(i, i + 255);
      bytes.push(slice.length, ...slice);
    }
    bytes.push(0x00);
  }
  bytes.push(0x3b);
  return Uint8Array.from(bytes);
}

describe("gif frame decoding", () => {
  it("decodes a known 1×1 transparent GIF", () => {
    const gif = decodeGif(base64Bytes("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"));
    expect(gif.width).toBe(1);
    expect(gif.height).toBe(1);
    expect(gif.frames).toHaveLength(1);
    expect(gif.version).toBe("GIF89a");
  });

  it("decodes multiple frames, disposal methods, delay and loop count", () => {
    const gif = decodeGif(
      makeGif(
        [
          { left: 0, top: 0, width: 2, height: 2, pixels: [0, 1, 2, 3], delayCs: 10, disposal: 1 },
          { left: 0, top: 0, width: 2, height: 2, pixels: [3, 2, 1, 0], delayCs: 5, disposal: 1 },
        ],
        2,
        2,
        3,
      ),
    );
    expect(gif.width).toBe(2);
    expect(gif.height).toBe(2);
    expect(gif.loopCount).toBe(3);
    expect(gif.frames).toHaveLength(2);
    expect(gif.durationMs).toBe(150);
    expect(gif.frames[0]!.delayMs).toBe(100);
    expect([...gif.frames[0]!.rgba.slice(0, 4)]).toEqual([255, 0, 0, 255]);
    expect([...gif.frames[0]!.rgba.slice(12, 16)]).toEqual([255, 255, 255, 255]);
    expect([...gif.frames[1]!.rgba.slice(0, 4)]).toEqual([255, 255, 255, 255]);
    expect([...gif.frames[1]!.rgba.slice(12, 16)]).toEqual([255, 0, 0, 255]);

    // disposal=2：下一帧绘制前清除上一帧区域
    const cleared = decodeGif(
      makeGif(
        [
          { left: 0, top: 0, width: 2, height: 2, pixels: [0, 0, 0, 0], disposal: 2 },
          { left: 0, top: 0, width: 1, height: 1, pixels: [1], disposal: 1 },
        ],
        2,
        2,
        -1,
      ),
    );
    expect([...cleared.frames[1]!.rgba.slice(0, 4)]).toEqual([0, 255, 0, 255]);
    expect([...cleared.frames[1]!.rgba.slice(4, 8)]).toEqual([0, 0, 0, 0]);

    // 透明索引不覆盖已有像素
    const transparent = decodeGif(
      makeGif(
        [
          { left: 0, top: 0, width: 2, height: 2, pixels: [0, 1, 2, 3], disposal: 1 },
          { left: 0, top: 0, width: 2, height: 2, pixels: [1, 1, 1, 1], transparent: 1, disposal: 1 },
        ],
        2,
        2,
        -1,
      ),
    );
    expect([...transparent.frames[1]!.rgba.slice(0, 16)]).toEqual([...transparent.frames[0]!.rgba.slice(0, 16)]);
    expect(() => decodeGif(Uint8Array.from(ascii("not a gif at all")))).toThrow("gif-invalid");
  });
});

describe("pixel avatar", () => {
  it("generates deterministic symmetric patterns and SVG", () => {
    const a = pixelAvatar("haoyang", { grid: 5, symmetry: "x" });
    const b = pixelAvatar("haoyang", { grid: 5, symmetry: "x" });
    expect(a.cells).toEqual(b.cells);
    expect(a.fg).toBe(b.fg);
    for (let y = 0; y < 5; y += 1) {
      for (let x = 0; x < 5; x += 1) expect(a.cells[y]![x]).toBe(a.cells[y]![4 - x]);
    }
    expect(a.cells.flat().some(Boolean)).toBe(true);
    expect(pixelAvatar("other", { grid: 5 }).cells).not.toEqual(a.cells);

    const quad = pixelAvatar("haoyang", { grid: 6, symmetry: "quad" });
    for (let y = 0; y < 6; y += 1) {
      for (let x = 0; x < 6; x += 1) {
        expect(quad.cells[y]![x]).toBe(quad.cells[5 - y]![x]);
        expect(quad.cells[y]![x]).toBe(quad.cells[y]![5 - x]);
      }
    }

    const custom = pixelAvatar("haoyang", { grid: 7, fg: "#123456", bg: "#ABCDEF" });
    expect(custom.grid).toBe(7);
    expect(custom.fg).toBe("#123456");
    expect(custom.bg).toBe("#abcdef");
    const svg = pixelAvatarSvg(custom, { size: 128, padding: 1 });
    expect(svg).toContain('viewBox="0 0 128 128"');
    expect(svg).toContain('fill="#123456"');
    expect(svg).toContain('fill="#abcdef"');
    const filled = custom.cells.flat().filter(Boolean).length;
    expect(svg.match(/<rect /g)?.length).toBe(filled + 1);

    const pixels = rasterizeAvatar(custom, 32, 1);
    expect(pixels.length).toBe(32 * 32 * 4);
    expect([...pixels.slice(0, 4)]).toEqual([0xab, 0xcd, 0xef, 255]);
  });
});

describe("svg size parsing and export", () => {
  it("derives size from width/height, viewBox or defaults", () => {
    expect(parseSvgSize('<svg xmlns="http://www.w3.org/2000/svg" width="64px" height="32"></svg>')).toMatchObject({
      width: 64,
      height: 32,
      usedViewBox: false,
    });
    expect(parseSvgSize("<!-- <svg width='1' height='1'> --><svg viewBox='0 0 120 80'></svg>")).toMatchObject({
      width: 120,
      height: 80,
      hasViewBox: true,
      usedViewBox: true,
    });
    expect(parseSvgSize('<svg width="200" viewBox="0 0 100 50"></svg>')).toMatchObject({ width: 200, height: 100 });
    expect(parseSvgSize('<svg width="50%" height="50%"></svg>')).toMatchObject({ width: 300, height: 150 });
    expect(parseSvgSize('<svg width="10" height="10"></svg>')).toMatchObject({ width: 10, height: 10 });
    expect(() => parseSvgSize("<div></div>")).toThrow("nosvg");
    expect(svgExportSize({ width: 120, height: 80 }, 2)).toEqual({ width: 240, height: 160 });
    expect(() => svgExportSize({ width: 100, height: 100 }, 0)).toThrow("scale");
    expect(() => svgExportSize({ width: 5000, height: 100 }, 2)).toThrow("toolarge");
  });
});
