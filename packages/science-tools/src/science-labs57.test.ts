import { describe, expect, it } from "vitest";
import {
  solveObsFeedback,
  type ObsFeedbackInput,
} from "./index";
import { solveZRootLocus } from "./index";
import { solvePrestress } from "./index";
import { solvePunchMoment } from "./index";
import { solveMultiSource } from "./index";
import { solveForm } from "./index";

describe("obsfeedback-lab: 观测器-状态反馈联合整定", () => {
  const base: ObsFeedbackInput = {
    a11: 0,
    a12: 1,
    a21: -2,
    a22: -3,
    b1: 0,
    b2: 1,
    fbPole1: -4,
    fbPole2: -5,
    obsPole1: -8,
    obsPole2: -9,
  };

  it("Ackermann 极点配置与分离原理闭环响应", () => {
    const r = solveObsFeedback(base);
    expect(r.feedbackGain[0]).toBeCloseTo(18, 9);
    expect(r.feedbackGain[1]).toBeCloseTo(6, 9);
    expect(r.observerGain[0]).toBeCloseTo(14, 9);
    expect(r.observerGain[1]).toBeCloseTo(28, 9);
    expect(r.closedLoopMatrix[1][0]).toBeCloseTo(-20, 9);
    expect(r.observerMatrix[0][0]).toBeCloseTo(-14, 9);
    expect(r.observerMatrix[1][0]).toBeCloseTo(-30, 9);
    expect(r.feedbackPoles[0]!.re + r.feedbackPoles[1]!.re).toBeCloseTo(-9, 9);
    expect(r.feedbackPoles[0]!.re * r.feedbackPoles[1]!.re).toBeCloseTo(20, 9);
    expect(r.observerPoles[0]!.re + r.observerPoles[1]!.re).toBeCloseTo(-17, 9);
    expect(r.observerPoles[0]!.re * r.observerPoles[1]!.re).toBeCloseTo(72, 9);
    expect(r.poleError).toBeLessThan(1e-9);
    expect(r.separated).toBe(true);
    expect(r.feedforwardGain).toBeCloseTo(20, 9);
    expect(r.ideal.overshootPct).toBeLessThan(0.01);
    expect(r.ideal.settlingTimeS).toBeCloseTo(1.31925, 6);
    expect(r.ideal.peakTimeS).toBeNull();
    expect(r.ideal.steadyValue).toBeCloseTo(1, 3);
    expect(r.actual.settlingTimeS).toBeCloseTo(1.50825, 6);
    expect(r.actual.steadyValue).toBeCloseTo(1, 3);
    expect(r.errorSettlingS).toBeCloseTo(0.92025, 6);
    expect(r.simEndS).toBe(3);
    expect(r.points.length).toBeGreaterThan(150);
    expect(r.points[0]).toMatchObject({ t: 0, yIdeal: 0, yActual: 0 });
    expect(r.points[0]!.errNorm).toBeCloseTo(Math.SQRT1_2, 9);
    expect(r.points[r.points.length - 1]!.errNorm).toBeLessThan(1e-6);
  });

  it("慢观测器劣化实际反馈响应，快观测器逼近理想反馈", () => {
    const slow = solveObsFeedback({ ...base, obsPole1: -2, obsPole2: -2.5 });
    expect(slow.observerGain[0]).toBeCloseTo(1.5, 9);
    expect(slow.observerGain[1]).toBeCloseTo(-1.5, 9);
    expect(slow.actual.overshootPct).toBeCloseTo(2.1977606, 3);
    expect(slow.actual.settlingTimeS).toBeCloseTo(1.442, 6);
    expect(slow.errorSettlingS).toBeCloseTo(1.842, 6);
    expect(slow.simEndS).toBe(4);
    const fast = solveObsFeedback({ ...base, obsPole1: -20, obsPole2: -25 });
    expect(fast.errorSettlingS).toBeCloseTo(0.42525, 6);
    expect(fast.actual.overshootPct).toBeLessThan(0.01);
  });

  it("能控/能观性与参数范围校验", () => {
    expect(() => solveObsFeedback({ ...base, a12: 0 })).toThrow("unobservable");
    expect(() => solveObsFeedback({ ...base, b1: 0, b2: 0 })).toThrow("uncontrollable");
    expect(() =>
      solveObsFeedback({ a11: 0, a12: 1, a21: 0, a22: -3, b1: 1, b2: 0, fbPole1: -2, fbPole2: -3, obsPole1: -5, obsPole2: -6 })
    ).toThrow("uncontrollable");
    expect(() => solveObsFeedback({ ...base, fbPole1: 0 })).toThrow("input");
    expect(() => solveObsFeedback({ ...base, obsPole2: -60 })).toThrow("input");
    expect(() => solveObsFeedback({ ...base, a11: Number.NaN })).toThrow("input");
  });
});

