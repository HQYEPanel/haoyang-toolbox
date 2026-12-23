import { describe, expect, it } from "vitest";
import { binaryToText, lookupMime, MIME_ROWS, textToBinary } from "./index";

describe("文本 ↔ 二进制", () => {
  it("round-trips ASCII and Chinese", () => {
    expect(textToBinary("Hi")).toBe("01001000 01101001");
    expect(binaryToText("01001000 01101001")).toBe("Hi");
    expect(textToBinary("中")).toBe("11100100 10111000 10101101");
    expect(binaryToText(textToBinary("你好, Haoyang!"))).toBe("你好, Haoyang!");
    expect(binaryToText("0100\n1000 01101001")).toBe("Hi");
    expect(binaryToText("")).toBe("");
    expect(binaryToText("abc")).toBe("");
  });

  it("rejects bad length or invalid UTF-8", () => {
    expect(() => binaryToText("0100100")).toThrow("invalid");
    expect(() => binaryToText("11111111")).toThrow("invalid");
  });
});

describe("lookupMime 文件类型", () => {
  it("finds rows by extension or MIME type", () => {
    expect(MIME_ROWS.length).toBe(54);
    expect(lookupMime("json")[0]).toEqual({ ext: ".json", type: "application/json" });
    expect(lookupMime("png")[0]).toEqual({ ext: ".png", type: "image/png" });
    expect(lookupMime(".jpg")[0]).toEqual({ ext: ".jpg", type: "image/jpeg" });
    expect(lookupMime("image/png")[0]).toEqual({ ext: ".png", type: "image/png" });
    expect(lookupMime("image/").every((row) => row.type.startsWith("image/"))).toBe(true);
    expect(lookupMime("image/").length).toBeGreaterThanOrEqual(9);
    expect(lookupMime("").length).toBe(12);
    expect(lookupMime("zzz")).toHaveLength(0);
  });
});
