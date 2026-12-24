import { describe, expect, it } from "vitest";
import {
  DEFAULT_SENSITIVE_WORDS,
  annotatePinyin,
  batchCombinationCount,
  buildWordList,
  extractTemplateVariables,
  findSensitiveHits,
  generateBatch,
  markSensitiveSegments,
  parseBatchVariables,
  summarizeSensitiveHits,
  toRubyHtml,
} from "./index";

describe("text batch generator", () => {
  it("parses variables and reports malformed lines", () => {
    const parsed = parseBatchVariables(
      ["# 变量", "问候=你好, 您好，嗨", "姓名=张三,李四,张三", "坏行没有等号", "=空名字", "问候=重复", "空值= , "].join("\n"),
    );
    expect(parsed.variables).toEqual([
      { name: "问候", values: ["你好", "您好", "嗨"] },
      { name: "姓名", values: ["张三", "李四"] },
    ]);
    expect(parsed.errors).toEqual(["坏行没有等号", "=空名字", "问候=重复", "空值= ,"]);
    expect(batchCombinationCount(parsed.variables)).toBe(6);
    expect(batchCombinationCount([])).toBe(1);
  });

  it("generates cartesian combinations with numbering and keeps unknown placeholders", () => {
    const { variables } = parseBatchVariables("问候=你好,您好\n姓名=张三,李四");
    const lines = generateBatch("{问候}，{姓名}（第{序号}位）", variables, { start: 1, pad: 2 });
    expect(lines).toEqual([
      "你好，张三（第01位）",
      "你好，李四（第02位）",
      "您好，张三（第03位）",
      "您好，李四（第04位）",
    ]);
    expect(extractTemplateVariables("{a}{b}{a}{序号}")).toEqual(["a", "b", "序号"]);
    expect(generateBatch("{a}-{未知}", [{ name: "a", values: ["x", "y"] }])).toEqual(["x-{未知}", "y-{未知}"]);
    expect(generateBatch("｛问候｝（｛序号｝）", [{ name: "问候", values: ["hi"] }], { start: 3 })).toEqual(["hi（3）"]);
    expect(generateBatch("固定文本", [])).toEqual(["固定文本"]);
    expect(generateBatch("{序号}", [], { start: 9, pad: 3 })).toEqual(["009"]);
    // 变量名包含原型属性名时不受原型链影响
    const proto = parseBatchVariables("constructor=a,b");
    expect(generateBatch("{constructor}", proto.variables)).toEqual(["a", "b"]);
    expect(() =>
      generateBatch("{a}", [
        { name: "a", values: ["1", "2", "3"] },
        { name: "b", values: ["1", "2", "3"] },
        { name: "c", values: ["1", "2", "3"] },
      ], { max: 10 }),
    ).toThrow("toolarge");
    expect(generateBatch("{a}", [{ name: "a", values: ["1", "2"] }])).toHaveLength(2);
  });
});

describe("sensitive word detection", () => {
  it("builds merged word lists and finds hits longest-first without overlap", () => {
    expect(DEFAULT_SENSITIVE_WORDS.length).toBeGreaterThanOrEqual(50);
    const list = buildWordList("自定义词\nVIP\n自定义词\n# 注释", true);
    expect(list.filter((item) => item.category === "custom").map((item) => item.word)).toEqual(["自定义词", "VIP"]);
    expect(list.some((item) => item.word === "最佳" && item.category === "absolute")).toBe(true);
    expect(buildWordList("x", false)).toEqual([{ word: "x", category: "custom" }]);

    const text = "这是最好的产品，国家级品质，加微信领取";
    const hits = findSensitiveHits(text, DEFAULT_SENSITIVE_WORDS);
    expect(hits.map((hit) => hit.word)).toEqual(["最好", "国家级", "加微信"]);
    expect(hits.map((hit) => hit.category)).toEqual(["absolute", "absolute", "traffic"]);
    for (const hit of hits) expect(text.slice(hit.start, hit.end)).toBe(hit.word);
    expect(summarizeSensitiveHits(hits)).toEqual({ total: 3, unique: 3, byCategory: { absolute: 2, traffic: 1 } });

    const segments = markSensitiveSegments(text, hits);
    expect(segments.map((item) => item.text).join("")).toBe(text);
    expect(segments.filter((item) => item.hit)).toHaveLength(3);

    const overlap = findSensitiveHits("最佳品", [
      { word: "最佳", category: "absolute" },
      { word: "佳品", category: "absolute" },
    ]);
    expect(overlap.map((hit) => hit.word)).toEqual(["最佳"]);
    const longest = findSensitiveHits("最好的", [
      { word: "最好", category: "absolute" },
      { word: "最好的", category: "promise" },
    ]);
    expect(longest.map((hit) => hit.word)).toEqual(["最好的"]);
    const lower = findSensitiveHits("成为vip会员", buildWordList("VIP", false));
    expect(lower).toHaveLength(1);
    expect(lower[0]).toMatchObject({ word: "VIP", start: 2, end: 5 });
    // 小写后长度变化的字符（土耳其语 İ）不能造成下标错位
    const turkish = findSensitiveHits("去İstanbul旅游", [{ word: "İstanbul", category: "custom" }]);
    expect(turkish).toHaveLength(1);
    expect(turkish[0]).toMatchObject({ word: "İstanbul", category: "custom", start: 1, end: 9 });
    expect("去İstanbul旅游".slice(turkish[0]!.start, turkish[0]!.end)).toBe("İstanbul");
    expect(findSensitiveHits("", DEFAULT_SENSITIVE_WORDS)).toEqual([]);
  });
});

describe("pinyin ruby annotation", () => {
  it("annotates characters and keeps polyphonic words", () => {
    expect(annotatePinyin("你好")).toEqual([
      { char: "你", pinyin: "nǐ", isHan: true },
      { char: "好", pinyin: "hǎo", isHan: true },
    ]);
    expect(annotatePinyin("A1")).toEqual([
      { char: "A", pinyin: "", isHan: false },
      { char: "1", pinyin: "", isHan: false },
    ]);
    expect(annotatePinyin("重庆").map((item) => item.pinyin)).toEqual(["chóng", "qìng"]);
    expect(annotatePinyin("重庆", "num").map((item) => item.pinyin)).toEqual(["chong2", "qing4"]);
    expect(annotatePinyin("你好", "none").map((item) => item.pinyin)).toEqual(["ni", "hao"]);
    expect(annotatePinyin("")).toEqual([]);
    expect(annotatePinyin("，", "symbol")).toEqual([{ char: "，", pinyin: "", isHan: false }]);
  });

  it("produces escaped ruby html", () => {
    expect(toRubyHtml("你<好>")).toBe("<ruby>你<rt>nǐ</rt></ruby>&lt;<ruby>好<rt>hǎo</rt></ruby>&gt;");
    expect(toRubyHtml("A1")).toBe("A1");
    expect(toRubyHtml("重庆", "num")).toContain("<rt>chong2</rt>");
    expect(toRubyHtml("")).toBe("");
    expect(toRubyHtml("a&b")).toBe("a&amp;b");
  });
});
