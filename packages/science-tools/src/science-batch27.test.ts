import { describe, expect, it } from "vitest";
import {
  analyzeOligo,
  arrheniusRate,
  binomialProbability,
  bufferPh,
  bufferRatio,
  clearanceFromHalfLife,
  dnaFrames,
  eliminationParams,
  eulerBuckling,
  hydrogenFromPh,
  lgamma,
  linearRegression,
  molesFromMass,
  normalizeSequence,
  parsePointText,
  phFromHydrogen,
  poissonProbability,
  powerFromTorque,
  predictLinear,
  reverseComplement,
  scherrerSize,
  torqueFromPower,
  translateFrame,
} from "./index";

describe("pharmacokinetics elimination relations", () => {
  it("converts between clearance, volume, rate constant and half-life", () => {
    const res = eliminationParams(5, 50);
    expect(res.rateConstant).toBeCloseTo(0.1, 12);
    expect(res.halfLifeH).toBeCloseTo(6.9314718, 6);
    const back = clearanceFromHalfLife(6.9314718, 50);
    expect(back.rateConstant).toBeCloseTo(0.1, 6);
    expect(back.clearanceLPerH).toBeCloseTo(5, 4);
    expect(clearanceFromHalfLife(4, 40).clearanceLPerH).toBeCloseTo(6.9314718, 6);
    expect(() => eliminationParams(0, 50)).toThrow("input");
    expect(() => eliminationParams(5, 0)).toThrow("input");
    expect(() => clearanceFromHalfLife(0, 50)).toThrow("input");
    expect(() => clearanceFromHalfLife(Number.NaN, 50)).toThrow("input");
    expect(() => eliminationParams(1e308, 1e-308)).toThrow("input");
    // 极小清除率导致半衰期溢出时抛错而不是返回 Infinity
    expect(() => eliminationParams(1e-320, 1)).toThrow("input");
  });
});

describe("DNA sequence tools", () => {
  it("normalizes, complements and translates sequences in all six frames", () => {
    expect(normalizeSequence(" atgc u\n12 ")).toBe("ATGCT");
    expect(normalizeSequence("   ")).toBe("");
    expect(() => normalizeSequence("ATGX")).toThrow("invalid");
    expect(reverseComplement("ATGC")).toBe("GCAT");
    expect(reverseComplement(" atg U ")).toBe("ACAT");
    expect(reverseComplement("")).toBe("");
    expect(translateFrame("ATGTTTTAA")).toBe("MF*");
    expect(translateFrame("AATGTTTTAA", 1)).toBe("MF*");
    expect(translateFrame("ATG", 2)).toBe("");
    expect(() => translateFrame("ATG", 3)).toThrow("input");
    expect(() => translateFrame("ATG", -1)).toThrow("input");

    const frames = dnaFrames("ATGTTTTAA");
    expect(frames.sequence).toBe("ATGTTTTAA");
    expect(frames.revComp).toBe("TTAAAACAT");
    expect(frames.forward).toEqual(["MF*", "CF", "VL"]);
    expect(frames.reverse).toEqual(["LKH", "*N", "KT"]);
    expect(() => dnaFrames("ATNG")).toThrow("invalid");
  });
});

describe("oligonucleotide stats and molar conversion", () => {
  it("counts bases, computes GC, Wallace Tm, molecular weight and moles from mass", () => {
    const stats = analyzeOligo("AAATTTGGGCCC");
    expect(stats).toMatchObject({ length: 12, a: 3, t: 3, g: 3, c: 3 });
    expect(stats.gcPercent).toBe(50);
    expect(stats.tmWallace).toBe(36);
    expect(stats.molecularWeight).toBeCloseTo(3645.44, 6);
    // U 按 T 处理，空白与数字忽略
    expect(analyzeOligo(" augc \n1 ")).toMatchObject({ length: 4, a: 1, t: 1, g: 1, c: 1, gcPercent: 50 });
    const moles = molesFromMass(36.4544, 3645.44);
    expect(moles.nmol).toBeCloseTo(0.01, 10);
    expect(moles.pmol).toBeCloseTo(10, 8);
    expect(() => analyzeOligo("")).toThrow("empty");
    expect(() => analyzeOligo(" 123 ")).toThrow("empty");
    expect(() => analyzeOligo("ATXG")).toThrow("invalid");
    expect(() => molesFromMass(0, 3645.44)).toThrow("input");
    expect(() => molesFromMass(10, 0)).toThrow("input");
    // 质量极大时 pmol 溢出，不能只校验 nmol
    expect(() => molesFromMass(1e308, 1)).toThrow("input");
  });
});

