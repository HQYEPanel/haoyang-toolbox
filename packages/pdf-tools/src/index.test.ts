import { describe, expect, it } from "vitest";
import { PDFDocument, toDegrees } from "@cantoo/pdf-lib";
import {
  encryptPdf,
  imagesToPdf,
  itemsToText,
  makeSamplePdf,
  mergePdfs,
  pdfPageCount,
  pngPagesToA4Pdf,
  rotatePdf,
  splitPdf,
  stampPageNumbers,
  stampPngOnPdf,
  wrapLines,
} from "./index";

const PNG_1X1 = Uint8Array.from(
  Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  ),
);

describe("pdf-tools", () => {
  it("creates sample PDFs and counts pages", async () => {
    const sample = await makeSamplePdf("A", "", 3);
    expect(await pdfPageCount(sample)).toBe(3);
    expect(await pdfPageCount(await makeSamplePdf("B"))).toBe(1);
  });

  it("merges and splits PDFs", async () => {
    const a = await makeSamplePdf("A", "", 2);
    const b = await makeSamplePdf("B", "", 1);
    const merged = await mergePdfs([a, b]);
    expect(await pdfPageCount(merged)).toBe(3);
    const part = await splitPdf(merged, 2, 3);
    expect(await pdfPageCount(part)).toBe(2);
    await expect(splitPdf(merged, 3, 2)).rejects.toThrowError("range");
    await expect(splitPdf(merged, 5, 6)).rejects.toThrowError("range");
    await expect(mergePdfs([])).rejects.toThrowError("empty");
  });

  it("rotates every page and keeps rotation normalized", async () => {
    const a = await makeSamplePdf("A", "", 2);
    const rotated = await rotatePdf(a, 90);
    const doc = await PDFDocument.load(rotated);
    expect(doc.getPages().map((p) => toDegrees(p.getRotation()))).toEqual([90, 90]);
    const twice = await PDFDocument.load(await rotatePdf(rotated, 270));
    expect(twice.getPages().map((p) => toDegrees(p.getRotation()))).toEqual([0, 0]);
  });

  it("stamps page numbers and enforces the page cap", async () => {
    const a = await makeSamplePdf("A", "", 2);
    const numbered = await stampPageNumbers(a, { position: "bottom", withTotal: true, start: 1 });
    expect(await pdfPageCount(numbered)).toBe(2);
    await expect(stampPageNumbers(a, { position: "top", withTotal: false, start: 0 })).rejects.toThrowError("invalid");
  });

  it("encrypts with a password that pdf-lib refuses to open normally", async () => {
    const a = await makeSamplePdf("Secret");
    const locked = await encryptPdf(a, "1234");
    await expect(PDFDocument.load(locked)).rejects.toThrow();
    const ignored = await PDFDocument.load(locked, { ignoreEncryption: true });
    expect(ignored.getPageCount()).toBe(1);
    await expect(encryptPdf(a, "  ")).rejects.toThrowError("password");
  });

  it("builds image and PNG-page PDFs", async () => {
    const fromImages = await imagesToPdf([
      { bytes: PNG_1X1, kind: "png" },
      { bytes: PNG_1X1, kind: "png" },
    ]);
    expect(await pdfPageCount(fromImages)).toBe(2);
    const fromPages = await pngPagesToA4Pdf([PNG_1X1]);
    expect(await pdfPageCount(fromPages)).toBe(1);
    const stamped = await stampPngOnPdf(fromImages, PNG_1X1, 0.3);
    expect(await pdfPageCount(stamped)).toBe(2);
    await expect(imagesToPdf([])).rejects.toThrowError("empty");
    await expect(pngPagesToA4Pdf([])).rejects.toThrowError("empty");
  });

  it("wraps lines by measured width", () => {
    const measure = (s: string) => [...s].length * 10;
    expect(wrapLines(measure, "abcdef", 30)).toEqual(["abc", "def"]);
    expect(wrapLines(measure, "ab\n\ncd", 30)).toEqual(["ab", "", "cd"]);
    expect(wrapLines(measure, "中文测试", 20)).toEqual(["中文", "测试"]);
  });

  it("groups pdf.js text items into lines sorted by x", () => {
    const text = itemsToText([
      { str: "World", transform: [1, 0, 0, 1, 100, 700] },
      { str: "Hello", transform: [1, 0, 0, 1, 40, 700] },
      { str: "Next", transform: [1, 0, 0, 1, 40, 680] },
    ]);
    expect(text).toBe("Hello World\nNext");
    expect(itemsToText([])).toBe("");
  });
});
