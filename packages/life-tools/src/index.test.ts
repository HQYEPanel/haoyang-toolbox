import { describe, expect, it } from "vitest";
import {
  ageParts,
  bodyFatNavy,
  calcBmi,
  calcCompound,
  calcLoan,
  calcPace,
  calcPercent,
  calcPpi,
  calcTdee,
  calcTip,
  convertUnit,
  estimateReadTime,
  formatPace,
  formatIsoDate,
  idealWeight,
  nextBirthday,
  parseIsoDate,
  parsePace,
  splitBill,
  unitsFor,
  waistHip,
} from "./index";

describe("convertUnit", () => {
  it("converts length, weight, temperature and area", () => {
    expect(convertUnit("length", "km", "m", 1)).toBe(1000);
    expect(convertUnit("length", "mi", "km", 1)).toBeCloseTo(1.609344, 5);
    expect(convertUnit("weight", "kg", "lb", 1)).toBeCloseTo(2.2046226, 5);
    expect(convertUnit("temperature", "C", "F", 100)).toBeCloseTo(212, 6);
    expect(convertUnit("temperature", "F", "C", 32)).toBeCloseTo(0, 6);
    expect(convertUnit("area", "ha", "m2", 1)).toBe(10_000);
    expect(unitsFor("temperature")).toEqual(["C", "F", "K"]);
    expect(() => convertUnit("length", "km", "kg", 1)).toThrowError("invalid");
    expect(() => convertUnit("length", "km", "m", Number.NaN)).toThrowError("invalid");
  });
});

describe("health calculators", () => {
  it("computes BMI and bands", () => {
    expect(calcBmi(175, 70)).toEqual({ bmi: 22.9, band: "normal" });
    expect(calcBmi(160, 45).band).toBe("under");
    expect(calcBmi(170, 75).band).toBe("over");
    expect(calcBmi(160, 90).band).toBe("obese");
    expect(() => calcBmi(0, 70)).toThrowError("invalid");
  });

  it("estimates body fat with the Navy formula", () => {
    expect(bodyFatNavy({ sex: "male", height: 180, waist: 90, neck: 40, hip: 0 })).toBeCloseTo(18.4, 1);
    const female = bodyFatNavy({ sex: "female", height: 165, waist: 72, neck: 32, hip: 95 });
    expect(female).toBeGreaterThan(15);
    expect(female).toBeLessThan(40);
    expect(() => bodyFatNavy({ sex: "male", height: 180, waist: 40, neck: 40, hip: 0 })).toThrowError("invalid");
    expect(() => bodyFatNavy({ sex: "female", height: 165, waist: 72, neck: 32, hip: 0 })).toThrowError("invalid");
  });

  it("computes TDEE with activity factor", () => {
    const male = calcTdee({ sex: "male", age: 30, cm: 175, kg: 70, activity: "moderate" });
    expect(male).toEqual({ bmr: 1649, tdee: 2556, cut: 2056, bulk: 2856 });
    const female = calcTdee({ sex: "female", age: 30, cm: 165, kg: 55, activity: "sedentary" });
    expect(female.bmr).toBe(1270);
    expect(() => calcTdee({ sex: "male", age: 5, cm: 175, kg: 70, activity: "moderate" })).toThrowError("invalid");
  });

  it("computes ideal weight and waist-hip ratio bands", () => {
    const ideal = idealWeight(175, "male");
    expect(ideal.broca).toBe(67.5);
    expect(ideal.bmiLow).toBeCloseTo(56.66, 1);
    expect(ideal.bmiHigh).toBeCloseTo(73.5, 1);
    expect(idealWeight(160, "female").broca).toBe(51);
    expect(() => idealWeight(300, "male")).toThrowError("invalid");

    expect(waistHip({ sex: "female", waist: 72, hip: 96 }).band).toBe("low");
    expect(waistHip({ sex: "female", waist: 80, hip: 96 }).band).toBe("moderate");
    expect(waistHip({ sex: "female", waist: 85, hip: 96 }).band).toBe("high");
    expect(waistHip({ sex: "male", waist: 95, hip: 100 }).band).toBe("moderate");
    expect(waistHip({ sex: "male", waist: 100, hip: 100 }).band).toBe("high");
    expect(() => waistHip({ sex: "male", waist: 10, hip: 100 })).toThrowError("invalid");
  });

  it("calculates percentages in four modes", () => {
    expect(calcPercent("of", 15, 200)).toBe(30);
    expect(calcPercent("add", 15, 200)).toBeCloseTo(230, 6);
    expect(calcPercent("sub", 15, 200)).toBeCloseTo(170, 6);
    expect(calcPercent("ratio", 50, 200)).toBe(25);
    expect(() => calcPercent("ratio", 50, 0)).toThrowError("invalid");
  });
});

