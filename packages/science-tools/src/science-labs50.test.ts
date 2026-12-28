import { describe, expect, it } from "vitest";
import {
  CHI2_MODES,
  DIFFUSION_MODES,
  DRAINAGE_MODES,
  LENS_MODES,
  OPAMP_TOPOLOGIES,
  chiSquareCritical,
  chiSquarePValue,
  consolidationAverage,
  consolidationPoreRatio,
  diffusionErfc,
  diffusionErfcInv,
  fTailP,
  gammaP,
  gammaQ,
  incompleteBeta,
  logGamma,
  slabConcentration,
  slabUptake,
  solveChi2,
  solveConsolidation,
  solveDiffusion,
  solveLens,
  solveOpamp,
  solveOls,
  studentTCdf,
  studentTTwoSidedP,
  type ConsolidationInput,
  type LensInput,
  type OlsInput,
  type OpampInput,
} from "./index";

describe("inference: 统计分布基础函数", () => {
  it("logGamma matches exact values", () => {
    expect(logGamma(1)).toBeCloseTo(0, 12);
    expect(logGamma(5)).toBeCloseTo(Math.log(24), 12);
    expect(logGamma(0.5)).toBeCloseTo(Math.log(Math.sqrt(Math.PI)), 12);
    expect(logGamma(101)).toBeCloseTo(363.7393755555635, 6);
    expect(() => logGamma(0)).toThrow("input");
  });

  it("regularized gamma P/Q are complementary and exact for integers", () => {
    expect(gammaP(1, 2)).toBeCloseTo(1 - Math.exp(-2), 12);
    expect(gammaQ(1, 2)).toBeCloseTo(Math.exp(-2), 12);
    expect(gammaP(2.5, 3.2) + gammaQ(2.5, 3.2)).toBeCloseTo(1, 12);
    expect(gammaP(5, 0)).toBe(0);
    expect(gammaQ(5, 0)).toBe(1);
    expect(() => gammaP(0, 1)).toThrow("input");
    expect(() => gammaQ(1, -1)).toThrow("input");
  });

  it("chi-square tail probability and critical value agree", () => {
    expect(chiSquarePValue(20, 3)).toBeCloseTo(0.00016995, 6);
    expect(chiSquarePValue(4, 1)).toBeCloseTo(0.0455003, 6);
    expect(chiSquarePValue(0, 4)).toBe(1);
    expect(chiSquarePValue(1e6, 4)).toBeLessThan(1e-12);
    expect(chiSquareCritical(0.05, 3)).toBeCloseTo(7.81473, 4);
    expect(chiSquareCritical(0.05, 1)).toBeCloseTo(3.84146, 4);
    expect(chiSquareCritical(0.01, 4)).toBeCloseTo(13.2767, 4);
    expect(chiSquarePValue(chiSquareCritical(0.01, 5), 5)).toBeCloseTo(0.01, 8);
    expect(() => chiSquareCritical(1, 3)).toThrow("input");
    expect(() => chiSquarePValue(1, 0)).toThrow("input");
  });

  it("student t CDF and two-sided p-values match t tables", () => {
    expect(studentTTwoSidedP(2.365, 7)).toBeCloseTo(0.04997, 4);
    expect(studentTTwoSidedP(2.3646, 7)).toBeCloseTo(0.05, 4);
    expect(studentTTwoSidedP(1.5, 10)).toBeCloseTo(0.16451, 4);
    expect(studentTTwoSidedP(0, 10)).toBe(1);
    expect(studentTTwoSidedP(1e9, 10)).toBeLessThan(1e-9);
    expect(studentTCdf(0, 5)).toBeCloseTo(0.5, 12);
    expect(studentTCdf(2.015, 5)).toBeCloseTo(0.95, 3);
    expect(studentTCdf(-2.015, 5)).toBeCloseTo(0.05, 3);
    expect(() => studentTTwoSidedP(1, 0)).toThrow("input");
  });

  it("incomplete beta is symmetric and F tail matches the 5% table", () => {
    expect(incompleteBeta(2, 3, 0.4)).toBeCloseTo(0.5248, 4);
    expect(incompleteBeta(2, 3, 0.4) + incompleteBeta(3, 2, 0.6)).toBeCloseTo(1, 10);
    expect(incompleteBeta(2, 3, 0)).toBe(0);
    expect(incompleteBeta(2, 3, 1)).toBe(1);
    expect(fTailP(4.737, 2, 7)).toBeCloseTo(0.05, 3);
    expect(fTailP(0, 2, 7)).toBe(1);
    expect(() => fTailP(-1, 2, 7)).toThrow("input");
  });
});

