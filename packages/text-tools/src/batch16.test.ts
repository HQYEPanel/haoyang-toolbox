import { describe, expect, it } from "vitest";
import {
  decodeHtml,
  decodeUnicode,
  decodeUrl,
  encodeHtml,
  encodeUnicode,
  encodeUrl,
} from "./escape";
import { CHENGYU_COUNT, searchChengyu } from "./chengyu";
import { inspectHanzi } from "./hanzi";
import { appendKinHop, KIN_HOPS, kinTitles, popKinHop } from "./kin";

describe("escape helpers", () => {
  it("encodes and decodes URLs with + for spaces", () => {
    expect(encodeUrl("a b&c=中文")).toBe("a+b%26c%3D%E4%B8%AD%E6%96%87");
    expect(decodeUrl("a+b%26c%3D%E4%B8%AD%E6%96%87")).toBe("a b&c=中文");
    expect(() => decodeUrl("%E0%A4%A")).toThrow();
  });

  it("encodes and decodes HTML entities including named references", () => {
    expect(encodeHtml("<a href='x'>&</a>")).toBe("&lt;a href=&#39;x&#39;&gt;&amp;&lt;/a&gt;");
    expect(decodeHtml("&lt;b&gt;&amp;&nbsp;&#x4e2d;&#25991;&copy;&unknown;")).toBe("<b>&\u00a0中文©&unknown;");
    expect(decodeHtml("&#1114112;&#x110000;")).toBe("&#1114112;&#x110000;");
  });

  it("escapes and restores Unicode sequences", () => {
    expect(encodeUnicode("A中😀")).toBe("A\\u4e2d\\u{1f600}");
    expect(decodeUnicode("\\u4e2d\\u{1f600}\\x41")).toBe("中😀A");
    expect(encodeUnicode("plain ASCII")).toBe("plain ASCII");
  });
});

describe("chengyu", () => {
  it("searches exact, prefix, pinyin, meaning and empty queries", () => {
    expect(CHENGYU_COUNT).toBe(438);
    expect(searchChengyu("一心一意").map((item) => item.word)).toEqual(["一心一意"]);
    expect(searchChengyu("一", 5).map((item) => item.word)).toEqual(["一成不变", "一帆风顺", "一见钟情", "一举两得", "一鸣惊人"]);
    expect(searchChengyu("").length).toBe(12);
    expect(searchChengyu("zzz")).toEqual([]);
    const hit = searchChengyu("一心一意")[0];
    expect(hit?.meaning).toContain("专一");
    expect(hit?.example).toBeTruthy();
  });
});

describe("hanzi", () => {
  it("returns pinyin, Unicode code point and UTF-8 bytes", () => {
    const rows = inspectHanzi("汉A");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      char: "汉",
      isHan: true,
      pinyin: "hàn",
      pinyinNum: "han4",
      codePoint: 27721,
      unicode: "U+6C49",
      utf8Hex: "E6 B1 89",
    });
    expect(rows[0]?.utf8Bytes).toEqual([230, 177, 137]);
    expect(rows[1]).toMatchObject({ char: "A", isHan: false, pinyin: "", unicode: "U+0041", utf8Hex: "41" });
    expect(inspectHanzi("")).toEqual([]);
  });
});

describe("kin", () => {
  it("resolves kinship titles, reverse lookup and traditional output", () => {
    expect(KIN_HOPS).toContain("爸爸");
    expect(kinTitles("妈妈的哥哥", 1, false, false)).toContain("大舅");
    expect(kinTitles("爸爸", 1, true, false)).toEqual(["儿子"]);
    expect(kinTitles("爸爸", 0, true, false)).toEqual(["女儿"]);
    expect(kinTitles("妈妈的哥哥", 1, false, true)).toEqual(kinTitles("妈妈的哥哥", 1, false, false));
    expect(kinTitles("", 1, false, false)).toEqual([]);
  });

  it("builds and trims relation chains", () => {
    expect(appendKinHop("", "妈妈")).toBe("妈妈");
    expect(appendKinHop("妈妈", "哥哥")).toBe("妈妈的哥哥");
    expect(popKinHop("妈妈的哥哥")).toBe("妈妈");
    expect(popKinHop("爸爸")).toBe("");
  });
});