describe("buffer pH and hydrogen ion conversions", () => {
  it("applies Henderson-Hasselbalch and converts between pH and [H+]", () => {
    expect(bufferPh(4.76, 0.05, 0.1)).toBeCloseTo(4.45897, 5);
    expect(bufferPh(4.76, 0.1, 0.1)).toBeCloseTo(4.76, 12);
    expect(bufferRatio(4.45897, 4.76)).toBeCloseTo(0.5, 5);
    expect(bufferRatio(4.76, 4.76)).toBeCloseTo(1, 12);
    expect(phFromHydrogen(1e-7)).toBeCloseTo(7, 12);
    expect(hydrogenFromPh(7)).toBeCloseTo(1e-7, 20);
    expect(phFromHydrogen(hydrogenFromPh(4.5))).toBeCloseTo(4.5, 12);
    expect(() => bufferPh(4.76, 0, 1)).toThrow("input");
    expect(() => bufferPh(4.76, 1, -1)).toThrow("input");
    expect(() => bufferRatio(400, 4.76)).toThrow("input");
    expect(() => phFromHydrogen(0)).toThrow("input");
    expect(() => hydrogenFromPh(400)).toThrow("input");
    expect(() => hydrogenFromPh(-400)).toThrow("input");
  });
});

describe("Arrhenius temperature scaling", () => {
  it("scales rate constants between temperatures and validates inputs", () => {
    const res = arrheniusRate(1, 25, 35, 50);
    expect(res.ratio).toBeCloseTo(1.9243, 3);
    expect(res.rateAtTemp2).toBeCloseTo(1.9243, 3);
    expect(res.temp1K).toBeCloseTo(298.15, 10);
    expect(res.temp2K).toBeCloseTo(308.15, 10);
    expect(arrheniusRate(2, 25, 25, 50).ratio).toBeCloseTo(1, 12);
    expect(arrheniusRate(2, 25, 35, 0).ratio).toBeCloseTo(1, 12);
    expect(arrheniusRate(2, 35, 25, 50).ratio).toBeCloseTo(1 / 1.9243, 3);
    expect(() => arrheniusRate(0, 25, 35, 50)).toThrow("input");
    expect(() => arrheniusRate(1, -274, 35, 50)).toThrow("input");
    expect(() => arrheniusRate(1, 25, 35, Number.NaN)).toThrow("input");
    expect(() => arrheniusRate(1, 0, 100, 1e308)).toThrow("toolarge");
    // 比率仍可表示但 k₂ 下溢为 0 时同样视为超出范围
    expect(() => arrheniusRate(1e-320, 726.85, 26.85, 50)).toThrow("toolarge");
  });
});

describe("Scherrer crystallite size", () => {
  it("computes crystallite size from FWHM, wavelength and Bragg angle", () => {
    const res = scherrerSize(0.9, 1.5406, 0.5, 14.22);
    expect(res.sizeNm).toBeCloseTo(16.39, 1);
    expect(res.sizeA).toBeCloseTo(163.9, 0);
    expect(res.fwhmRad).toBeCloseTo((0.5 * Math.PI) / 180, 12);
    expect(scherrerSize(0.9, 1.5406, 1.0, 14.22).sizeNm).toBeCloseTo(res.sizeNm / 2, 6);
    expect(() => scherrerSize(0, 1.5406, 0.5, 14.22)).toThrow("input");
    expect(() => scherrerSize(0.9, 1.5406, 0, 14.22)).toThrow("input");
    expect(() => scherrerSize(0.9, 1.5406, 0.5, 90)).toThrow("input");
  });
});

describe("Euler column buckling", () => {
  it("computes critical load for each end condition on the weak axis", () => {
    const base = { elasticModulusGpa: 210, widthMm: 20, heightMm: 40, lengthM: 2 } as const;
    const pinned = eulerBuckling({ ...base, end: "pinned" });
    expect(pinned.effectiveLengthFactor).toBe(1);
    expect(pinned.effectiveLengthM).toBe(2);
    expect(pinned.inertiaMm4).toBeCloseTo(26666.6667, 2);
    expect(pinned.criticalLoadKn).toBeCloseTo(13.8174, 3);
    const fixed = eulerBuckling({ ...base, end: "fixed-fixed" });
    expect(fixed.criticalLoadKn).toBeCloseTo(pinned.criticalLoadKn * 4, 6);
    const cantilever = eulerBuckling({ ...base, end: "cantilever" });
    expect(cantilever.criticalLoadKn).toBeCloseTo(pinned.criticalLoadKn / 4, 6);
    const fixedPinned = eulerBuckling({ ...base, end: "fixed-pinned" });
    expect(fixedPinned.effectiveLengthM).toBeCloseTo(1.398, 10);
    // 高度 > 宽度时绕弱轴（宽度方向）屈曲，I = h·b³/12 更小
    expect(pinned.inertiaMm4).toBeLessThan(eulerBuckling({ ...base, widthMm: 40, heightMm: 20, end: "pinned" }).inertiaMm4 * 10);
    expect(() => eulerBuckling({ ...base, end: "free" as never })).toThrow("input");
    // 原型链上的键不能当端部约束
    expect(() => eulerBuckling({ ...base, end: "constructor" as never })).toThrow("input");
    expect(() => eulerBuckling({ ...base, lengthM: 0, end: "pinned" })).toThrow("input");
    // 惯性矩（mm⁴）溢出时抛错而不是显示超范围数值
    expect(() => eulerBuckling({ ...base, elasticModulusGpa: 1e-300, widthMm: 1e100, heightMm: 1e100 })).toThrow("input");
  });
});

