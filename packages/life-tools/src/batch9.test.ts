import { describe, expect, it } from "vitest";
import { etaCalc } from "./index";

describe("etaCalc 还要多久", () => {
  it("estimates remaining work, rate and finish time", () => {
    const now = Date.UTC(2026, 11, 23, 12, 0, 0);
    const result = etaCalc(100, 35, 40, now);
    expect(result.remaining).toBe(65);
    expect(result.percent).toBe(35);
    expect(result.rate).toBeCloseTo(0.875, 10);
    expect(result.etaMinutes).toBeCloseTo(74.2857142857, 6);
    expect(Math.abs((result.finish?.getTime() ?? 0) - (now + (65 / 0.875) * 60_000))).toBeLessThanOrEqual(1);
    const done = etaCalc(100, 100, 50, now);
    expect(done.etaMinutes).toBe(0);
    expect(done.finish?.getTime()).toBe(now);
  });

  it("returns no estimate before any progress and rejects invalid input", () => {
    expect(etaCalc(100, 0, 30)).toEqual({
      remaining: 100,
      percent: 0,
      rate: 0,
      etaMinutes: null,
      finish: null,
    });
    expect(() => etaCalc(0, 0, 10)).toThrow("invalid");
    expect(() => etaCalc(100, 120, 10)).toThrow("invalid");
    expect(() => etaCalc(100, 10, 0)).toThrow("invalid");
    expect(() => etaCalc(Number.NaN, 10, 5)).toThrow("invalid");
  });
});
