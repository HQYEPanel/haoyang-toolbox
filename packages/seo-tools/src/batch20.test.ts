import { describe, expect, it } from "vitest";
import { analyzeKeywordDensity, keywordStats } from "./keyword-density";
import { auditMeta } from "./meta-audit";

describe("keyword density", () => {
  it("computes keyword stats ignoring case and non-overlapping", () => {
    expect(keywordStats("Apple apple APPLE banana", "apple")).toMatchObject({ count: 3, length: 5, density: 71.43 });
    expect(keywordStats("你好你好", "你好")).toMatchObject({ count: 2, density: 100 });
    expect(keywordStats("abc", "")).toMatchObject({ count: 0, density: 0 });
  });

  it("finds top Chinese n-grams and drops covered short words", () => {
    const text = "人工智能正在改变世界，人工智能应用越来越广。人工智能和机器学习是热门方向。";
    const result = analyzeKeywordDensity(text);
    expect(result.rows[0].word).toBe("人工智能");
    expect(result.rows[0].count).toBe(3);
    expect(result.rows.some((row) => row.word === "智能")).toBe(false);
  });

  it("counts English words and filters stop words", () => {
    const result = analyzeKeywordDensity("The quick brown fox jumps over the lazy dog. The fox is quick.");
    expect(result.rows.some((row) => row.word === "the" || row.word === "over" || row.word === "is")).toBe(false);
    expect(result.rows.find((row) => row.word === "fox")?.count).toBe(2);
    expect(result.rows.find((row) => row.word === "quick")?.count).toBe(2);
  });

  it("returns empty rows for empty input and respects limit", () => {
    expect(analyzeKeywordDensity("").rows).toEqual([]);
    const many = analyzeKeywordDensity("苹果 苹果 苹果 香蕉 香蕉 香蕉 橙子 橙子 橙子", { limit: 5 });
    expect(many.rows.length).toBeLessThanOrEqual(5);
    expect(many.rows.some((row) => row.word === "苹果")).toBe(true);
  });

  it("keeps short words that appear more often than their longer supersets", () => {
    const rows = analyzeKeywordDensity("机器 机器学习 机器 机器学习 机器").rows;
    expect(rows.find((row) => row.word === "机器")?.count).toBe(5);
    expect(rows.find((row) => row.word === "机器学习")?.count).toBe(2);
  });
});

describe("auditMeta", () => {
  const goodHtml = [
    '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    "<title>昊炀开源工具箱：好用的免费在线工具合集</title>",
    `<meta name="description" content="${"免费在线工具，本地处理，支持文本、图片、开发与生活计算，三语界面，开源可自部署。".repeat(2)}">`,
    '<link rel="canonical" href="https://example.com/tools">',
    '<meta property="og:title" content="标题"><meta property="og:description" content="描述"><meta property="og:image" content="https://example.com/og.png">',
    '<meta name="twitter:card" content="summary_large_image">',
    '<script type="application/ld+json">{"@context":"https://schema.org"}</script>',
    '</head><body><h1>工具</h1><img src="a.png" alt="示例"><img src="b.png" alt="示例二">',
    '<a href="/about">关于</a><a href="https://other.com/x">外链</a></body></html>',
  ].join("");

  it("scores a complete page 100", () => {
    const result = auditMeta(goodHtml);
    expect(result.checks.every((item) => item.status === "pass")).toBe(true);
    expect(result.score).toBe(100);
    expect(result.stats).toMatchObject({ h1: 1, images: 2, missingAlt: 0, links: 2, externalLinks: 1 });
  });

  it("reports missing basics and multiple h1", () => {
    const bad = auditMeta(
      "<html><body><h1>一</h1><h1>二</h1><img src=x><a href='https://x.com'>x</a></body></html>",
    );
    const byId = Object.fromEntries(bad.checks.map((item) => [item.id, item]));
    expect(byId.title.status).toBe("fail");
    expect(byId.description.status).toBe("fail");
    expect(byId.h1).toMatchObject({ status: "warn", value: "2" });
    expect(byId.viewport.status).toBe("fail");
    expect(byId.imgAlt).toMatchObject({ status: "warn", value: "1/1" });
    expect(byId.og.value).toBe("");
    expect(byId.twitter.status).toBe("warn");
    expect(bad.score).toBeLessThan(50);
  });

  it("flags short titles as warnings and extracts details", () => {
    const short = auditMeta("<title>短</title>");
    const title = short.checks.find((item) => item.id === "title");
    expect(title).toMatchObject({ status: "warn", value: "1", detail: "短" });
    const empty = auditMeta("");
    expect(empty.checks.find((item) => item.id === "title")?.status).toBe("fail");
    expect(empty.checks.find((item) => item.id === "imgAlt")?.status).toBe("pass");
  });

  it("handles > in attributes, ignores script blocks and resolves prototype entity names", () => {
    const description = "1 > 0 的说明文字，用来测试属性里的尖括号不会截断标签。";
    const html = [
      '<html lang="zh-CN"><head><title>A &amp; B &constructor;</title>',
      `<meta name="description" content="${description}">`,
      '<script>var s = "<h1>x</h1><img src=a>";</script>',
      '<script type="application/ld+json; charset=utf-8">{}</script>',
      "</head><body><h1>真标题</h1>",
      '<img src="a.png" alt="ok > fine"><a href="//EXAMPLE.com/x">x</a>',
      '<link rel="canonical" href="https://example.com/page">',
      "</body></html>",
    ].join("");
    const result = auditMeta(html);
    const byId = Object.fromEntries(result.checks.map((item) => [item.id, item]));
    expect(byId.title.detail).toBe("A & B &constructor;");
    expect(byId.description.value).toBe(String([...description].length));
    expect(byId.h1).toMatchObject({ status: "pass", value: "1" });
    expect(byId.imgAlt).toMatchObject({ status: "pass", value: "0/1" });
    expect(byId.jsonld).toMatchObject({ status: "pass", value: "1" });
    expect(result.stats.links).toBe(1);
    expect(result.stats.externalLinks).toBe(0);
  });
});
