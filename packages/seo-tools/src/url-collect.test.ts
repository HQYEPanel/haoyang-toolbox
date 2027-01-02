import { describe, expect, it } from "vitest";
import {
  buildUrlCollectRows,
  decodeHtmlEntities,
  extractHtmlLinks,
  extractHtmlTitle,
  isStaticResourceUrl,
  parseCollectedPage,
  urlCollectRowsToCsv,
  urlCollectRowsToTxt,
} from "./url-collect";

const HTML = `<!doctype html>
<html><head>
<title>示例 &amp; 页面 &#8211; 列表</title>
<script>var a = '<a href="/in-script.html">x</a>';</script>
<style>/* <a href="/in-style.html"> */</style>
<!-- <a href="/in-comment.html">x</a> -->
</head><body>
<a href="/a.html">A</a>
<a HREF='/b/index.html#part'>B</a>
<a class="x" href=relative/page.html>相对</a>
<a href="https://other.example.com/out">外站</a>
<a href="//cdn.example.com/proto.html">协议相对</a>
<a href="javascript:void(0)">脚本</a>
<a href="mailto:hi@example.com">邮件</a>
<a href="#top">锚点</a>
<a href="/static/pic.JPG">图片</a>
<a href="/doc/report.pdf?x=1">PDF</a>
<a href="/a.html#again">重复</a>
<a href="/p?a=1&amp;b=2">带参数</a>
<a href=" /space.html ">空格</a>
<a>无链接</a>
<area href="/area.html">
</body></html>`;

describe("decodeHtmlEntities / extractHtmlTitle", () => {
  it("解码命名与数字实体", () => {
    expect(decodeHtmlEntities("A &amp; B &lt;c&gt; &quot;d&quot; &#39;e&#x21; &#20013;")).toBe("A & B <c> \"d\" 'e! 中");
    expect(decodeHtmlEntities("&unknown; &amp")).toBe("&unknown; &amp");
  });

  it("提取标题并合并空白，缺失返回空串", () => {
    expect(extractHtmlTitle(HTML)).toBe("示例 & 页面 – 列表");
    expect(extractHtmlTitle("<title>\n  多  行\n标题 </title>")).toBe("多 行 标题");
    expect(extractHtmlTitle("<html><body>无标题</body></html>")).toBe("");
    expect(extractHtmlTitle(`<title>${"字".repeat(400)}</title>`)).toHaveLength(300);
  });
});

describe("isStaticResourceUrl", () => {
  it("按路径后缀判断静态资源，忽略大小写与查询串", () => {
    expect(isStaticResourceUrl("https://example.com/a/pic.JPG?x=1")).toBe(true);
    expect(isStaticResourceUrl("https://example.com/a/app.js")).toBe(true);
    expect(isStaticResourceUrl("https://example.com/a/doc.pdf")).toBe(true);
    expect(isStaticResourceUrl("https://example.com/a/page.html")).toBe(false);
    expect(isStaticResourceUrl("https://example.com/a/noext")).toBe(false);
    expect(isStaticResourceUrl("https://example.com/")).toBe(false);
  });
});

describe("extractHtmlLinks", () => {
  const base = "https://example.com/list/index.html";

  it("解析相对 / 绝对 / 协议相对链接，过滤静态资源与非网页链接并去重", () => {
    expect(extractHtmlLinks(HTML, base)).toEqual([
      "https://example.com/a.html",
      "https://example.com/b/index.html",
      "https://example.com/list/relative/page.html",
      "https://other.example.com/out",
      "https://cdn.example.com/proto.html",
      "https://example.com/p?a=1&b=2",
      "https://example.com/space.html",
    ]);
    expect(extractHtmlLinks("<a href='http://x.com'>x</a>", "not a url")).toEqual(["http://x.com/"]);
  });

  it("stripQuery 去掉查询参数，sameHostOnly 只保留同域，limitPerPage 限制数量", () => {
    const withQuery = extractHtmlLinks(HTML, base, { stripQuery: true });
    expect(withQuery).toContain("https://example.com/p");
    expect(withQuery).not.toContain("https://example.com/p?a=1&b=2");
    const sameHost = extractHtmlLinks(HTML, base, { sameHostOnly: true });
    expect(sameHost).toEqual([
      "https://example.com/a.html",
      "https://example.com/b/index.html",
      "https://example.com/list/relative/page.html",
      "https://example.com/p?a=1&b=2",
      "https://example.com/space.html",
    ]);
    expect(extractHtmlLinks(HTML, base, { limitPerPage: 2 })).toEqual([
      "https://example.com/a.html",
      "https://example.com/b/index.html",
    ]);
    expect(extractHtmlLinks(HTML, base, { limitPerPage: 99999 })).toHaveLength(7);
    expect(extractHtmlLinks(HTML, base, { excludeStatic: false })).toContain("https://example.com/static/pic.JPG");
  });

  it("忽略脚本、样式与注释中的链接", () => {
    const links = extractHtmlLinks(HTML, base);
    expect(links).not.toContain("https://example.com/in-script.html");
    expect(links).not.toContain("https://example.com/in-style.html");
    expect(links).not.toContain("https://example.com/in-comment.html");
  });
});

describe("parseCollectedPage / buildUrlCollectRows / 导出", () => {
  it("解析页面并合并结果行：页面行在前、链接全局去重", () => {
    const page1 = parseCollectedPage(HTML, "https://example.com/list/index.html");
    const page2 = parseCollectedPage(
      "<title>第二页</title><a href='https://example.com/a.html'>已有</a><a href='https://example.com/new.html'>新</a>",
      "https://example.com/two"
    );
    const rows = buildUrlCollectRows([
      { url: "https://example.com/list/index.html", title: page1.title, links: page1.links },
      { url: "https://example.com/two", title: page2.title, links: page2.links },
    ]);
    expect(rows.map((r) => r.index)).toEqual(rows.map((_, i) => i + 1));
    expect(rows.slice(0, 2)).toEqual([
      { index: 1, kind: "page", url: "https://example.com/list/index.html", title: "示例 & 页面 – 列表", source: "" },
      { index: 2, kind: "page", url: "https://example.com/two", title: "第二页", source: "" },
    ]);
    expect(rows.filter((r) => r.kind === "link")).toHaveLength(8);
    expect(rows.filter((r) => r.url === "https://example.com/a.html")).toHaveLength(1);
    expect(rows.at(-1)).toMatchObject({ kind: "link", url: "https://example.com/new.html", source: "https://example.com/two" });

    const onlyPages = buildUrlCollectRows([{ url: "https://example.com/", title: "首页", links: ["https://example.com/x"] }], {
      includeLinks: false,
    });
    expect(onlyPages).toEqual([{ index: 1, kind: "page", url: "https://example.com/", title: "首页", source: "" }]);
  });

  it("导出 CSV（含转义）与 TXT", () => {
    const rows = buildUrlCollectRows([
      { url: "https://example.com/?a=1&b=2", title: '标题, "带引号"', links: ["https://example.com/x"] },
    ]);
    const csv = urlCollectRowsToCsv(rows, ["序号", "类型", "网址", "标题", "来源"]);
    expect(csv.split("\n")).toEqual([
      "序号,类型,网址,标题,来源",
      '1,page,https://example.com/?a=1&b=2,"标题, ""带引号""",',
      "2,link,https://example.com/x,,https://example.com/?a=1&b=2",
    ]);
    expect(urlCollectRowsToTxt(rows)).toBe("https://example.com/?a=1&b=2\nhttps://example.com/x");
  });
});
