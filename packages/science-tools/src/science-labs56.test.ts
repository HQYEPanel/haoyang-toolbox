import { describe, expect, it } from "vitest";
import {
  solveJointPanel,
  solveMonteCarlo,
  solvePoincare,
  solveRankine,
  solveTorsion,
  solveVehicle,
  vehicleGainSweep,
  type JointPanelInput,
  type MonteCarloInput,
  type PoincareInput,
  type RankineInput,
  type TorsionInput,
  type VehicleInput,
} from "./index";

const torBase: TorsionInput = {
  mode: "pure",
  bMm: 300, hMm: 500, coverMm: 30, h0Mm: 460,
  ftMpa: 1.43, fcMpa: 14.3, fyvMpa: 270, fyMpa: 360,
  stirrupAreaMm2: 78.5, stirrupSpacingMm: 150, longAreaMm2: 804,
  torqueKnm: 22, shearKn: 0,
};

describe("torsion-lab", () => {
  it("pure torsion passes with valid reinforcement", () => {
    const r = solveTorsion(torBase);
    expect(r.wtMm3).toBeCloseTo(18e6, 3);
    expect(r.acorMm2).toBeCloseTo(105600, 3);
    expect(r.ucorMm).toBeCloseTo(1360, 3);
    expect(r.zeta).toBeCloseTo(1.50618, 4);
    expect(r.zetaClamped).toBe(false);
    expect(r.tCrKnm).toBeCloseTo(18.018, 3);
    expect(r.tConcreteKnm).toBeCloseTo(9.009, 3);
    expect(r.tSteelKnm).toBeCloseTo(21.9749, 3);
    expect(r.tCapacityKnm).toBeCloseTo(30.9839, 3);
    expect(r.tLimitKnm).toBeCloseTo(51.48, 3);
    expect(r.tUtil).toBeCloseTo(0.710047, 5);
    expect(r.betaT).toBeNull();
    expect(r.vUtil).toBeNull();
    expect(r.util).toBeCloseTo(0.710047, 5);
    expect(r.rhoSv).toBeCloseTo(0.00174444, 6);
    expect(r.rhoSvMin).toBeCloseTo(0.00148296, 6);
    // 纯扭按 T/(V b) 上限 2：ρtl,min = 0.6·√2·ft/fy = 0.0033705
    expect(r.rhoTlMin).toBeCloseTo(0.00337054, 6);
    expect(r.rebarOk).toBe(true);
    expect(r.sectionOk).toBe(true);
    expect(r.pass).toBe(true);
  });

  it("pure torsion overload fails", () => {
    const r = solveTorsion({ ...torBase, torqueKnm: 36 });
    expect(r.tUtil).toBeCloseTo(1.16190, 4);
    expect(r.pass).toBe(false);
    expect(r.controlling).toBe("torsion");
  });

  it("shear-torsion with betaT = 1 is shear-controlled", () => {
    const r = solveTorsion({ ...torBase, mode: "shearTorsion", stirrupSpacingMm: 120, longAreaMm2: 1256, torqueKnm: 25, shearKn: 180 });
    expect(r.betaT).toBeCloseTo(1, 6);
    expect(r.zeta).toBeCloseTo(1.88235, 4);
    expect(r.zetaEff).toBeCloseTo(1.7, 6);
    expect(r.zetaClamped).toBe(true);
    expect(r.tCapacityKnm).toBeCloseTo(38.1915, 3);
    expect(r.tUtil).toBeCloseTo(0.65460, 4);
    expect(r.vConcreteKn).toBeCloseTo(69.069, 3);
    expect(r.vSteelKn).toBeCloseTo(162.495, 3);
    expect(r.vCapacityKn).toBeCloseTo(231.564, 3);
    expect(r.vUtil).toBeCloseTo(0.77732, 4);
    expect(r.util).toBeCloseTo(0.77732, 4);
    expect(r.controlling).toBe("shear");
    // T/(V b) = 25000/(180·300) = 0.46296，ρtl,min = 0.6·√0.46296·1.43/360
    expect(r.rhoTlMin).toBeCloseTo(0.00162165, 6);
    expect(r.pass).toBe(true);
  });

  it("shear-torsion concrete reduction betaT below 1", () => {
    const r = solveTorsion({ ...torBase, mode: "shearTorsion", stirrupSpacingMm: 100, torqueKnm: 15, shearKn: 260 });
    expect(r.betaT).toBeCloseTo(0.70408, 4);
    expect(r.tConcreteKnm).toBeCloseTo(6.34307, 4);
    // GB 50010 式 6.4.8-1：Vc = 0.7 (1.5 − βt) ft b h0
    expect(r.vConcreteKn).toBeCloseTo(109.94657, 3);
    expect(r.vSteelKn).toBeCloseTo(194.994, 3);
    expect(r.vCapacityKn).toBeCloseTo(304.94057, 3);
    expect(r.vUtil).toBeCloseTo(0.85263, 4);
    expect(r.rhoTlMin).toBeCloseTo(0.00104516, 6);
    expect(r.pass).toBe(true);
  });

  it("pure torsion enforces the minimum longitudinal ratio", () => {
    const r = solveTorsion({ ...torBase, longAreaMm2: 300 });
    expect(r.rhoTl).toBeCloseTo(0.002, 6);
    expect(r.rhoTlMin).toBeCloseTo(0.00337054, 6);
    expect(r.rebarOk).toBe(false);
    expect(r.pass).toBe(false);
  });

  it("insufficient stirrups and overload fail", () => {
    const r = solveTorsion({ ...torBase, mode: "shearTorsion", stirrupSpacingMm: 200, stirrupAreaMm2: 50.3, longAreaMm2: 402, torqueKnm: 60, shearKn: 320 });
    expect(r.rebarOk).toBe(false);
    expect(r.sectionOk).toBe(true);
    expect(r.util).toBeCloseTo(3.03323, 4);
    expect(r.pass).toBe(false);
  });

  it("rejects invalid section, cover and negative torque", () => {
    expect(() => solveTorsion({ ...torBase, bMm: 100 })).toThrow("input");
    expect(() => solveTorsion({ ...torBase, coverMm: 10 })).toThrow("input");
    expect(() => solveTorsion({ ...torBase, torqueKnm: 0 })).toThrow("input");
    expect(() => solveTorsion({ ...torBase, mode: "shearTorsion", shearKn: 0 })).toThrow("input");
    expect(() => solveTorsion({ ...torBase, h0Mm: 500 })).toThrow("input");
  });
});

