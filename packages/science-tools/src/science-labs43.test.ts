import { describe, expect, it } from "vitest";
import {
  CPM_PRESETS,
  CPM_PRESET_KEYS,
  aliasFrequency,
  blackScholes,
  camMotion,
  camProfile,
  genotypeFrequencies,
  hxEffectivenessCounterflow,
  hxEffectivenessCurve,
  hxEffectivenessParallel,
  meanFitness,
  optionProfile,
  parseDependencies,
  quantizationStep,
  quantizeSample,
  sampleSignal,
  selectionStep,
  simulateGenetics,
  solveCpm,
  solveHeatExchanger,
  theoreticalSnrDb,
  type CamInput,
  type HxInput,
  type OptionInput,
} from "./index";

describe("cam-lab: 凸轮运动规律、轮廓与校核", () => {
  const base: CamInput = {
    baseRadius: 60,
    rollerRadius: 12,
    lift: 25,
    riseAngleDeg: 120,
    highDwellDeg: 60,
    returnAngleDeg: 150,
    law: "harmonic",
    speedRpm: 60,
  };

  it("computes harmonic, cycloidal and parabolic follower motion laws", () => {
    const half = camMotion(base, 60);
    expect(half.phase).toBe("rise");
    expect(half.s).toBeCloseTo(12.5, 10);
    expect(half.ds).toBeCloseTo(18.75, 10);
    expect(half.dds).toBeCloseTo(0, 8);
    expect(half.velocity).toBeCloseTo(2 * Math.PI * 18.75, 8);
    expect(half.pitchRadius).toBeCloseTo(72.5, 10);
    expect(half.pressureAngleDeg).toBeCloseTo((Math.atan2(18.75, 72.5) * 180) / Math.PI, 8);

    const high = camMotion(base, 120);
    expect(high.phase).toBe("high");
    expect(high.s).toBe(25);
    expect(high.ds).toBe(0);
    expect(high.pressureAngleDeg).toBe(0);

    const ret = camMotion(base, 225);
    const u = 0.3;
    const f = 0.5 * (1 - Math.cos(Math.PI * u));
    const fp = 0.5 * Math.PI * Math.sin(Math.PI * u);
    expect(ret.phase).toBe("return");
    expect(ret.s).toBeCloseTo(25 * (1 - f), 9);
    expect(ret.ds).toBeCloseTo((-25 * fp) / ((150 * Math.PI) / 180), 9);
    expect(ret.velocity).toBeLessThan(0);

    const low = camMotion(base, 340);
    expect(low.phase).toBe("low");
    expect(low.s).toBe(0);
    expect(low.ds).toBe(0);
    expect(camMotion(base, 360).phase).toBe("rise");

    const cyc: CamInput = { ...base, law: "cycloidal" };
    const cycQ = camMotion(cyc, 30);
    const beta = (120 * Math.PI) / 180;
    expect(cycQ.s).toBeCloseTo(25 * (0.25 - 1 / (2 * Math.PI)), 9);
    expect(cycQ.ds).toBeCloseTo(25 / beta, 9);

    const par: CamInput = { ...base, law: "parabolic" };
    const parQ = camMotion(par, 30);
    expect(parQ.s).toBeCloseTo(3.125, 10);
    expect(parQ.ds).toBeCloseTo(25 / beta, 9);
    expect(parQ.dds).toBeCloseTo((25 * 4) / (beta * beta), 8);
  });

  it("builds the cam profile as inward offset of the pitch curve", () => {
    const res = camProfile(base);
    expect(res.lowDwellDeg).toBeCloseTo(30, 10);
    expect(res.profile.length).toBeGreaterThanOrEqual(361);
    const first = res.profile[0]!;
    expect(first.angleDeg).toBe(0);
    expect(Math.hypot(first.x, first.y)).toBeCloseTo(48, 8);
    expect(first.pitchRadius).toBeCloseTo(60, 10);
    expect(res.profile[res.profile.length - 1]!.angleDeg).toBe(360);
    expect(res.maxPressureAngleDeg).toBeGreaterThan(0);
    expect(res.maxPressureAngleDeg).toBeLessThan(30);
    expect(res.pressureWarn).toBe(false);
    expect(res.undercut).toBe(false);
    expect(res.minCurvatureRadius).toBeGreaterThan(12);
    expect(res.maxPressureAngleAtDeg).toBeGreaterThanOrEqual(0);

    const knife = camProfile({ ...base, rollerRadius: 0 });
    expect(Math.hypot(knife.profile[0]!.x, knife.profile[0]!.y)).toBeCloseTo(60, 8);

    const sharp: CamInput = {
      baseRadius: 30,
      rollerRadius: 15,
      lift: 40,
      riseAngleDeg: 60,
      highDwellDeg: 0,
      returnAngleDeg: 90,
      law: "parabolic",
      speedRpm: 60,
    };
    const sharpRes = camProfile(sharp);
    expect(sharpRes.undercut).toBe(true);
    expect(sharpRes.pressureWarn).toBe(true);
    expect(sharpRes.minCurvatureRadius).toBeLessThan(15);
  });

  it("validates cam parameters", () => {
    expect(() => camProfile({ ...base, rollerRadius: 60 })).toThrow("input");
    expect(() => camProfile({ ...base, riseAngleDeg: 5 })).toThrow("input");
    expect(() => camProfile({ ...base, riseAngleDeg: 250, returnAngleDeg: 150 })).toThrow("input");
    expect(() => camProfile({ ...base, lift: 0 })).toThrow("input");
    expect(() => camProfile({ ...base, speedRpm: 0 })).toThrow("input");
    expect(() => camProfile(base, 10)).toThrow("input");
    expect(() => camMotion(base, Number.NaN)).toThrow("input");
  });
});

