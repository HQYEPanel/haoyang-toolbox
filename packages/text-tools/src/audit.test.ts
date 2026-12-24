import { describe, expect, it } from "vitest";
import { normalizeEmail, stripHtml, toSlug } from "./misc";
import { decodeHtml, decodeUnicode } from "./escape";
import { punctToChinese } from "./punct";
import { wrapText } from "./wrap";
import { toRmbUpper } from "./rmb";

describe("html entity decoding", () => {
  it("decodes entities once and keeps out-of-range numeric entities intact", () => {
    expect(stripHtml("<p>&amp;lt;b&amp;gt; &lt;i&gt;x&lt;/i&gt;</p>")).toBe("&lt;b&gt; <i>x</i>");
    expect(stripHtml("<p>&#999999999; and &#x110000; and &#20013;</p>")).toBe(
      "&#999999999; and &#x110000; and 中"
    );
    expect(stripHtml("<p>a&nbsp;&nbsp;b &amp; c</p>")).toBe("a b & c");
  });
});

describe("slug and email edges", () => {
  it("trims trailing hyphens left by the 180-char cut", () => {
    expect(toSlug("a".repeat(179) + " bbbb")).toBe("a".repeat(179));
    expect(toSlug("你好，世界！")).toBe("ni-hao-shi-jie");
    expect(toSlug("  Hello World  ")).toBe("hello-world");
  });

  it("rejects multiple @ or whitespace and keeps gmail canonicalization", () => {
    expect(() => normalizeEmail("a@b@c.com")).toThrow("invalid");
    expect(() => normalizeEmail("a b@c.com")).toThrow("invalid");
    expect(() => normalizeEmail("a@b\tc.com")).toThrow("invalid");
    expect(normalizeEmail("Foo.Bar+tag@GoogleMail.com").canonical).toBe("foobar@gmail.com");
  });
});

describe("escape helpers edge cases", () => {
  it("does not resolve prototype-named HTML entities", () => {
    expect(decodeHtml("&constructor; &toString; &amp; &copy;")).toBe("&constructor; &toString; & ©");
    expect(decodeHtml("&hasOwnProperty;")).toBe("&hasOwnProperty;");
  });

  it("keeps out-of-range unicode escapes intact", () => {
    expect(decodeUnicode("\\u{10ffff}")).toBe(String.fromCodePoint(0x10ffff));
    expect(decodeUnicode("\\u{110000}")).toBe("\\u{110000}");
    expect(decodeUnicode("\\u{1f600} \\u4e2d")).toBe("😀 中");
  });
});

describe("punct to Chinese keeps comparison operators", () => {
  it("does not turn angle brackets into book-title marks", () => {
    expect(punctToChinese("a < b && c > d")).toBe("a < b && c > d");
    expect(punctToChinese("《书名》")).toBe("《书名》");
    expect(punctToChinese("Hello, world.")).toBe("Hello， world。");
  });
});

describe("wrapText non-finite width", () => {
  it("falls back to the minimum width instead of producing empty lines", () => {
    expect(wrapText("一二三四五六七八九十", Number.NaN)).toBe("一二三四五六七八\n九十");
    expect(wrapText("abc", Number.POSITIVE_INFINITY)).toBe("abc");
  });
});

describe("rmb uppercase rounding carry", () => {
  it("carries over to the next yuan when fen rounds to 100", () => {
    expect(toRmbUpper("1.999")).toBe("贰元整");
    expect(toRmbUpper("0.999")).toBe("壹元整");
    expect(() => toRmbUpper("999999999999.999")).toThrow("tooBig");
    expect(toRmbUpper("1.005")).toBe("壹元零壹分");
    expect(toRmbUpper("1234.56")).toBe("壹仟贰佰叁拾肆元伍角陆分");
    expect(toRmbUpper("12,345.67")).toBe("壹万贰仟叁佰肆拾伍元陆角柒分");
  });
});
