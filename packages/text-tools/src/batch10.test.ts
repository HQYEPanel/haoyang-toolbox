import { describe, expect, it } from "vitest";
import { caesarShift, toNumeronym, wordFreq } from "./index";

describe("toNumeronym 数字缩写", () => {
  it("shortens long words and keeps short ones", () => {
    expect(toNumeronym("internationalization localization")).toBe("i18n l10n");
    expect(toNumeronym("haoyang")).toBe("h5g");
    expect(toNumeronym("Hello, World!")).toBe("H3o, W3d!");
    expect(toNumeronym("cat dog 中文 中文词 一二三四")).toBe("cat dog 中文 中文词 一2四");
  });
});

describe("wordFreq 词频统计", () => {
  it("counts latin words case-insensitively and CJK characters", () => {
    const stats = wordFreq("go go stop 中文字");
    expect(stats.latinCount).toBe(3);
    expect(stats.cjkCount).toBe(3);
    expect(stats.minutes).toBe(1);
    expect(stats.rows).toHaveLength(5);
    expect(stats.rows[0]).toEqual({ word: "go", count: 2 });
    expect(stats.rows.find((r) => r.word === "stop")?.count).toBe(1);
    expect(stats.rows.find((r) => r.word === "中")?.count).toBe(1);
    expect(wordFreq("Go go GO").rows[0]).toEqual({ word: "go", count: 3 });
    expect(wordFreq("中中文字").rows[0]).toEqual({ word: "中", count: 2 });
  });

  it("handles empty text and limits rows", () => {
    expect(wordFreq("")).toEqual({ rows: [], latinCount: 0, cjkCount: 0, minutes: 0 });
    expect(wordFreq("a b c d e f", 2).rows).toHaveLength(2);
    const many = Array.from({ length: 100 }, (_, i) => `w${i}`).join(" ");
    expect(wordFreq(many, 200).rows).toHaveLength(80);
    expect(wordFreq("x".repeat(0) + Array.from({ length: 400 }, () => "word").join(" ")).minutes).toBe(2);
  });
});

describe("caesarShift 凯撒密码", () => {
  it("shifts only A-Z letters and normalizes the shift", () => {
    expect(caesarShift("Hello, World!", 13)).toBe("Uryyb, Jbeyq!");
    expect(caesarShift("Uryyb, Jbeyq!", 13)).toBe("Hello, World!");
    expect(caesarShift("abc XYZ 123 中文", 1)).toBe("bcd YZA 123 中文");
    expect(caesarShift("bcd", -1)).toBe("abc");
    expect(caesarShift("abc", 27)).toBe("bcd");
    expect(caesarShift("abc", Number.NaN)).toBe("abc");
    expect(caesarShift("", 5)).toBe("");
  });
});