const jpBase: JointPanelInput = {
  m1Knm: 300, m2Knm: 200, beamDepthMm: 600, columnDepthMm: 500,
  webThicknessMm: 12, columnShearKn: 100, fyMpa: 355,
  stiffened: false, stiffenerAreaMm2: 0,
};

describe("jointpanel-lab", () => {
  it("unstiffened panel passes", () => {
    const r = solveJointPanel(jpBase);
    expect(r.demandKn).toBeCloseTo(733.3333, 3);
    expect(r.unstiffenedCapacityKn).toBeCloseTo(1150.2, 3);
    expect(r.shearYieldMpa).toBeCloseTo(213, 6);
    expect(r.shearStressMpa).toBeCloseTo(122.2222, 3);
    expect(r.needStiffener).toBe(false);
    expect(r.stiffenerReqMm2).toBeCloseTo(0, 6);
    expect(r.util).toBeCloseTo(0.63757, 4);
    expect(r.pass).toBe(true);
    expect(r.sweep.length).toBe(41);
  });

  it("unstiffened panel fails and requires stiffeners", () => {
    const r = solveJointPanel({ ...jpBase, m1Knm: 600, m2Knm: 400 });
    expect(r.demandKn).toBeCloseTo(1566.6667, 3);
    expect(r.shearStressMpa).toBeCloseTo(261.1111, 3);
    expect(r.needStiffener).toBe(true);
    expect(r.stiffenerReqMm2).toBeCloseTo(813.1455, 3);
    expect(r.util).toBeCloseTo(1.36208, 4);
    expect(r.pass).toBe(false);
  });

  it("sufficient stiffeners restore capacity", () => {
    const r = solveJointPanel({ ...jpBase, m1Knm: 600, m2Knm: 400, stiffened: true, stiffenerAreaMm2: 1200 });
    expect(r.stiffenedLimitKn).toBeCloseTo(2556, 3);
    expect(r.designCapacityKn).toBeCloseTo(1704, 3);
    expect(r.stiffenerOk).toBe(true);
    expect(r.util).toBeCloseTo(0.91941, 4);
    expect(r.pass).toBe(true);
  });

  it("insufficient stiffener area fails", () => {
    const r = solveJointPanel({ ...jpBase, m1Knm: 600, m2Knm: 400, stiffened: true, stiffenerAreaMm2: 100 });
    expect(r.stiffenerOk).toBe(false);
    expect(r.util).toBeCloseTo(1.19274, 4);
    expect(r.pass).toBe(false);
  });

  it("higher steel grade reduces stiffener requirement", () => {
    const r = solveJointPanel({ ...jpBase, m1Knm: 600, m2Knm: 400, fyMpa: 470, stiffened: true, stiffenerAreaMm2: 400 });
    expect(r.stiffenerReqMm2).toBeCloseTo(0, 6);
    expect(r.util).toBeCloseTo(0.83333, 4);
    expect(r.pass).toBe(true);
  });

  it("rejects negative or zero net panel shear", () => {
    expect(() => solveJointPanel({ ...jpBase, m1Knm: 0, m2Knm: 0, columnShearKn: 100 })).toThrow("input");
    expect(() => solveJointPanel({ ...jpBase, webThicknessMm: 2 })).toThrow("input");
  });
});