describe("opamp-lab: 运算放大器电路", () => {
  const base: OpampInput = {
    topology: "inverting",
    r1Ohm: 10000,
    r2Ohm: 100000,
    rgOhm: 1000,
    rfOhm: 10000,
    aolDb: 100,
    gbwHz: 1e6,
    tolPct: 1,
    vsatV: 12,
    vinMv: 50,
    freqHz: 1000,
    vcmV: 0,
  };

  it("inverting stage: finite Aol gain, noise gain and bandwidth", () => {
    const r = solveOpamp(base);
    expect(OPAMP_TOPOLOGIES).toEqual(["inverting", "noninverting", "difference", "instrumentation"]);
    expect(r.idealGain).toBeCloseTo(-10, 9);
    expect(r.actualGain).toBeCloseTo(-9.9989, 4);
    expect(r.noiseGain).toBeCloseTo(11, 9);
    expect(r.gainErrorPct).toBeCloseTo(-0.010999, 4);
    expect(r.loopGain).toBeCloseTo(9090.909, 2);
    expect(r.dominantPoleHz).toBeCloseTo(10, 9);
    expect(r.closedLoopBwHz).toBeCloseTo(90909.0909, 2);
    expect(r.gainAtFreqMag).toBeCloseTo(9.998295, 4);
    expect(r.attenuationDb).toBeCloseTo(-0.000525, 4);
    expect(r.openLoopDbAtFreq).toBeCloseTo(59.99957, 3);
    expect(r.outputAmpV).toBeCloseTo(0.49991, 4);
    expect(r.clipped).toBe(false);
    expect(r.headroomV).toBeCloseTo(11.50009, 4);
    expect(r.cmrrDb).toBeNull();
    expect(r.cmOutMv).toBeNull();
    expect(r.tolGainMin).toBeCloseTo(-10.20202, 4);
    expect(r.tolGainMax).toBeCloseTo(-9.80198, 4);
  });

  it("non-inverting stage has positive gain and same noise gain", () => {
    const r = solveOpamp({ ...base, topology: "noninverting", vinMv: 30 });
    expect(r.idealGain).toBeCloseTo(11, 9);
    expect(r.actualGain).toBeCloseTo(10.99879, 4);
    expect(r.noiseGain).toBeCloseTo(11, 9);
    expect(r.closedLoopBwHz).toBeCloseTo(90909.0909, 2);
    expect(r.gainAtFreqMag).toBeCloseTo(10.99812, 4);
    expect(r.gainAtFreqDb).toBeCloseTo(20.82637, 3);
    expect(r.outputAmpV).toBeCloseTo(0.32994, 4);
    expect(r.tolGainMin).toBeCloseTo(1 + 10 * (0.99 / 1.01), 6);
    expect(r.tolGainMax).toBeCloseTo(1 + 10 * (1.01 / 0.99), 6);
    expect(r.tolGainMin).toBeCloseTo(10.80198, 5);
    expect(r.tolGainMax).toBeCloseTo(11.20202, 5);
  });

  it("difference amplifier reports worst-case CMRR from resistor tolerance", () => {
    const r = solveOpamp({ ...base, topology: "difference", vinMv: 20, vcmV: 2 });
    expect(r.idealGain).toBeCloseTo(10, 9);
    expect(r.noiseGain).toBeCloseTo(11, 9);
    expect(r.cmrrLin).toBeCloseTo(275, 6);
    expect(r.cmrrDb).toBeCloseTo(48.78665, 4);
    expect(r.cmOutMv).toBeCloseTo(72.72727, 3);
    expect(r.outputAmpV).toBeCloseTo(0.19997, 4);
    expect(r.idealGain).toBeGreaterThan(0);
  });

  it("instrumentation amplifier uses 1 + 2Rf/Rg and second-stage CM error", () => {
    const r = solveOpamp({ ...base, topology: "instrumentation", rgOhm: 1000, rfOhm: 10000, vinMv: 5, vcmV: 1 });
    expect(r.idealGain).toBeCloseTo(21, 9);
    expect(r.noiseGain).toBeCloseTo(21, 9);
    expect(r.closedLoopBwHz).toBeCloseTo(47619.0476, 2);
    expect(r.gainAtFreqMag).toBeCloseTo(20.99096, 4);
    expect(r.cmrrLin).toBeCloseTo(1050, 6);
    expect(r.cmrrDb).toBeCloseTo(60.42379, 4);
    expect(r.cmOutMv).toBeCloseTo(20, 6);
    expect(r.outputAmpV).toBeCloseTo(0.10495, 4);
    expect(r.tolGainMin).toBeCloseTo(1 + 20 * (0.99 / 1.01), 6);
    expect(r.tolGainMax).toBeCloseTo(1 + 20 * (1.01 / 0.99), 6);
    expect(r.tolGainMin).toBeCloseTo(20.60396, 5);
    expect(r.tolGainMax).toBeCloseTo(21.40404, 5);
  });

  it("flags output clipping and negative headroom at large drive", () => {
    const r = solveOpamp({ ...base, topology: "noninverting", vinMv: 1500 });
    expect(r.outputAmpV).toBeCloseTo(16.4972, 3);
    expect(r.outputLimitV).toBe(12);
    expect(r.clipped).toBe(true);
    expect(r.headroomV).toBeCloseTo(-4.4972, 3);
  });

  it("zero tolerance removes CMRR penalty and equals ideal gain bounds", () => {
    const r = solveOpamp({ ...base, topology: "difference", tolPct: 0, vcmV: 5 });
    expect(r.cmrrDb).toBeNull();
    expect(r.cmOutMv).toBeNull();
    expect(r.tolGainMin).toBeCloseTo(10, 9);
    expect(r.tolGainMax).toBeCloseTo(10, 9);
  });

  it("high signal frequency rolls off through GBW/noiseGain", () => {
    const r = solveOpamp({ ...base, freqHz: 1e6 });
    expect(r.gainAtFreqMag).toBeCloseTo(0.905258, 4);
    expect(r.gainAtFreqDb).toBeCloseTo(-0.864554, 4);
    expect(r.attenuationDb).toBeCloseTo(-20.8636, 3);
    expect(r.outputAmpV).toBeCloseTo(0.045263, 4);
  });

  it("Bode points span the band and roll off at -20 dB/decade", () => {
    const r = solveOpamp(base);
    expect(r.bode.freqHz.length).toBe(121);
    expect(r.bode.openLoopDb.length).toBe(121);
    expect(r.bode.closedLoopDb.length).toBe(121);
    expect(r.bode.freqHz[0]!).toBeCloseTo(0.1, 9);
    expect(r.bode.freqHz[120]!).toBeCloseTo(1e7, 5);
    for (let i = 1; i < 121; i += 1) {
      expect(r.bode.openLoopDb[i]!).toBeLessThan(r.bode.openLoopDb[i - 1]!);
      expect(r.bode.closedLoopDb[i]!).toBeLessThan(r.bode.closedLoopDb[i - 1]!);
    }
    expect(r.bode.openLoopDb[0]!).toBeCloseTo(99.99957, 3);
    expect(r.bode.closedLoopDb[0]!).toBeCloseTo(20, 6);
    const iFc = r.bode.freqHz.findIndex((f) => f >= 90909.09);
    expect(r.bode.freqHz[iFc]!).toBeCloseTo(100000, 0);
    expect(r.bode.closedLoopDb[iFc]!).toBeGreaterThan(16.5);
    expect(r.bode.closedLoopDb[iFc]!).toBeLessThan(17);
    expect(r.bode.openLoopDb[120]!).toBeCloseTo(-20, 2);
  });

  it("rejects invalid parameters", () => {
    expect(() => solveOpamp({ ...base, topology: "follower" as never })).toThrow("input");
    expect(() => solveOpamp({ ...base, r1Ohm: 50 })).toThrow("input");
    expect(() => solveOpamp({ ...base, aolDb: 30 })).toThrow("input");
    expect(() => solveOpamp({ ...base, gbwHz: 500 })).toThrow("input");
    expect(() => solveOpamp({ ...base, tolPct: -1 })).toThrow("input");
    expect(() => solveOpamp({ ...base, vsatV: 0 })).toThrow("input");
    expect(() => solveOpamp({ ...base, vinMv: 0 })).toThrow("input");
    expect(() => solveOpamp({ ...base, freqHz: 0 })).toThrow("input");
    expect(() => solveOpamp({ ...base, vcmV: NaN })).toThrow("input");
  });
});

