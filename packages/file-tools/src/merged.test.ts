import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";

import {
  dateToUnixSeconds,
  diffLines,
  generatePassword,
  generateUuids,
  hashText,
  parseLocalInputValue,
  testRegex,
  toLocalInputValue,
  unixToDate,
} from "./index";

describe("diffLines", () => {
  it("marks added, removed and unchanged lines", () => {
    const rows = diffLines("alpha\nbeta\ngamma", "alpha\nbeta2\ngamma\ndelta");
    expect(rows).toEqual([
      { type: "same", text: "alpha" },
      { type: "del", text: "beta" },
      { type: "add", text: "beta2" },
      { type: "same", text: "gamma" },
      { type: "add", text: "delta" },
    ]);
  });

  it("handles identical and empty inputs", () => {
    expect(diffLines("a\nb", "a\nb")).toEqual([
      { type: "same", text: "a" },
      { type: "same", text: "b" },
    ]);
    expect(diffLines("", "")).toEqual([]);
  });
});

describe("testRegex", () => {
  it("returns matches with index and capture groups", () => {
    const hits = testRegex("(\\d+)-(\\w+)", "g", "12-ab 34-cd");
    expect(hits).toEqual([
      { index: 0, value: "12-ab", groups: ["12", "ab"] },
      { index: 6, value: "34-cd", groups: ["34", "cd"] },
    ]);
  });

  it("adds the global flag when missing and throws on invalid patterns", () => {
    expect(testRegex("a", "", "banana")).toHaveLength(3);
    expect(() => testRegex("(", "g", "text")).toThrow();
  });

  it("handles zero-length matches without looping forever", () => {
    const hits = testRegex("^", "gm", "a\nb");
    expect(hits).toHaveLength(2);
  });
});

describe("hashText", () => {
  it("matches Node crypto for MD5, SHA-1, SHA-256 and SHA-512", async () => {
    const source = "昊炀开源工具箱 abc 123";
    const result = await hashText(source);
    for (const algorithm of ["md5", "sha1", "sha256", "sha512"] as const) {
      expect(result[algorithm]).toBe(createHash(algorithm).update(source, "utf8").digest("hex"));
    }
    expect((await hashText("abc")).md5).toBe("900150983cd24fb0d6963f7d28e17f72");
  });
});

describe("timestamp helpers", () => {
  it("auto-detects seconds and milliseconds", () => {
    expect(unixToDate(0)?.toISOString()).toBe("1970-01-01T00:00:00.000Z");
    expect(unixToDate(1700000000)?.getTime()).toBe(1700000000000);
    expect(unixToDate(1700000000000)?.getTime()).toBe(1700000000000);
    expect(unixToDate(Number.NaN)).toBeNull();
  });

  it("converts dates to unix seconds and local input values", () => {
    const date = new Date(2026, 11, 23, 8, 5, 9);
    expect(dateToUnixSeconds(date)).toBe(Math.floor(date.getTime() / 1000));
    const value = toLocalInputValue(date);
    expect(value).toBe("2026-12-23T08:05:09");
    expect(parseLocalInputValue(value)?.getTime()).toBe(date.getTime());
    expect(parseLocalInputValue("2026-12-23T08:05")?.getSeconds()).toBe(0);
    expect(parseLocalInputValue("not a date")).toBeNull();
    expect(parseLocalInputValue("2026-02-30T10:00")).toBeNull();
    expect(parseLocalInputValue("2026-02-29T10:00")).toBeNull();
    expect(parseLocalInputValue("2026-13-01T10:00")).toBeNull();
    expect(parseLocalInputValue("2026-01-01T24:00")).toBeNull();
    expect(parseLocalInputValue("2024-02-29T00:00")?.getDate()).toBe(29);
  });
});

describe("generatePassword", () => {
  it("respects length and selected charsets", () => {
    const all = generatePassword({ length: 24, charsets: ["lower", "upper", "number", "symbol"] });
    expect(all).toHaveLength(24);
    expect(all).toMatch(/[a-z]/);
    expect(all).toMatch(/[A-Z]/);
    expect(all).toMatch(/[0-9]/);
    const lowerOnly = generatePassword({ length: 10, charsets: ["lower"] });
    expect(lowerOnly).toMatch(/^[a-z]{10}$/);
  });

  it("clamps length and rejects empty charset selection", () => {
    expect(generatePassword({ length: 1, charsets: ["lower", "number"] })).toHaveLength(4);
    expect(generatePassword({ length: 999, charsets: ["lower"] })).toHaveLength(64);
    expect(() => generatePassword({ length: 12, charsets: [] })).toThrow("noCharset");
  });
});

describe("generateUuids", () => {
  it("creates UUID v4 values and clamps the count", () => {
    const list = generateUuids(5);
    expect(list).toHaveLength(5);
    for (const id of list) {
      expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    }
    expect(generateUuids(0)).toHaveLength(1);
    expect(generateUuids(100)).toHaveLength(50);
  });
});