describe("zrootlocus-lab: 离散系统 z 平面根轨迹", () => {
  it("一阶惯性积分对象的 ZOH 离散化与临界增益", () => {
    const r = solveZRootLocus({ plantA: 1, sampleTimeS: 0.1, gain: 4 });
    expect(r.b1).toBeCloseTo(0.004837418, 9);
    expect(r.b0).toBeCloseTo(0.0046788402, 9);
    expect(r.d1).toBeCloseTo(-1.904837418, 9);
    expect(r.d0).toBeCloseTo(0.904837418, 9);
    expect(r.criticalGain).toBeCloseTo(20.33892561, 6);
    expect(Math.hypot(r.criticalRoots[0].re, r.criticalRoots[0].im)).toBeCloseTo(1, 9);
    expect(r.criticalRoots[0].im).toBeCloseTo(0.42916782, 6);
    expect(r.stable).toBe(true);
    expect(r.currentRoots[0].re).toBeCloseTo(0.94274387, 6);
    expect(r.currentRoots[0].im).toBeCloseTo(0.18651211, 6);
    expect(r.maxMag).toBeCloseTo(0.96101653, 6);
    expect(r.zeta).toBeCloseTo(0.19949263, 5);
    expect(r.omegaNRadS).toBeCloseTo(1.9932398, 4);
    expect(r.overshootEstPct).toBeCloseTo(52.751363, 4);
    expect(r.overshootPct).toBeCloseTo(52.744158, 3);
    expect(r.peakStep).toBe(16);
    expect(r.settlingTimeS).toBeNull();
    expect(r.response).toHaveLength(81);
    expect(r.response[0]!.y).toBe(0);
    expect(r.response[1]!.y).toBeCloseTo(4 * r.b1, 12);
    expect(r.response[80]!.y).toBeCloseTo(1.0407024, 5);
    // 临界增益两侧的稳定性
    const below = solveZRootLocus({ plantA: 1, sampleTimeS: 0.1, gain: r.criticalGain * 0.999 });
    expect(below.stable).toBe(true);
    const above = solveZRootLocus({ plantA: 1, sampleTimeS: 0.1, gain: r.criticalGain * 1.001 });
    expect(above.stable).toBe(false);
  });

  it("采样周期与对象参数改变临界增益与阻尼", () => {
    const r2 = solveZRootLocus({ plantA: 2, sampleTimeS: 0.5, gain: 1 });
    expect(r2.criticalGain).toBeCloseTo(4.78442238, 5);
    expect(r2.maxMag).toBeCloseTo(Math.SQRT1_2, 9);
    expect(r2.zeta).toBeCloseTo(0.5137879, 5);
    expect(r2.overshootPct).toBeCloseTo(14.62156, 3);
    expect(r2.settlingTimeS).toBeCloseTo(5.5, 9);
    expect(r2.response[80]!.y).toBeCloseTo(1, 9);
    const smallT = solveZRootLocus({ plantA: 2, sampleTimeS: 0.25, gain: 1 });
    expect(smallT.criticalGain).toBeGreaterThan(r2.criticalGain);
  });

  it("不稳定增益、零增益与参数校验", () => {
    const unstable = solveZRootLocus({ plantA: 1, sampleTimeS: 0.1, gain: 25 });
    expect(unstable.stable).toBe(false);
    expect(unstable.maxMag).toBeGreaterThan(1);
    expect(unstable.zeta).toBeNull();
    expect(unstable.response).toHaveLength(0);
    expect(unstable.overshootPct).toBeNull();
    const zero = solveZRootLocus({ plantA: 1, sampleTimeS: 0.1, gain: 0 });
    expect(zero.stable).toBe(false);
    expect(zero.currentRoots[0].re).toBeCloseTo(1, 9);
    expect(() => solveZRootLocus({ plantA: 0.05, sampleTimeS: 0.1, gain: 1 })).toThrow("input");
    expect(() => solveZRootLocus({ plantA: 1, sampleTimeS: 0.005, gain: 1 })).toThrow("input");
    expect(() => solveZRootLocus({ plantA: 1, sampleTimeS: 0.1, gain: -1 })).toThrow("input");
  });
});