describe("hx-lab: 换热器 ε-NTU 与温度剖面", () => {
  it("solves balanced counterflow with Cr = 1 and checks LMTD equivalence", () => {
    const input: HxInput = {
      hotInlet: 90,
      hotCapacity: 10,
      coldInlet: 20,
      coldCapacity: 10,
      ua: 20,
      mode: "counterflow",
    };
    const res = solveHeatExchanger(input);
    expect(res.cr).toBeCloseTo(1, 12);
    expect(res.ntu).toBeCloseTo(2, 12);
    expect(res.effectiveness).toBeCloseTo(2 / 3, 10);
    expect(res.heatDuty).toBeCloseTo(466.6667, 3);
    expect(res.maxHeat).toBeCloseTo(700, 10);
    expect(res.hotOutlet).toBeCloseTo(90 - 140 / 3, 8);
    expect(res.coldOutlet).toBeCloseTo(20 + 140 / 3, 8);
    expect(res.lmtd).toBeCloseTo(70 / 3, 8);
    expect(res.lmtdCheck).toBeCloseTo(1, 8);
    expect(res.profile).toHaveLength(101);
    expect(res.profile[0]!.hot).toBeCloseTo(90, 10);
    expect(res.profile[0]!.cold).toBeCloseTo(res.coldOutlet, 10);
    expect(res.profile[100]!.hot).toBeCloseTo(res.hotOutlet, 10);
    expect(res.profile[100]!.cold).toBeCloseTo(20, 10);
    expect(res.temperatureCross).toBe(true);
  });

  it("handles unbalanced counterflow and compares with parallel flow", () => {
    const counter: HxInput = {
      hotInlet: 100,
      hotCapacity: 10,
      coldInlet: 30,
      coldCapacity: 20,
      ua: 15,
      mode: "counterflow",
    };
    const res = solveHeatExchanger(counter);
    const e = Math.exp(-0.75);
    const eps = (1 - e) / (1 - 0.5 * e);
    expect(res.cr).toBeCloseTo(0.5, 12);
    expect(res.ntu).toBeCloseTo(1.5, 12);
    expect(res.effectiveness).toBeCloseTo(eps, 9);
    expect(res.lmtdCheck).toBeCloseTo(1, 8);
    for (const point of res.profile) {
      expect(point.deltaT).toBeGreaterThan(0);
      expect(point.hot).toBeGreaterThanOrEqual(point.cold);
    }
    expect(res.profile[0]!.cold).toBeGreaterThan(res.profile[100]!.cold);

    const parallel = solveHeatExchanger({ ...counter, mode: "parallel" });
    const epsP = (1 - Math.exp(-1.5 * 1.5)) / 1.5;
    expect(parallel.effectiveness).toBeCloseTo(epsP, 9);
    expect(parallel.effectiveness).toBeLessThan(res.effectiveness);
    expect(parallel.lmtdCheck).toBeCloseTo(1, 8);
    expect(parallel.profile[0]!.cold).toBeCloseTo(30, 10);
    expect(parallel.profile[100]!.cold).toBeCloseTo(parallel.coldOutlet, 10);
    expect(parallel.profile[0]!.cold).toBeLessThan(parallel.profile[100]!.cold);
    expect(parallel.temperatureCross).toBe(false);

    const curve = hxEffectivenessCurve(0.5, 5, 101);
    expect(curve).toHaveLength(101);
    expect(curve[0]!.counterflow).toBe(0);
    expect(curve[100]!.counterflow).toBeGreaterThan(curve[100]!.parallel);
    expect(curve[100]!.counterflow).toBeLessThanOrEqual(1);
    expect(hxEffectivenessParallel(20, 0.5)).toBeGreaterThan(0.63);
    expect(hxEffectivenessCounterflow(3, 1)).toBeCloseTo(0.75, 10);
    expect(hxEffectivenessCounterflow(0, 0.4)).toBe(0);
  });

  it("validates heat exchanger inputs", () => {
    const base: HxInput = {
      hotInlet: 90,
      hotCapacity: 10,
      coldInlet: 20,
      coldCapacity: 10,
      ua: 20,
      mode: "counterflow",
    };
    expect(() => solveHeatExchanger({ ...base, ua: 0 })).toThrow("input");
    expect(() => solveHeatExchanger({ ...base, hotInlet: 15 })).toThrow("input");
    expect(() => solveHeatExchanger({ ...base, hotCapacity: 0 })).toThrow("input");
    expect(() => solveHeatExchanger({ ...base, mode: "cross" as "parallel" })).toThrow("input");
    expect(() => hxEffectivenessCurve(1.2)).toThrow("input");
  });
});

