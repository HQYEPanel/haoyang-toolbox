import { describe, expect, it } from "vitest";
import {
  FIR_FILTER_TYPES,
  FIR_WINDOWS,
  GVF_DIRECTIONS,
  GVF_SHAPES,
  OLIGOPOLY_MODES,
  RELIABILITY_MODELS,
  THERMO_CYCLES,
  solveCycle,
  solveFir,
  solveGvf,
  solveOligopoly,
  solvePump,
  solveReliability,
  type CycleInput,
  type FirInput,
  type GvfInput,
  type OligopolyInput,
  type PumpInput,
  type ReliabilityInput,
} from "./index";

describe("reliability-lab: 系统可靠度与冗余", () => {
  it("series model on exponential components scales R^n and MTTF/n", () => {
    const r = solveReliability({ model: "series", components: 5, weibullShape: 1, weibullScaleH: 1000, missionTimeH: 200 });
    expect(r.componentR).toBeCloseTo(0.81873, 5);
    expect(r.systemR).toBeCloseTo(0.36788, 5);
    expect(r.systemFailPct).toBeCloseTo(63.212, 2);
    expect(r.mttfComponentH).toBeCloseTo(1000, 2);
    expect(r.mttfSystemH).toBeCloseTo(200, 2);
    expect(r.curve).toHaveLength(101);
    expect(r.curveEndH).toBeCloseTo(520, 9);
    expect(r.curve[50]!.timeH).toBeCloseTo(260, 9);
    expect(r.curve[50]!.componentR).toBeCloseTo(0.771052, 5);
    expect(r.curve[50]!.systemR).toBeCloseTo(0.272532, 5);
  });

  it("parallel redundancy raises reliability and MTTF", () => {
    const r = solveReliability({ model: "parallel", components: 2, weibullShape: 1, weibullScaleH: 1000, missionTimeH: 500 });
    expect(r.componentR).toBeCloseTo(0.60653, 5);
    expect(r.systemR).toBeCloseTo(0.84518, 5);
    expect(r.systemFailPct).toBeCloseTo(15.482, 2);
    expect(r.mttfComponentH).toBeCloseTo(1000, 2);
    expect(r.mttfSystemH).toBeCloseTo(1500, 1);
    expect(r.curve[50]!.timeH).toBeCloseTo(650, 9);
    expect(r.curve[50]!.systemR).toBeCloseTo(0.77156, 5);
  });

  it("2-out-of-3 voting and Weibull wear-out give expected values", () => {
    const koo = solveReliability({ model: "koutofn", components: 3, k: 2, weibullShape: 2, weibullScaleH: 2000, missionTimeH: 1000 });
    expect(koo.k).toBe(2);
    expect(koo.componentR).toBeCloseTo(0.7788, 4);
    expect(koo.systemR).toBeCloseTo(0.87486, 4);
    expect(koo.mttfSystemH).toBeCloseTo(1713.289, 1);
    expect(koo.mttfComponentH).toBeCloseTo(1772.454, 1);
    expect(koo.curve[50]!.componentR).toBeCloseTo(0.655406, 4);
    expect(koo.curve[50]!.systemR).toBeCloseTo(0.725603, 4);

    const wear = solveReliability({ model: "series", components: 3, weibullShape: 3, weibullScaleH: 5000, missionTimeH: 2500 });
    expect(wear.componentR).toBeCloseTo(0.8825, 4);
    expect(wear.systemR).toBeCloseTo(0.68729, 4);
    expect(wear.mttfSystemH).toBeCloseTo(3095.787, 1);
    expect(wear.mttfComponentH).toBeCloseTo(4464.898, 1);
    expect(RELIABILITY_MODELS).toEqual(["series", "parallel", "koutofn"]);
  });

  it("rejects invalid models, counts, k and life parameters", () => {
    const base: ReliabilityInput = { model: "series", components: 4, weibullShape: 1.5, weibullScaleH: 1000, missionTimeH: 500 };
    expect(() => solveReliability({ ...base, model: "bridge" as "series" })).toThrow("input");
    expect(() => solveReliability({ ...base, components: 1 })).toThrow("input");
    expect(() => solveReliability({ ...base, components: 9 })).toThrow("input");
    expect(() => solveReliability({ ...base, components: 3.5 })).toThrow("input");
    expect(() => solveReliability({ ...base, model: "koutofn", k: 0 })).toThrow("input");
    expect(() => solveReliability({ ...base, model: "koutofn", k: 5 })).toThrow("input");
    expect(() => solveReliability({ ...base, model: "koutofn", k: 2.5 })).toThrow("input");
    expect(() => solveReliability({ ...base, weibullShape: 0.5 })).toThrow("input");
    expect(() => solveReliability({ ...base, weibullShape: 7 })).toThrow("input");
    expect(() => solveReliability({ ...base, weibullScaleH: 5 })).toThrow("input");
    expect(() => solveReliability({ ...base, weibullScaleH: 300000 })).toThrow("input");
    expect(() => solveReliability({ ...base, missionTimeH: 0 })).toThrow("input");
    expect(() => solveReliability({ ...base, missionTimeH: 300000 })).toThrow("input");
  });
});