describe("prestress-lab: 预应力混凝土受弯构件", () => {
  const base = {
    bMm: 300,
    hMm: 800,
    apMm2: 800,
    fpyMpa: 1320,
    sigmaConMpa: 1200,
    sigmaLossMpa: 200,
    eccentricityMm: 200,
    fcMpa: 30,
    ftkMpa: 2.2,
    momentKnm: 350,
  };

  it("截面几何、有效预应力、消压/开裂弯矩与承载力", () => {
    const r = solvePrestress(base);
    expect(r.areaMm2).toBe(240000);
    expect(r.modulusMm3).toBeCloseTo(32000000, 3);
    expect(r.inertiaMm4).toBeCloseTo(1.28e10, 0);
    expect(r.sigmaPeMpa).toBe(1000);
    expect(r.npKn).toBeCloseTo(800, 9);
    expect(r.sigmaPcBottomMpa).toBeCloseTo(25 / 3, 9);
    expect(r.sigmaPcTopMpa).toBeCloseTo(-5 / 3, 9);
    expect(r.decompressionMomentKnm).toBeCloseTo(266.6666667, 7);
    expect(r.crackingMomentKnm).toBeCloseTo(389.8666667, 6);
    expect(r.serviceBottomMpa).toBeCloseTo(-2.6041667, 7);
    expect(r.serviceTopMpa).toBeCloseTo(9.2708333, 7);
    expect(r.elasticTensionMpa).toBeCloseTo(2.6041667, 7);
    expect(r.h0Mm).toBe(600);
    expect(r.xMm).toBeCloseTo(117.3333333, 7);
    expect(r.xRatio).toBeCloseTo(0.1955556, 6);
    expect(r.muKnm).toBeCloseTo(571.648, 6);
    expect(r.util).toBeCloseTo(350 / 571.648, 9);
    expect(r.crackOk).toBe(true);
    expect(r.flexureOk).toBe(true);
    expect(r.pass).toBe(true);
  });

  it("超过开裂弯矩与超过承载力分别判为不满足", () => {
    const crack = solvePrestress({ ...base, momentKnm: 400 });
    expect(crack.crackOk).toBe(false);
    expect(crack.flexureOk).toBe(true);
    expect(crack.pass).toBe(false);
    expect(crack.elasticTensionMpa).toBeCloseTo(4.1666667, 7);
    const fail = solvePrestress({ ...base, momentKnm: 900 });
    expect(fail.crackOk).toBe(false);
    expect(fail.flexureOk).toBe(false);
    expect(fail.util).toBeCloseTo(1.5743954, 5);
    expect(fail.serviceBottomMpa).toBeCloseTo(-19.7916667, 6);
  });

  it("负偏心距（预应力筋位于截面上部）与参数校验", () => {
    const neg = solvePrestress({ ...base, eccentricityMm: -150, momentKnm: 100 });
    expect(neg.sigmaPcBottomMpa).toBeCloseTo(-0.4166667, 7);
    expect(neg.sigmaPcTopMpa).toBeCloseTo(7.0833333, 7);
    expect(neg.h0Mm).toBe(250);
    expect(neg.muKnm).toBeCloseTo(202.048, 6);
    expect(neg.flexureOk).toBe(true);
    expect(() => solvePrestress({ ...base, sigmaLossMpa: 1200 })).toThrow("input");
    expect(() => solvePrestress({ ...base, eccentricityMm: 400 })).toThrow("input");
    expect(() => solvePrestress({ ...base, hMm: 200 })).toThrow("input");
    expect(() => solvePrestress({ ...base, momentKnm: -1 })).toThrow("input");
  });
});