const vehBase: VehicleInput = {
  massKg: 1500, izKgM2: 2500, aM: 1.2, bM: 1.5,
  cfNrad: 110000, crNrad: 80000, speedMs: 25, steerDeg: 2, durationS: 6,
};

describe("vehicledyn-lab", () => {
  it("understeer sedan default", () => {
    const r = solveVehicle(vehBase);
    expect(r.traceA).toBeCloseTo(-10.48107, 4);
    expect(r.detA).toBeCloseTo(22.57152, 4);
    expect(r.omegaN).toBeCloseTo(4.75095, 4);
    expect(r.zeta).toBeCloseTo(1.10305, 4);
    expect(r.stable).toBe(true);
    expect(r.understeerK).toBeCloseTo(0.000757576, 7);
    expect(r.steeringType).toBe("understeer");
    expect(r.characteristicSpeedMs).toBeCloseTo(59.69925, 4);
    expect(r.criticalSpeedMs).toBeNull();
    expect(r.yawRateSs).toBeCloseTo(0.391942, 5);
    expect(r.yawGainSs).toBeCloseTo(11.22831, 4);
    expect(r.betaDegSs).toBeCloseTo(-3.32732, 4);
    expect(r.radiusSs).toBeCloseTo(63.78496, 3);
    expect(r.lateralAccSs).toBeCloseTo(9.79855, 3);
    expect(r.overshootPct).toBeCloseTo(0, 4);
    expect(r.riseTimeS).toBeCloseTo(0.6, 3);
    expect(r.settleTimeS).toBeCloseTo(1.12, 3);
    expect(r.samples.length).toBe(151);
  });

  it("neutral steering has zero understeer gradient", () => {
    const r = solveVehicle({ ...vehBase, cfNrad: 100000, crNrad: 80000 });
    expect(Math.abs(r.understeerK)).toBeLessThan(1e-12);
    expect(r.steeringType).toBe("neutral");
    expect(r.characteristicSpeedMs).toBeNull();
    expect(r.criticalSpeedMs).toBeNull();
    expect(r.yawGainSs).toBeCloseTo(9.259259, 4);
    expect(r.zeta).toBeCloseTo(1.00074, 4);
  });

  it("oversteer vehicle has critical speed and transient overshoot", () => {
    const r = solveVehicle({ ...vehBase, cfNrad: 70000, crNrad: 90000, speedMs: 20 });
    expect(r.steeringType).toBe("oversteer");
    expect(r.criticalSpeedMs).toBeCloseTo(24.5021, 4);
    expect(r.characteristicSpeedMs).toBeNull();
    expect(r.overshootPct).toBeCloseTo(5.92169, 4);
    expect(r.yawRateSs).toBeCloseTo(0.155177, 5);
    expect(r.settleTimeS).toBeCloseTo(0.68, 3);
  });

  it("low speed and high speed gains", () => {
    const slow = solveVehicle({ ...vehBase, speedMs: 10 });
    const fast = solveVehicle({ ...vehBase, speedMs: 32 });
    expect(slow.yawGainSs).toBeCloseTo(3.81062, 4);
    expect(slow.riseTimeS).toBeCloseTo(0.16, 3);
    expect(fast.yawGainSs).toBeCloseTo(16.62992, 4);
    expect(fast.betaDegSs).toBeCloseTo(-7.27095, 3);
    expect(fast.settleTimeS).toBeCloseTo(1.88, 3);
  });

  it("gain sweep increases toward characteristic speed and flips sign beyond", () => {
    const pts = vehicleGainSweep(vehBase, 40);
    expect(pts.length).toBe(41);
    expect(pts[0]!.yawGain).toBeLessThan(pts[20]!.yawGain);
    const beyond = pts.find((p) => p.speedMs > 59.69925)!;
    expect(beyond.yawGain).toBeLessThan(0);
    expect(beyond.stable).toBe(false);
  });

  it("negative steering mirrors response and metrics", () => {
    const pos = solveVehicle(vehBase);
    const neg = solveVehicle({ ...vehBase, steerDeg: -2 });
    expect(neg.yawRateSs).toBeCloseTo(-pos.yawRateSs, 6);
    expect(neg.peakYawRate).toBeCloseTo(-pos.peakYawRate, 6);
    expect(neg.overshootPct).toBeCloseTo(pos.overshootPct, 4);
    expect(neg.riseTimeS).toBeCloseTo(pos.riseTimeS!, 6);
    expect(neg.settleTimeS).toBeCloseTo(pos.settleTimeS!, 6);
    expect(neg.overshootPct).toBeCloseTo(0, 4);
    const overNeg = solveVehicle({ ...vehBase, cfNrad: 70000, crNrad: 90000, speedMs: 20, steerDeg: -2 });
    expect(overNeg.yawRateSs).toBeLessThan(0);
    expect(overNeg.overshootPct).toBeCloseTo(5.92169, 4);
    expect(overNeg.settleTimeS).toBeCloseTo(0.68, 3);
  });

  it("rejects zero steering or excessive speed", () => {
    expect(() => solveVehicle({ ...vehBase, steerDeg: 0 })).toThrow("input");
    expect(() => solveVehicle({ ...vehBase, speedMs: 80 })).toThrow("input");
  });
});