describe("fir-lab: 窗函数法 FIR 滤波器", () => {
  it("33-tap Hamming low-pass has expected transition width and response", () => {
    const r = solveFir({ window: "hamming", filterType: "lowpass", taps: 33, cutoff: 0.2 });
    expect(r.taps).toBe(33);
    expect(r.cutoff2).toBeNull();
    expect(r.transitionWidth).toBeCloseTo(0.1, 6);
    expect(r.stopbandAttenDb).toBe(53);
    expect(r.groupDelaySamples).toBe(16);
    expect(r.impulse).toHaveLength(33);
    expect(r.impulse[16]).toBeCloseTo(0.4, 12);
    expect(r.impulse[0]).toBeCloseTo(0.00151, 4);
    for (let i = 0; i < 33; i += 1) {
      expect(r.impulse[i]).toBeCloseTo(r.impulse[32 - i]!, 10);
    }
    expect(r.response).toHaveLength(401);
    expect(r.response[0]!.freq).toBe(0);
    expect(r.response[0]!.magDb).toBeCloseTo(0.0075, 3);
    expect(r.response[0]!.phaseDeg).toBeCloseTo(0, 9);
    expect(r.response[160]!.freq).toBeCloseTo(0.2, 9);
    expect(r.response[160]!.magDb).toBeCloseTo(-6.01, 1);
    expect(r.passbandGainDb).toBeCloseTo(0.0075, 3);
    expect(r.cutoff3DbLow).toBeNull();
    expect(r.cutoff3DbHigh!).toBeCloseTo(0.1876, 3);
    expect(r.measuredAttenDb!).toBeCloseTo(44.94, 1);
    expect(r.passbandRippleDb).toBeCloseTo(0.0445, 3);
  });

  it("Blackman low-pass trades wider transition for deeper stopband", () => {
    const r = solveFir({ window: "blackman", filterType: "lowpass", taps: 51, cutoff: 0.15 });
    expect(r.transitionWidth).toBeCloseTo(0.10784, 5);
    expect(r.stopbandAttenDb).toBe(74);
    expect(r.groupDelaySamples).toBe(25);
    expect(r.cutoff3DbHigh!).toBeCloseTo(0.1397, 3);
    expect(r.measuredAttenDb!).toBeCloseTo(73.41, 1);
    expect(r.passbandRippleDb).toBeLessThan(0.01);
    expect(r.impulse[0]).toBeCloseTo(0, 9);
    expect(r.response[160]!.freq).toBeCloseTo(0.2, 9);
    expect(r.response[160]!.magDb).toBeCloseTo(-60.09, 1);
  });

  it("Hann high-pass and Hamming band-pass satisfy −3 dB edges", () => {
    const hp = solveFir({ window: "hann", filterType: "highpass", taps: 41, cutoff: 0.25 });
    expect(hp.transitionWidth).toBeCloseTo(0.07561, 5);
    expect(hp.stopbandAttenDb).toBe(44);
    expect(hp.groupDelaySamples).toBe(20);
    expect(hp.cutoff3DbLow!).toBeCloseTo(0.2608, 3);
    expect(hp.cutoff3DbHigh).toBeNull();
    expect(hp.response[0]!.magDb).toBeLessThan(-75);
    expect(hp.measuredAttenDb!).toBeCloseTo(42.85, 1);
    expect(hp.impulse[20]).toBeCloseTo(0.5, 6);

    const bp = solveFir({ window: "hamming", filterType: "bandpass", taps: 65, cutoff: 0.15, cutoff2: 0.35 });
    expect(bp.cutoff2).toBe(0.35);
    expect(bp.transitionWidth).toBeCloseTo(0.05077, 5);
    expect(bp.groupDelaySamples).toBe(32);
    expect(bp.cutoff3DbLow!).toBeCloseTo(0.1562, 3);
    expect(bp.cutoff3DbHigh!).toBeCloseTo(0.3438, 3);
    expect(bp.measuredAttenDb!).toBeCloseTo(50.67, 1);
    expect(bp.response[160]!.freq).toBeCloseTo(0.2, 9);
    expect(bp.response[160]!.magDb).toBeCloseTo(-0.01, 1);
    expect(bp.passbandGainDb).toBeCloseTo(0.0075, 3);
    for (let i = 0; i < 65; i += 1) {
      expect(bp.impulse[i]).toBeCloseTo(bp.impulse[64 - i]!, 10);
    }
  });

  it("rejects invalid taps, cutoffs and windows", () => {
    const base: FirInput = { window: "hamming", filterType: "lowpass", taps: 33, cutoff: 0.2 };
    expect(() => solveFir({ ...base, window: "kaiser" as "hann" })).toThrow("input");
    expect(() => solveFir({ ...base, filterType: "notch" as "lowpass" })).toThrow("input");
    expect(() => solveFir({ ...base, taps: 32 })).toThrow("input");
    expect(() => solveFir({ ...base, taps: 7 })).toThrow("input");
    expect(() => solveFir({ ...base, taps: 131 })).toThrow("input");
    expect(() => solveFir({ ...base, cutoff: 0.01 })).toThrow("input");
    expect(() => solveFir({ ...base, cutoff: 0.49 })).toThrow("input");
    expect(() => solveFir({ ...base, filterType: "bandpass" })).toThrow("input");
    expect(() => solveFir({ ...base, filterType: "bandpass", cutoff: 0.3, cutoff2: 0.31 })).toThrow("input");
    expect(() => solveFir({ ...base, filterType: "bandpass", cutoff: 0.3, cutoff2: 0.49 })).toThrow("input");
    expect(FIR_WINDOWS).toEqual(["rect", "hann", "hamming", "blackman"]);
    expect(FIR_FILTER_TYPES).toEqual(["lowpass", "highpass", "bandpass"]);
  });
});