describe("punchmoment-lab: 冲切不平衡弯矩", () => {
  const base = {
    c1Mm: 400,
    c2Mm: 400,
    dMm: 200,
    fcMpa: 30,
    vuKn: 400,
    muKnm: 80,
    phi: 0.75,
    alphaS: 40,
  };

  it("轴心剪力与不平衡弯矩叠加的偏心剪应力", () => {
    const r = solvePunchMoment(base);
    expect(r.b1Mm).toBe(600);
    expect(r.b2Mm).toBe(600);
    expect(r.boMm).toBe(2400);
    expect(r.beta).toBe(1);
    expect(r.vcTerms.one).toBeCloseTo(1.8074844, 6);
    expect(r.vcTerms.two).toBeCloseTo(2.7933850, 6);
    expect(r.vcTerms.three).toBeCloseTo(2.4245852, 6);
    expect(r.vcMpa).toBeCloseTo(1.8074844, 6);
    expect(r.phiVcMpa).toBeCloseTo(1.3556133, 6);
    expect(r.gammaV).toBeCloseTo(0.4, 9);
    expect(r.gammaM).toBeCloseTo(0.6, 9);
    expect(r.jcMm4).toBeCloseTo(29600000000, 0);
    expect(r.stressDirectMpa).toBeCloseTo(5 / 6, 9);
    expect(r.stressMomentMpa).toBeCloseTo(0.3243243, 7);
    expect(r.vMaxMpa).toBeCloseTo(1.1576577, 7);
    expect(r.vMinMpa).toBeCloseTo(0.5090090, 7);
    expect(r.util).toBeCloseTo(0.8539734, 6);
    expect(r.pass).toBe(true);
  });

  it("无弯矩退化、超限与边柱/大柱情形", () => {
    const noM = solvePunchMoment({ ...base, muKnm: 0 });
    expect(noM.vMaxMpa).toBeCloseTo(5 / 6, 9);
    expect(noM.vMinMpa).toBeCloseTo(5 / 6, 9);
    expect(noM.util).toBeCloseTo(0.6147279, 6);
    expect(noM.pass).toBe(true);
    const fail = solvePunchMoment({ ...base, vuKn: 500, muKnm: 200 });
    expect(fail.vMaxMpa).toBeCloseTo(1.8524775, 6);
    expect(fail.util).toBeCloseTo(1.3665235, 5);
    expect(fail.pass).toBe(false);
    const edge = solvePunchMoment({ ...base, c1Mm: 300, c2Mm: 500, alphaS: 30, muKnm: 60 });
    expect(edge.b1Mm).toBe(500);
    expect(edge.b2Mm).toBe(700);
    expect(edge.beta).toBeCloseTo(5 / 3, 9);
    expect(edge.vcMpa).toBeCloseTo(1.8074844, 6);
    expect(edge.gammaV).toBeCloseTo(0.3603832, 6);
    expect(edge.jcMm4).toBeCloseTo(2.2333333e10, -6);
    expect(edge.vMaxMpa).toBeCloseTo(1.0753818, 6);
    expect(edge.util).toBeCloseTo(0.7932806, 6);
    const large = solvePunchMoment({ ...base, c1Mm: 1200, c2Mm: 500, dMm: 300, fcMpa: 40, alphaS: 20 });
    expect(large.beta).toBeCloseTo(2.4, 9);
    expect(large.vcMpa).toBeCloseTo(1.7345780, 6);
    expect(large.util).toBeCloseTo(0.2722106, 6);
  });

  it("参数校验", () => {
    expect(() => solvePunchMoment({ ...base, vuKn: 0 })).toThrow("input");
    expect(() => solvePunchMoment({ ...base, phi: 0.5 })).toThrow("input");
    expect(() => solvePunchMoment({ ...base, alphaS: 50 })).toThrow("input");
    expect(() => solvePunchMoment({ ...base, dMm: 50 })).toThrow("input");
    expect(() => solvePunchMoment({ ...base, muKnm: -5 })).toThrow("input");
  });
});