describe("consol-lab: 太沙基一维固结", () => {
  const base: ConsolidationInput = {
    layerThicknessM: 8,
    drainage: "double",
    cvM2Yr: 2,
    timeYr: 1,
    sigma0Kpa: 100,
    dSigmaKpa: 100,
    e0: 1,
    cc: 0.3,
    targetUPct: 80,
  };

  it("Terzaghi average consolidation series is exact at reference points", () => {
    expect(DRAINAGE_MODES).toEqual(["single", "double"]);
    expect(consolidationAverage(0)).toBe(0);
    expect(consolidationAverage(0.197)).toBeCloseTo(0.5, 3);
    expect(consolidationAverage(0.848)).toBeCloseTo(0.9, 3);
    expect(consolidationAverage(1e-6)).toBeCloseTo((2 * Math.sqrt(1e-6)) / Math.sqrt(Math.PI), 9);
    expect(consolidationAverage(20)).toBeCloseTo(1, 10);
    let prev = 0;
    for (const tv of [0.01, 0.05, 0.1, 0.2, 0.5, 1, 2]) {
      const u = consolidationAverage(tv);
      expect(u).toBeGreaterThan(prev);
      expect(u).toBeLessThanOrEqual(1);
      prev = u;
    }
    expect(() => consolidationAverage(-1)).toThrow("input");
  });

  it("excess pore pressure isochrone satisfies boundary conditions", () => {
    expect(consolidationPoreRatio(0, 0.2)).toBeCloseTo(0, 9);
    expect(consolidationPoreRatio(1, 0.125)).toBeCloseTo(0.909, 3);
    expect(consolidationPoreRatio(1, 20)).toBeCloseTo(0, 6);
    expect(consolidationPoreRatio(0.5, 0)).toBe(1);
    expect(consolidationPoreRatio(0, 0)).toBe(0);
    expect(consolidationPoreRatio(0.8, 0.4)).toBeGreaterThan(consolidationPoreRatio(0.3, 0.4));
    expect(() => consolidationPoreRatio(1.2, 0.1)).toThrow("input");
  });

  it("standard double drainage clay settles with Tv = cv·t/Hd²", () => {
    const r = solveConsolidation(base);
    expect(r.hdM).toBeCloseTo(4, 9);
    expect(r.tv).toBeCloseTo(0.125, 9);
    expect(r.avgU).toBeCloseTo(0.39893, 4);
    expect(r.finalSettlementMm).toBeCloseTo(361.236, 2);
    expect(r.settlementMm).toBeCloseTo(144.107, 2);
    expect(r.targetTv).toBeCloseTo(0.56716, 4);
    expect(r.timeForTargetYr).toBeCloseTo(4.53731, 3);
    expect(r.time90Yr).toBeCloseTo(6.78468, 3);
    expect(r.avgU).toBeCloseTo(r.settlementMm / r.finalSettlementMm, 9);
    expect(r.uTvCurve.length).toBe(81);
    expect(r.settlementCurve.length).toBe(81);
    expect(r.uTvCurve[0]!.u).toBe(0);
    expect(r.uTvCurve[80]!.u).toBeGreaterThan(0.95);
    expect(r.settlementCurve[0]!.settlementMm).toBe(0);
    expect(r.isochrones.length).toBe(3);
    expect(r.isochrones.map((x) => x.timeYr)).toEqual([0.25, 1, 4]);
    expect(r.isochrones[1]!.avgU).toBeCloseTo(r.avgU, 12);
    expect(r.isochrones[1]!.excessRatio.length).toBe(21);
    expect(r.isochrones[1]!.excessRatio[0]).toBeCloseTo(0, 9);
    expect(r.isochrones[1]!.excessRatio[20]).toBeCloseTo(0.909, 3);
  });

  it("single drainage doubles Hd and quadruples drainage time", () => {
    const r = solveConsolidation({ ...base, drainage: "single" });
    expect(r.hdM).toBeCloseTo(8, 9);
    expect(r.tv).toBeCloseTo(0.03125, 9);
    expect(r.avgU).toBeCloseTo(0.19947, 4);
    expect(r.finalSettlementMm).toBeCloseTo(361.236, 2);
    expect(r.settlementMm).toBeCloseTo(72.056, 2);
    expect(r.timeForTargetYr).toBeCloseTo(18.1492, 2);
    expect(r.time90Yr).toBeCloseTo(27.1387, 2);
    expect(r.isochrones[1]!.excessRatio[20]).toBeCloseTo(0.99987, 4);
    expect(r.isochrones[1]!.excessRatio[0]).toBeCloseTo(0, 9);
  });

  it("thick soft clay and early-time presets match benches", () => {
    const thick = solveConsolidation({
      ...base,
      layerThicknessM: 20,
      cvM2Yr: 1,
      timeYr: 15,
      sigma0Kpa: 80,
      dSigmaKpa: 120,
      e0: 1.2,
      cc: 0.35,
    });
    expect(thick.hdM).toBe(10);
    expect(thick.tv).toBeCloseTo(0.15, 9);
    expect(thick.avgU).toBeCloseTo(0.43695, 4);
    expect(thick.finalSettlementMm).toBeCloseTo(1266.173, 2);
    expect(thick.settlementMm).toBeCloseTo(553.254, 2);
    expect(thick.time90Yr).toBeCloseTo(84.8085, 2);

    const early = solveConsolidation({
      ...base,
      layerThicknessM: 10,
      cvM2Yr: 3,
      timeYr: 0.1,
      dSigmaKpa: 80,
      e0: 0.9,
      cc: 0.25,
    });
    expect(early.hdM).toBe(5);
    expect(early.tv).toBeCloseTo(0.012, 9);
    expect(early.avgU).toBeCloseTo(0.12361, 4);
    expect(early.finalSettlementMm).toBeCloseTo(335.885, 2);
    expect(early.settlementMm).toBeCloseTo(41.518, 2);
    expect(early.time90Yr).toBeCloseTo(7.0674, 3);
  });

  it("settlement curve is monotone and final value is analytic", () => {
    const r = solveConsolidation(base);
    for (let i = 1; i < r.settlementCurve.length; i += 1) {
      expect(r.settlementCurve[i]!.settlementMm).toBeGreaterThanOrEqual(r.settlementCurve[i - 1]!.settlementMm);
    }
    const analytic = (8000 * 0.3 * Math.log10(2)) / 2;
    expect(r.finalSettlementMm).toBeCloseTo(analytic, 8);
    const last = r.settlementCurve[r.settlementCurve.length - 1]!;
    expect(last.avgU).toBeCloseTo(consolidationAverage(last.tv), 10);
  });

  it("rejects invalid parameters", () => {
    expect(() => solveConsolidation({ ...base, drainage: "both" as never })).toThrow("input");
    expect(() => solveConsolidation({ ...base, layerThicknessM: 0.1 })).toThrow("input");
    expect(() => solveConsolidation({ ...base, cvM2Yr: 0 })).toThrow("input");
    expect(() => solveConsolidation({ ...base, timeYr: -1 })).toThrow("input");
    expect(() => solveConsolidation({ ...base, sigma0Kpa: 0 })).toThrow("input");
    expect(() => solveConsolidation({ ...base, dSigmaKpa: 0 })).toThrow("input");
    expect(() => solveConsolidation({ ...base, e0: 0 })).toThrow("input");
    expect(() => solveConsolidation({ ...base, cc: 0 })).toThrow("input");
    expect(() => solveConsolidation({ ...base, targetUPct: 100 })).toThrow("input");
    expect(() => solveConsolidation({ ...base, targetUPct: 4 })).toThrow("input");
    expect(() => solveConsolidation({ ...base, cvM2Yr: NaN })).toThrow("input");
  });
});

