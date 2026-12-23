import { describe, expect, it } from "vitest";

import { lunarToSolarIso, solarToLunarDetail } from "./index";

describe("solarToLunarDetail", () => {
  it("converts a solar date into lunar details with Ganzhi and zodiac", () => {
    const detail = solarToLunarDetail("2026-12-23");
    expect(detail).toMatchObject({
      solar: "2026-12-23",
      lunarText: "农历丙午年十一月十五",
      monthName: "十一月",
      dayName: "十五",
      leap: false,
      ganZhiYear: "丙午",
      ganZhiMonth: "庚子",
      ganZhiDay: "辛未",
      shengXiao: "马",
    });
    expect(detail.jieQi).toBeUndefined();
  });

  it("recognises Chinese New Year's Day", () => {
    const detail = solarToLunarDetail("2025-01-29");
    expect(detail.lunarText).toBe("农历乙巳年正月初一");
    expect(detail.monthName).toBe("正月");
    expect(detail.dayName).toBe("初一");
    expect(detail.leap).toBe(false);
  });

  it("rejects malformed input", () => {
    expect(() => solarToLunarDetail("2026-12")).toThrow();
    expect(() => solarToLunarDetail("not-a-date")).toThrow();
  });
});

describe("lunarToSolarIso", () => {
  it("converts lunar dates back to solar dates", () => {
    expect(lunarToSolarIso(2025, 1, 1, false)).toBe("2025-01-29");
    expect(lunarToSolarIso(2026, 1, 1, false)).toBe("2026-02-17");
  });

  it("handles leap months", () => {
    expect(lunarToSolarIso(2023, 2, 1, true)).toBe("2023-03-22");
  });

  it("throws for non-existent lunar dates", () => {
    expect(() => lunarToSolarIso(2025, 13, 1, false)).toThrow();
    expect(() => lunarToSolarIso(2025, 1, 1.5, false)).toThrow();
  });
});