describe("dates and age", () => {
  it("parses and formats ISO dates strictly", () => {
    expect(formatIsoDate(parseIsoDate("2026-03-20")!)).toBe("2026-03-20");
    expect(parseIsoDate("2026-02-30")).toBeNull();
    expect(parseIsoDate("2026/03/20")).toBeNull();
  });

  it("computes age parts and next birthday", () => {
    const birth = parseIsoDate("2000-01-15")!;
    const today = parseIsoDate("2026-03-20")!;
    expect(ageParts(birth, today)).toMatchObject({ years: 26, months: 2, days: 5 });
    expect(ageParts(birth, today).totalDays).toBe(9561);
    const next = nextBirthday(birth, today);
    expect(formatIsoDate(next.date)).toBe("2027-01-15");
    expect(next.days).toBe(301);
    expect(() => ageParts(parseIsoDate("2030-01-01")!, today)).toThrowError("future");
  });

  it("handles Feb 29 birthdays in non-leap years", () => {
    const birth = parseIsoDate("2000-02-29")!;
    const today = parseIsoDate("2026-01-01")!;
    expect(formatIsoDate(nextBirthday(birth, today).date)).toBe("2026-02-28");
  });
});

describe("finance calculators", () => {
  it("calculates equal-installment and equal-principal loans", () => {
    const equal = calcLoan({ amount: 1_000_000, years: 30, rate: 4.9, mode: "equal" });
    expect(equal.months).toBe(360);
    expect(equal.payment).toBeCloseTo(5307.3, 0);
    expect(equal.first).toBe(equal.last);
    expect(equal.interest).toBeGreaterThan(900_000);
    const principal = calcLoan({ amount: 1_000_000, years: 30, rate: 4.9, mode: "principal" });
    expect(principal.first).toBeCloseTo(6861.1, 0);
    expect(principal.last).toBeCloseTo(2789.1, 0);
    expect(principal.interest).toBeLessThan(equal.interest);
    expect(calcLoan({ amount: 12_000, years: 1, rate: 0, mode: "equal" }).payment).toBe(1000);
    expect(() => calcLoan({ amount: 0, years: 30, rate: 4.9, mode: "equal" })).toThrowError("invalid");
  });

  it("calculates compound interest with contributions", () => {
    const lump = calcCompound({ principal: 100_000, rate: 5, years: 10, times: 1, contribution: 0 });
    expect(lump.future).toBeCloseTo(162_889.46, 2);
    expect(lump.gain).toBeCloseTo(62_889.46, 2);
    expect(lump.periods).toBe(10);
    const monthly = calcCompound({ principal: 100_000, rate: 5, years: 10, times: 12, contribution: 1000 });
    expect(monthly.periods).toBe(120);
    expect(monthly.paid).toBe(220_000);
    expect(monthly.future).toBeCloseTo(319_983.23, 1);
    const zero = calcCompound({ principal: 1000, rate: 0, years: 1, times: 1, contribution: 100 });
    expect(zero.future).toBe(1100);
    expect(() => calcCompound({ principal: 1000, rate: 5, years: 1, times: 2, contribution: 0 })).toThrowError("invalid");
  });

  it("calculates tips and splits bills to the cent", () => {
    expect(calcTip({ bill: 100, percent: 10, people: 2 })).toEqual({ tip: 10, total: 110, each: 55, people: 2 });
    const split = splitBill(100, 3);
    expect(split).toEqual({ per: 33.33, extra: 33.34, remainder: 1, people: 3 });
    expect(splitBill(10, 2).remainder).toBe(0);
    expect(() => splitBill(100, 1)).toThrowError("invalid");
    expect(() => splitBill(0, 2)).toThrowError("invalid");
  });
});

describe("pace, reading time and PPI", () => {
  it("parses and formats pace", () => {
    expect(parsePace("5:30")).toBe(5.5);
    expect(parsePace("5")).toBe(5);
    expect(() => parsePace("abc")).toThrowError("invalid");
    expect(formatPace(5.5)).toBe("5:30");
    expect(formatPace(4.999)).toBe("5:00");
  });

  it("solves the missing pace value", () => {
    const pace = calcPace({ distance: 10, timeMin: 50, paceMin: 0, known: "pace" });
    expect(pace.paceMin).toBeCloseTo(5, 6);
    expect(pace.paceText).toBe("5:00");
    const time = calcPace({ distance: 10, timeMin: 0, paceMin: 5, known: "time" });
    expect(time.timeMin).toBe(50);
    const dist = calcPace({ distance: 0, timeMin: 50, paceMin: 5, known: "distance" });
    expect(dist.distance).toBe(10);
    expect(() => calcPace({ distance: 0, timeMin: 50, paceMin: 5, known: "pace" })).toThrowError("invalid");
  });

  it("estimates reading and speaking time", () => {
    const zh = estimateReadTime("你好世界");
    expect(zh).toMatchObject({ chars: 4, cjk: 4, words: 0 });
    expect(zh.readMin).toBeCloseTo(0.01, 4);
    expect(zh.speakMin).toBeCloseTo(0.02, 4);
    const en = estimateReadTime("hello world from haoyang");
    expect(en.words).toBe(4);
    expect(en.readMin).toBeCloseTo(0.02, 4);
    expect(() => estimateReadTime("   ")).toThrowError("empty");
  });

  it("calculates screen PPI and aspect ratio", () => {
    const laptop = calcPpi(15.6, 1920, 1080);
    expect(laptop.ppi).toBeCloseTo(141.2, 1);
    expect(laptop.aspectW).toBe(16);
    expect(laptop.aspectH).toBe(9);
    expect(laptop.megapixels).toBeCloseTo(2.0736, 3);
    expect(() => calcPpi(0, 1920, 1080)).toThrowError("invalid");
    expect(() => calcPpi(300, 1920, 1080)).toThrowError("invalid");
  });
});