describe("chi2-lab: 卡方检验", () => {
  it("goodness-of-fit with equal expectations", () => {
    const r = solveChi2({ mode: "goodness", observed: [10, 20, 30, 40], alpha: 0.05 });
    expect(CHI2_MODES).toEqual(["goodness", "independence"]);
    expect(r.chi2).toBeCloseTo(20, 9);
    expect(r.df).toBe(3);
    expect(r.pValue).toBeCloseTo(0.00016995, 6);
    expect(r.critical).toBeCloseTo(7.81473, 4);
    expect(r.reject).toBe(true);
    expect(r.total).toBe(100);
    expect(r.rows).toBe(1);
    expect(r.cols).toBe(4);
    expect(r.expected[0]).toEqual([25, 25, 25, 25]);
    expect(r.contributions[0]).toEqual([9, 1, 1, 9]);
    expect(r.cells.length).toBe(4);
    expect(r.cells[0]).toEqual({ row: 0, col: 0, observed: 10, expected: 25, contribution: 9 });
    expect(r.colTotals).toEqual([10, 20, 30, 40]);
    expect(r.rowTotals).toEqual([100]);
    expect(r.minExpected).toBe(25);
    expect(r.smallExpected).toBe(false);
    expect(r.cramersV).toBeNull();
    expect(r.yatesChi2).toBeNull();
  });

  it("goodness-of-fit with custom expected weights", () => {
    const r = solveChi2({
      mode: "goodness",
      observed: [18, 22, 35, 25],
      expectedWeights: [1, 1, 4, 1],
      alpha: 0.05,
    });
    expect(r.expected[0]![0]).toBeCloseTo(100 / 7, 9);
    expect(r.expected[0]![2]).toBeCloseTo(400 / 7, 9);
    expect(r.chi2).toBeCloseTo(21.7475, 3);
    expect(r.df).toBe(3);
    expect(r.pValue).toBeCloseTo(7.3617e-5, 7);
    expect(r.reject).toBe(true);
    expect(r.minExpected).toBeCloseTo(100 / 7, 9);
    expect(r.smallExpected).toBe(false);
  });

  it("perfect fit gives chi2 = 0 and p = 1, sparse table triggers warning", () => {
    const perfect = solveChi2({ mode: "goodness", observed: [10, 10, 10], alpha: 0.01 });
    expect(perfect.chi2).toBeCloseTo(0, 12);
    expect(perfect.pValue).toBe(1);
    expect(perfect.reject).toBe(false);
    expect(perfect.critical).toBeCloseTo(9.21034, 4);

    const sparse = solveChi2({
      mode: "goodness",
      observed: [2, 4, 6],
      expectedWeights: [1, 9, 1],
      alpha: 0.05,
    });
    expect(sparse.smallExpected).toBe(true);
    expect(sparse.expectedBelowFive).toBe(2);
    expect(sparse.minExpected).toBeCloseTo(12 / 11, 9);
  });

  it("2x2 independence table with Yates continuity correction", () => {
    const r = solveChi2({ mode: "independence", table: [[20, 30], [30, 20]], alpha: 0.05 });
    expect(r.chi2).toBeCloseTo(4, 9);
    expect(r.df).toBe(1);
    expect(r.pValue).toBeCloseTo(0.0455003, 6);
    expect(r.critical).toBeCloseTo(3.84146, 4);
    expect(r.reject).toBe(true);
    expect(r.cramersV).toBeCloseTo(0.2, 9);
    expect(r.yatesChi2).toBeCloseTo(3.24, 9);
    expect(r.yatesP).toBeCloseTo(0.07186, 4);
    expect(r.expected).toEqual([[25, 25], [25, 25]]);
    expect(r.rowTotals).toEqual([50, 50]);
    expect(r.colTotals).toEqual([50, 50]);
    expect(r.total).toBe(100);
    expect(r.rows).toBe(2);
    expect(r.cols).toBe(2);
    expect(r.cells.length).toBe(4);
    expect(r.minExpected).toBe(25);
    expect(r.smallExpected).toBe(false);
  });

  it("3x3 independence table with strong association", () => {
    const r = solveChi2({
      mode: "independence",
      table: [
        [30, 10, 20],
        [15, 25, 10],
        [5, 15, 45],
      ],
      alpha: 0.01,
    });
    expect(r.chi2).toBeCloseTo(49.2094, 3);
    expect(r.df).toBe(4);
    expect(r.pValue).toBeCloseTo(5.28e-10, 11);
    expect(r.critical).toBeCloseTo(13.2767, 4);
    expect(r.reject).toBe(true);
    expect(r.cramersV).toBeCloseTo(0.37496, 4);
    expect(r.total).toBe(175);
    expect(r.rowTotals).toEqual([60, 50, 65]);
    expect(r.colTotals).toEqual([50, 50, 75]);
    expect(r.expected[0]![0]).toBeCloseTo(17.142857, 5);
    expect(r.yatesChi2).toBeNull();
    expect(r.yatesP).toBeNull();
    expect(r.cells[4]).toBeDefined();
  });

  it("handles zero observed cells and reports low expected counts", () => {
    const r = solveChi2({ mode: "independence", table: [[10, 0], [0, 10]], alpha: 0.05 });
    expect(r.chi2).toBeCloseTo(20, 9);
    expect(r.pValue).toBeCloseTo(7.744e-6, 8);
    expect(r.yatesChi2).toBeCloseTo(16.2, 9);
    expect(r.cramersV).toBeCloseTo(Math.sqrt(20 / 20), 9);
    expect(r.minExpected).toBe(5);
    expect(r.smallExpected).toBe(false);
    expect(r.expected[0]).toEqual([5, 5]);
  });

  it("rejects invalid inputs", () => {
    expect(() => solveChi2({ mode: "anova" as never, observed: [1, 2], alpha: 0.05 } as never)).toThrow("input");
    expect(() => solveChi2({ mode: "goodness", observed: [10], alpha: 0.05 })).toThrow("input");
    expect(() => solveChi2({ mode: "goodness", observed: [10, -1], alpha: 0.05 })).toThrow("input");
    expect(() => solveChi2({ mode: "goodness", observed: [0, 0], alpha: 0.05 })).toThrow("input");
    expect(() => solveChi2({ mode: "goodness", observed: [1, 2, 3], expectedWeights: [1, 1], alpha: 0.05 })).toThrow("input");
    expect(() => solveChi2({ mode: "goodness", observed: [1, 2, 3], expectedWeights: [1, 0, 1], alpha: 0.05 })).toThrow("input");
    expect(() => solveChi2({ mode: "goodness", observed: [1, 2], alpha: 0.5 })).toThrow("input");
    expect(() => solveChi2({ mode: "goodness", observed: [1, 2], alpha: 0 })).toThrow("input");
    expect(() => solveChi2({ mode: "independence", table: [[1, 2, 3]], alpha: 0.05 })).toThrow("input");
    expect(() => solveChi2({ mode: "independence", table: [[1, 2], [3]], alpha: 0.05 })).toThrow("input");
    expect(() => solveChi2({ mode: "independence", table: [[0, 0], [3, 4]], alpha: 0.05 })).toThrow("input");
    expect(() => solveChi2({ mode: "independence", table: [[1, NaN], [3, 4]], alpha: 0.05 })).toThrow("input");
  });
});

