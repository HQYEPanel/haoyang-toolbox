import { describe, expect, it } from "vitest";
import { buildMetaTags } from "./index";

describe("buildMetaTags 网页分享标签", () => {
  it("builds title, description, Open Graph and Twitter Card tags", () => {
    const out = buildMetaTags({
      title: "昊炀开源工具箱",
      description: "永久免费的实用工具平台",
      url: "https://example.com/",
      image: "https://example.com/cover.png",
      site: "昊炀开源工具箱",
    });
    expect(out.split("\n")).toEqual([
      "<title>昊炀开源工具箱</title>",
      '<meta name="description" content="永久免费的实用工具平台" />',
      '<meta property="og:title" content="昊炀开源工具箱" />',
      '<meta property="og:description" content="永久免费的实用工具平台" />',
      '<meta property="og:url" content="https://example.com/" />',
      '<meta property="og:image" content="https://example.com/cover.png" />',
      '<meta property="og:site_name" content="昊炀开源工具箱" />',
      '<meta name="twitter:card" content="summary_large_image" />',
      '<meta name="twitter:title" content="昊炀开源工具箱" />',
      '<meta name="twitter:description" content="永久免费的实用工具平台" />',
      '<meta name="twitter:image" content="https://example.com/cover.png" />',
    ]);
  });

  it("skips empty fields and falls back to a summary card", () => {
    const out = buildMetaTags({ title: "Only title", description: "", url: "", image: "", site: "" });
    expect(out.split("\n")).toEqual([
      "<title>Only title</title>",
      '<meta property="og:title" content="Only title" />',
      '<meta name="twitter:card" content="summary" />',
      '<meta name="twitter:title" content="Only title" />',
    ]);
    expect(buildMetaTags({ title: "", description: "", url: "", image: "", site: "" })).toBe(
      '<meta name="twitter:card" content="summary" />',
    );
  });

  it("escapes markup in attribute values", () => {
    const out = buildMetaTags({
      title: 'Tom & "Jerry" <b>',
      description: "a < b & c",
      url: "https://example.com/?a=1&b=2",
      image: "",
      site: "",
    });
    expect(out).toContain("<title>Tom &amp; &quot;Jerry&quot; &lt;b&gt;</title>");
    expect(out).toContain('<meta property="og:url" content="https://example.com/?a=1&amp;b=2" />');
    expect(out).toContain('<meta property="og:description" content="a &lt; b &amp; c" />');
  });
});
