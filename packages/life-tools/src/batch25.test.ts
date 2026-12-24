import { describe, expect, it } from "vitest";
import {
  EXERCISES,
  EXERCISE_CATEGORIES,
  caloriesBurned,
  computeStats,
  decimalToFraction,
  fractionToDecimal,
  parseNumberList,
  parseRatio,
  riceEquivalentGrams,
  searchExercises,
  simplifyFraction,
  splitByRatio,
} from "./index";

describe("exercise calorie calculation", () => {
  it("estimates calories from MET, weight and minutes", () => {
    expect(EXERCISE_CATEGORIES).toHaveLength(5);
    expect(EXERCISES.length).toBe(39);
    for (const category of EXERCISE_CATEGORIES) {
      expect(EXERCISES.some((item) => item.category === category)).toBe(true);
    }
    expect(caloriesBurned(7, 60, 30)).toBe(221);
    expect(caloriesBurned(3, 70, 60)).toBe(221);
    expect(caloriesBurned(2.5, 50, 30)).toBe(66);
    expect(() => caloriesBurned(7, 60, 0)).toThrow("input");
    expect(() => caloriesBurned(0, 60, 30)).toThrow("input");
    expect(() => caloriesBurned(7, 5, 30)).toThrow("input");
    expect(() => caloriesBurned(7, 500, 30)).toThrow("input");
    expect(() => caloriesBurned(7, 60, 2000)).toThrow("input");
    expect(() => caloriesBurned(Number.NaN, 60, 30)).toThrow("input");
    expect(riceEquivalentGrams(221)).toBe(191);
    expect(riceEquivalentGrams(0)).toBe(0);
    expect(riceEquivalentGrams(-10)).toBe(0);
    expect(searchExercises("跑步").map((item) => item.name)).toEqual(expect.arrayContaining(["跑步（10 km/h）"]));
    expect(searchExercises("", "ball")).toHaveLength(7);
    expect(searchExercises("", "ball").every((item) => item.category === "ball")).toBe(true);
    expect(searchExercises("yoga").map((item) => item.name)).toEqual(["瑜伽"]);
  });
});