describe("option-lab: Black–Scholes 定价与希腊字母", () => {
  const base: OptionInput = {
    spot: 100,
    strike: 100,
    volatility: 0.2,
    rate: 0.05,
    dividendYield: 0,
    timeYears: 1,
    kind: "call",
  };

  it("matches classic at-the-money call and put values and greeks", () => {
    const call = blackScholes(base);
    const put = blackScholes({ ...base, kind: "put" });
    expect(call.price).toBeCloseTo(10.4506, 3);
    expect(put.price).toBeCloseTo(5.5735, 3);
    expect(call.d1).toBeCloseTo(0.35, 8);
    expect(call.d2).toBeCloseTo(0.15, 8);
    expect(call.intrinsic).toBe(0);
    expect(call.timeValue).toBeCloseTo(call.price, 12);
    expect(call.delta).toBeCloseTo(0.636831, 5);
    expect(put.delta).toBeCloseTo(-0.363169, 5);
    expect(call.gamma).toBeCloseTo(0.018762, 5);
    expect(put.gamma).toBeCloseTo(call.gamma, 12);
    expect(call.vega).toBeCloseTo(37.524, 2);
    expect(call.vegaPerPct).toBeCloseTo(0.37524, 4);
    expect(put.vega).toBeCloseTo(call.vega, 12);
    expect(call.thetaAnnual).toBeCloseTo(-6.414, 2);
    expect(call.thetaPerDay).toBeCloseTo(-0.01757, 4);
    expect(call.rho).toBeCloseTo(53.2326, 1);
    expect(call.rhoPerPct).toBeCloseTo(0.532326, 3);
    expect(call.probabilityItm).toBeCloseTo(0.559618, 5);
    expect(call.breakeven).toBeCloseTo(110.4506, 3);
    expect(put.breakeven).toBeCloseTo(94.4265, 3);
    expect(put.rho).toBeLessThan(0);
    expect(put.thetaAnnual).toBeGreaterThan(call.thetaAnnual);
  });

  it("satisfies put-call parity with dividends and limits", () => {
    const common = { ...base, spot: 105, strike: 98, volatility: 0.25, rate: 0.04, dividendYield: 0.03, timeYears: 1.5 };
    const call = blackScholes({ ...common, kind: "call" });
    const put = blackScholes({ ...common, kind: "put" });
    const parity = 105 * Math.exp(-0.03 * 1.5) - 98 * Math.exp(-0.04 * 1.5);
    expect(call.price - put.price).toBeCloseTo(parity, 8);
    expect(call.delta - put.delta).toBeCloseTo(Math.exp(-0.03 * 1.5), 9);

    const itm = blackScholes({ ...base, spot: 150 });
    expect(itm.intrinsic).toBe(50);
    expect(itm.price).toBeGreaterThan(50);
    expect(itm.delta).toBeGreaterThan(0.9);
    const otm = blackScholes({ ...base, spot: 60 });
    expect(otm.intrinsic).toBe(0);
    expect(otm.price).toBeLessThan(1);
    expect(otm.delta).toBeLessThan(0.1);
  });

  it("builds option value and expiry payoff profiles", () => {
    const call = blackScholes(base);
    const profile = optionProfile(base, 81, 0.5);
    expect(profile).toHaveLength(81);
    expect(profile[0]!.spot).toBeCloseTo(50, 10);
    expect(profile[80]!.spot).toBeCloseTo(150, 10);
    expect(profile[40]!.spot).toBeCloseTo(100, 10);
    expect(profile[40]!.payoff).toBeCloseTo(0, 10);
    expect(profile[40]!.profit).toBeCloseTo(-call.price, 8);
    expect(profile[80]!.payoff).toBeCloseTo(50, 10);
    expect(profile[80]!.profit).toBeCloseTo(50 - call.price, 8);
    for (let i = 1; i < profile.length; i += 1) {
      expect(profile[i]!.price).toBeGreaterThan(profile[i - 1]!.price);
    }
    const putProfile = optionProfile({ ...base, kind: "put" }, 21, 0.4);
    expect(putProfile[0]!.price).toBeGreaterThan(putProfile[20]!.price);
    expect(putProfile[0]!.payoff).toBeCloseTo(100 - 60, 10);
  });

  it("validates option parameters", () => {
    expect(() => blackScholes({ ...base, volatility: 0 })).toThrow("input");
    expect(() => blackScholes({ ...base, timeYears: 0 })).toThrow("input");
    expect(() => blackScholes({ ...base, strike: -1 })).toThrow("input");
    expect(() => blackScholes({ ...base, kind: "straddle" as "call" })).toThrow("input");
    expect(() => optionProfile(base, 5)).toThrow("input");
  });
});

