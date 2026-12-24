import { describe, expect, it } from "vitest";
import { formatArticle } from "./autoformat";
import { applyTextEffect, flipText, toVertical, upsideDown } from "./effects";
import { htmlToMarkdown, markdownToHtml } from "./html-markdown";

describe("formatArticle", () => {
  it("indents paragraphs, merges soft-wrapped lines and keeps headings/lists", () => {
    const input = "# 标题\n\n第一行中文\n第二行中文\n\n- 项目一\n- 项目二\n";
    const out = formatArticle(input, { cjkSpacing: false, punctuation: false });
    expect(out).toBe("# 标题\n\n\u3000\u3000第一行中文第二行中文\n\n- 项目一\n- 项目二\n");
  });

  it("adds spacing between CJK and latin/digits and converts punctuation", () => {
    const out = formatArticle("今天发布v0.11.1版本,新增10个工具.\n\n见https://example.com/a,b", {
      indent: false,
      paragraphSpacing: false,
    });
    const [line1, line2] = out.split("\n");
    expect(line1).toBe("今天发布 v0.11.1 版本，新增 10 个工具。");
    expect(line2).toBe("见 https://example.com/a,b");
  });

  it("keeps fenced code blocks untouched", () => {
    const input = "前言\n```js\nconst a = 中文, b = 1;\n```\n后记";
    const out = formatArticle(input);
    expect(out).toContain("```js\nconst a = 中文, b = 1;\n```");
    expect(out).not.toContain("\u3000\u3000const a");
  });

  it("handles empty input, BOM and CRLF", () => {
    expect(formatArticle("   \n\n")).toBe("");
    const out = formatArticle("\uFEFF一\r\n二\r\n\r\n三", { indent: false, cjkSpacing: false, punctuation: false });
    expect(out).toBe("一二\n\n三\n");
  });

  it("respects fence length, keeps table rows and trims spaces after full-width punctuation", () => {
    const input = "````md\n```\ninner\n```\n````\n\n| a | b |\n| --- | --- |\n\n中文, 中文";
    const out = formatArticle(input, { indent: false });
    expect(out).toContain("````md\n```\ninner\n```\n````");
    expect(out).toContain("| a | b |\n| --- | --- |");
    expect(out.endsWith("中文，中文\n")).toBe(true);
  });
});

describe("text effects", () => {
  it("applies math alphabets, circled/paren numbers and combining marks", () => {
    expect(applyTextEffect("AB", "bold")).toBe("𝐀𝐁");
    expect(applyTextEffect("0", "bold")).toBe(String.fromCodePoint(0x1d7ce));
    expect(applyTextEffect("C", "doubleStruck")).toBe("ℂ");
    expect(applyTextEffect("h", "italic")).toBe("ℎ");
    expect(applyTextEffect("e", "script")).toBe("ℯ");
    expect(applyTextEffect("a1", "circled")).toBe("ⓐ①");
    expect(applyTextEffect("12", "paren")).toBe("⑴⑵");
    expect(applyTextEffect("ab", "strike")).toBe("a\u0336b\u0336");
    expect(applyTextEffect("汉 A", "bold")).toBe("汉 𝐀");
  });

  it("flips and turns text upside down", () => {
    expect(flipText("abc")).toBe("cba");
    expect(flipText("a😀b")).toBe("b😀a");
    expect(upsideDown("ab")).toBe("qɐ");
    expect(upsideDown("Hello")).toBe("ollǝH");
  });

  it("lays text out vertically with per-column size", () => {
    expect(toVertical("一二三四五", 2)).toBe("五三一\n\u3000四二");
    expect(toVertical("", 10)).toBe("");
    expect(toVertical("abc", Number.NaN)).toBe("a\nb\nc");
    expect(toVertical("abc", 1)).toBe("cba");
    expect(() => toVertical("字".repeat(150000), 1)).not.toThrow();
  });
});

describe("htmlToMarkdown", () => {
  it("converts headings, paragraphs, inline styles and links", () => {
    const html =
      '<h1>标题</h1><p>你好 <strong>世界</strong> 与 <em>斜体</em>，<a href="https://example.com" title="x">链接</a>。</p>';
    expect(htmlToMarkdown(html)).toBe("# 标题\n\n你好 **世界** 与 *斜体*，[链接](https://example.com)。\n");
  });

  it("converts lists, blockquotes, images, code and tables", () => {
    const html =
      '<ul><li>一</li><li>二<ul><li>二点一</li></ul></li></ul><blockquote><p>引用</p></blockquote><p><img src="a.png" alt="图"></p><pre><code>const a = 1;\nconst b = 2;</code></pre>';
    const md = htmlToMarkdown(html);
    expect(md).toContain("- 一\n- 二\n  - 二点一");
    expect(md).toContain("![图](a.png)");
    expect(md).toContain("```\nconst a = 1;\nconst b = 2;\n```");
    expect(md).toContain("> 引用");

    const table = "<table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table>";
    expect(htmlToMarkdown(table)).toBe("| A | B |\n| --- | --- |\n| 1 | 2 |\n");
  });

  it("skips scripts/styles, escapes angle brackets and drops javascript links", () => {
    const html =
      '<script>alert(1)</script><style>p{color:red}</style><p>A &amp; B &lt;x&gt; <a href="javascript:alert(1)">点</a></p>';
    expect(htmlToMarkdown(html)).toBe("A & B &lt;x&gt; 点\n");
    expect(htmlToMarkdown("   ")).toBe("");
  });

  it("reuses the safe markdown renderer in the reverse direction", () => {
    expect(markdownToHtml("# T\n\n**b**")).toContain("<h1>T</h1>");
    expect(markdownToHtml("[x](javascript:alert(1))")).not.toContain("javascript:");
  });

  it("sanitizes unsafe URLs, wraps tricky targets and finds nested body", () => {
    expect(htmlToMarkdown('<a href="JavaScript:alert(1)">点</a>')).toBe("点\n");
    expect(htmlToMarkdown("<a href='java\tscript:alert(1)'>点</a>")).toBe("点\n");
    expect(htmlToMarkdown('<a href="data:text/html,<script>">点</a>')).toBe("点\n");
    expect(htmlToMarkdown('<img src="data:text/html,x" alt="图">')).toBe("图\n");
    expect(htmlToMarkdown('<img src="data:image/png;base64,AAAA" alt="图">')).toBe("![图](data:image/png;base64,AAAA)\n");
    expect(htmlToMarkdown('<a href="https://example.com/a(b)">x</a>')).toBe("[x](<https://example.com/a(b)>)\n");
    expect(htmlToMarkdown('<img src="https://example.com/a b.png" alt="a]b">')).toBe(
      "![a\\]b](<https://example.com/a b.png>)\n",
    );
    expect(htmlToMarkdown("<html><body><p>正文</p></body></html>")).toBe("正文\n");
  });
});
