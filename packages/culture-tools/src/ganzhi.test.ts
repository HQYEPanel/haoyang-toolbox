import { describe, expect, it } from "vitest";
import { ALL_GANZHI, ganzhiOfYear, shengxiaoOfYear, yearsOfGanzhi, yearsOfShengxiao } from "./index";

describe("ganzhi and shengxiao", () => {
  it("maps Gregorian years to the sexagenary cycle and zodiac", () => {
    expect(ganzhiOfYear(2024)).toMatchObject({ ganZhi: "甲辰", gan: "甲", zhi: "辰", zodiacId: "dragon", cycleIndex: 40 });
    expect(ganzhiOfYear(2025)).toMatchObject({ ganZhi: "乙巳", zodiacId: "snake" });
    expect(ganzhiOfYear(1984)).toMatchObject({ ganZhi: "甲子", zodiacId: "rat", cycleIndex: 0 });
    expect(ALL_GANZHI).toHaveLength(60);
    expect(ALL_GANZHI[0]).toBe("甲子");
    expect(ALL_GANZHI[59]).toBe("癸亥");
    expect(() => ganzhiOfYear(0)).toThrowError("invalid");
    expect(() => ganzhiOfYear(1.5)).toThrowError("invalid");
  });

  it("finds nearby years for a ganzhi pair", () => {
    const years = yearsOfGanzhi("甲辰", 2026, 5);
    expect(years).toContain(2024);
    expect(years).toContain(1964);
    expect(years).toContain(2084);
    expect(years.every((y) => ((y - 2026) % 60 + 60) % 60 === 58)).toBe(true);
    expect(years).toHaveLength(5);
    expect(() => yearsOfGanzhi("甲丑", 2026, 5)).toThrowError("invalid");
  });

  it("maps zodiac animals to years", () => {
    expect(shengxiaoOfYear(2024)).toBe("dragon");
    expect(shengxiaoOfYear(2026)).toBe("horse");
    const years = yearsOfShengxiao("dragon", 2026, 5);
    expect(years).toContain(2024);
    expect(years).toContain(2036);
    expect(years).toHaveLength(5);
  });
});