describe("oligopoly-lab: 寡头市场结构", () => {
  const base: OligopolyInput = { mode: "cournot", firms: 3, demandIntercept: 100, demandSlope: 1, marginalCost: 20 };

  it("Cournot triopoly equilibrium, welfare and deadweight loss", () => {
    const r = solveOligopoly(base);
    expect(r.price).toBeCloseTo(40, 9);
    expect(r.totalQuantity).toBeCloseTo(60, 9);
    expect(r.outputs).toEqual([20, 20, 20]);
    expect(r.profits).toEqual([400, 400, 400]);
    expect(r.totalProfit).toBeCloseTo(1200, 9);
    expect(r.consumerSurplus).toBeCloseTo(1800, 9);
    expect(r.welfare).toBeCloseTo(3000, 9);
    expect(r.competitiveQuantity).toBeCloseTo(80, 9);
    expect(r.competitiveSurplus).toBeCloseTo(3200, 9);
    expect(r.deadweightLoss).toBeCloseTo(200, 9);
    expect(r.hhi).toBeCloseTo(3333.333, 2);
    expect(r.lernerIndex).toBeCloseTo(0.5, 9);
    expect(r.averageOutput).toBeCloseTo(20, 9);
    expect(r.outputSharePct).toBeCloseTo(75, 9);
    expect(r.demandCurve).toHaveLength(51);
    expect(r.demandCurve[50]!.quantity).toBeCloseTo(80, 9);
    expect(r.demandCurve[50]!.price).toBeCloseTo(20, 9);
  });

  it("duopoly and many-firm Cournot approach competition", () => {
    const duo = solveOligopoly({ ...base, firms: 2 });
    expect(duo.price).toBeCloseTo(140 / 3, 6);
    expect(duo.totalQuantity).toBeCloseTo(160 / 3, 6);
    expect(duo.outputs[0]!).toBeCloseTo(80 / 3, 6);
    expect(duo.totalProfit).toBeCloseTo(12800 / 9, 6);
    expect(duo.consumerSurplus).toBeCloseTo(12800 / 9, 6);
    expect(duo.deadweightLoss).toBeCloseTo(3200 / 9, 6);
    expect(duo.hhi).toBeCloseTo(5000, 9);

    const many = solveOligopoly({ ...base, firms: 8 });
    expect(many.price).toBeCloseTo(260 / 9, 6);
    expect(many.totalQuantity).toBeCloseTo(640 / 9, 6);
    expect(many.totalProfit).toBeCloseTo(51200 / 81, 2);
    expect(many.hhi).toBeCloseTo(1250, 9);
    expect(many.deadweightLoss).toBeCloseTo(3200 / 81, 2);
    expect(many.consumerSurplus).toBeCloseTo(204800 / 81, 2);
    expect(many.outputSharePct).toBeCloseTo(800 / 9, 2);
  });

  it("Stackelberg and cartel outcomes", () => {
    const st = solveOligopoly({ ...base, mode: "stackelberg", firms: 3 });
    expect(st.price).toBeCloseTo(100 / 3, 6);
    expect(st.totalQuantity).toBeCloseTo(200 / 3, 6);
    expect(st.outputs[0]!).toBeCloseTo(40, 9);
    expect(st.outputs[1]!).toBeCloseTo(40 / 3, 6);
    expect(st.outputs[2]!).toBeCloseTo(40 / 3, 6);
    expect(st.profits[0]!).toBeCloseTo(1600 / 3, 6);
    expect(st.profits[1]!).toBeCloseTo(1600 / 9, 6);
    expect(st.totalProfit).toBeCloseTo(8000 / 9, 6);
    expect(st.consumerSurplus).toBeCloseTo(20000 / 9, 6);
    expect(st.deadweightLoss).toBeCloseTo(800 / 9, 6);
    expect(st.hhi).toBeCloseTo(4400, 6);
    expect(st.lernerIndex).toBeCloseTo(0.4, 6);

    const cartel = solveOligopoly({ ...base, mode: "cartel", firms: 2 });
    expect(cartel.price).toBeCloseTo(60, 9);
    expect(cartel.totalQuantity).toBeCloseTo(40, 9);
    expect(cartel.outputs).toEqual([20, 20]);
    expect(cartel.profits).toEqual([800, 800]);
    expect(cartel.totalProfit).toBeCloseTo(1600, 9);
    expect(cartel.consumerSurplus).toBeCloseTo(800, 9);
    expect(cartel.deadweightLoss).toBeCloseTo(800, 9);
    expect(cartel.lernerIndex).toBeCloseTo(2 / 3, 6);
    expect(OLIGOPOLY_MODES).toEqual(["cournot", "stackelberg", "cartel"]);
  });

  it("rejects invalid market parameters", () => {
    expect(() => solveOligopoly({ ...base, mode: "bertrand" as "cournot" })).toThrow("input");
    expect(() => solveOligopoly({ ...base, firms: 1 })).toThrow("input");
    expect(() => solveOligopoly({ ...base, firms: 13 })).toThrow("input");
    expect(() => solveOligopoly({ ...base, firms: 2.5 })).toThrow("input");
    expect(() => solveOligopoly({ ...base, demandIntercept: 5 })).toThrow("input");
    expect(() => solveOligopoly({ ...base, demandSlope: 0 })).toThrow("input");
    expect(() => solveOligopoly({ ...base, marginalCost: -1 })).toThrow("input");
    expect(() => solveOligopoly({ ...base, marginalCost: 100 })).toThrow("input");
  });
});