describe("sampling-lab: 采样、混叠与量化", () => {
  it("folds frequencies and builds the quantization grid", () => {
    expect(aliasFrequency(875, 1000)).toBe(125);
    expect(aliasFrequency(250, 1000)).toBe(250);
    expect(aliasFrequency(600, 1000)).toBe(400);
    expect(aliasFrequency(1000, 1000)).toBe(0);
    expect(aliasFrequency(1750, 1000)).toBe(250);
    expect(() => aliasFrequency(-1, 1000)).toThrow("input");

    expect(quantizationStep(1, 3)).toBeCloseTo(0.25, 12);
    expect(quantizationStep(2, 8)).toBeCloseTo(4 / 256, 12);
    expect(quantizeSample(0, 1, 3)).toBeCloseTo(0.125, 12);
    expect(quantizeSample(1, 1, 3)).toBeCloseTo(0.875, 12);
    expect(quantizeSample(-1, 1, 3)).toBeCloseTo(-0.875, 12);
    expect(quantizeSample(5, 1, 3)).toBeCloseTo(0.875, 12);
    for (const x of [-0.9, -0.31, 0.05, 0.64, 0.999]) {
      expect(Math.abs(quantizeSample(x, 1, 8) - x)).toBeLessThanOrEqual(quantizationStep(1, 8) / 2 + 1e-12);
    }
    expect(theoreticalSnrDb(8)).toBeCloseTo(49.92, 10);
    expect(theoreticalSnrDb(16)).toBeCloseTo(98.08, 10);
  });

  it("samples the aliased 875 Hz tone at 1 kHz to a 125 Hz alias", () => {
    const res = sampleSignal({ signalFreqHz: 875, sampleRateHz: 1000, bits: 3, amplitude: 1, sampleCount: 64 });
    expect(res.nyquistHz).toBe(500);
    expect(res.aliased).toBe(true);
    expect(res.aliasFreqHz).toBeCloseTo(125, 10);
    expect(res.signedAliasFreqHz).toBeCloseTo(-125, 10);
    expect(res.reconstructedFreqHz).toBeCloseTo(-125, 10);
    expect(res.samples).toHaveLength(64);
    expect(res.spectrum).toHaveLength(33);
    expect(res.peakSpectrumFreqHz).toBeCloseTo(125, 8);
    expect(res.spectrum[8]!.freqHz).toBeCloseTo(125, 10);
    expect(res.spectrum[8]!.magnitude).toBeCloseTo(1, 8);
    expect(res.samples[1]!.analog).toBeCloseTo(Math.sin(2 * Math.PI * 0.875), 12);
    expect(Math.abs(res.samples[0]!.error)).toBeLessThanOrEqual(0.125 + 1e-12);
    expect(res.rmsError).toBeGreaterThan(0);
    expect(res.snrDb).toBeGreaterThan(10);
    expect(res.snrDb).toBeLessThan(res.theoreticalSnrDb + 6);
    expect(res.theoreticalSnrDb).toBeCloseTo(19.82, 10);

    const fine = sampleSignal({ signalFreqHz: 875, sampleRateHz: 1000, bits: 12, amplitude: 1, sampleCount: 64 });
    expect(fine.rmsError).toBeLessThan(res.rmsError);
    expect(fine.snrDb).toBeGreaterThan(res.snrDb + 35);
    expect(fine.quantizationStep).toBeLessThan(res.quantizationStep);
  });

  it("identifies non-aliased sampling and validates input", () => {
    const res = sampleSignal({ signalFreqHz: 250, sampleRateHz: 2000, bits: 8, amplitude: 1, sampleCount: 64 });
    expect(res.aliased).toBe(false);
    expect(res.aliasFreqHz).toBe(250);
    expect(res.peakSpectrumFreqHz).toBe(250);
    expect(res.snrDb).toBeGreaterThan(40);
    expect(res.snrDb).toBeLessThan(60);
    expect(res.samples[0]!.analog).toBe(0);
    expect(() => sampleSignal({ signalFreqHz: 100, sampleRateHz: 1000, bits: 1, amplitude: 1 })).toThrow("input");
    expect(() => sampleSignal({ signalFreqHz: 100, sampleRateHz: 1000, bits: 17, amplitude: 1 })).toThrow("input");
    expect(() => sampleSignal({ signalFreqHz: 100, sampleRateHz: 1000, bits: 8, amplitude: 0 })).toThrow("input");
    expect(() => sampleSignal({ signalFreqHz: 0, sampleRateHz: 1000, bits: 8, amplitude: 1 })).toThrow("input");
    expect(() => sampleSignal({ signalFreqHz: 100, sampleRateHz: 0, bits: 8, amplitude: 1 })).toThrow("input");
    expect(() => sampleSignal({ signalFreqHz: 100, sampleRateHz: 1000, bits: 8, amplitude: 1, sampleCount: 15 })).toThrow(
      "input",
    );
    expect(() => quantizationStep(1, 3.5)).toThrow("input");
    expect(() => theoreticalSnrDb(0)).toThrow("input");
  });
});