const mcBase: MonteCarloInput = {
  muR: 120, covR: 0.15, muS: 80, covS: 0.2,
  dist: "normal", samples: 20000, seed: 20261228,
};

describe("montecarlo-lab", () => {
  it("normal safe case matches analytic reliability", () => {
    const r = solveMonteCarlo(mcBase);
    expect(r.failures).toBe(954);
    expect(r.pfMc).toBeCloseTo(0.0477, 6);
    expect(r.betaMc).toBeCloseTo(1.66758, 4);
    expect(r.pfExact).toBeCloseTo(0.0483658, 6);
    expect(r.betaExact).toBeCloseTo(1.66091, 4);
    expect(Math.abs(r.betaError!)).toBeLessThan(0.02);
    expect(r.ciLow).toBeCloseTo(0.044832, 5);
    expect(r.ciHigh).toBeCloseTo(0.050742, 5);
    expect(r.gMean).toBeCloseTo(39.91893, 3);
    expect(r.gStd).toBeCloseTo(23.88576, 3);
    expect(r.rSampleMean).toBeCloseTo(119.89942, 3);
    expect(r.sSampleMean).toBeCloseTo(79.98049, 3);
    expect(r.bins.length).toBe(24);
    expect(r.zeroInRange).toBe(true);
  });

  it("normal near-mean and failure-dominated cases", () => {
    const near = solveMonteCarlo({ ...mcBase, muR: 100, covR: 0.2, muS: 90, covS: 0.25, seed: 42 });
    expect(near.failures).toBe(7486);
    expect(near.betaExact).toBeCloseTo(0.33218, 4);
    expect(near.betaMc).toBeCloseTo(0.32049, 4);
    const fail = solveMonteCarlo({ ...mcBase, muR: 100, covR: 0.25, muS: 130, covS: 0.2, seed: 12345 });
    expect(fail.failures).toBe(15873);
    expect(fail.betaExact).toBeCloseTo(-0.83173, 4);
    expect(fail.betaMc).toBeCloseTo(-0.81915, 4);
  });

  it("lognormal distribution uses log-space beta", () => {
    const r = solveMonteCarlo({ ...mcBase, dist: "lognormal", seed: 777 });
    expect(r.failures).toBe(932);
    expect(r.betaExact).toBeCloseTo(1.66960, 4);
    expect(r.betaMc).toBeCloseTo(1.67875, 4);
    expect(r.rSampleMean).toBeCloseTo(120.06535, 3);
    expect(r.sSampleMean).toBeCloseTo(79.88979, 3);
  });

  it("is deterministic for the same seed", () => {
    const a = solveMonteCarlo(mcBase);
    const b = solveMonteCarlo(mcBase);
    expect(a.failures).toBe(b.failures);
    expect(a.gMean).toBe(b.gMean);
    expect(a.bins.map((x) => x.count)).toEqual(b.bins.map((x) => x.count));
  });

  it("rejects invalid sample counts, seed and coefficients", () => {
    expect(() => solveMonteCarlo({ ...mcBase, samples: 50 })).toThrow("input");
    expect(() => solveMonteCarlo({ ...mcBase, seed: 0 })).toThrow("input");
    expect(() => solveMonteCarlo({ ...mcBase, covR: 0 })).toThrow("input");
    expect(() => solveMonteCarlo({ ...mcBase, muR: -10 })).toThrow("input");
  });
});

