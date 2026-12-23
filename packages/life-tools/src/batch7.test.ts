import { describe, expect, it } from "vitest";
import {
  addDays,
  addMonths,
  addWorkdays,
  calcGjj,
  calcGpa,
  calcShebao,
  calcVat,
  convertTimeZone,
  countWeekdays,
  dailyWater,
  formatInZone,
  groupNumber,
  matchShoe,
  SHEBAO_DEFAULT_RATES,
  sleepPlan,
  stepStats,
  unitPrice,
  weekInfo,
} from "./index";

describe("vat / gjj / shebao", () => {
  it("converts VAT inclusive and exclusive amounts", () => {
    const gross = calcVat(113, 13, "gross");
    expect(gross.net).toBeCloseTo(100, 6);
    expect(gross.tax).toBeCloseTo(13, 6);
    const net = calcVat(100, 13, "net");
    expect(net.gross).toBeCloseTo(113, 6);
    expect(net.tax).toBeCloseTo(13, 6);
    expect(() => calcVat(100, 30, "net")).toThrowError("invalid");
  });

  it("estimates housing fund deposits and loan sketches", () => {
    const plain = calcGjj({ base: 10_000, unitRatePct: 7, personalRatePct: 7 });
    expect(plain).toMatchObject({ unitMonthly: 700, personalMonthly: 700, totalMonthly: 1400, totalYearly: 16_800, loanByBalance: null, loanByBase: null });
    const withLoan = calcGjj({ base: 10_000, unitRatePct: 12, personalRatePct: 12, balance: 50_000, balanceMultiple: 15, baseMultiple: 10 });
    expect(withLoan.loanByBalance).toBe(750_000);
    expect(withLoan.loanByBase).toBe(100_000);
    expect(() => calcGjj({ base: -1, unitRatePct: 7, personalRatePct: 7 })).toThrowError("invalid");
  });

  it("estimates five insurances with editable rates", () => {
    const result = calcShebao(10_000, SHEBAO_DEFAULT_RATES);
    expect(result.lines).toHaveLength(5);
    expect(result.personalTotal).toBe(1050);
    expect(result.unitTotal).toBe(2670);
    expect(result.grandTotal).toBe(3720);
    expect(result.lines[0]).toMatchObject({ id: "pension", unitAmount: 1600, personalAmount: 800 });
    expect(() => calcShebao(10_000, [])).toThrowError("invalid");
  });
});

describe("water / steps / gpa / shoes / unit price", () => {
  it("estimates daily water", () => {
    expect(dailyWater(70, false)).toEqual({ ml: 2450, cups: 9.8 });
    expect(dailyWater(70, true)).toEqual({ ml: 2850, cups: 11.4 });
    expect(() => dailyWater(10, false)).toThrowError("invalid");
  });

  it("converts steps to kilometres and kcal", () => {
    const stats = stepStats({ steps: 10_000, stride: 70, kg: 70 });
    expect(stats.km).toBeCloseTo(7, 6);
    expect(stats.kcal).toBeCloseTo(400, 6);
    expect(() => stepStats({ steps: 50, stride: 70, kg: 70 })).toThrowError("invalid");
  });

  it("calculates weighted GPA from lines", () => {
    const result = calcGpa("数学 90 3\n英语 85 2");
    expect(result.credits).toBe(5);
    expect(result.gpa).toBeCloseTo(3.88, 2);
    expect(result.rows[1]).toMatchObject({ name: "英语", score: 85, gpa: 3.7 });
    expect(calcGpa("体育 60").gpa).toBe(1);
    expect(() => calcGpa("   ")).toThrowError("invalid");
  });

  it("matches shoe sizes across systems", () => {
    const eu42 = matchShoe("eu", 42);
    expect(eu42).toMatchObject({ eu: 42, uk: 8, usw: 10.5, cn: 260, dist: 0 });
    expect(matchShoe("cn", 258).eu).toBe(42);
    expect(() => matchShoe("eu", 0)).toThrowError("invalid");
  });

  it("compares unit prices per 100 grams", () => {
    const result = unitPrice({ priceA: 10, gramsA: 500, priceB: 15, gramsB: 600 });
    expect(result.per100A).toBeCloseTo(2, 6);
    expect(result.per100B).toBeCloseTo(2.5, 6);
    expect(result.winner).toBe("a");
    expect(unitPrice({ priceA: 10, gramsA: 500, priceB: 12, gramsB: 600 }).winner).toBe("same");
  });

  it("formats grouped numbers and ten-thousands", () => {
    expect(groupNumber("1234567.89")).toEqual({ grouped: "1,234,567.89", wan: "123.46" });
    expect(groupNumber("-1,234")).toEqual({ grouped: "-1,234", wan: "-0.1234" });
    expect(() => groupNumber("abc")).toThrowError("invalid");
  });
});

describe("dates, sleep, timezone", () => {
  it("computes ISO week info", () => {
    expect(weekInfo(new Date(2026, 0, 1))).toMatchObject({ isoYear: 2026, isoWeek: 1, weekday: 4, dayOfYear: 1, remaining: 364, yearDays: 365 });
    expect(weekInfo(new Date(2024, 11, 31)).isoWeek).toBe(1);
    expect(weekInfo(new Date(2024, 11, 31)).isoYear).toBe(2025);
  });

  it("plans sleep cycles around 14 min to fall asleep and 90 min per cycle", () => {
    const plan = sleepPlan(new Date(2026, 0, 1, 23, 0), "sleepNow");
    expect(plan.map((item) => item.cycles)).toEqual([6, 5, 4, 3]);
    expect(plan[0].hours).toBe(9);
    expect(plan[0].at.getHours()).toBe(8);
    expect(plan[0].at.getMinutes()).toBe(14);
    const wake = sleepPlan(new Date(2026, 0, 2, 7, 0), "wakeAt");
    expect(wake[0].at.getHours()).toBe(21);
    expect(wake[0].at.getMinutes()).toBe(46);
  });

  it("adds months, workdays and counts weekdays", () => {
    expect(addDays(new Date(2026, 0, 31), 1).getMonth()).toBe(1);
    expect(addMonths(new Date(2026, 0, 31), 1).getDate()).toBe(28);
    expect(addMonths(new Date(2026, 0, 31), -1).getMonth()).toBe(11);
    const monday = addWorkdays(new Date(2026, 0, 2), 1);
    expect([monday.getMonth(), monday.getDate()]).toEqual([0, 5]);
    expect(countWeekdays(new Date(2026, 0, 1), new Date(2026, 0, 7))).toBe(5);
  });

  it("converts wall time across time zones", () => {
    const result = convertTimeZone("2026-01-01T12:00", "Asia/Shanghai", "UTC");
    expect(result.instant).toBe("2026-01-01T04:00:00.000Z");
    expect(result.from).toBe("2026-01-01 12:00:00");
    expect(result.to).toBe("2026-01-01 04:00:00");
    expect(formatInZone(new Date("2026-07-01T00:00:00Z"), "America/New_York")).toBe("2026-06-30 20:00:00");
  });
});