describe("pump-lab: 泵与管路工况点", () => {
  const base: PumpInput = {
    shutoffHeadM: 50,
    ratedFlowM3h: 100,
    ratedHeadM: 40,
    staticHeadM: 20,
    designFlowM3h: 100,
    designLossM: 10,
    maxEfficiency: 0.75,
    speedRatio: 1,
    densityKgM3: 1000,
  };

  it("standard pump-system intersection and power", () => {
    const r = solvePump(base);
    expect(r.status).toBe("ok");
    expect(r.pumpCoeff).toBeCloseTo(0.001, 12);
    expect(r.resistance).toBeCloseTo(0.001, 12);
    expect(r.effectiveShutoffHeadM).toBe(50);
    expect(r.operatingFlowM3h!).toBeCloseTo(122.474, 2);
    expect(r.operatingHeadM!).toBeCloseTo(35, 9);
    expect(r.pipeLossM!).toBeCloseTo(15, 9);
    expect(r.efficiencyPct!).toBeCloseTo(71.21, 2);
    expect(r.hydraulicPowerKw!).toBeCloseTo(11.677, 2);
    expect(r.shaftPowerKw!).toBeCloseTo(16.398, 2);
    expect(r.flowRatio!).toBeCloseTo(1.2247, 4);
    expect(r.pumpCurve).toHaveLength(81);
    expect(r.systemCurve).toHaveLength(81);
    expect(r.efficiencyCurve).toHaveLength(61);
    expect(r.chartMaxFlowM3h).toBeCloseTo(150, 6);
    const q = r.operatingFlowM3h!;
    expect(r.pumpCurve[0]!.headM).toBeCloseTo(50, 12);
    expect(r.systemCurve[0]!.headM).toBeCloseTo(20, 12);
    void q;
  });

  it("high static head, VFD speed reduction and large pipe cases", () => {
    const hs = solvePump({ ...base, shutoffHeadM: 60, ratedHeadM: 48, staticHeadM: 35, designLossM: 12, maxEfficiency: 0.78 });
    expect(hs.operatingFlowM3h!).toBeCloseTo(102.062, 2);
    expect(hs.operatingHeadM!).toBeCloseTo(47.5, 6);
    expect(hs.pipeLossM!).toBeCloseTo(12.5, 6);
    expect(hs.efficiencyPct!).toBeCloseTo(77.97, 2);
    expect(hs.hydraulicPowerKw!).toBeCloseTo(13.206, 2);
    expect(hs.shaftPowerKw!).toBeCloseTo(16.938, 2);

    const vfd = solvePump({ ...base, speedRatio: 0.85 });
    expect(vfd.effectiveShutoffHeadM).toBeCloseTo(36.125, 9);
    expect(vfd.operatingFlowM3h!).toBeCloseTo(89.791, 2);
    expect(vfd.operatingHeadM!).toBeCloseTo(28.063, 2);
    expect(vfd.efficiencyPct!).toBeCloseTo(74.22, 2);
    expect(vfd.hydraulicPowerKw!).toBeCloseTo(6.864, 2);
    expect(vfd.shaftPowerKw!).toBeCloseTo(9.248, 2);

    const lp = solvePump({ ...base, ratedHeadM: 42, staticHeadM: 15, designLossM: 20, maxEfficiency: 0.76 });
    expect(lp.operatingFlowM3h!).toBeCloseTo(111.803, 2);
    expect(lp.operatingHeadM!).toBeCloseTo(40, 6);
    expect(lp.pipeLossM!).toBeCloseTo(25, 6);
    expect(lp.efficiencyPct!).toBeCloseTo(74.94, 2);
    expect(lp.shaftPowerKw!).toBeCloseTo(16.256, 2);
  });

  it("detects no-flow and overload conditions", () => {
    const noflow = solvePump({ ...base, staticHeadM: 55 });
    expect(noflow.status).toBe("noflow");
    expect(noflow.operating).toBeNull();
    expect(noflow.operatingFlowM3h).toBeNull();
    expect(noflow.shaftPowerKw).toBeNull();
    expect(noflow.pumpCurve).toHaveLength(81);

    const overload = solvePump({ ...base, staticHeadM: 5, designLossM: 1 });
    expect(overload.status).toBe("overload");
    expect(overload.operatingFlowM3h!).toBeCloseTo(202.26, 2);
    expect(overload.flowRatio!).toBeCloseTo(2.0226, 4);
    expect(overload.efficiencyPct).toBeNull();
    expect(overload.shaftPowerKw).toBeNull();
  });

  it("rejects invalid pump and system parameters", () => {
    expect(() => solvePump({ ...base, shutoffHeadM: 0.5 })).toThrow("input");
    expect(() => solvePump({ ...base, ratedFlowM3h: 0 })).toThrow("input");
    expect(() => solvePump({ ...base, ratedHeadM: 50 })).toThrow("input");
    expect(() => solvePump({ ...base, ratedHeadM: 60 })).toThrow("input");
    expect(() => solvePump({ ...base, staticHeadM: -1 })).toThrow("input");
    expect(() => solvePump({ ...base, designFlowM3h: 0 })).toThrow("input");
    expect(() => solvePump({ ...base, designLossM: -1 })).toThrow("input");
    expect(() => solvePump({ ...base, maxEfficiency: 0.05 })).toThrow("input");
    expect(() => solvePump({ ...base, maxEfficiency: 0.99 })).toThrow("input");
    expect(() => solvePump({ ...base, speedRatio: 0.2 })).toThrow("input");
    expect(() => solvePump({ ...base, densityKgM3: 100 })).toThrow("input");
  });
});