const rkBase: RankineInput = {
  boilerMpa: 4, condenserMpa: 0.01, inletTempC: 500,
  turbineEff: 0.85, pumpEff: 0.8, massFlowKgs: 100,
};

describe("rankine-lab", () => {
  it("standard subcritical reheat-free cycle", () => {
    const r = solveRankine(rkBase);
    expect(r.pumpWorkKjkg).toBeCloseTo(5.037375, 5);
    expect(r.turbineWorkKjkg).toBeCloseTo(969.42576, 3);
    expect(r.netWorkKjkg).toBeCloseTo(964.38838, 3);
    expect(r.heatInKjkg).toBeCloseTo(3123.23463, 3);
    expect(r.efficiency).toBeCloseTo(0.3087787, 6);
    expect(r.powerKw).toBeCloseTo(96438.838, 2);
    expect(r.steamRateKgkwh).toBeCloseTo(3.732936, 5);
    expect(r.heatRateKjkwh).toBeCloseTo(11658.835, 2);
    expect(r.exhaustQuality).toBeCloseTo(0.90249, 5);
    expect(r.isentropicQuality).toBeCloseTo(0.830973, 5);
    expect(r.states.map((s) => s.enthalpyKjkg)).toEqual([
      191.8, 196.837375, 3320.072, 2350.646243381966,
    ]);
    expect(r.dome.length).toBe(49);
  });

  it("low pressure and high superheat cycles", () => {
    const low = solveRankine({ ...rkBase, boilerMpa: 2, inletTempC: 400, turbineEff: 0.82, pumpEff: 0.75, massFlowKgs: 50 });
    expect(low.efficiency).toBeCloseTo(0.2634908, 6);
    expect(low.exhaustQuality).toBeCloseTo(0.92222, 5);
    expect(low.powerKw).toBeCloseTo(39461.295, 2);
    const high = solveRankine({ ...rkBase, boilerMpa: 8, condenserMpa: 0.005, inletTempC: 560, turbineEff: 0.88, pumpEff: 0.85, massFlowKgs: 150 });
    expect(high.efficiency).toBeCloseTo(0.3633229, 6);
    expect(high.exhaustQuality).toBeCloseTo(0.83084, 5);
    expect(high.powerKw).toBeCloseTo(172320.056, 1);
  });

  it("ideal cycle has equal isentropic and actual exhaust quality", () => {
    const r = solveRankine({ ...rkBase, boilerMpa: 3, condenserMpa: 0.02, inletTempC: 450, turbineEff: 1, pumpEff: 1, massFlowKgs: 20 });
    expect(r.efficiency).toBeCloseTo(0.3228403, 6);
    expect(r.exhaustQuality).toBeCloseTo(r.isentropicQuality!, 8);
    expect(r.pumpWorkKjkg).toBeCloseTo(3.03066, 5);
  });

  it("high backpressure exhaust becomes superheated", () => {
    const r = solveRankine({ ...rkBase, boilerMpa: 1, condenserMpa: 0.2, inletTempC: 300, turbineEff: 0.8, pumpEff: 0.8, massFlowKgs: 30 });
    expect(r.exhaustQuality).toBeNull();
    expect(r.exhaustSuperheatC).toBeCloseTo(23.0942, 3);
    expect(r.efficiency).toBeCloseTo(0.1077479, 6);
    expect(r.states[3]!.tempC).toBeCloseTo(143.3042, 3);
  });

  it("rejects impossible pressures, temperatures and efficiencies", () => {
    expect(() => solveRankine({ ...rkBase, boilerMpa: 0.01 })).toThrow("input");
    expect(() => solveRankine({ ...rkBase, inletTempC: 100 })).toThrow("input");
    expect(() => solveRankine({ ...rkBase, turbineEff: 1.2 })).toThrow("input");
    expect(() => solveRankine({ ...rkBase, condenserMpa: 0.001 })).toThrow("input");
  });
});