describe("genetics-lab: 选择、Hardy–Weinberg 与遗传漂变", () => {
  it("computes selection step, genotype frequencies and mean fitness", () => {
    const lethal = { wAA: 1, wAa: 1, waa: 0 };
    const step = selectionStep(0.5, lethal);
    expect(step.pNext).toBeCloseTo(2 / 3, 12);
    expect(step.deltaP).toBeCloseTo(1 / 6, 12);
    expect(step.meanFitness).toBeCloseTo(0.75, 12);
    expect(step.genotype).toEqual({ AA: 0.25, Aa: 0.5, aa: 0.25 });
    const g = genotypeFrequencies(0.3);
    expect(g.AA + g.Aa + g.aa).toBeCloseTo(1, 12);
    expect(g.Aa).toBeCloseTo(0.42, 12);
    expect(meanFitness(0.5, { wAA: 1, wAa: 1, waa: 1 })).toBeCloseTo(1, 12);
    const neutral = selectionStep(0.3, { wAA: 1, wAa: 1, waa: 1 });
    expect(neutral.pNext).toBeCloseTo(0.3, 12);
    expect(neutral.deltaP).toBeCloseTo(0, 12);
    expect(selectionStep(0, lethal).pNext).toBe(0);
    expect(selectionStep(1, lethal).pNext).toBe(1);
  });

  it("converges to overdominance and underdominance equilibria", () => {
    const over = { wAA: 0.8, wAa: 1, waa: 0.6 };
    const fromLow = simulateGenetics({
      initialP: 0.2,
      generations: 200,
      fitnessAA: 0.8,
      fitnessAa: 1,
      fitnessaa: 0.6,
      populationSize: 0,
      seed: 1,
    });
    expect(fromLow.finalP).toBeCloseTo(2 / 3, 2);
    expect(fromLow.finalP).toBeCloseTo(fromLow.deterministicFinalP, 12);
    expect(fromLow.fixed).toBe(false);
    expect(fromLow.initialDeltaP).toBeCloseTo(selectionStep(0.2, over).deltaP, 12);
    expect(fromLow.finalGenotype.AA + fromLow.finalGenotype.Aa + fromLow.finalGenotype.aa).toBeCloseTo(1, 12);
    expect(fromLow.finalHeterozygosity).toBeCloseTo(2 * fromLow.finalP * (1 - fromLow.finalP), 12);
    const fromHigh = simulateGenetics({
      initialP: 0.9,
      generations: 200,
      fitnessAA: 0.8,
      fitnessAa: 1,
      fitnessaa: 0.6,
      populationSize: 0,
      seed: 1,
    });
    expect(fromHigh.finalP).toBeCloseTo(2 / 3, 2);
    expect(fromHigh.finalMeanFitness).toBeCloseTo(0.86667, 3);

    const under = { fitnessAA: 1, fitnessAa: 0.5, fitnessaa: 1, populationSize: 0, seed: 1 };
    const down = simulateGenetics({ initialP: 0.2, generations: 200, ...under });
    expect(down.finalP).toBeLessThan(0.01);
    const up = simulateGenetics({ initialP: 0.8, generations: 200, ...under });
    expect(up.finalP).toBeGreaterThan(0.99);
  });

  it("simulates reproducible genetic drift and loss/fixation", () => {
    const base = {
      initialP: 0.5,
      generations: 100,
      fitnessAA: 1,
      fitnessAa: 1,
      fitnessaa: 1,
      populationSize: 50,
      seed: 42,
    };
    const run = simulateGenetics(base);
    expect(run.points).toHaveLength(101);
    expect(run.points.every((p) => Math.abs(p.expectedP - 0.5) < 1e-12)).toBe(true);
    expect(run.finalQ).toBeCloseTo(1 - run.finalP, 12);
    expect(run.points.every((p) => p.p >= 0 && p.p <= 1)).toBe(true);
    expect(run.points.some((p) => Math.abs(p.p - 0.5) > 0.02)).toBe(true);
    const again = simulateGenetics(base);
    expect(again.finalP).toBe(run.finalP);
    const other = simulateGenetics({ ...base, seed: 7 });
    expect(other.points.map((p) => p.p)).not.toEqual(run.points.map((p) => p.p));

    const tiny = simulateGenetics({ ...base, populationSize: 2, generations: 150, seed: 3 });
    expect(tiny.fixed).toBe(true);
    expect(tiny.fixedAt).not.toBeNull();
    const idx = tiny.fixedAt!;
    expect(tiny.points[idx]!.p === 0 || tiny.points[idx]!.p === 1).toBe(true);
    for (let g = idx; g < tiny.points.length; g += 1) {
      expect(tiny.points[g]!.p).toBe(tiny.points[idx]!.p);
    }
  });

  it("validates genetics parameters", () => {
    const base = {
      initialP: 0.5,
      generations: 10,
      fitnessAA: 1,
      fitnessAa: 1,
      fitnessaa: 1,
      populationSize: 0,
      seed: 1,
    };
    expect(() => genotypeFrequencies(1.2)).toThrow("input");
    expect(() => simulateGenetics({ ...base, initialP: -0.1 })).toThrow("input");
    expect(() => simulateGenetics({ ...base, generations: 0 })).toThrow("input");
    expect(() => simulateGenetics({ ...base, generations: 501 })).toThrow("input");
    expect(() => simulateGenetics({ ...base, fitnessAA: -1 })).toThrow("input");
    expect(() => simulateGenetics({ ...base, fitnessAA: 0, fitnessAa: 0, fitnessaa: 0 })).toThrow("input");
    expect(() => simulateGenetics({ ...base, populationSize: 1 })).toThrow("input");
    expect(() => simulateGenetics({ ...base, seed: -1 })).toThrow("input");
    expect(() => simulateGenetics({ ...base, seed: 1.5 })).toThrow("input");
  });
});