describe("shaft power and torque", () => {
  it("converts between torque, power and speed", () => {
    const res = powerFromTorque(100, 1500);
    expect(res.powerKw).toBeCloseTo(15.708, 3);
    expect(res.powerHp).toBeCloseTo(21.357, 2);
    expect(res.torqueNm).toBe(100);
    const back = torqueFromPower(res.powerKw, 1500);
    expect(back.torqueNm).toBeCloseTo(100, 8);
    expect(torqueFromPower(15, 1450).torqueNm).toBeCloseTo(98.7855, 3);
    expect(powerFromTorque(0, 1500).powerKw).toBe(0);
    expect(() => powerFromTorque(-1, 1500)).toThrow("input");
    expect(() => powerFromTorque(100, 0)).toThrow("input");
    expect(() => torqueFromPower(-1, 1500)).toThrow("input");
    expect(() => torqueFromPower(10, -5)).toThrow("input");
    // kW 仍有限但换算马力后溢出
    expect(() => powerFromTorque(1e308, 15000)).toThrow("input");
    expect(() => torqueFromPower(1.5e308, 10000)).toThrow("input");
  });
});

describe("linear regression", () => {
  it("fits slope, intercept, correlation and residuals", () => {
    const fit = linearRegression([
      { x: 1, y: 1 },
      { x: 2, y: 3 },
      { x: 3, y: 2 },
    ]);
    expect(fit).toMatchObject({ n: 3, meanX: 2, meanY: 2 });
    expect(fit.slope).toBeCloseTo(0.5, 12);
    expect(fit.intercept).toBeCloseTo(1, 12);
    expect(fit.r).toBeCloseTo(0.5, 12);
    expect(fit.r2).toBeCloseTo(0.25, 12);
    expect(fit.sse).toBeCloseTo(1.5, 12);
    const perfect = linearRegression([
      { x: 0, y: 1 },
      { x: 1, y: 3 },
      { x: 2, y: 5 },
    ]);
    expect(perfect).toMatchObject({ slope: 2, intercept: 1 });
    expect(perfect.r).toBeCloseTo(1, 12);
    expect(perfect.sse).toBeCloseTo(0, 12);
    const flat = linearRegression([
      { x: 1, y: 2 },
      { x: 2, y: 2 },
      { x: 3, y: 2 },
    ]);
    expect(flat).toMatchObject({ slope: 0, intercept: 2, r: 0, r2: 0, sse: 0 });
    expect(predictLinear(0.5, 1, 5)).toBe(3.5);
    expect(() => linearRegression([{ x: 1, y: 1 }])).toThrow("sample");
    expect(() =>
      linearRegression([
        { x: 1, y: 1 },
        { x: 1, y: 2 },
      ]),
    ).toThrow("degenerate");
    expect(() =>
      linearRegression([
        { x: 1, y: 1 },
        { x: Number.NaN, y: 2 },
      ]),
    ).toThrow("input");
    // 量级很大时 sxx·syy 溢出的旧实现会把相关系数算成 0，这里应正确得到 1
    const huge = linearRegression([
      { x: 0, y: 0 },
      { x: 1e100, y: 1e100 },
      { x: 2e100, y: 2e100 },
    ]);
    expect(huge.r).toBeCloseTo(1, 12);
    expect(huge.r2).toBeCloseTo(1, 12);
    expect(huge.slope).toBeCloseTo(1, 12);
    // 方差本身溢出时抛 input，而不是静默返回错误 r
    expect(() =>
      linearRegression([
        { x: 0, y: 0 },
        { x: 1, y: 1e308 },
      ]),
    ).toThrow("input");
  });

  it("parses point lines and reports invalid rows", () => {
    const parsed = parsePointText("1,2\n2 4\n# comment\n\n1，2，3\nbad\n4,x\n3;6\n4\t8\r\n");
    expect(parsed.points).toEqual([
      { x: 1, y: 2 },
      { x: 2, y: 4 },
      { x: 3, y: 6 },
      { x: 4, y: 8 },
    ]);
    expect(parsed.invalid).toEqual(["1，2，3", "bad", "4,x"]);
    expect(parsePointText("  ")).toEqual({ points: [], invalid: [] });
    // 全角数字、全角小数点与负号兼容
    expect(parsePointText("１，２\n－２．５；３").points).toEqual([
      { x: 1, y: 2 },
      { x: -2.5, y: 3 },
    ]);
  });
});