describe("diffusion-lab: 一维扩散", () => {
  it("erfc and its inverse are accurate", () => {
    expect(diffusionErfc(0)).toBeCloseTo(1, 7);
    expect(diffusionErfc(1)).toBeCloseTo(0.1572992, 6);
    expect(diffusionErfc(-1)).toBeCloseTo(1.8427008, 6);
    expect(diffusionErfc(2)).toBeCloseTo(0.0046777, 6);
    expect(diffusionErfc(5)).toBeLessThan(2e-12);
    expect(diffusionErfcInv(0.5)).toBeCloseTo(0.476936, 4);
    expect(diffusionErfc(diffusionErfcInv(0.01))).toBeCloseTo(0.01, 8);
    expect(diffusionErfc(diffusionErfcInv(1.5))).toBeCloseTo(1.5, 8);
    expect(() => diffusionErfcInv(0)).toThrow("input");
    expect(() => diffusionErfcInv(2)).toThrow("input");
  });

  it("slab series satisfies boundary values, symmetry and uptake asymptotics", () => {
    expect(slabUptake(0)).toBe(0);
    expect(slabUptake(1e-5)).toBeCloseTo((4 * Math.sqrt(1e-5)) / Math.sqrt(Math.PI), 9);
    expect(slabUptake(0.2)).toBeCloseTo(0.887403, 4);
    expect(slabUptake(4)).toBeCloseTo(1, 9);
    expect(slabConcentration(0, 0.4)).toBeCloseTo(1, 9);
    expect(slabConcentration(1, 0.4)).toBeCloseTo(1, 9);
    expect(slabConcentration(0.5, 0.4)).toBeCloseTo(0.97543, 4);
    expect(slabConcentration(0.25, 0.2)).toBeCloseTo(slabConcentration(0.75, 0.2), 9);
    expect(slabConcentration(0, 0)).toBe(1);
    expect(slabConcentration(0.5, 0)).toBe(0);
    expect(() => slabConcentration(1.5, 0.1)).toThrow("input");
    expect(() => slabUptake(-1)).toThrow("input");
  });

  it("semi-infinite medium: erfc profile, flux and penetration depths", () => {
    const r = solveDiffusion({
      mode: "semi",
      diffusivityM2S: 5e-10,
      surfaceConc: 100,
      timeS: 3600,
      xMm: 1,
      thicknessMm: 1,
      thresholdPct: 1,
    });
    expect(DIFFUSION_MODES).toEqual(["semi", "slab"]);
    expect(r.mode).toBe("semi");
    expect(r.ratioAtX).toBeCloseTo(0.59816, 4);
    expect(r.flux).toBeCloseTo(2.1026e-5, 8);
    expect(r.penetrated).toBeCloseTo(0.15139, 4);
    expect(r.x50Mm).toBeCloseTo(1.27975, 4);
    expect(r.xThresholdMm).toBeCloseTo(4.88729, 4);
    expect(r.timeForX).toBeCloseTo(150.718, 2);
    expect(r.fourierNumber).toBeNull();
    expect(r.uptakePct).toBeNull();
    expect(r.time95S).toBeNull();
    expect(r.amountPerArea).toBeNull();
    expect(r.curveKind).toBe("depth");
    expect(r.profiles.length).toBe(3);
    expect(r.profiles.map((p) => p.timeS)).toEqual([900, 1800, 3600]);
    expect(r.profiles.map((p) => p.rel)).toEqual([0.25, 0.5, 1]);
    expect(r.profiles[2]!.xsMm.length).toBe(41);
    expect(r.profiles[2]!.ratios[0]).toBeCloseTo(1, 7);
    expect(r.profiles[2]!.ratios[40]).toBeLessThan(0.01);
    expect(r.profiles[2]!.ratios[20]).toBeCloseTo(0.13756, 4);
    expect(r.profiles[2]!.ratios[20]).toBeGreaterThan(r.profiles[0]!.ratios[20]!);
    expect(r.curve.length).toBe(61);
    expect(r.curve[0]!.value).toBe(0);
    expect(r.curve[60]!.value).toBeCloseTo(r.xThresholdMm, 6);
    expect(r.curve[30]!.value).toBeCloseTo(r.xThresholdMm / Math.sqrt(2), 6);
  });

  it("semi-infinite short-time bench", () => {
    const r = solveDiffusion({
      mode: "semi",
      diffusivityM2S: 1e-10,
      surfaceConc: 50,
      timeS: 600,
      xMm: 0.5,
      thicknessMm: 1,
      thresholdPct: 5,
    });
    expect(r.ratioAtX).toBeCloseTo(0.14891, 4);
    expect(r.flux).toBeCloseTo(1.15165e-5, 8);
    expect(r.penetrated).toBeCloseTo(0.01382, 5);
    expect(r.x50Mm).toBeCloseTo(0.23365, 4);
    expect(r.xThresholdMm).toBeCloseTo(0.67895, 4);
    expect(r.timeForX).toBeCloseTo(325.397, 2);
    expect(r.curve[60]!.value).toBeCloseTo(0.67895, 4);
    expect(r.ratioAtX).toBeCloseTo(diffusionErfc(5e-4 / (2 * Math.sqrt(6e-8))), 9);
  });

  it("finite slab: concentration profile and 95% uptake time", () => {
    const r = solveDiffusion({
      mode: "slab",
      diffusivityM2S: 1e-12,
      surfaceConc: 50,
      timeS: 1e5,
      xMm: 0.1,
      thicknessMm: 0.5,
      thresholdPct: 1,
    });
    expect(r.mode).toBe("slab");
    expect(r.fourierNumber).toBeCloseTo(0.4, 9);
    expect(r.ratioAtX).toBeCloseTo(0.98556, 4);
    expect(r.uptakePct).toBeCloseTo(98.4359, 3);
    expect(r.time95S).toBeCloseTo(70562.96, 1);
    expect(r.amountPerArea).toBeCloseTo(0.02461, 4);
    expect(r.flux).toBeNull();
    expect(r.penetrated).toBeNull();
    expect(r.x50Mm).toBeNull();
    expect(r.xThresholdMm).toBeNull();
    expect(r.timeForX).toBeNull();
    expect(r.curveKind).toBe("uptake");
    expect(r.curve.length).toBe(61);
    expect(r.curve[0]!.value).toBe(0);
    expect(r.curve[60]!.value).toBeCloseTo(98.4359, 3);
    expect(r.profiles.length).toBe(3);
    expect(r.profiles[0]!.xsMm.length).toBe(41);
    expect(r.profiles[0]!.xsMm[0]).toBe(0);
    expect(r.profiles[0]!.xsMm[40]).toBe(0.5);
    expect(r.profiles[2]!.ratios[0]).toBeCloseTo(1, 9);
    expect(r.profiles[2]!.ratios[20]).toBeCloseTo(0.97543, 4);
    expect(r.profiles[2]!.ratios[20]).toBeGreaterThan(r.profiles[0]!.ratios[20]!);
    expect(slabUptake(0.4) * 100).toBeCloseTo(r.uptakePct, 8);
  });

  it("finite slab intermediate time bench and time monotonicity", () => {
    const r = solveDiffusion({
      mode: "slab",
      diffusivityM2S: 1e-12,
      surfaceConc: 30,
      timeS: 5e4,
      xMm: 0.25,
      thicknessMm: 0.5,
      thresholdPct: 1,
    });
    expect(r.fourierNumber).toBeCloseTo(0.2, 9);
    expect(r.ratioAtX).toBeCloseTo(0.82313, 4);
    expect(r.uptakePct).toBeCloseTo(88.7403, 3);
    expect(r.amountPerArea).toBeCloseTo(0.01331, 4);
    expect(r.profiles[2]!.ratios[20]).toBeCloseTo(0.82313, 4);
    expect(r.profiles[2]!.ratios[0]).toBeCloseTo(1, 9);
    const later = solveDiffusion({
      mode: "slab",
      diffusivityM2S: 1e-12,
      surfaceConc: 30,
      timeS: 1e5,
      xMm: 0.25,
      thicknessMm: 0.5,
      thresholdPct: 1,
    });
    expect(later.uptakePct).toBeGreaterThan(r.uptakePct);
    expect(later.curve[60]!.value).toBeCloseTo(later.uptakePct, 8);
  });

  it("rejects invalid inputs", () => {
    const ok = {
      mode: "semi" as const,
      diffusivityM2S: 5e-10,
      surfaceConc: 100,
      timeS: 3600,
      xMm: 1,
      thicknessMm: 0.5,
      thresholdPct: 1,
    };
    expect(() => solveDiffusion({ ...ok, mode: "cylinder" as never })).toThrow("input");
    expect(() => solveDiffusion({ ...ok, diffusivityM2S: 1e-18 })).toThrow("input");
    expect(() => solveDiffusion({ ...ok, surfaceConc: 0 })).toThrow("input");
    expect(() => solveDiffusion({ ...ok, timeS: 0 })).toThrow("input");
    expect(() => solveDiffusion({ ...ok, xMm: -1 })).toThrow("input");
    expect(() => solveDiffusion({ ...ok, thresholdPct: 0.1 })).toThrow("input");
    expect(() => solveDiffusion({ ...ok, mode: "slab", xMm: 0.6 })).toThrow("input");
    expect(() => solveDiffusion({ ...ok, xMm: 0.3, thicknessMm: 0.5, mode: "slab" })).not.toThrow();
    expect(() => solveDiffusion({ ...ok, diffusivityM2S: NaN })).toThrow("input");
  });
});