describe("cycle-lab: 空气标准热力循环", () => {
  const base = { t1K: 300, p1K: 100, gamma: 1.4, cp: 1.005 };
  const mk = (over: Partial<CycleInput>): CycleInput => ({
    cycle: "brayton",
    compressionRatio: 9,
    pressureRatio: 10,
    cutoffRatio: 2,
    maxTempK: 1400,
    ...base,
    ...over,
  });

  it("Brayton cycle with rp=10 and T3=1400 K", () => {
    const r = solveCycle(mk({ cycle: "brayton", pressureRatio: 10, maxTempK: 1400 }));
    expect(r.pressureRatio).toBe(10);
    expect(r.compressionRatio).toBeNull();
    expect(r.states.map((s) => s.tK)).toEqual(expect.arrayContaining([300]));
    expect(r.states[1]!.tK).toBeCloseTo(579.21, 1);
    expect(r.states[2]!.tK).toBe(1400);
    expect(r.states[3]!.tK).toBeCloseTo(725.13, 1);
    expect(r.states[0]!.pKpa).toBe(100);
    expect(r.states[1]!.pKpa).toBe(1000);
    expect(r.states[2]!.pKpa).toBe(1000);
    expect(r.states[3]!.pKpa).toBe(100);
    expect(r.states[0]!.vM3Kg).toBeCloseTo(0.86143, 4);
    expect(r.states[3]!.sKjKgK).toBeCloseTo(0.887, 3);
    expect(r.qInKjKg).toBeCloseTo(824.895, 2);
    expect(r.qOutKjKg).toBeCloseTo(427.252, 2);
    expect(r.wNetKjKg).toBeCloseTo(397.643, 2);
    expect(r.wCompKjKg).toBeCloseTo(280.605, 2);
    expect(r.wExpandKjKg).toBeCloseTo(678.248, 2);
    expect(r.backWorkRatio).toBeCloseTo(0.4137, 3);
    expect(r.thermalEfficiency).toBeCloseTo(0.48205, 4);
    expect(r.efficiencyPct).toBeCloseTo(48.205, 2);
    expect(r.pvPath).toHaveLength(98);
    expect(r.tsPath).toHaveLength(51);
    expect(r.vRange[0]).toBeGreaterThanOrEqual(0);
    expect(r.pRange[0]).toBeGreaterThanOrEqual(0);
    expect(r.wNetKjKg).toBeCloseTo(r.qInKjKg - r.qOutKjKg, 9);
    expect(r.backWorkRatio).toBeCloseTo(r.wCompKjKg / r.wExpandKjKg, 9);
  });

  it("Otto cycle with r=9 and T3=1800 K", () => {
    const r = solveCycle(mk({ cycle: "otto", compressionRatio: 9, maxTempK: 1800 }));
    expect(r.compressionRatio).toBe(9);
    expect(r.pressureRatio).toBeNull();
    expect(r.states.map((s) => s.tK)).toEqual([300, 722.47, 1800, 747.44].map((v, i) => (i === 0 ? 300 : expect.closeTo(v, 1))));
    expect(r.states[1]!.pKpa).toBeCloseTo(2167.4, 1);
    expect(r.states[2]!.pKpa).toBeCloseTo(5400, 1);
    expect(r.states[3]!.pKpa).toBeCloseTo(249.15, 1);
    expect(r.states[1]!.vM3Kg).toBeCloseTo(0.09571, 5);
    expect(r.qInKjKg).toBeCloseTo(773.514, 2);
    expect(r.qOutKjKg).toBeCloseTo(321.197, 2);
    expect(r.wNetKjKg).toBeCloseTo(452.318, 2);
    expect(r.wCompKjKg).toBeCloseTo(303.271, 2);
    expect(r.wExpandKjKg).toBeCloseTo(755.589, 2);
    expect(r.backWorkRatio).toBeCloseTo(0.4014, 3);
    expect(r.efficiencyPct).toBeCloseTo(58.476, 2);
    expect(r.pvPath).toHaveLength(98);
    expect(r.tsPath).toHaveLength(51);
  });

  it("Diesel cycle with r=18 and rc=2, plus low-compression Otto", () => {
    const d = solveCycle(mk({ cycle: "diesel", compressionRatio: 18, cutoffRatio: 2, maxTempK: 1800 }));
    expect(d.compressionRatio).toBe(18);
    expect(d.cutoffRatio).toBe(2);
    expect(d.states[1]!.tK).toBeCloseTo(953.3, 1);
    expect(d.states[2]!.tK).toBeCloseTo(1906.6, 1);
    expect(d.states[3]!.tK).toBeCloseTo(791.7, 1);
    expect(d.states[2]!.pKpa).toBeCloseTo(5719.81, 1);
    expect(d.states[1]!.vM3Kg).toBeCloseTo(0.04786, 5);
    expect(d.states[2]!.vM3Kg).toBeCloseTo(0.09571, 5);
    expect(d.states[3]!.pKpa).toBeCloseTo(263.902, 2);
    expect(d.states[3]!.sKjKgK).toBeCloseTo(d.states[2]!.sKjKgK, 9);
    expect(d.qInKjKg).toBeCloseTo(958.068, 2);
    expect(d.qOutKjKg).toBeCloseTo(352.974, 2);
    expect(d.wNetKjKg).toBeCloseTo(605.094, 2);
    expect(d.wCompKjKg).toBeCloseTo(468.977, 2);
    expect(d.wExpandKjKg).toBeCloseTo(800.338, 2);
    expect(d.backWorkRatio).toBeCloseTo(0.586, 3);
    expect(d.efficiencyPct).toBeCloseTo(63.158, 2);

    const low = solveCycle(mk({ cycle: "otto", compressionRatio: 6, maxTempK: 1500 }));
    expect(low.efficiencyPct).toBeCloseTo(51.164, 2);
    expect(low.states[1]!.tK).toBeCloseTo(614.3, 1);
    expect(low.qInKjKg).toBeCloseTo(635.805, 2);
    expect(low.wNetKjKg).toBeCloseTo(325.304, 2);
  });

  it("rejects invalid cycle inputs", () => {
    expect(() => solveCycle(mk({ cycle: "carnot" as "otto" }))).toThrow("input");
    expect(() => solveCycle(mk({ cycle: "otto", compressionRatio: 2 }))).toThrow("input");
    expect(() => solveCycle(mk({ cycle: "otto", compressionRatio: 17 }))).toThrow("input");
    expect(() => solveCycle(mk({ cycle: "diesel", cutoffRatio: 1.1 }))).toThrow("input");
    expect(() => solveCycle(mk({ cycle: "diesel", cutoffRatio: 5 }))).toThrow("input");
    expect(() => solveCycle(mk({ cycle: "brayton", pressureRatio: 1.5 }))).toThrow("input");
    expect(() => solveCycle(mk({ cycle: "brayton", pressureRatio: 50 }))).toThrow("input");
    expect(() => solveCycle(mk({ cycle: "brayton", maxTempK: 500 }))).toThrow("input");
    expect(() => solveCycle(mk({ t1K: 200 }))).toThrow("input");
    expect(() => solveCycle(mk({ p1K: 20 }))).toThrow("input");
    expect(() => solveCycle(mk({ gamma: 1.1 }))).toThrow("input");
    expect(() => solveCycle(mk({ cp: 0.5 }))).toThrow("input");
    expect(() => solveCycle(mk({ cycle: "otto", compressionRatio: 16, maxTempK: 850 }))).toThrow("input");
    expect(() => solveCycle(mk({ cycle: "brayton", pressureRatio: 40, maxTempK: 820 }))).toThrow("input");
    expect(THERMO_CYCLES).toEqual(["brayton", "otto", "diesel"]);
  });
});

