import { describe, expect, it } from "vitest";
import { chineseToNumber, numberToChinese } from "./cnnum";
import { yearsOfShengxiao } from "./ganzhi";
import { hasHolidayData } from "./holidays";
import { currentJieQi, jieQiYear, nextJieQi } from "./jieqi";
import { plainEventText } from "./onthisday";
import { tailsForWeekday } from "./xianxing";

describe("chinese number bounds", () => {
  it("caps below one trillion and round-trips the maximum", () => {
    expect(numberToChinese(999_999_999_999)).toBe(
      "九千九百九十九亿九千九百九十九万九千九百九十九"
    );
    expect(chineseToNumber(numberToChinese(999_999_999_999))).toBe(999_999_999_999);
    expect(() => numberToChinese(1_000_000_000_000)).toThrow("invalid");
    expect(() => numberToChinese(-1_000_000_000_000)).toThrow("invalid");
  });
});

describe("zodiac year lists", () => {
  it("never returns non-positive or out-of-range years", () => {
    const early = yearsOfShengxiao("rat", 2, 10);
    expect(early.length).toBeGreaterThan(0);
    expect(early.every((y) => y >= 1 && y <= 9999)).toBe(true);
    expect(early).toContain(4);
    expect(early.every((y) => (y - 4) % 12 === 0)).toBe(true);
    const dragon = yearsOfShengxiao("dragon", 2024, 5);
    expect(dragon).toContain(2024);
    expect(dragon.every((y) => y >= 1 && y <= 9999)).toBe(true);
    expect([...dragon].sort((a, b) => b - a)).toEqual(dragon);
    const late = yearsOfShengxiao("pig", 9999, 3);
    expect(late.every((y) => y >= 1 && y <= 9999)).toBe(true);
    expect(late.length).toBeGreaterThan(0);
  });
});

describe("jieqi and holiday input guards", () => {
  it("rejects malformed dates and uses own properties for holiday years", () => {
    expect(() => jieQiYear(Number.NaN)).toThrow("range");
    expect(() => nextJieQi("2026/12/24")).toThrow("invalid");
    expect(() => currentJieQi("bad-date")).toThrow("invalid");
    expect(jieQiYear(2026)).toHaveLength(24);
    expect(hasHolidayData(2026)).toBe(true);
    expect(hasHolidayData(2027)).toBe(false);
    expect(hasHolidayData(Number.NaN)).toBe(false);
  });
});

describe("on-this-day and xianxing guards", () => {
  it("keeps out-of-range numeric entities intact", () => {
    expect(plainEventText("A &#999999999; B &#x110000; C &#20013;")).toBe("A &#999999999; B &#x110000; C 中");
    expect(plainEventText("His &amp; hers")).toBe("His & hers");
  });

  it("rejects weekdays outside 1-5 and invalid city ids", () => {
    expect(tailsForWeekday("beijing", 5)).toEqual(["5", "0"]);
    expect(() => tailsForWeekday("beijing", 6 as never)).toThrow("invalid");
    expect(() => tailsForWeekday("beijing", 0 as never)).toThrow("invalid");
    expect(() => tailsForWeekday("atlantis" as never, 1)).toThrow("invalid");
  });
});
