import { describe, expect, it } from "vitest";
import { TERM_NAMES, currentJieQi, jieQiYear, nextJieQi } from "./index";

describe("jieqi", () => {
  it("lists 24 solar terms in date order", () => {
    const list = jieQiYear(2025);
    expect(list).toHaveLength(24);
    expect(list.map((item) => item.name).sort()).toEqual([...TERM_NAMES].sort());
    const dates = list.map((item) => item.date);
    expect([...dates].sort()).toEqual(dates);
    for (const date of dates) expect(date).toMatch(/^2025-\d{2}-\d{2}$/);
    expect(list.find((item) => item.name === "立春")?.date.startsWith("2025-02")).toBe(true);
    expect(list.find((item) => item.name === "冬至")?.date.startsWith("2025-12")).toBe(true);
    expect(() => jieQiYear(1800)).toThrowError("range");
  });

  it("finds the next term and the current term", () => {
    const next = nextJieQi("2025-01-01");
    expect(next.year).toBe(2025);
    expect(next.daysLeft).toBeGreaterThanOrEqual(0);
    expect(next.item.date >= "2025-01-01").toBe(true);
    const wrap = nextJieQi("2025-12-31");
    expect(wrap.year).toBe(2026);
    expect(wrap.item.date.startsWith("2026-01")).toBe(true);
    const current = currentJieQi("2025-03-25");
    expect(TERM_NAMES).toContain(current.name as (typeof TERM_NAMES)[number]);
    expect(current.dayIndex).toBeGreaterThanOrEqual(0);
  });
});