describe("lens-lab: 薄透镜光学系统", () => {
  const base: LensInput = {
    mode: "single",
    f1Mm: 100,
    f2Mm: 80,
    spacingMm: 0,
    objectDistMm: 150,
    objectHeightMm: 20,
    apertureMm: 30,
    cocMm: 0.03,
  };

  it("single converging lens forms a real inverted image", () => {
    const r = solveLens(base);
    expect(LENS_MODES).toEqual(["single", "double"]);
    expect(r.systemFocalMm).toBeCloseTo(100, 9);
    expect(r.bflMm).toBeCloseTo(100, 9);
    expect(r.imageDistMm).toBeCloseTo(300, 9);
    expect(r.magnification).toBeCloseTo(-2, 9);
    expect(r.imageHeightMm).toBeCloseTo(-40, 9);
    expect(r.imageKind).toBe("real");
    expect(r.inverted).toBe(true);
    expect(r.fNumber).toBeCloseTo(3.33333, 4);
    expect(r.dofMm).toBeCloseTo(0.15, 6);
    expect(r.objectNa).toBeCloseTo(0.0995037, 6);
    expect(r.objectX).toBe(-150);
    expect(r.imageX).toBe(300);
    expect(r.lensXsMm).toEqual([0]);
    expect(r.rays.length).toBe(3);
    expect(r.rays.every((ray) => ray.length === 3)).toBe(true);
    expect(r.rays[0]![0]).toEqual({ xMm: -150, yMm: 20 });
    expect(r.rays[0]![1].yMm).toBeCloseTo(20, 9);
    expect(r.rays[0]![2].yMm).toBeCloseTo(20 - 0.2 * 354, 6);
    expect(r.rays[1]![1].yMm).toBeCloseTo(0, 9);
    expect(r.xMin).toBeCloseTo(-204, 6);
    expect(r.xMax).toBeCloseTo(354, 6);
    expect(r.yMax).toBeCloseTo(59.944, 3);
  });

  it("object inside focal length forms a virtual upright magnified image", () => {
    const r = solveLens({ ...base, objectDistMm: 60 });
    expect(r.imageDistMm).toBeCloseTo(-150, 9);
    expect(r.magnification).toBeCloseTo(2.5, 9);
    expect(r.imageHeightMm).toBeCloseTo(50, 9);
    expect(r.imageKind).toBe("virtual");
    expect(r.inverted).toBe(false);
    expect(r.imageX).toBeCloseTo(-150, 9);
    expect(r.dofMm).toBeCloseTo(0.112, 6);
    expect(r.rays[0]![1].yMm).toBeCloseTo(20, 9);
    expect(r.rays[0]![2].yMm).toBeCloseTo(15.8, 6);
    expect((r.rays[0]![2].yMm - r.rays[0]![1].yMm) / (r.xMax - 0)).toBeCloseTo(-0.2, 9);
  });

  it("two-lens system combines ABCD matrices for EFL, BFL and image", () => {
    const r = solveLens({ ...base, mode: "double", spacingMm: 40, objectDistMm: 300, apertureMm: 40 });
    expect(r.lensXsMm).toEqual([0, 40]);
    expect(r.systemFocalMm).toBeCloseTo(57.142857, 5);
    expect(r.bflMm).toBeCloseTo(34.285714, 5);
    expect(r.imageDistMm).toBeCloseTo(46.31579, 4);
    expect(r.magnification).toBeCloseTo(-0.210526, 5);
    expect(r.imageHeightMm).toBeCloseTo(-4.21053, 4);
    expect(r.imageKind).toBe("real");
    expect(r.imageX).toBeCloseTo(86.31579, 4);
    expect(r.fNumber).toBeCloseTo(1.428571, 5);
    expect(r.dofMm).toBeCloseTo(2.34107, 4);
    expect(r.objectNa).toBeCloseTo(0.06652, 4);
    expect(r.rays.every((ray) => ray.length === 4)).toBe(true);
    expect(r.rays[0]![1].yMm).toBeCloseTo(20, 9);
    expect(r.rays[0]![2].yMm).toBeCloseTo(12, 9);
    expect(r.rays[1]![2].yMm).toBeCloseTo(-2.66667, 4);
    expect(r.rays[0]![3].yMm).toBeCloseTo(-40.96053, 4);
    expect(r.rays[1]![3].yMm).toBeCloseTo(-7.71053, 4);
    const atImage = (ray: { xMm: number; yMm: number }[]): number => {
      const a = ray[2]!;
      const b = ray[3]!;
      const t = (r.imageX! - a.xMm) / (b.xMm - a.xMm);
      return a.yMm + (b.yMm - a.yMm) * t;
    };
    expect(atImage(r.rays[0]!)).toBeCloseTo(r.imageHeightMm!, 3);
    expect(atImage(r.rays[1]!)).toBeCloseTo(r.imageHeightMm!, 3);
    expect(r.xMin).toBeCloseTo(-346.3579, 3);
    expect(r.xMax).toBeCloseTo(191.3158, 3);
  });

  it("afocal telescope has no system focal length and finite-object image", () => {
    const r = solveLens({
      ...base,
      mode: "double",
      f1Mm: 200,
      f2Mm: 40,
      spacingMm: 240,
      objectDistMm: 1000,
      objectHeightMm: 10,
      apertureMm: 50,
    });
    expect(r.systemFocalMm).toBeNull();
    expect(r.bflMm).toBeNull();
    expect(r.fNumber).toBeNull();
    expect(r.dofMm).toBeNull();
    expect(r.imageDistMm).toBeCloseTo(8, 9);
    expect(r.magnification).toBeCloseTo(-0.2, 9);
    expect(r.imageHeightMm).toBeCloseTo(-2, 9);
    expect(r.imageKind).toBe("real");
    expect(r.imageX).toBeCloseTo(248, 9);
    expect(r.objectNa).toBeCloseTo(0.024992, 5);
  });

  it("object at focal plane images at infinity", () => {
    const r = solveLens({ ...base, objectDistMm: 100 });
    expect(r.conjugateD).toBeCloseTo(0, 12);
    expect(r.imageKind).toBe("infinity");
    expect(r.imageDistMm).toBeNull();
    expect(r.magnification).toBeNull();
    expect(r.imageHeightMm).toBeNull();
    expect(r.imageX).toBeNull();
    expect(r.inverted).toBe(false);
    expect(r.rays.length).toBe(3);
  });

  it("diverging lens gives virtual diminished upright image", () => {
    const r = solveLens({ ...base, f1Mm: -50, objectDistMm: 100 });
    expect(r.systemFocalMm).toBeCloseTo(-50, 9);
    expect(r.imageDistMm).toBeCloseTo(-33.3333, 3);
    expect(r.magnification).toBeCloseTo(1 / 3, 9);
    expect(r.imageHeightMm).toBeCloseTo(6.66667, 4);
    expect(r.imageKind).toBe("virtual");
    expect(r.inverted).toBe(false);
    expect(r.fNumber).toBeCloseTo(1.66667, 4);
  });

  it("rejects invalid parameters", () => {
    expect(() => solveLens({ ...base, mode: "triple" as never })).toThrow("input");
    expect(() => solveLens({ ...base, f1Mm: 0 })).toThrow("input");
    expect(() => solveLens({ ...base, f1Mm: 5000 })).toThrow("input");
    expect(() => solveLens({ ...base, mode: "double", f2Mm: 0.5 })).toThrow("input");
    expect(() => solveLens({ ...base, spacingMm: -1 })).toThrow("input");
    expect(() => solveLens({ ...base, objectDistMm: 0 })).toThrow("input");
    expect(() => solveLens({ ...base, objectHeightMm: 0 })).toThrow("input");
    expect(() => solveLens({ ...base, apertureMm: 0 })).toThrow("input");
    expect(() => solveLens({ ...base, cocMm: 0 })).toThrow("input");
    expect(() => solveLens({ ...base, f1Mm: NaN })).toThrow("input");
  });
});