const pcBase: PoincareInput = {
  delta: 0.3, alpha: -1, beta: 1, gamma: 0.15, gammaMin: 0.05, gammaMax: 0.5,
  omega: 1, transient: 40, keep: 60, bifurcationSteps: 30,
};

describe("poincare-lab", () => {
  it("small forcing gives a period-one fixed point", () => {
    const r = solvePoincare(pcBase);
    expect(r.periodS).toBeCloseTo(2 * Math.PI, 6);
    expect(r.attractor).toBe("period1");
    expect(r.clusterCount).toBe(1);
    expect(r.xMin).toBeCloseTo(1.1396887, 5);
    expect(r.xMax).toBeCloseTo(1.1396887, 5);
    expect(r.lyapunov).toBeCloseTo(-0.94768, 4);
    expect(r.section.length).toBe(60);
    expect(r.bifurcation.length).toBe(31 * 20);
  });

  it("period-three window at gamma 0.37", () => {
    const r = solvePoincare({ ...pcBase, gamma: 0.37, bifurcationSteps: 12 });
    expect(r.attractor).toBe("multiperiod");
    expect(r.clusterCount).toBe(3);
    expect(r.lyapunov).toBeLessThan(0);
    expect(r.divergence).toBeGreaterThan(0.01);
  });

  it("chaotic forcing has positive Lyapunov exponent and scattered section", () => {
    const r = solvePoincare({ ...pcBase, gamma: 0.42, bifurcationSteps: 12 });
    expect(r.attractor).toBe("chaos");
    expect(r.lyapunov).toBeGreaterThan(0.5);
    expect(r.clusterCount).toBeGreaterThan(10);
    expect(r.xMin).toBeLessThan(-1);
    expect(r.xMax).toBeGreaterThan(1);
  });

  it("linear forced oscillator converges to a single point", () => {
    // α = 1、ω = 1 时处于共振：稳态解 x = (γ/(δ ω)) sin(ω t)，截面点应为 (0, γ/δ) = (0, 1.5)
    const r = solvePoincare({ ...pcBase, alpha: 1, beta: 0, delta: 0.2, gamma: 0.3, bifurcationSteps: 12 });
    expect(r.attractor).toBe("period1");
    expect(r.clusterCount).toBe(1);
    expect(Math.abs(r.xMin)).toBeLessThan(1e-3);
    expect(r.section[0]!.v).toBeCloseTo(1.5, 2);
    expect(r.lyapunov).toBeCloseTo(-0.62799, 4);
  });

  it("period-three window and chaos remain consistent with RK4 forcing phase", () => {
    const p3 = solvePoincare({ ...pcBase, gamma: 0.37 });
    expect(p3.attractor).toBe("multiperiod");
    expect(p3.clusterCount).toBe(3);
    expect(p3.xMin).toBeCloseTo(-1.2631, 3);
    expect(p3.xMax).toBeCloseTo(0.5492, 3);
    const chaos = solvePoincare({ ...pcBase, gamma: 0.42 });
    expect(chaos.attractor).toBe("chaos");
    expect(chaos.clusterCount).toBeGreaterThan(10);
    expect(chaos.lyapunov).toBeCloseTo(0.69909, 3);
  });

  it("rejects inconsistent forcing range and non-integer counts", () => {
    expect(() => solvePoincare({ ...pcBase, gamma: 0.8 })).toThrow("input");
    expect(() => solvePoincare({ ...pcBase, gammaMin: 0.6 })).toThrow("input");
    expect(() => solvePoincare({ ...pcBase, transient: 5 })).toThrow("input");
    expect(() => solvePoincare({ ...pcBase, delta: 0 })).toThrow("input");
  });
});
