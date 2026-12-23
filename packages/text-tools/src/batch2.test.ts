import { describe, expect, it } from "vitest";
import {
  changeTextCase,
  convertCase,
  extractFromText,
  lineStats,
  punctToChinese,
  punctToEnglish,
  renderMarkdown,
  transformLines,
  wrapText,
} from "./index";

describe("changeTextCase", () => {
  it("uppercases and lowercases", () => {
    expect(changeTextCase("Hello 昊炀", "upper")).toBe("HELLO 昊炀");
    expect(changeTextCase("Hello 昊炀", "lower")).toBe("hello 昊炀");
  });

  it("title-cases each word and sentence-cases starts", () => {
    expect(changeTextCase("hello WORLD", "title")).toBe("Hello World");
    expect(changeTextCase("hello world. foo bar!", "sentence")).toBe("Hello world. Foo bar!");
    expect(changeTextCase("你好。world", "sentence")).toBe("你好。World");
  });

  it("inverts letter case", () => {
    expect(changeTextCase("AbC 123 昊", "invert")).toBe("aBc 123 昊");
  });
});

describe("convertCase", () => {
  it("converts naming styles", () => {
    const input = "user profile id";
    expect(convertCase(input, "camel")).toBe("userProfileId");
    expect(convertCase(input, "pascal")).toBe("UserProfileId");
    expect(convertCase(input, "snake")).toBe("user_profile_id");
    expect(convertCase(input, "kebab")).toBe("user-profile-id");
    expect(convertCase(input, "constant")).toBe("USER_PROFILE_ID");
    expect(convertCase(input, "title")).toBe("User Profile Id");
    expect(convertCase(input, "lower")).toBe("user profile id");
    expect(convertCase(input, "upper")).toBe("USER PROFILE ID");
  });

  it("splits camelCase and empty input", () => {
    expect(convertCase("userProfileID", "snake")).toBe("user_profile_id");
    expect(convertCase("   ", "camel")).toBe("");
  });
});

describe("transformLines / lineStats", () => {
  it("sorts numerically, dedupes, reverses and trims", () => {
    expect(transformLines("item10\nitem2\nitem1", "sort")).toBe("item1\nitem2\nitem10");
    expect(transformLines("item10\nitem2\nitem1", "sortDesc")).toBe("item10\nitem2\nitem1");
    expect(transformLines("a\nb\na\nc\nb", "unique")).toBe("a\nb\nc");
    expect(transformLines("a\nb\nc", "reverse")).toBe("c\nb\na");
    expect(transformLines("  a  \n\n b \n\n", "trim")).toBe("a\nb");
  });

  it("shuffles without losing lines", () => {
    const input = "a\nb\nc\nd\ne";
    const shuffled = transformLines(input, "shuffle").split("\n").sort();
    expect(shuffled).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("counts lines, non-empty lines, unique lines and characters", () => {
    expect(lineStats("a\nb\na\n\n")).toEqual({ lines: 5, nonempty: 3, unique: 3, chars: 7 });
    expect(lineStats("")).toEqual({ lines: 0, nonempty: 0, unique: 0, chars: 0 });
  });
});

describe("extractFromText", () => {
  it("extracts deduped emails and urls", () => {
    const found = extractFromText(
      "联系 Hello@Example.com 或 hello@example.com，访问 www.example.com/a 与 https://foo.cn/x。",
    );
    expect(found.emails).toEqual(["Hello@Example.com"]);
    expect(found.urls).toEqual(["https://www.example.com/a", "https://foo.cn/x"]);
  });

  it("returns empty arrays when nothing matches", () => {
    expect(extractFromText("没有链接")).toEqual({ emails: [], urls: [] });
  });
});

describe("wrapText", () => {
  it("wraps by characters and keeps blank lines", () => {
    expect(wrapText("一二三四五六七八九十", 8)).toBe("一二三四五六七八\n九十");
    expect(wrapText("abcdefghij\n\nklmnopqrst", 8)).toBe("abcdefgh\nij\n\nklmnopqr\nst");
  });

  it("clamps width to 8..200", () => {
    expect(wrapText("abcdefghij", 2)).toBe("abcdefgh\nij");
    expect(wrapText("a".repeat(201), 500)).toBe("a".repeat(200) + "\na");
  });
});

describe("punct conversion", () => {
  it("converts Chinese punctuation to English", () => {
    expect(punctToEnglish("你好，世界。……“引号”——（测试）")).toBe('你好,世界...."引号"--(测试)');
  });

  it("converts English punctuation to Chinese with paired quotes", () => {
    expect(punctToChinese('Hello, "world". (ok) wait...')).toBe("Hello， “world”。 （ok） wait……");
  });
});

describe("renderMarkdown", () => {
  it("renders headings, lists, quotes, code and inline formatting", () => {
    const html = renderMarkdown(
      ["# 标题", "", "这是 **粗体** 和 *斜体* 与 `code`。", "", "- 一", "- 二", "", "> 引用", "", "---", "", "```js", "<b>x</b>", "```"].join("\n"),
    );
    expect(html).toContain("<h1>标题</h1>");
    expect(html).toContain("<strong>粗体</strong>");
    expect(html).toContain("<em>斜体</em>");
    expect(html).toContain("<code>code</code>");
    expect(html).toContain("<ul><li>一</li><li>二</li></ul>");
    expect(html).toContain("<blockquote>引用</blockquote>");
    expect(html).toContain("<hr />");
    expect(html).toContain("<pre><code>&lt;b&gt;x&lt;/b&gt;</code></pre>");
  });

  it("escapes raw HTML and blocks javascript: links", () => {
    const html = renderMarkdown('<script>alert(1)</script> [x](javascript:alert(1)) [ok](https://example.com/?a=1&b=2)');
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain('href="#"');
    expect(html).toContain('href="https://example.com/?a=1&amp;b=2"');
  });
});