describe("gvf-lab: 明渠渐变流水面线", () => {
  const base: GvfInput = {
    shape: "rect",
    bottomWidthM: 5,
    sideSlope: 0,
    manningN: 0.02,
    bedSlope: 0.001,
    discharge: 10,
    controlDepthM: 2.5,
    direction: "upstream",
    lengthM: 200,
  };

  it("mild-slope M1 drawdown profile going upstream", () => {
    const r = solveGvf(base);
    expect(r.normalDepthM).toBeCloseTo(1.3716, 4);
    expect(r.criticalDepthM).toBeCloseTo(0.7415, 4);
    expect(r.criticalEnergyM).toBeCloseTo(1.1123, 4);
    expect(r.slopeClass).toBe("mild");
    expect(r.profileType).toBe("M1");
    expect(r.controlFr).toBeCloseTo(0.1615, 4);
    expect(r.controlVelocityMs).toBeCloseTo(0.8, 6);
    expect(r.controlEnergyM).toBeCloseTo(2.5326, 4);
    expect(r.points).toHaveLength(201);
    expect(r.stopped).toBe(false);
    expect(r.approachedCritical).toBe(false);
    expect(r.actualLengthM).toBe(200);
    expect(r.bedDropM).toBeCloseTo(0.2, 9);
    expect(r.maxDepthM).toBeCloseTo(2.5, 6);
    expect(r.minDepthM).toBeCloseTo(2.3369, 4);
    expect(r.specificEnergyCurve).toHaveLength(81);
    const first = r.points[0]!;
    const last = r.points[r.points.length - 1]!;
    expect(first.xM).toBe(0);
    expect(first.depthM).toBe(2.5);
    expect(first.wseM).toBe(2.5);
    expect(last.xM).toBeCloseTo(-200, 9);
    expect(last.depthM).toBeCloseTo(2.337, 3);
    expect(last.wseM).toBeCloseTo(2.537, 3);
    for (const p of r.points) {
      expect(p.bedElevM).toBeCloseTo(-0.001 * p.xM, 9);
      expect(p.wseM).toBeCloseTo(p.bedElevM + p.depthM, 9);
      expect(p.velocityMs).toBeCloseTo(10 / p.areaM2, 9);
      expect(p.areaM2).toBeCloseTo(5 * p.depthM, 9);
    }
  });

  it("M2 drawdown or backwater profile between critical and normal depth", () => {
    const r = solveGvf({ ...base, controlDepthM: 1, lengthM: 100 });
    expect(r.profileType).toBe("M2");
    expect(r.controlFr).toBeCloseTo(0.6386, 4);
    expect(r.controlEnergyM).toBeCloseTo(1.2039, 4);
    expect(r.maxDepthM).toBeCloseTo(1.1474, 4);
    expect(r.minDepthM).toBe(1);
    const last = r.points[r.points.length - 1]!;
    expect(last.xM).toBeCloseTo(-100, 9);
    expect(last.depthM).toBeCloseTo(1.147, 3);
    expect(last.wseM).toBeCloseTo(1.247, 3);
    expect(r.stopped).toBe(false);
  });

  it("steep-slope S2 profile downstream with supercritical control", () => {
    const r = solveGvf({
      ...base,
      bottomWidthM: 4,
      manningN: 0.015,
      bedSlope: 0.02,
      discharge: 15,
      controlDepthM: 1,
      direction: "downstream",
      lengthM: 60,
    });
    expect(r.normalDepthM).toBeCloseTo(0.643, 4);
    expect(r.criticalDepthM).toBeCloseTo(1.1275, 4);
    expect(r.slopeClass).toBe("steep");
    expect(r.profileType).toBe("S2");
    expect(r.controlFr).toBeCloseTo(1.1973, 4);
    expect(r.controlVelocityMs).toBeCloseTo(3.75, 6);
    expect(r.points).toHaveLength(201);
    expect(r.stopped).toBe(false);
    expect(r.minDepthM).toBeCloseTo(0.6916, 4);
    const last = r.points[r.points.length - 1]!;
    expect(last.xM).toBeCloseTo(60, 9);
    expect(last.depthM).toBeCloseTo(0.692, 3);
    expect(last.wseM).toBeCloseTo(-0.508, 3);
    expect(r.bedDropM).toBeCloseTo(1.2, 9);
  });

  it("trapezoidal channel M1 profile", () => {
    const r = solveGvf({
      ...base,
      shape: "trap",
      bottomWidthM: 3,
      sideSlope: 1.5,
      manningN: 0.025,
      bedSlope: 0.0008,
      discharge: 12,
      controlDepthM: 2.8,
      lengthM: 150,
    });
    expect(r.shape).toBe("trap");
    expect(r.sideSlope).toBe(1.5);
    expect(r.normalDepthM).toBeCloseTo(1.7832, 4);
    expect(r.criticalDepthM).toBeCloseTo(0.9903, 4);
    expect(r.criticalEnergyM).toBeCloseTo(1.3623, 4);
    expect(r.profileType).toBe("M1");
    expect(r.controlFr).toBeCloseTo(0.1429, 4);
    expect(r.points).toHaveLength(201);
    expect(r.minDepthM).toBeCloseTo(2.698, 3);
    const last = r.points[r.points.length - 1]!;
    expect(last.xM).toBeCloseTo(-150, 9);
    expect(last.depthM).toBeCloseTo(2.698, 3);
    expect(last.wseM).toBeCloseTo(2.818, 3);
  });

  it("rejects invalid channel geometry and flow inputs", () => {
    expect(() => solveGvf({ ...base, shape: "tri" as "rect" })).toThrow("input");
    expect(() => solveGvf({ ...base, direction: "up" as "upstream" })).toThrow("input");
    expect(() => solveGvf({ ...base, shape: "trap", sideSlope: 0 })).toThrow("input");
    expect(() => solveGvf({ ...base, bottomWidthM: 0 })).toThrow("input");
    expect(() => solveGvf({ ...base, sideSlope: 6 })).toThrow("input");
    expect(() => solveGvf({ ...base, manningN: 0.005 })).toThrow("input");
    expect(() => solveGvf({ ...base, bedSlope: 0 })).toThrow("input");
    expect(() => solveGvf({ ...base, discharge: 0.01 })).toThrow("input");
    expect(() => solveGvf({ ...base, controlDepthM: 0.01 })).toThrow("input");
    expect(() => solveGvf({ ...base, lengthM: 2 })).toThrow("input");
    expect(GVF_SHAPES).toEqual(["rect", "trap"]);
    expect(GVF_DIRECTIONS).toEqual(["upstream", "downstream"]);
  });
});