describe("cpm-lab: 关键路径与项目网络计划", () => {
  const act = (id: string, duration: number, predecessors: string[] = []) => ({ id, duration, predecessors });

  it("solves chains and a diamond network with floats", () => {
    const chain = solveCpm([act("A", 3), act("B", 4, ["A"]), act("C", 2, ["B"])]);
    expect(chain.projectDuration).toBe(9);
    expect(chain.order).toEqual(["A", "B", "C"]);
    expect(chain.criticalActivities).toEqual(["A", "B", "C"]);
    expect(chain.criticalPath).toEqual(["A", "B", "C"]);
    expect(chain.activities.every((a) => a.totalFloat === 0 && a.freeFloat === 0 && a.critical)).toBe(true);
    expect(chain.activities[2]!.earliestStart).toBe(7);
    expect(chain.activities[2]!.latestFinish).toBe(9);

    const diamond = solveCpm([act("A", 3), act("B", 2, ["A"]), act("C", 4, ["A"]), act("D", 1, ["B", "C"])]);
    expect(diamond.projectDuration).toBe(8);
    expect(diamond.criticalActivities).toEqual(["A", "C", "D"]);
    expect(diamond.criticalPath).toEqual(["A", "C", "D"]);
    const b = diamond.activities.find((a) => a.id === "B")!;
    expect(b.earliestStart).toBe(3);
    expect(b.earliestFinish).toBe(5);
    expect(b.latestStart).toBe(5);
    expect(b.latestFinish).toBe(7);
    expect(b.totalFloat).toBe(2);
    expect(b.freeFloat).toBe(2);
    expect(b.critical).toBe(false);
    expect(b.level).toBe(1);
    expect(diamond.activities.find((a) => a.id === "D")!.level).toBe(2);
    expect(diamond.criticalEdges).toEqual([
      { from: "A", to: "C" },
      { from: "C", to: "D" },
    ]);
  });

  it("solves the three built-in project presets", () => {
    expect(CPM_PRESET_KEYS).toEqual(["software", "construction", "event"]);
    const software = solveCpm(CPM_PRESETS.software);
    expect(software.projectDuration).toBe(37);
    expect(software.criticalActivities).toEqual(["A", "B", "D", "F", "H"]);
    expect(software.criticalPath).toEqual(["A", "B", "D", "F", "H"]);
    const softC = software.activities.find((a) => a.id === "C")!;
    expect(softC.totalFloat).toBe(2);
    expect(softC.freeFloat).toBe(2);
    const softG = software.activities.find((a) => a.id === "G")!;
    expect(softG.totalFloat).toBe(2);
    expect(softG.freeFloat).toBe(2);

    const construction = solveCpm(CPM_PRESETS.construction);
    expect(construction.projectDuration).toBe(52);
    expect(construction.criticalActivities).toEqual(["A", "B", "C", "E", "F", "G", "H"]);
    expect(construction.criticalEdges).toHaveLength(7);
    expect(construction.criticalPath).toEqual(["A", "B", "C", "E", "G", "H"]);
    const d = construction.activities.find((a) => a.id === "D")!;
    expect(d.critical).toBe(false);
    expect(d.totalFloat).toBe(18);

    const event = solveCpm(CPM_PRESETS.event);
    expect(event.projectDuration).toBe(25);
    expect(event.criticalActivities).toEqual(["A", "D", "E", "G"]);
    expect(event.criticalPath).toEqual(["A", "D", "E", "G"]);
    for (const key of CPM_PRESET_KEYS) {
      const res = solveCpm(CPM_PRESETS[key]);
      for (const a of res.activities) {
        expect(a.freeFloat).toBeLessThanOrEqual(a.totalFloat + 1e-9);
        expect(a.totalFloat).toBeGreaterThanOrEqual(-1e-9);
        expect(a.earliestFinish - a.earliestStart).toBeCloseTo(a.duration, 10);
        expect(a.latestFinish - a.latestStart).toBeCloseTo(a.duration, 10);
      }
    }
  });

  it("parses dependency text and rejects cycles or invalid networks", () => {
    expect(parseDependencies(" a, b c；A ")).toEqual(["A", "B", "C"]);
    expect(parseDependencies("")).toEqual([]);
    expect(parseDependencies("A1, B2")).toEqual(["A1", "B2"]);
    expect(() => parseDependencies("A-B")).toThrow("input");
    expect(() => parseDependencies("A,B!")).toThrow("input");

    expect(() => solveCpm([act("A", 2, ["B"]), act("B", 3, ["A"])])).toThrow("cycle");
    expect(() => solveCpm([act("A", 2, ["Z"])])).toThrow("input");
    expect(() => solveCpm([act("A", 2, ["A"])])).toThrow("input");
    expect(() => solveCpm([act("A", 2), act("A", 3)])).toThrow("input");
    expect(() => solveCpm([act("A", -1)])).toThrow("input");
    expect(() => solveCpm([])).toThrow("input");
    expect(() => solveCpm([act("A", 2, ["B"]), act("B", 3, ["C"]), act("C", 1, ["A"])])).toThrow("cycle");
    expect(() => solveCpm(Array.from({ length: 21 }, (_, i) => act(String.fromCharCode(65 + (i % 26)), 1)))).toThrow(
      "input",
    );
  });
});
