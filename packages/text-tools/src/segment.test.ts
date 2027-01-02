import { describe, expect, it } from "vitest";
import { countSentences, segmentChinese } from "./segment";

describe("segmentChinese", () => {
  it("词元首尾相接可还原原文，并区分标点与空白", () => {
    const text = "我们学习了人工智能，人工智能很强大！\nHello world 2027。";
    const r = segmentChinese(text);
    expect(r.tokens.map((t) => t.text).join("")).toBe(text);
    expect(r.tokens[0]!.index).toBe(0);
    const punct = r.tokens.filter((t) => !t.isWordLike).map((t) => t.text);
    expect(punct).toContain("，");
    expect(punct).toContain("！");
    expect(punct).toContain("\n");
    expect(r.stats.chars).toBe(Array.from(text).length);
    expect(r.stats.words).toBe(r.words.length);
    expect(r.stats.tokens).toBe(r.tokens.length);
    expect(r.stats.words).toBeLessThan(r.stats.tokens);
    expect(r.segmentedText).toBe(text);
  });

  it("统计字符数（去空白）、词数、不同词数与句子数", () => {
    const r = segmentChinese("我们 学习。你好！");
    expect(r.stats.chars).toBe(9);
    expect(r.stats.charsNoSpace).toBe(8);
    expect(r.stats.sentences).toBe(2);
    expect(r.words).toContain("学习");
    expect(r.stats.uniqueWords).toBeGreaterThan(0);
    expect(r.stats.uniqueWords).toBeLessThanOrEqual(r.stats.words);
  });

  it("高频词按出现次数排序并计算占比（大小写合并）", () => {
    const r = segmentChinese("Apple apple 苹果 苹果 苹果 香蕉");
    expect(r.top[0]).toMatchObject({ word: "苹果", count: 3 });
    expect(r.top[0]!.ratio).toBeCloseTo(3 / 6, 10);
    const apple = r.top.find((t) => t.word.toLowerCase() === "apple");
    expect(apple).toMatchObject({ count: 2 });
    const top1 = segmentChinese("苹果 苹果 香蕉", { topN: 1 });
    expect(top1.top).toHaveLength(1);
    expect(top1.top[0]!.word).toBe("苹果");
  });

  it("removePunctuation 只保留词语并以空格相连", () => {
    const r = segmentChinese("我们，学习！", { removePunctuation: true });
    expect(r.segmentedText).toBe(r.words.join(" "));
    expect(r.segmentedText).not.toMatch(/[，！]/);
    expect(r.segmentedText).toBe("我们 学习");
    // tokens 仍保留完整词元
    expect(r.tokens.map((t) => t.text).join("")).toBe("我们，学习！");
  });

  it("空文本返回空结果，countSentences 正确计数", () => {
    const empty = segmentChinese("");
    expect(empty.tokens).toEqual([]);
    expect(empty.words).toEqual([]);
    expect(empty.top).toEqual([]);
    expect(empty.stats).toEqual({ chars: 0, charsNoSpace: 0, tokens: 0, words: 0, uniqueWords: 0, sentences: 0 });
    expect(countSentences("第一句。第二句！第三句？\n第四句")).toBe(4);
    expect(countSentences("没有标点")).toBe(1);
    expect(countSentences("   ")).toBe(0);
  });
});
