import { describe, expect, it } from "vitest";
import { PDFDocument } from "@cantoo/pdf-lib";
import { makeSamplePdf, pdfPageCount, stampPageNumbers } from "./index";

describe("pdf page number start offset", () => {
  it("accepts a non-1 start with total and keeps the page count", async () => {
    const sample = await makeSamplePdf("Sample", "page", 2);
    const numbered = await stampPageNumbers(sample, { position: "bottom", withTotal: true, start: 5 });
    expect(await pdfPageCount(numbered)).toBe(2);
    const doc = await PDFDocument.load(numbered);
    expect(doc.getPages().length).toBe(2);
  });
});