describe("ols-lab: 多元线性回归", () => {
  const service: OlsInput = {
    x1: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    x2: [5, 4, 6, 3, 7, 5, 8, 4, 9, 6],
    y: [7.9, 11.7, 12.5, 16.1, 17.1, 19.0, 21.7, 26.4, 27.5, 33.3],
    alpha: 0.05,
  };
  const budget: OlsInput = {
    x1: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    x2: [1, 5, 2, 6, 3, 7, 4, 8, 5, 9],
    y: [11.7, 20.0, 17.8, 26.5, 24.3, 32.5, 30.1, 39.8, 35.3, 45.6],
    alpha: 0.05,
  };
  const noisy: OlsInput = {
    x1: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    x2: [2, 5, 3, 6, 4, 8, 5, 9, 7, 10, 8, 11],
    y: [31, 28, 46, 52, 44, 61, 70, 58, 82, 77, 95, 88],
    alpha: 0.05,
  };
  const collinear: OlsInput = {
    x1: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    x2: [2.1, 3.9, 6.2, 7.8, 10.1, 12.2, 13.8, 16.1, 18.0, 20.2],
    y: [15.2, 20.1, 25.8, 30.4, 35.9, 40.2, 46.5, 50.1, 56.0, 60.4],
    alpha: 0.05,
  };

  it("service dataset: coefficients, standard errors, t and p values", () => {
    const r = solveOls(service);
    expect(r.n).toBe(10);
    expect(r.dfResidual).toBe(7);
    expect(r.coefficients.map((c) => c.name)).toEqual(["intercept", "x1", "x2"]);
    expect(r.coefficients[0]!.estimate).toBeCloseTo(6.913712, 5);
    expect(r.coefficients[1]!.estimate).toBeCloseTo(2.717133, 5);
    expect(r.coefficients[2]!.estimate).toBeCloseTo(-0.445253, 5);
    expect(r.coefficients[0]!.se).toBeCloseTo(1.272565, 5);
    expect(r.coefficients[1]!.se).toBeCloseTo(0.147554, 5);
    expect(r.coefficients[2]!.se).toBeCloseTo(0.236552, 5);
    expect(r.coefficients[0]!.t).toBeCloseTo(5.43289, 4);
    expect(r.coefficients[1]!.t).toBeCloseTo(18.41446, 3);
    expect(r.coefficients[2]!.t).toBeCloseTo(-1.88226, 4);
    expect(r.coefficients[0]!.p).toBeCloseTo(0.0009736, 6);
    expect(r.coefficients[1]!.p).toBeCloseTo(0.00000034518, 10);
    expect(r.coefficients[2]!.p).toBeCloseTo(0.101827, 5);
    expect(r.coefficients.map((c) => c.significant)).toEqual([true, true, false]);
    expect(r.r2).toBeCloseTo(0.982496, 5);
    expect(r.adjR2).toBeCloseTo(0.977495, 5);
    expect(r.sse).toBeCloseTo(9.95149, 4);
    expect(r.ssr).toBeCloseTo(558.58451, 4);
    expect(r.sst).toBeCloseTo(568.536, 3);
    expect(r.residualStdError).toBeCloseTo(1.19233, 4);
    expect(r.rmse).toBeCloseTo(0.99757, 4);
    expect(r.fStatistic).toBeCloseTo(196.4576, 2);
    expect(r.fPValue).toBeCloseTo(7.095e-7, 9);
    expect(r.vifX1).toBeCloseTo(1.26348, 4);
    expect(r.vifX2).toBeCloseTo(1.26348, 4);
  });

  it("budget dataset: strong two-predictor fit with both slopes significant", () => {
    const r = solveOls(budget);
    expect(r.n).toBe(10);
    expect(r.dfResidual).toBe(7);
    expect(r.coefficients[0]!.estimate).toBeCloseTo(5.24, 9);
    expect(r.coefficients[1]!.estimate).toBeCloseTo(2.251429, 5);
    expect(r.coefficients[2]!.estimate).toBeCloseTo(1.697143, 5);
    expect(r.coefficients[0]!.se).toBeCloseTo(0.45403, 5);
    expect(r.coefficients[1]!.se).toBeCloseTo(0.088129, 5);
    expect(r.coefficients[2]!.se).toBeCloseTo(0.103341, 5);
    expect(r.coefficients[0]!.t).toBeCloseTo(11.5411, 3);
    expect(r.coefficients[1]!.t).toBeCloseTo(25.54689, 3);
    expect(r.coefficients[2]!.t).toBeCloseTo(16.42279, 3);
    expect(r.coefficients[0]!.p).toBeCloseTo(8.2567e-6, 9);
    expect(r.coefficients[1]!.p).toBeCloseTo(3.5974e-8, 11);
    expect(r.coefficients[2]!.p).toBeCloseTo(7.5686e-7, 10);
    expect(r.coefficients.map((c) => c.significant)).toEqual([true, true, true]);
    expect(r.r2).toBeCloseTo(0.997724, 5);
    expect(r.adjR2).toBeCloseTo(0.997073, 5);
    expect(r.sse).toBeCloseTo(2.22, 3);
    expect(r.sst).toBeCloseTo(975.324, 3);
    expect(r.residualStdError).toBeCloseTo(0.56315, 4);
    expect(r.rmse).toBeCloseTo(0.47117, 4);
    expect(r.fStatistic).toBeCloseTo(1534.173, 2);
    expect(r.fPValue).toBeCloseTo(5.6262e-10, 13);
    expect(r.vifX1).toBeCloseTo(2.02041, 4);
  });

  it("noisy dataset: weaker fit with one insignificant slope", () => {
    const r = solveOls(noisy);
    expect(r.n).toBe(12);
    expect(r.dfResidual).toBe(9);
    expect(r.coefficients[0]!.estimate).toBeCloseTo(28.393178, 4);
    expect(r.coefficients[1]!.estimate).toBeCloseTo(7.285581, 4);
    expect(r.coefficients[2]!.estimate).toBeCloseTo(-2.269147, 4);
    expect(r.r2).toBeCloseTo(0.925458, 5);
    expect(r.adjR2).toBeCloseTo(0.908893, 5);
    expect(r.sse).toBeCloseTo(391.79287, 3);
    expect(r.sst).toBeCloseTo(5256, 6);
    expect(r.residualStdError).toBeCloseTo(6.59792, 3);
    expect(r.rmse).toBeCloseTo(5.71397, 3);
    expect(r.fStatistic).toBeCloseTo(55.86863, 2);
    expect(r.fPValue).toBeCloseTo(8.4296e-6, 9);
    expect(r.vifX1).toBeCloseTo(3.85767, 3);
    expect(r.coefficients.map((c) => c.significant)).toEqual([true, true, false]);
    expect(r.coefficients[1]!.p).toBeCloseTo(0.00008625, 7);
    expect(r.coefficients[2]!.p).toBeCloseTo(0.13685, 4);
  });

  it("collinear dataset: huge VIF and unstable slopes", () => {
    const r = solveOls(collinear);
    expect(r.vifX1).toBeCloseTo(1514.43, 1);
    expect(r.r2).toBeCloseTo(0.999255, 5);
    expect(r.adjR2).toBeCloseTo(0.999043, 5);
    expect(r.sse).toBeCloseTo(1.56426, 4);
    expect(r.fStatistic).toBeCloseTo(4696.29, 1);
    expect(r.fPValue).toBeCloseTo(1.1271e-11, 13);
    expect(r.coefficients[1]!.estimate).toBeCloseTo(7.238675, 4);
    expect(r.coefficients[2]!.estimate).toBeCloseTo(-1.093543, 4);
    expect(r.coefficients[1]!.se).toBeGreaterThan(2);
    expect(r.coefficients[2]!.se).toBeGreaterThan(1);
    expect(r.coefficients.map((c) => c.significant)).toEqual([true, true, false]);
    expect(r.coefficients[0]!.p).toBeCloseTo(7.595e-9, 12);
    expect(r.coefficients[1]!.p).toBeCloseTo(0.009048, 5);
    expect(r.coefficients[2]!.p).toBeCloseTo(0.314228, 4);
  });

  it("normal-equation identities hold exactly", () => {
    for (const data of [service, budget, noisy, collinear]) {
      const r = solveOls(data);
      const n = data.y.length;
      expect(r.fitted.length).toBe(n);
      expect(r.residuals.length).toBe(n);
      expect(r.fitted.reduce((a, b) => a + b, 0) / n).toBeCloseTo(data.y.reduce((a, b) => a + b, 0) / n, 7);
      let s0 = 0;
      let s1 = 0;
      let s2 = 0;
      for (let i = 0; i < n; i += 1) {
        const e = r.residuals[i]!;
        s0 += e;
        s1 += e * data.x1[i]!;
        s2 += e * data.x2[i]!;
        expect(r.fitted[i]! + e).toBeCloseTo(data.y[i]!, 9);
      }
      expect(s0).toBeCloseTo(0, 6);
      expect(s1).toBeCloseTo(0, 6);
      expect(s2).toBeCloseTo(0, 6);
      expect(r.ssr + r.sse).toBeCloseTo(r.sst, 8);
      expect(r.r2).toBeCloseTo(r.ssr / r.sst, 10);
      expect(r.adjR2).toBeLessThanOrEqual(r.r2);
      for (const c of r.coefficients) {
        expect(c.se).toBeGreaterThan(0);
        expect(c.t).toBeCloseTo(c.estimate / c.se, 8);
        expect(c.p).toBeGreaterThanOrEqual(0);
        expect(c.p).toBeLessThanOrEqual(1);
      }
    }
  });

  it("alpha controls significance flags", () => {
    const strict = solveOls({ ...noisy, alpha: 0.001 });
    expect(strict.coefficients.map((c) => c.significant)).toEqual([true, true, false]);
    const mid = solveOls({ ...service, alpha: 0.05 });
    expect(mid.coefficients.map((c) => c.significant)).toEqual([true, true, false]);
    const loose = solveOls({ ...service, alpha: 0.25 });
    expect(loose.coefficients.map((c) => c.significant)).toEqual([true, true, true]);
    const near = solveOls({ ...noisy, alpha: 0.2 });
    expect(near.coefficients.map((c) => c.significant)).toEqual([true, true, true]);
  });

  it("rejects invalid and singular inputs", () => {
    const ok: OlsInput = {
      x1: [1, 2, 3, 4, 5, 6],
      x2: [2, 1, 4, 3, 6, 5],
      y: [3, 5, 7, 9, 11, 13],
      alpha: 0.05,
    };
    expect(() => solveOls({ ...ok, x1: [1, 2, 3], y: [1, 2, 3] })).toThrow("input");
    expect(() => solveOls({ ...ok, x2: [1, 2, 3] })).toThrow("input");
    expect(() => solveOls({ ...ok, y: [1, 2, NaN, 4, 5, 6] })).toThrow("input");
    expect(() => solveOls({ ...ok, x1: [1, 1, 1, 1, 1, 1] })).toThrow("input");
    expect(() => solveOls({ ...ok, x2: ok.x1.map((v) => 2 * v) })).toThrow("input");
    expect(() => solveOls({ ...ok, x2: [2, 1, 2, 1, 2, 1], x1: [1, 2, 1, 2, 1, 2] })).toThrow("input");
    expect(() => solveOls({ ...ok, alpha: 0.5 })).toThrow("input");
    expect(() => solveOls({ ...ok, x1: [1, 2, 3, 4, 5, 2e6] })).toThrow("input");
  });
});
