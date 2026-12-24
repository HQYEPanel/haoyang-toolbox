import { describe, expect, it } from "vitest";
import { calcNianjia, calcRetirement, yearsFromHireDate } from "./labor";
import { calcTqhk } from "./loan-extra";
import { calcAnnualTax } from "./tax-extra";
import { luhnOk, parseIdCard } from "./validators";

describe("hire date anniversaries", () => {
  it("counts exact anniversaries as whole years and grants leave on the day", () => {
    expect(yearsFromHireDate("2023-01-01", new Date(2024, 0, 1))).toBe(1);
    expect(yearsFromHireDate("2023-01-01", new Date(2024, 0, 2))).toBeCloseTo(1.003, 3);
    expect(calcNianjia({ hireDate: "2023-01-01", asOf: new Date(2024, 0, 1) }).entitled).toBe(5);
    expect(calcNianjia({ hireDate: "2014-01-01", asOf: new Date(2024, 0, 1) }).entitled).toBe(10);
    expect(calcNianjia({ hireDate: "2004-01-01", asOf: new Date(2024, 0, 1) }).entitled).toBe(15);
    expect(calcNianjia({ hireDate: "2023-01-01", asOf: new Date(2023, 11, 31) }).entitled).toBe(0);
  });
});

describe("validator edge cases", () => {
  it("treats 15-digit ids as 19xx and rejects non-digit Luhn input", () => {
    expect(parseIdCard("110101000101123").birthday).toBe("1900-01-01");
    expect(parseIdCard("110101000101123").valid).toBe(true);
    expect(parseIdCard("110101900101123").birthday).toBe("1990-01-01");
    expect(luhnOk("")).toBe(false);
    expect(luhnOk("4532 0151 1283 0366")).toBe(false);
    expect(luhnOk("4532015112830366")).toBe(true);
  });
});

describe("loan and tax guards", () => {
  it("rejects non-numeric prepayment and prototype-chain keys", () => {
    expect(() =>
      calcTqhk({
        originalAmount: 600000,
        originalMonths: 240,
        paidMonths: 24,
        annualRatePct: 4.2,
        mode: "shorten",
        prepayAmount: Number.NaN,
      })
    ).toThrow("invalid");
    const base = {
      income: 200000,
      insurance: 20000,
      childCount: 0,
      childShare: 1,
      childMonths: 0,
      infantCount: 0,
      infantShare: 1,
      infantMonths: 0,
      eduMonths: 0,
      certificates: 0,
      medical: 0,
      housingMonths: 0,
      elderMonthly: 0,
      elderMonths: 0,
    };
    expect(() => calcAnnualTax({ ...base, housing: "toString" as never })).toThrow("invalid");
    expect(() => calcRetirement(1990, 1, "toString" as never)).toThrow("retire");
  });
});
