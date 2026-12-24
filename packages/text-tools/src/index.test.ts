import { describe, expect, it } from "vitest";

import { countText, dedupeLines, replaceText } from "./index";

describe("dedupeLines", () => {
  it("keeps first occurrence order and reports stats", () => {
    const result = dedupeLines("b\na\nb\n\na");
    expect(result.text).toBe("b\na");
    expect(result).toMatchObject({ total: 5, kept: 2, removed: 3 });
  });

  it("supports trim and ignoreCase", () => {
    const result = dedupeLines("Hello\n hello \nHELLO", { trim: true, ignoreCase: true });
    expect(result).toMatchObject({ text: "Hello", kept: 1, removed: 2 });
  });

  it("can keep empty lines when ignoreEmpty is false", () => {
    const result = dedupeLines("a\n\n\na", { ignoreEmpty: false });
    expect(result.text).toBe("a\n");
    expect(result).toMatchObject({ kept: 2, removed: 2 });
  });

  it("handles CRLF and empty input", () => {
    expect(dedupeLines("x\r\ny\r\nx").text).toBe("x\ny");
    expect(dedupeLines("")).toMatchObject({ text: "", total: 0, kept: 0, removed: 0 });
  });
});

describe("countText", () => {
  it("counts characters, Chinese, latin words, lines and paragraphs", () => {
    const input = "你好 world 2026\n第二行\n\n第三段 with two words";
    const stats = countText(input);
    expect(stats.chinese).toBe(8);
    expect(stats.words).toBe(5);
    expect(stats.lines).toBe(4);
    expect(stats.paragraphs).toBe(2);
    expect(stats.chars).toBe([...input].length);
    expect(stats.charsNoSpace).toBe([...input.replace(/\s/g, "")].length);
  });

  it("returns zeros for empty or whitespace-only input", () => {
    expect(countText("")).toEqual({
      chars: 0,
      charsNoSpace: 0,
      chinese: 0,
      words: 0,
      lines: 0,
      paragraphs: 0,
    });
    expect(countText("   \n  ").paragraphs).toBe(0);
  });
});

describe("replaceText", () => {
  it("replaces plain text literally", () => {
    const result = replaceText("a.b.a", { find: "a", replace: "$&x" });
    expect(result).toEqual({ text: "$&x.b.$&x", count: 2, error: "" });
  });

  it("supports case-insensitive plain replacement", () => {
    const result = replaceText("Cat cat CAT", { find: "cat", replace: "dog", ignoreCase: true });
    expect(result).toEqual({ text: "dog dog dog", count: 3, error: "" });
  });

  it("supports regex with groups and backreferences", () => {
    const result = replaceText("2026-12-23", { find: "(\\d+)-(\\d+)", replace: "$2/$1", useRegex: true });
    expect(result).toEqual({ text: "12/2026-23", count: 1, error: "" });
  });

  it("counts zero-width regex matches the same way replace does", () => {
    expect(replaceText("ab", { find: "a*", replace: "X", useRegex: true })).toEqual({ text: "XXbX", count: 3, error: "" });
    expect(replaceText("ab", { find: "(?=b)", replace: "-", useRegex: true })).toEqual({ text: "a-b", count: 1, error: "" });
    expect(replaceText("ab", { find: "^", replace: ">", useRegex: true })).toEqual({ text: ">ab", count: 1, error: "" });
    expect(replaceText("ab", { find: "$", replace: "<", useRegex: true })).toEqual({ text: "ab<", count: 1, error: "" });
  });

  it("reports invalid regex without touching input", () => {
    const result = replaceText("abc", { find: "(", replace: "x", useRegex: true });
    expect(result.count).toBe(0);
    expect(result.text).toBe("abc");
    expect(result.error).not.toBe("");
  });

  it("returns input unchanged when find is empty", () => {
    expect(replaceText("abc", { find: "", replace: "x" })).toEqual({ text: "abc", count: 0, error: "" });
  });
});
