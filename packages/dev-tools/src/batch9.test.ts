import { describe, expect, it } from "vitest";
import { formatList, parseList, parseUserAgent } from "./index";

describe("parseList / formatList 名单转换", () => {
  it("parses lines, separators and JSON arrays", () => {
    expect(parseList("苹果\n香蕉\n橙子")).toEqual(["苹果", "香蕉", "橙子"]);
    expect(parseList("a, b，c;d|e")).toEqual(["a", "b", "c", "d", "e"]);
    expect(parseList('["x", "y"]')).toEqual(["x", "y"]);
    expect(parseList("[1,2]")).toEqual(["1", "2"]);
    expect(parseList("")).toEqual([]);
    expect(parseList("  \n ")).toEqual([]);
    expect(() => parseList('["a",')).toThrow();
    expect(parseList('{"a":1}')).toEqual(['{"a":1}']);
  });

  it("formats JSON, CSV, SQL and lines with escaping", () => {
    expect(formatList(["a", "b"], "json")).toBe('[\n  "a",\n  "b"\n]');
    expect(formatList(["a", "b"], "csv")).toBe('"a","b"');
    expect(formatList(['a"b', "c"], "csv")).toBe('"a""b","c"');
    expect(formatList(["a", "b"], "sql")).toBe("('a', 'b')");
    expect(formatList(["O'Neil"], "sql")).toBe("('O''Neil')");
    expect(formatList(["a", "b"], "lines")).toBe("a\nb");
  });
});

describe("parseUserAgent 浏览器标识", () => {
  it("reads Chrome on Windows desktop", () => {
    const ua =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
    expect(parseUserAgent(ua)).toEqual({
      browser: "Chrome",
      version: "131.0.0.0",
      os: "Windows 10 / 11",
      device: "Desktop",
    });
  });

  it("reads Safari on iPhone and Android tablet / mobile", () => {
    const iphone =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
    expect(parseUserAgent(iphone)).toEqual({
      browser: "Safari",
      version: "17.5",
      os: "iOS 17.5",
      device: "Mobile",
    });
    const tablet =
      "Mozilla/5.0 (Linux; Android 14; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36";
    expect(parseUserAgent(tablet)).toMatchObject({ browser: "Chrome", os: "Android 14", device: "Tablet" });
    const androidPhone =
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36";
    expect(parseUserAgent(androidPhone)).toMatchObject({ browser: "Chrome", os: "Android 14", device: "Mobile" });
  });

  it("prefers Edge and Firefox rules, handles empty input", () => {
    const edge =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0";
    expect(parseUserAgent(edge)).toMatchObject({ browser: "Edge", version: "130.0.0.0" });
    expect(parseUserAgent("Mozilla/5.0 (X11; Linux x86_64; rv:132.0) Gecko/20100101 Firefox/132.0")).toMatchObject({
      browser: "Firefox",
      version: "132.0",
      os: "Linux",
      device: "Desktop",
    });
    expect(parseUserAgent("")).toEqual({ browser: "", version: "", os: "", device: "" });
  });
});
