import { describe, expect, it } from "vitest";
import {
  calcBuqi,
  decimalToDms,
  dmsToDecimal,
  formatCountdown,
  formatDms,
  parseDmsText,
  parsePair,
  serviceToN,
  untilParts,
} from "./index";

describe("untilParts 距某天还有多久", () => {
  it("splits future and past differences into days/hours/minutes/seconds", () => {
    const base = Date.UTC(2026, 11, 23, 12, 0, 0);
    const delta = ((1 * 24 + 2) * 60 + 3) * 60_000 + 4_000 + 500;
    expect(untilParts(new Date(base), new Date(base + delta))).toEqual({
      past: false,
      days: 1,
      hours: 2,
      minutes: 3,
      seconds: 4,
    });
    expect(untilParts(new Date(base), new Date(base - 90_061_000))).toEqual({
      past: true,
      days: 1,
      hours: 1,
      minutes: 1,
      seconds: 1,
    });
    expect(untilParts(new Date(base), new Date(base))).toEqual({ past: false, days: 0, hours: 0, minutes: 0, seconds: 0 });
  });
});

describe("formatCountdown 倒计时格式化", () => {
  it("rounds seconds up and adds hours when needed", () => {
    expect(formatCountdown(0)).toBe("00:00");
    expect(formatCountdown(1000)).toBe("00:01");
    expect(formatCountdown(59_999)).toBe("01:00");
    expect(formatCountdown(25 * 60_000)).toBe("25:00");
    expect(formatCountdown(3_600_000)).toBe("1:00:00");
    expect(formatCountdown(3_661_000)).toBe("1:01:01");
    expect(formatCountdown(-5)).toBe("00:00");
    expect(formatCountdown(14_999)).toBe("00:15");
  });
});

describe("坐标换算（十进制度 ↔ 度分秒）", () => {
  it("converts decimals to DMS and formats hemisphere text", () => {
    const lat = decimalToDms(39.9042);
    expect(lat).toEqual({ deg: 39, min: 54, sec: 15.12, hemi: undefined });
    expect(formatDms(lat, "lat")).toBe(`39°54'15.12"N`);
    const lng = decimalToDms(116.4074);
    expect(lng).toEqual({ deg: 116, min: 24, sec: 26.64, hemi: undefined });
    expect(formatDms(lng, "lng")).toBe(`116°24'26.64"E`);
    const south = decimalToDms(-33.8688);
    expect(south.deg).toBe(-33);
    expect(formatDms(south, "lat")).toBe(`33°52'7.68"S`);
    expect(decimalToDms(29.9999999)).toEqual({ deg: 30, min: 0, sec: 0, hemi: undefined });
    expect(() => decimalToDms(Number.NaN)).toThrow("invalid");
  });

  it("parses DMS text back to decimals and validates ranges", () => {
    expect(dmsToDecimal(parseDmsText(`39°54'15.12"N`))).toBe(39.9042);
    expect(dmsToDecimal(parseDmsText(`31°13'48"N`))).toBe(31.23);
    expect(dmsToDecimal(parseDmsText(`121°28'12"E`))).toBe(121.47);
    expect(dmsToDecimal(parseDmsText(`33°52'7.68"S`))).toBe(-33.8688);
    expect(dmsToDecimal({ deg: -33, min: 52, sec: 7.68 })).toBe(-33.8688);
    expect(dmsToDecimal({ deg: 10, min: 30, sec: 0, hemi: "W" })).toBe(-10.5);
    expect(() => dmsToDecimal({ deg: 1, min: 60, sec: 0 })).toThrow("range");
    expect(() => parseDmsText("abc")).toThrow("parse");
  });

  it("parses decimal pairs and rejects out-of-range values", () => {
    expect(parsePair("39.9042, 116.4074")).toEqual({ lat: 39.9042, lng: 116.4074 });
    expect(parsePair("39.9 116.4")).toEqual({ lat: 39.9, lng: 116.4 });
    expect(() => parsePair("95, 10")).toThrow("range");
    expect(() => parsePair("1, 2, 3")).toThrow("pair");
    expect(() => parsePair("a, b")).toThrow("pair");
  });
});

describe("calcBuqi 经济补偿金", () => {
  it("converts service years into N months with half-year rounding", () => {
    expect(serviceToN(0)).toBe(0);
    expect(serviceToN(5)).toBe(5);
    expect(serviceToN(5.5)).toBe(6);
    expect(serviceToN(5.4)).toBe(5.5);
    expect(serviceToN(3.25)).toBe(3.5);
    expect(serviceToN(0.5)).toBe(1);
    expect(serviceToN(0.1)).toBe(0.5);
    expect(serviceToN(0.49)).toBe(0.5);
    expect(serviceToN(1.99)).toBe(2);
    expect(() => serviceToN(-1)).toThrow("invalid");
  });

  it("calculates N and N+1 compensation", () => {
    expect(calcBuqi({ years: 5.5, monthlyWage: 12000, mode: "n" })).toEqual({
      mode: "n",
      yearsRaw: 5.5,
      nMonths: 6,
      monthlyWageUsed: 12000,
      monthlyWageRaw: 12000,
      multiplier: 6,
      compensation: 72000,
      cappedYears: false,
      cappedWage: false,
    });
    const n1 = calcBuqi({ years: 5.5, monthlyWage: 12000, mode: "n1" });
    expect(n1.multiplier).toBe(7);
    expect(n1.compensation).toBe(84000);
  });

  it("applies the simplified high-income caps only when enabled", () => {
    const capped = calcBuqi({ years: 15, monthlyWage: 50000, mode: "n", highIncomeCap: true, socialAverage: 10000 });
    expect(capped.nMonths).toBe(12);
    expect(capped.cappedYears).toBe(true);
    expect(capped.monthlyWageUsed).toBe(30000);
    expect(capped.cappedWage).toBe(true);
    expect(capped.compensation).toBe(360000);
    const uncapped = calcBuqi({ years: 15, monthlyWage: 50000, mode: "n" });
    expect(uncapped.nMonths).toBe(15);
    expect(uncapped.cappedYears).toBe(false);
    expect(uncapped.compensation).toBe(750000);
    const short = calcBuqi({ years: 5.5, monthlyWage: 12000, mode: "n", highIncomeCap: true, socialAverage: 10000 });
    expect(short.cappedYears).toBe(false);
    expect(short.cappedWage).toBe(false);
    expect(short.compensation).toBe(72000);
    const highWage = calcBuqi({ years: 10, monthlyWage: 40000, mode: "n1", highIncomeCap: true, socialAverage: 10000 });
    expect(highWage.multiplier).toBe(11);
    expect(highWage.compensation).toBe(330000);
  });

  it("rejects invalid inputs", () => {
    expect(() => calcBuqi({ years: -1, monthlyWage: 1000, mode: "n" })).toThrow("invalid");
    expect(() => calcBuqi({ years: 61, monthlyWage: 1000, mode: "n" })).toThrow("invalid");
    expect(() => calcBuqi({ years: 2, monthlyWage: Number.NaN, mode: "n" })).toThrow("invalid");
    expect(() =>
      calcBuqi({ years: 2, monthlyWage: 1000, mode: "n", highIncomeCap: true, socialAverage: -5 }),
    ).toThrow("invalid");
  });
});