describe("multisource-lab: 多水源环状管网", () => {
  const sym = {
    h1M: 60,
    h2M: 60,
    q3Lps: 60,
    q4Lps: 60,
    r13: 0.01,
    r14: 0.01,
    r23: 0.01,
    r24: 0.01,
    r34: 0.02,
  };

  it("等水头对称管网解析解", () => {
    const r = solveMultiSource(sym);
    expect(r.converged).toBe(true);
    expect(r.h3M).toBeCloseTo(51, 8);
    expect(r.h4M).toBeCloseTo(51, 8);
    expect(r.flows.q13).toBeCloseTo(30, 8);
    expect(r.flows.q14).toBeCloseTo(30, 8);
    expect(r.flows.q23).toBeCloseTo(30, 8);
    expect(r.flows.q24).toBeCloseTo(30, 8);
    expect(Math.abs(r.flows.q34)).toBeLessThan(1e-6);
    expect(r.qSource1Lps).toBeCloseTo(60, 8);
    expect(r.qSource2Lps).toBeCloseTo(60, 8);
    expect(r.totalSupplyLps).toBeCloseTo(120, 8);
    expect(r.totalDemandLps).toBe(120);
    expect(r.iterations).toBeLessThan(30);
    expect(r.source1Backflow).toBe(false);
    expect(r.source2Backflow).toBe(false);
    expect(r.minHeadNode).toBe(3);
    expect(r.minHeadM).toBeCloseTo(51, 8);
  });

  it("不等水头管网按水头差重新分配水源供水", () => {
    const r = solveMultiSource({ ...sym, h1M: 65, h2M: 50 });
    expect(r.h3M).toBeCloseTo(46.9375, 8);
    expect(r.h4M).toBeCloseTo(46.9375, 8);
    expect(r.flows.q13).toBeCloseTo(42.5, 8);
    expect(r.flows.q23).toBeCloseTo(17.5, 8);
    expect(r.qSource1Lps).toBeCloseTo(85, 8);
    expect(r.qSource2Lps).toBeCloseTo(35, 8);
    expect(Math.abs(r.flows.q34)).toBeLessThan(1e-6);
    // 能量方程校验：每管 h = R q|q| = H_i − H_j
    expect(r.headLosses.q13).toBeCloseTo(65 - r.h3M, 8);
    expect(r.headLosses.q13).toBeCloseTo(0.01 * 42.5 * 42.5, 8);
    expect(r.headLosses.q23).toBeCloseTo(50 - r.h3M, 8);
  });

  it("高水头水源向低水头水源倒灌", () => {
    const r = solveMultiSource({ h1M: 45, h2M: 75, q3Lps: 5, q4Lps: 5, r13: 0.05, r14: 0.05, r23: 0.05, r24: 0.05, r34: 0.001 });
    expect(r.converged).toBe(true);
    expect(r.h3M).toBeCloseTo(55.71521587, 6);
    expect(r.h4M).toBeCloseTo(55.71521587, 6);
    expect(r.flows.q13).toBeCloseTo(-14.6391365, 5);
    expect(r.qSource1Lps).toBeCloseTo(-29.278273, 5);
    expect(r.qSource2Lps).toBeCloseTo(39.278273, 5);
    expect(r.source1Backflow).toBe(true);
    expect(r.source2Backflow).toBe(false);
    expect(r.totalSupplyLps).toBeCloseTo(r.totalDemandLps, 6);
  });

  it("非对称需求产生 3–4 连管流量并满足连续性", () => {
    const r = solveMultiSource({ ...sym, q3Lps: 0, q4Lps: 100 });
    expect(r.h3M).toBeCloseTo(58.4375, 8);
    expect(r.h4M).toBeCloseTo(45.9375, 8);
    expect(r.flows.q13).toBeCloseTo(12.5, 8);
    expect(r.flows.q14).toBeCloseTo(37.5, 8);
    expect(r.flows.q34).toBeCloseTo(25, 8);
    expect(Math.abs(r.flows.q13 + r.flows.q23 - r.flows.q34 - 0)).toBeLessThan(1e-7);
    expect(Math.abs(r.flows.q14 + r.flows.q24 + r.flows.q34 - 100)).toBeLessThan(1e-7);
    const heavy = solveMultiSource({ ...sym, q3Lps: 200, q4Lps: 150, r13: 0.02, r14: 0.02, r23: 0.02, r24: 0.02, r34: 0.02 });
    expect(heavy.converged).toBe(true);
    expect(heavy.h3M).toBeCloseTo(-98.0872173, 4);
    expect(heavy.h4M).toBeCloseTo(-88.2419093, 4);
    expect(heavy.flows.q34).toBeCloseTo(-22.1870548, 4);
    expect(heavy.qSource1Lps).toBeCloseTo(175, 4);
    expect(heavy.minHeadNode).toBe(3);
  });

  it("参数校验", () => {
    expect(() => solveMultiSource({ ...sym, q3Lps: 0, q4Lps: 0 })).toThrow("input");
    expect(() => solveMultiSource({ ...sym, h1M: 1 })).toThrow("input");
    expect(() => solveMultiSource({ ...sym, r34: 0 })).toThrow("input");
    expect(() => solveMultiSource({ ...sym, q3Lps: -5 })).toThrow("input");
  });
});

