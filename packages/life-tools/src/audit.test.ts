import { describe, expect, it } from "vitest";
import { calcBuqi } from "./buqi";
import { parsePhone } from "./codes";
import { decimalToDms, dmsToDecimal, formatDms, parseDmsText } from "./coord";
import { buildIcs } from "./ics";
import {
  addWorkdays,
  ageParts,
  calcBmi,
  calcPace,
  estimateReadTime,
  formatInZone,
  formatIsoDate,
  formatPace,
  groupNumber,
  parseIsoDate,
  wallTimeToDate,
} from "./index";
import { calcNianjia, calcRetirement, yearsFromHireDate } from "./labor";
import { calcTqhk } from "./loan-extra";
import { shiftDays } from "./plans";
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

describe("coordinate negative-zero hemisphere", () => {
  it("keeps S/W for values between -1 and 0", () => {
    const south = decimalToDms(-0.5);
    expect(formatDms(south)).toBe("0°30'0\"S");
    expect(dmsToDecimal(south)).toBe(-0.5);
    expect(formatDms(decimalToDms(-0.5), "lng")).toBe("0°30'0\"W");
    expect(dmsToDecimal(parseDmsText("-0°30'0\""))).toBe(-0.5);
    expect(formatDms(decimalToDms(39.9042))).toBe("39°54'15.12\"N");
  });
});

describe("ageParts month-end borrow", () => {
  it("never returns negative days at month ends", () => {
    expect(ageParts(parseIsoDate("2000-01-31")!, parseIsoDate("2000-03-01")!)).toMatchObject({ years: 0, months: 1, days: 1 });
    expect(ageParts(parseIsoDate("2000-01-31")!, parseIsoDate("2001-03-01")!)).toMatchObject({ years: 1, months: 1, days: 1 });
    expect(ageParts(parseIsoDate("1990-03-31")!, parseIsoDate("2026-03-30")!)).toMatchObject({ years: 35, months: 11, days: 30 });
    expect(ageParts(parseIsoDate("2000-01-31")!, parseIsoDate("2000-02-29")!)).toMatchObject({ years: 0, months: 0, days: 29 });
    expect(ageParts(parseIsoDate("2000-02-29")!, parseIsoDate("2021-02-28")!)).toMatchObject({ years: 20, months: 11, days: 30 });
  });
});

describe("workdays, pace and misc edge guards", () => {
  it("matches the day-by-day reference for addWorkdays and handles huge counts", () => {
    const naive = (date: Date, amount: number): string => {
      let left = Math.abs(amount);
      const step = amount > 0 ? 1 : -1;
      let cursor = new Date(date.getFullYear(), date.getMonth(), date.getDate());
      while (left > 0) {
        cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + step);
        const wd = cursor.getDay();
        if (wd !== 0 && wd !== 6) left -= 1;
      }
      return formatIsoDate(cursor);
    };
    for (let d = 0; d < 21; d += 1) {
      for (let n = -30; n <= 30; n += 1) {
        const base = new Date(2026, 0, 1 + d);
        expect(formatIsoDate(addWorkdays(base, 0))).toBe(formatIsoDate(base));
        if (n !== 0) expect(formatIsoDate(addWorkdays(base, n))).toBe(naive(base, n));
      }
    }
    const start = new Date(2026, 0, 2);
    const big = addWorkdays(start, 1_000_000);
    expect(Number.isFinite(+big)).toBe(true);
    expect(+addWorkdays(addWorkdays(start, 500_000), 500_000)).toBe(+big);
    expect(+addWorkdays(addWorkdays(start, 123_456), -123_456)).toBe(+start);
  });

  it("formats slow paces and ignores supplementary Han in word counts", () => {
    expect(formatPace(600)).toBe("600:00");
    const slow = calcPace({ distance: 0.1, timeMin: 60, paceMin: 0, known: "pace" });
    expect(slow.paceMin).toBe(600);
    expect(slow.paceText).toBe("600:00");
    const read = estimateReadTime("𠀀𠀁");
    expect(read.cjk).toBe(2);
    expect(read.words).toBe(0);
    expect(read.readMin).toBeCloseTo(2 / 400, 6);
  });

  it("keeps tiny decimals out of scientific notation and validates misc inputs", () => {
    expect(groupNumber("0.0000001").grouped).toBe("0.0000001");
    expect(groupNumber("-0.0000001").grouped).toBe("-0.0000001");
    expect(groupNumber("1234567.89")).toEqual({ grouped: "1,234,567.89", wan: "123.46" });
    expect(() => wallTimeToDate("2026-12-24T09:30:xx", "UTC")).toThrow("invalid");
    expect(formatInZone(wallTimeToDate("2026-12-24T09:30:45", "Asia/Shanghai"), "UTC")).toBe("2026-12-24 01:30:45");
    expect(() => calcBmi(Number.POSITIVE_INFINITY, 60)).toThrow("invalid");
    expect(() => shiftDays(new Date(Number.NaN), ["work"], 7)).toThrow("invalid");
    expect(() => calcBuqi({ years: 3, monthlyWage: 10000, mode: "x" as never })).toThrow("invalid");
    expect(parsePhone("+86 138 0013 8000")).toEqual({ valid: true, number: "13800138000", carrier: "mobile", prefix: "138" });
    expect(parsePhone("008613800138000").number).toBe("13800138000");
  });

  it("escapes CR/LF in ICS text fields to prevent line injection", () => {
    const start = new Date(Date.UTC(2026, 11, 25, 1, 0, 0));
    const end = new Date(Date.UTC(2026, 11, 25, 2, 0, 0));
    const ics = buildIcs({ title: "A\r\nX-EVIL:1", start, end, location: "L\r\nATTENDEE:x", note: "" });
    expect(ics).toContain("SUMMARY:A\\nX-EVIL:1");
    expect(ics).toContain("LOCATION:L\\nATTENDEE:x");
    expect(ics.split("\r\n").some((line) => line.startsWith("X-EVIL") || line.startsWith("ATTENDEE"))).toBe(false);
  });
});