describe("binomial and Poisson distributions", () => {
  it("computes lgamma and binomial pmf/cdf/mean/variance", () => {
    expect(lgamma(1)).toBeCloseTo(0, 12);
    expect(lgamma(5)).toBeCloseTo(Math.log(24), 12);
    expect(lgamma(1.5)).toBeCloseTo(-0.1207822376, 8);
    expect(() => lgamma(0)).toThrow("input");
    expect(() => lgamma(1e308)).toThrow("input");

    const bin = binomialProbability(10, 3, 0.3);
    expect(bin.pmf).toBeCloseTo(0.26682793, 7);
    expect(bin.cdf).toBeCloseTo(0.64961072, 7);
    expect(bin.mean).toBeCloseTo(3, 12);
    expect(bin.variance).toBeCloseTo(2.1, 12);
    const upper = binomialProbability(10, 8, 0.3);
    expect(upper.pmf).toBeCloseTo(0.0014467, 7);
    expect(upper.cdf).toBeCloseTo(0.9998563, 6);
    expect(binomialProbability(5, 0, 0)).toMatchObject({ pmf: 1, cdf: 1, mean: 0, variance: 0 });
    expect(binomialProbability(5, 3, 0)).toMatchObject({ pmf: 0, cdf: 1 });
    expect(binomialProbability(5, 5, 1)).toMatchObject({ pmf: 1, cdf: 1, mean: 5 });
    expect(binomialProbability(5, 2, 1)).toMatchObject({ pmf: 0, cdf: 0 });
    expect(binomialProbability(0, 0, 0.4)).toMatchObject({ pmf: 1, cdf: 1 });
    expect(() => binomialProbability(10, 11, 0.3)).toThrow("input");
    expect(() => binomialProbability(2.5, 1, 0.3)).toThrow("input");
    expect(() => binomialProbability(10, 3, 1.1)).toThrow("input");
    expect(() => binomialProbability(10001, 1, 0.5)).toThrow("input");
  });

  it("computes Poisson pmf/cdf and handles large means", () => {
    const po = poissonProbability(2, 3);
    expect(po.pmf).toBeCloseTo(0.18044704, 8);
    expect(po.cdf).toBeCloseTo(0.85712346, 8);
    expect(po.mean).toBe(2);
    expect(po.variance).toBe(2);
    const p2 = poissonProbability(2, 2);
    expect(p2.cdf).toBeCloseTo(0.67667642, 8);
    expect(po.cdf - p2.cdf).toBeCloseTo(po.pmf, 9);
    expect(poissonProbability(2, 0)).toMatchObject({ pmf: expect.closeTo(0.13533528, 8) });
    expect(poissonProbability(2, 10).cdf).toBeCloseTo(0.99999169, 7);
    expect(poissonProbability(0, 0)).toMatchObject({ pmf: 1, cdf: 1, mean: 0, variance: 0 });
    expect(poissonProbability(0, 2)).toMatchObject({ pmf: 0, cdf: 1 });
    // 大均值：pmf ≈ 1/√(2πλ)，cdf(λ) ≈ 0.5+
    const large = poissonProbability(1e6, 1e6);
    expect(large.pmf).toBeCloseTo(0.0003989, 1);
    expect(large.cdf).toBeGreaterThan(0.5);
    expect(large.cdf).toBeLessThan(0.51);
    const upper = poissonProbability(1e6, 1001000);
    expect(upper.cdf).toBeGreaterThan(0.84);
    expect(upper.cdf).toBeLessThan(0.85);
    expect(() => poissonProbability(-1, 0)).toThrow("input");
    expect(() => poissonProbability(2, -1)).toThrow("input");
    expect(() => poissonProbability(2, 1.5)).toThrow("input");
    expect(() => poissonProbability(2, 1500001)).toThrow("input");
  });
});