describe("form-lab: 结构可靠度 FORM 与灵敏度", () => {
  it("正态变量时 FORM 与中心点法一致", () => {
    const r = solveForm({ muR: 100, covR: 0.1, muS: 60, covS: 0.15, dist: "normal" });
    expect(r.beta).toBeCloseTo(2.9731766, 6);
    expect(r.betaCenter).toBeCloseTo(r.beta, 9);
    expect(r.pf).toBeCloseTo(0.001473674, 8);
    expect(r.solver).toBe("hlrf");
    expect(r.iterations).toBeLessThan(10);
    expect(r.designR).toBeCloseTo(77.9005525, 5);
    expect(r.designS).toBeCloseTo(77.9005525, 5);
    expect(r.designR - r.designS).toBeCloseTo(0, 9);
    expect(r.uStar[0]).toBeCloseTo(-2.2099448, 5);
    expect(r.uStar[1]).toBeCloseTo(1.9889503, 5);
    expect(r.alpha[0]).toBeCloseTo(-0.7432941, 6);
    expect(r.alpha[1]).toBeCloseTo(0.6689647, 6);
    expect(r.importancePct[0]).toBeCloseTo(55.2486188, 4);
    expect(r.importancePct[1]).toBeCloseTo(44.7513812, 4);
    expect(r.sensitivity.dMuR).toBeCloseTo(0.0743294, 5);
    expect(r.sensitivity.dMuS).toBeCloseTo(-0.0743294, 5);
    expect(r.sensitivity.dSigmaR).toBeCloseTo(-0.1642639, 4);
    expect(r.sensitivity.dSigmaS).toBeCloseTo(-0.1478375, 4);
    expect(r.curve).toHaveLength(81);
  });

  it("对数正态变量时 FORM 与中心点法出现差异", () => {
    const r = solveForm({ muR: 120, covR: 0.15, muS: 80, covS: 0.2, dist: "lognormal" });
    expect(r.beta).toBeCloseTo(1.6695975, 5);
    expect(r.betaCenter).toBeCloseTo(1.6609096, 5);
    expect(r.pf).toBeCloseTo(0.04749951, 6);
    expect(r.designR - r.designS).toBeCloseTo(0, 7);
    expect(r.designR).toBeCloseTo(102.15896, 3);
    expect(r.solver).toBe("hlrf");
    expect(r.alpha[0]!).toBeCloseTo(-0.6016372, 5);
    expect(r.alpha[1]!).toBeCloseTo(0.7987695, 5);
    expect(r.alpha[0]! ** 2 + r.alpha[1]! ** 2).toBeCloseTo(1, 9);
    const wide = solveForm({ muR: 100, covR: 0.3, muS: 30, covS: 0.4, dist: "lognormal" });
    expect(wide.beta).toBeCloseTo(2.5499879, 5);
    expect(wide.betaCenter).toBeCloseTo(2.1664456, 5);
    expect(wide.beta - wide.betaCenter).toBeGreaterThan(0.3);
  });

  it("高可靠度与低可靠度算例", () => {
    const high = solveForm({ muR: 200, covR: 0.1, muS: 80, covS: 0.15, dist: "normal" });
    expect(high.beta).toBeCloseTo(5.1449576, 5);
    expect(high.pf).toBeCloseTo(1.3379e-7, 9);
    expect(high.importancePct[0]).toBeCloseTo(73.5294118, 4);
    const near = solveForm({ muR: 100, covR: 0.15, muS: 80, covS: 0.2, dist: "normal" });
    expect(near.beta).toBeCloseTo(0.9119215, 6);
    expect(near.pf).toBeCloseTo(0.1809050, 6);
    expect(near.uRange).toBeLessThanOrEqual(1.5 + 1e-9);
  });

  it("参数校验", () => {
    expect(() => solveForm({ muR: 50, covR: 0.1, muS: 60, covS: 0.1, dist: "normal" })).toThrow("input");
    expect(() => solveForm({ muR: 100, covR: 0.7, muS: 60, covS: 0.1, dist: "normal" })).toThrow("input");
    expect(() => solveForm({ muR: 100, covR: 0.1, muS: 60, covS: 0.1, dist: "weibull" as never })).toThrow("input");
  });
});
