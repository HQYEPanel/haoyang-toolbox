import { describe, expect, it } from "vitest";
import { normalizeEmail, stripHtml, toSlug } from "./misc";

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