describe("ratio and fraction helpers", () => {
  it("parses ratios and splits totals with exact cents", () => {
    expect(parseRatio("2:3")).toEqual([2, 3]);
    expect(parseRatio("2：3，5")).toEqual([2, 3, 5]);
    expect(parseRatio(" 1 2 3 ")).toEqual([1, 2, 3]);
    expect(parseRatio("0:5")).toEqual([0, 5]);
    expect(parseRatio("２：３：５")).toEqual([2, 3, 5]);
    expect(parseRatio("1．5，2")).toEqual([1.5, 2]);
    expect(() => parseRatio("")).toThrow("ratio");
    expect(() => parseRatio("单个")).toThrow("ratio");
    expect(() => parseRatio("1:-2")).toThrow("ratio");
    expect(() => parseRatio("0:0")).toThrow("ratio");

    expect(splitByRatio(120, [2, 3, 5]).map((item) => item.share)).toEqual([24, 36, 60]);
    expect(splitByRatio(120, [2, 3, 5]).map((item) => item.percent)).toEqual([20, 30, 50]);
    const thirds = splitByRatio(100, [1, 1, 1]);
    expect(thirds.map((item) => item.share)).toEqual([33.34, 33.33, 33.33]);
    expect(thirds.reduce((sum, item) => sum + item.share, 0)).toBe(100);
    expect(splitByRatio(10, [0, 1, 0]).map((item) => item.share)).toEqual([0, 10, 0]);
    expect(splitByRatio(0, [1, 2]).map((item) => item.share)).toEqual([0, 0]);
    expect(() => splitByRatio(-1, [1, 2])).toThrow("total");
    expect(() => splitByRatio(10, [])).toThrow("ratio");
    expect(() => splitByRatio(10, [0, 0])).toThrow("ratio");
  });

  it("simplifies fractions and converts between fractions and decimals", () => {
    expect(simplifyFraction(6, 8)).toEqual({ numerator: 3, denominator: 4 });
    expect(simplifyFraction(-6, 8)).toEqual({ numerator: -3, denominator: 4 });
    expect(simplifyFraction(6, -8)).toEqual({ numerator: -3, denominator: 4 });
    expect(simplifyFraction(0, 5)).toEqual({ numerator: 0, denominator: 1 });
    expect(() => simplifyFraction(1, 0)).toThrow("fraction");
    expect(() => simplifyFraction(1.5, 2)).toThrow("fraction");
    expect(() => simplifyFraction(2 ** 53, 2)).toThrow("fraction");
    expect(() => splitByRatio(1e15, [1, 1])).toThrow("total");
    expect(() => fractionToDecimal(1e17, 1)).toThrow("fraction");

    expect(fractionToDecimal(1, 3)).toBe("0.33333333");
    expect(fractionToDecimal(1, 8)).toBe("0.125");
    expect(fractionToDecimal(2, 4, 2)).toBe("0.5");
    expect(fractionToDecimal(-1, 3, 4)).toBe("-0.3333");
    expect(fractionToDecimal(4, 2)).toBe("2");
    expect(fractionToDecimal(1, 3, Number.NaN)).toBe("0.33333333");
    expect(fractionToDecimal(1, 3, Number.POSITIVE_INFINITY)).toBe("0.33333333");
    expect(() => fractionToDecimal(1, 0)).toThrow("fraction");

    expect(decimalToFraction("0.125")).toEqual({ numerator: 1, denominator: 8 });
    expect(decimalToFraction("2.50")).toEqual({ numerator: 5, denominator: 2 });
    expect(decimalToFraction("-0.5")).toEqual({ numerator: -1, denominator: 2 });
    expect(decimalToFraction(".75")).toEqual({ numerator: 3, denominator: 4 });
    expect(decimalToFraction("3")).toEqual({ numerator: 3, denominator: 1 });
    expect(decimalToFraction("０.５")).toEqual({ numerator: 1, denominator: 2 });
    expect(decimalToFraction("１．２５")).toEqual({ numerator: 5, denominator: 4 });
    expect(() => decimalToFraction("abc")).toThrow("decimal");
    expect(() => decimalToFraction("")).toThrow("decimal");
    expect(() => decimalToFraction("1.")).toThrow("decimal");
    expect(() => decimalToFraction("0.12345678901")).toThrow("decimal");
  });
});

describe("statistics calculator", () => {
  it("parses number lists and tolerates invalid tokens", () => {
    expect(parseNumberList("1, 2\n3，4；5; x 6abc")).toEqual({ values: [1, 2, 3, 4, 5], invalid: ["x", "6abc"] });
    expect(parseNumberList("  ")).toEqual({ values: [], invalid: [] });
    expect(parseNumberList("-1.5, 2e2, Infinity").values).toEqual([-1.5, 200]);
    expect(parseNumberList("１２，１５；３．５")).toEqual({ values: [12, 15, 3.5], invalid: [] });
  });

  it("computes mean, median, quartiles, range and sample variance", () => {
    const stats = computeStats([1, 2, 3, 4, 5]);
    expect(stats).toMatchObject({ count: 5, sum: 15, mean: 3, median: 3, min: 1, max: 5, range: 4, q1: 1.5, q3: 4.5 });
    expect(stats.variance).toBe(2.5);
    expect(stats.stdDev).toBeCloseTo(Math.sqrt(2.5), 10);
    const even = computeStats([1, 2, 3, 4]);
    expect(even.median).toBe(2.5);
    expect(even.q1).toBe(1.5);
    expect(even.q3).toBe(3.5);
    expect(even.variance).toBeCloseTo(5 / 3, 10);
    const single = computeStats([7]);
    expect(single).toMatchObject({ count: 1, mean: 7, median: 7, variance: 0, stdDev: 0, q1: 7, q3: 7, range: 0 });
    const duplicates = computeStats([2, 2, 2]);
    expect(duplicates.variance).toBe(0);
    expect(computeStats([1, 2]).variance).toBe(0.5);
    expect(() => computeStats([])).toThrow("empty");
    expect(() => computeStats([1, Number.NaN])).toThrow("invalid");
  });
});
