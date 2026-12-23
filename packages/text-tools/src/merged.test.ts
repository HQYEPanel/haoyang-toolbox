import { describe, expect, it } from "vitest";

import { convertZh, toFullWidth, toHalfWidth, toPinyin, toRmbUpper } from "./index";

describe("convertZh", () => {
  it("converts simplified and traditional characters", () => {
    expect(convertZh("汉字简体测试", "s2t")).toBe("漢字簡體測試");
    expect(convertZh("漢字簡體測試", "t2s")).toBe("汉字简体测试");
  });

  it("keeps non-Chinese characters untouched", () => {
    expect(convertZh("Hello 123 开源工具", "s2t")).toBe("Hello 123 開源工具");
    expect(convertZh("", "s2t")).toBe("");
  });
});

describe("toRmbUpper", () => {
  it("formats typical invoice amounts", () => {
    expect(toRmbUpper("1234.56")).toBe("壹仟贰佰叁拾肆元伍角陆分");
    expect(toRmbUpper("100")).toBe("壹佰元整");
    expect(toRmbUpper("0")).toBe("零元整");
    expect(toRmbUpper("￥1,000.05")).toBe("壹仟元零伍分");
    expect(toRmbUpper("-12.3")).toBe("负壹拾贰元叁角");
    expect(toRmbUpper("100000001")).toBe("壹亿零壹元整");
  });

  it("throws with a reason on invalid or oversized input", () => {
    expect(() => toRmbUpper("")).toThrow("empty");
    expect(() => toRmbUpper("12.345.6")).toThrow("invalid");
    expect(() => toRmbUpper("1234567890123")).toThrow("tooBig");
  });
});

describe("width conversion", () => {
  it("converts ASCII to full width and back", () => {
    expect(toFullWidth("Hello 123!")).toBe("Ｈｅｌｌｏ　１２３！");
    expect(toHalfWidth("Ｈｅｌｌｏ　１２３！")).toBe("Hello 123!");
  });

  it("leaves CJK characters unchanged", () => {
    expect(toHalfWidth("开源 ＡＢＣ")).toBe("开源 ABC");
    expect(toFullWidth("开源 abc")).toBe("开源　ａｂｃ");
  });
});

describe("toPinyin", () => {
  it("supports tone marks, tone numbers and no tones", () => {
    expect(toPinyin("汉语拼音")).toBe("hàn yǔ pīn yīn");
    expect(toPinyin("汉语拼音", "num")).toBe("han4 yu3 pin1 yin1");
    expect(toPinyin("汉语拼音", "none")).toBe("han yu pin yin");
  });

  it("keeps latin words and returns empty for blank input", () => {
    expect(toPinyin("AI工具", "none")).toBe("AI gong ju");
    expect(toPinyin("   ")).toBe("");
  });
});
