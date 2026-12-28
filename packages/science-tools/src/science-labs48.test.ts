import { describe, expect, it } from "vitest";
import {
  BJT_VT,
  SLOPE_MODES,
  solveAbsorber,
  solveBjt,
  solveDetection,
  solveInfiniteSlope,
  solveMdof,
  solveRetaining,
  solveSpc,
  type AbsorberInput,
  type BjtInput,
  type DetectionInput,
  type InfiniteSlopeInput,
  type MdofInput,
  type RetainingInput,
  type SpcInput,
} from "./index";

describe("slope-lab: 重力式挡土墙土压力与稳定", () => {
  const std: RetainingInput = {
    wallHeightM: 5,
    unitWeightKnM3: 18,
    frictionDeg: 30,
    cohesionKpa: 0,
    surchargeKpa: 10,
    baseWidthM: 4,
    baseFriction: 0.55,
    concreteUnitWeightKnM3: 24,
    allowableBearingKpa: 250,
  };

  it("sandy backfill gives Rankine Ka=1/3 and textbook thrust", () => {
    const r = solveRetaining(std);
    expect(SLOPE_MODES).toEqual(["retaining", "infinite"]);
    expect(r.mode).toBe("retaining");
    expect(r.ka).toBeCloseTo(1 / 3, 9);
    expect(r.kp).toBeCloseTo(3, 9);
    expect(r.tensionCrackM).toBe(0);
    expect(r.activeThrustKnM).toBeCloseTo(91.6667, 3);
    expect(r.thrustArmM).toBeCloseTo(1.8182, 3);
    expect(r.overturningMomentKnMM).toBeCloseTo(166.667, 2);
    expect(r.wallWeightKnM).toBeCloseTo(480, 9);
    expect(r.resistingMomentKnMM).toBeCloseTo(960, 9);
    expect(r.fsOverturning!).toBeCloseTo(5.76, 3);
    expect(r.fsSliding!).toBeCloseTo(2.88, 3);
    expect(r.profile).toHaveLength(41);
    expect(r.profile[0]!.pressureKpa).toBeCloseTo(0, 9);
    expect(r.profile[20]!.pressureKpa).toBeCloseTo(18.3333, 3);
    expect(r.profile[40]!.pressureKpa).toBeCloseTo(33.3333, 3);
  });

  it("wide base keeps resultant inside middle third and passes checks", () => {
    const r = solveRetaining(std);
    expect(r.resultantXM).toBeCloseTo(1.6528, 3);
    expect(r.eccentricityM).toBeCloseTo(0.3472, 3);
    expect(r.tensionBase).toBe(false);
    expect(r.qMaxKpa).toBeCloseTo(182.5, 1);
    expect(r.qMinKpa).toBeCloseTo(57.5, 1);
    expect(r.overturningOk && r.slidingOk && r.bearingOk && r.safe).toBe(true);
  });

  it("cohesive clay has tension crack, smaller Ka and lower resultant", () => {
    const clay: RetainingInput = { ...std, wallHeightM: 4, unitWeightKnM3: 17.5, frictionDeg: 20, cohesionKpa: 8, surchargeKpa: 5, baseWidthM: 2.8, baseFriction: 0.45, allowableBearingKpa: 200 };
    const r = solveRetaining(clay);
    expect(r.ka).toBeCloseTo(0.49029, 5);
    expect(r.kp).toBeCloseTo(2.03961, 5);
    expect(r.tensionCrackM).toBeCloseTo(1.02, 3);
    expect(r.activeThrustKnM).toBeCloseTo(38.097, 2);
    expect(r.thrustArmM).toBeCloseTo(0.9933, 3);
    expect(r.overturningMomentKnMM).toBeCloseTo(37.843, 2);
    expect(r.wallWeightKnM).toBeCloseTo(268.8, 6);
    expect(r.fsOverturning!).toBeCloseTo(9.9444, 3);
    expect(r.fsSliding!).toBeCloseTo(3.175, 2);
    expect(r.qMaxKpa).toBeCloseTo(124.96, 1);
    expect(r.safe).toBe(true);
    const mid = r.profile[20]!;
    expect(mid.depthM).toBeCloseTo(2, 9);
    expect(mid.pressureKpa).toBeCloseTo(8.408, 2);
  });

  it("narrow base fails bearing and c-only backfill has zero thrust", () => {
    const narrow = solveRetaining({ ...std, baseWidthM: 2.4 });
    expect(narrow.tensionBase).toBe(true);
    expect(narrow.bearingOk).toBe(false);
    expect(narrow.safe).toBe(false);
    expect(narrow.qMinKpa).toBeLessThan(0);

    const cohesive = solveRetaining({ ...std, wallHeightM: 3, frictionDeg: 25, cohesionKpa: 30, surchargeKpa: 0, baseWidthM: 2 });
    expect(cohesive.activeThrustKnM).toBeCloseTo(0, 9);
    expect(cohesive.fsOverturning).toBeNull();
    expect(cohesive.fsSliding).toBeNull();
    expect(cohesive.overturningOk && cohesive.slidingOk).toBe(true);
  });

  it("overturning moment is taken about the toe for a triangular pressure diagram", () => {
    const r = solveRetaining({ ...std, wallHeightM: 6, surchargeKpa: 0 });
    expect(r.activeThrustKnM).toBeCloseTo((0.5 * (1 / 3) * 18 * 36), 9);
    expect(r.thrustArmM).toBeCloseTo(2, 9);
    expect(r.overturningMomentKnMM).toBeCloseTo(r.activeThrustKnM * 2, 6);
  });

  it("rejects invalid retaining parameters", () => {
    expect(() => solveRetaining({ ...std, wallHeightM: 0 })).toThrow("input");
    expect(() => solveRetaining({ ...std, unitWeightKnM3: 8 })).toThrow("input");
    expect(() => solveRetaining({ ...std, frictionDeg: 50 })).toThrow("input");
    expect(() => solveRetaining({ ...std, cohesionKpa: -1 })).toThrow("input");
    expect(() => solveRetaining({ ...std, surchargeKpa: 300 })).toThrow("input");
    expect(() => solveRetaining({ ...std, baseWidthM: 0.2 })).toThrow("input");
    expect(() => solveRetaining({ ...std, baseFriction: 1 })).toThrow("input");
    expect(() => solveRetaining({ ...std, concreteUnitWeightKnM3: 10 })).toThrow("input");
    expect(() => solveRetaining({ ...std, allowableBearingKpa: 20 })).toThrow("input");
  });
});

describe("slope-lab: 无限边坡安全系数", () => {
  const dry: InfiniteSlopeInput = { slopeAngleDeg: 30, depthM: 4, unitWeightKnM3: 18, frictionDeg: 32, cohesionKpa: 8, seepage: false };

  it("dry cohesive slope gives FS above 1.3 and increasing with depth", () => {
    const r = solveInfiniteSlope(dry);
    expect(r.mode).toBe("infinite");
    expect(r.gammaSubmergedKnM3).toBeNull();
    expect(r.normalStressKpa).toBeCloseTo(54, 9);
    expect(r.shearStressKpa).toBeCloseTo(31.177, 3);
    expect(r.shearStrengthKpa).toBeCloseTo(41.743, 3);
    expect(r.fs).toBeCloseTo(1.3389, 4);
    expect(r.stable).toBe(true);
    expect(r.betaCriticalDeg).toBe(32);
    expect(r.fsCurve).toHaveLength(61);
    expect(r.fsCurve[0]!.fs).toBeCloseTo(11.346, 2);
    expect(r.fsCurve[30]!.fs).toBeCloseTo(1.286, 3);
    expect(r.fsCurve[60]!.fs).toBeCloseTo(1.185, 3);
    expect(r.fsCurve[60]!.fs).toBeLessThan(r.fsCurve[30]!.fs);
    expect(r.maxDepthM).toBe(10);
  });

  it("seepage reduces effective normal stress and destabilises sandy slope", () => {
    const r = solveInfiniteSlope({ ...dry, unitWeightKnM3: 20, frictionDeg: 32, cohesionKpa: 0, seepage: true });
    expect(r.gammaSubmergedKnM3).toBeCloseTo(10.19, 9);
    expect(r.normalStressKpa).toBeCloseTo(30.57, 2);
    expect(r.shearStressKpa).toBeCloseTo(34.641, 3);
    expect(r.shearStrengthKpa).toBeCloseTo(19.102, 3);
    expect(r.fs).toBeCloseTo(0.5514, 4);
    expect(r.betaCriticalDeg).toBeCloseTo(17.66, 2);
    expect(r.betaCriticalDeg).toBeCloseTo((Math.atan((10.19 / 20) * Math.tan((32 * Math.PI) / 180)) * 180) / Math.PI, 6);
    expect(r.stable).toBe(false);
    expect(r.fsCurve[0]!.fs).toBeCloseTo(0.551, 3);
    expect(r.fsCurve[30]!.fs).toBeCloseTo(0.551, 3);
    expect(r.fsCurve[60]!.fs).toBeCloseTo(0.551, 3);
  });

  it("cohesionless dry slope has FS = tanφ/tanβ independent of depth", () => {
    const r = solveInfiniteSlope({ slopeAngleDeg: 30, depthM: 3, unitWeightKnM3: 18, frictionDeg: 32, cohesionKpa: 0, seepage: false });
    expect(r.fs).toBeCloseTo(Math.tan((32 * Math.PI) / 180) / Math.tan(Math.PI / 6), 9);
    expect(r.fsCurve.every((p) => Math.abs(p.fs - r.fs) < 1e-9)).toBe(true);
    expect(r.stable).toBe(false);
  });

  it("rejects invalid slope inputs", () => {
    expect(() => solveInfiniteSlope({ ...dry, slopeAngleDeg: 1 })).toThrow("input");
    expect(() => solveInfiniteSlope({ ...dry, depthM: 0 })).toThrow("input");
    expect(() => solveInfiniteSlope({ ...dry, unitWeightKnM3: 8 })).toThrow("input");
    expect(() => solveInfiniteSlope({ ...dry, frictionDeg: 60 })).toThrow("input");
    expect(() => solveInfiniteSlope({ ...dry, cohesionKpa: 300 })).toThrow("input");
    expect(() => solveInfiniteSlope({ ...dry, unitWeightKnM3: 9.5, seepage: true })).toThrow("input");
  });
});

describe("absorber-lab: 填料吸收塔传质单元", () => {
  const std: AbsorberInput = {
    yIn: 0.05,
    recoveryPct: 95,
    xIn: 0,
    equilibriumSlope: 1.2,
    gasFlowKmolH: 500,
    liquidRatioFactor: 1.5,
    massTransferKya: 300,
    columnAreaM2: 1.2,
  };

  it("standard preset balances operating line and NTU", () => {
    const r = solveAbsorber(std);
    expect(r.yOut).toBeCloseTo(0.0025, 9);
    expect(r.x1Star).toBeCloseTo(0.041667, 5);
    expect(r.lgMin).toBeCloseTo(1.14, 4);
    expect(r.lgActual).toBeCloseTo(1.71, 4);
    expect(r.liquidFlowKmolH).toBeCloseTo(855, 6);
    expect(r.xOut).toBeCloseTo(0.027778, 5);
    expect(r.absorptionFactor).toBeCloseTo(1.425, 4);
    expect(r.dyIn).toBeCloseTo(0.016667, 5);
    expect(r.dyOut).toBeCloseTo(0.0025, 9);
    expect(r.dyLm).toBeCloseTo(0.0074675, 6);
    expect(r.ntu).toBeCloseTo(6.3609, 3);
    expect(r.ntuLiquid).toBeCloseTo(4.4638, 3);
    expect(r.htuM).toBeCloseTo(1.38889, 4);
    expect(r.packingHeightM).toBeCloseTo(8.8346, 3);
  });

  it("column profile runs from lean gas at the top to rich gas at the bottom", () => {
    const r = solveAbsorber(std);
    expect(r.profile).toHaveLength(41);
    expect(r.profile[0]!.zM).toBe(0);
    expect(r.profile[0]!.y).toBeCloseTo(0.0025, 5);
    expect(r.profile[0]!.x).toBeCloseTo(0, 9);
    expect(r.profile[0]!.yStar).toBeCloseTo(0, 9);
    expect(r.profile[0]!.drivingForce).toBeCloseTo(0.0025, 5);
    expect(r.profile[40]!.zM).toBeCloseTo(r.packingHeightM, 9);
    expect(r.profile[40]!.y).toBeCloseTo(0.05, 9);
    expect(r.profile[40]!.x).toBeCloseTo(0.027778, 5);
    expect(r.profile[40]!.yStar).toBeCloseTo(0.033333, 5);
    expect(r.profile[40]!.drivingForce).toBeCloseTo(0.016667, 5);
    expect(r.profile[20]!.y).toBeCloseTo(0.01576, 4);
    expect(r.profile[20]!.zM).toBeCloseTo(4.417, 2);
    for (let i = 1; i < r.profile.length; i += 1) {
      expect(r.profile[i]!.y).toBeGreaterThanOrEqual(r.profile[i - 1]!.y - 1e-12);
      expect(r.profile[i]!.drivingForce).toBeGreaterThan(0);
    }
  });

  it("profile endpoints match the top and bottom driving forces", () => {
    const r = solveAbsorber(std);
    expect(r.profile[0]!.drivingForce).toBeCloseTo(r.dyOut, 9);
    expect(r.profile[40]!.drivingForce).toBeCloseTo(r.dyIn, 9);
    // A = 1 的线性极限（lgActual = m，即 factor = 1/回收率）：y 沿塔高线性，塔顶仍为贫气 y2
    const linear = solveAbsorber({ ...std, liquidRatioFactor: 1 / 0.95 });
    expect(linear.absorptionFactor).toBeCloseTo(1, 9);
    expect(linear.profile[0]!.y).toBeCloseTo(linear.yOut, 9);
    expect(linear.profile[40]!.y).toBeCloseTo(linear.input.yIn, 9);
    expect(linear.profile[20]!.y).toBeCloseTo((linear.yOut + linear.input.yIn) / 2, 6);
  });

  it("more liquid lowers NTU and packing height", () => {
    const more = solveAbsorber({ ...std, liquidRatioFactor: 2.5 });
    expect(more.absorptionFactor).toBeCloseTo(2.375, 4);
    expect(more.liquidFlowKmolH).toBeCloseTo(1425, 6);
    expect(more.xOut).toBeCloseTo(0.016667, 5);
    expect(more.dyLm).toBeCloseTo(0.011067, 5);
    expect(more.ntu).toBeCloseTo(4.2921, 3);
    expect(more.ntuLiquid).toBeCloseTo(1.8072, 3);
    expect(more.packingHeightM).toBeCloseTo(5.9613, 3);
    expect(more.packingHeightM).toBeLessThan(solveAbsorber(std).packingHeightM);
  });

  it("lean feed and sparingly soluble gas change packing demand", () => {
    const lean = solveAbsorber({ yIn: 0.01, recoveryPct: 90, xIn: 0, equilibriumSlope: 1.5, gasFlowKmolH: 500, liquidRatioFactor: 1.4, massTransferKya: 240, columnAreaM2: 1 });
    expect(lean.lgMin).toBeCloseTo(1.35, 4);
    expect(lean.absorptionFactor).toBeCloseTo(1.26, 4);
    expect(lean.ntu).toBeCloseTo(5.0876, 3);
    expect(lean.htuM).toBeCloseTo(2.08333, 3);
    expect(lean.packingHeightM).toBeCloseTo(10.5992, 2);

    const refr = solveAbsorber({ yIn: 0.03, recoveryPct: 92, xIn: 0.0005, equilibriumSlope: 3, gasFlowKmolH: 400, liquidRatioFactor: 1.3, massTransferKya: 180, columnAreaM2: 1.2 });
    expect(refr.lgMin).toBeCloseTo(2.9053, 3);
    expect(refr.absorptionFactor).toBeCloseTo(1.2589, 3);
    expect(refr.ntu).toBeCloseTo(9.6697, 3);
    expect(refr.packingHeightM).toBeCloseTo(17.9069, 2);
    expect(refr.xOut).toBeCloseTo(0.00781, 5);
  });

  it("rejects infeasible or out-of-range inputs", () => {
    expect(() => solveAbsorber({ ...std, yIn: 0.001 })).toThrow("input");
    expect(() => solveAbsorber({ ...std, recoveryPct: 20 })).toThrow("input");
    expect(() => solveAbsorber({ ...std, xIn: 0.05 })).toThrow("input");
    expect(() => solveAbsorber({ ...std, equilibriumSlope: 0.05 })).toThrow("input");
    expect(() => solveAbsorber({ ...std, gasFlowKmolH: 5 })).toThrow("input");
    expect(() => solveAbsorber({ ...std, liquidRatioFactor: 1 })).toThrow("input");
    expect(() => solveAbsorber({ ...std, massTransferKya: 5 })).toThrow("input");
    expect(() => solveAbsorber({ ...std, columnAreaM2: 0.05 })).toThrow("input");
    expect(() => solveAbsorber({ yIn: 0.01, recoveryPct: 80, xIn: 0.004, equilibriumSlope: 1.2, gasFlowKmolH: 500, liquidRatioFactor: 2, massTransferKya: 300, columnAreaM2: 1 })).toThrow("input");
  });
});

describe("detection-lab: 相干检测性能与 ROC", () => {
  const radar: DetectionInput = { singleSnrDb: 10, pulses: 1, pfa: 0.001 };

  it("10 dB single pulse gives Pd 0.9165 at Pfa 1e-3", () => {
    const r = solveDetection(radar);
    expect(r.integrationGainDb).toBe(0);
    expect(r.arraySnrDb).toBeCloseTo(10, 12);
    expect(r.dPrime).toBeCloseTo(Math.sqrt(20), 6);
    expect(r.threshold).toBeCloseTo(3.0902, 4);
    expect(r.pfa).toBeCloseTo(0.001, 9);
    expect(r.pd).toBeCloseTo(0.9165, 4);
    expect(r.missProb).toBeCloseTo(0.0835, 4);
    expect(r.requiredSnrDbFor90).toBeCloseTo(9.803, 3);
    expect(r.roc).toHaveLength(143);
    expect(r.roc[0]).toEqual({ pfa: 0, pd: 0 });
    expect(r.roc[70]!.pfa).toBeCloseTo(0.13567, 5);
    expect(r.roc[70]!.pd).toBeCloseTo(0.99963, 5);
    expect(r.roc[141]!.pfa).toBeCloseTo(1, 8);
    expect(r.roc[142]).toEqual({ pfa: 1, pd: 1 });
    expect(r.rocAuc).toBeCloseTo(0.9992, 4);
    expect(r.pdCurve).toHaveLength(81);
    expect(r.pdCurve[0]!.singleSnrDb).toBe(-10);
    expect(r.pdCurve[0]!.pd).toBeCloseTo(0.0041, 4);
    expect(r.pdCurve[40]!.singleSnrDb).toBe(10);
    expect(r.pdCurve[40]!.pd).toBeCloseTo(0.9165, 4);
  });

  it("weak pulse needs about 9.8 dB more for 90% detection", () => {
    const r = solveDetection({ singleSnrDb: 0, pulses: 1, pfa: 0.001 });
    expect(r.dPrime).toBeCloseTo(Math.sqrt(2), 6);
    expect(r.pd).toBeCloseTo(0.04687, 5);
    expect(r.rocAuc).toBeCloseTo(0.8411, 4);
    expect(r.pdCurve[0]!.pd).toBeCloseTo(0.0041, 4);
    expect(r.requiredSnrDbFor90).toBeCloseTo(9.803, 3);
  });

  it("8-pulse coherent integration adds 9.03 dB and lifts Pd", () => {
    const r = solveDetection({ singleSnrDb: 3, pulses: 8, pfa: 0.0001 });
    expect(r.integrationGainDb).toBeCloseTo(9.031, 3);
    expect(r.arraySnrDb).toBeCloseTo(12.031, 3);
    expect(r.dPrime).toBeCloseTo(5.6502, 4);
    expect(r.threshold).toBeCloseTo(3.719, 3);
    expect(r.pd).toBeCloseTo(0.97327, 5);
    expect(r.rocAuc).toBeCloseTo(1, 4);
    expect(r.requiredSnrDbFor90).toBeCloseTo(1.939, 3);
  });

  it("strong signal saturates detection probability", () => {
    const r = solveDetection({ singleSnrDb: 20, pulses: 1, pfa: 1e-6 });
    expect(r.threshold).toBeCloseTo(4.7534, 4);
    expect(r.pd).toBeCloseTo(1, 9);
    expect(r.missProb).toBeCloseTo(0, 9);
    expect(r.requiredSnrDbFor90).toBeCloseTo(12.603, 3);
    expect(r.rocAuc).toBeCloseTo(1, 4);
  });

  it("rejects invalid detection inputs", () => {
    expect(() => solveDetection({ ...radar, singleSnrDb: -30 })).toThrow("input");
    expect(() => solveDetection({ ...radar, pulses: 0 })).toThrow("input");
    expect(() => solveDetection({ ...radar, pulses: 3.5 })).toThrow("input");
    expect(() => solveDetection({ ...radar, pulses: 500 })).toThrow("input");
    expect(() => solveDetection({ ...radar, pfa: 0.5 })).toThrow("input");
    expect(() => solveDetection({ ...radar, pfa: 1e-8 })).toThrow("input");
  });
});

describe("spc-lab: 控制图与过程能力", () => {
  const capable: SpcInput = { mean: 50, sigma: 1, subgroupSize: 5, usl: 56, lsl: 44, meanShiftSigma: 0 };

  it("capable process has Cp=Cpk=2 and tight control limits", () => {
    const r = solveSpc(capable);
    expect(r.d2).toBe(2.326);
    expect(r.d3).toBe(0.864);
    expect(r.clX).toBe(50);
    expect(r.uclX).toBeCloseTo(51.3416, 4);
    expect(r.lclX).toBeCloseTo(48.6584, 4);
    expect(r.rBar).toBeCloseTo(2.326, 9);
    expect(r.uclR).toBeCloseTo(4.918, 4);
    expect(r.lclR).toBe(0);
    expect(r.cp).toBeCloseTo(2, 9);
    expect(r.cpk).toBeCloseTo(2, 9);
    expect(r.cpm).toBeCloseTo(2, 9);
    expect(r.offCenterK).toBe(0);
    expect(r.status).toBe("excellent");
    expect(r.sigmaLevel).toBeCloseTo(6, 9);
    expect(r.zUpper).toBeCloseTo(6, 9);
    expect(r.zLower).toBeCloseTo(6, 9);
    expect(r.ppm).toBeCloseTo(0.002, 4);
    expect(r.yieldPct).toBeCloseTo(100, 6);
    expect(r.subgroups).toHaveLength(25);
    expect(r.outMean).toBe(0);
    expect(r.outRange).toBe(0);
    expect(r.distribution).toHaveLength(121);
    expect(r.sampling).toHaveLength(81);
    // 子组均值抽样分布应居中于 CL 并覆盖控制限两侧
    const sigmaX = 1 / Math.sqrt(5);
    expect(r.sampling[0]!.x).toBeCloseTo(r.lclX - 0.6 * sigmaX, 9);
    expect(r.sampling[40]!.x).toBeCloseTo(r.clX, 9);
    expect(r.sampling[80]!.x).toBeCloseTo(r.uclX + 0.6 * sigmaX, 9);
    expect(r.distribution[60]!.pdf).toBeCloseTo(0.39894, 4);
  });

  it("marginal capability and off-center process give different indices", () => {
    const m = solveSpc({ mean: 50, sigma: 1.2, subgroupSize: 5, usl: 55, lsl: 45, meanShiftSigma: 0 });
    expect(m.cp).toBeCloseTo(1.3889, 4);
    expect(m.cpk).toBeCloseTo(1.3889, 4);
    expect(m.status).toBe("capable");
    expect(m.ppm).toBeCloseTo(30.9086, 3);
    expect(m.yieldPct).toBeCloseTo(99.99691, 4);
    expect(m.sigmaLevel).toBeCloseTo(4.1667, 3);

    const o = solveSpc({ mean: 51.5, sigma: 1, subgroupSize: 5, usl: 55, lsl: 45, meanShiftSigma: 0 });
    expect(o.cp).toBeCloseTo(1.6667, 4);
    expect(o.cpu).toBeCloseTo(1.1667, 4);
    expect(o.cpl).toBeCloseTo(2.1667, 4);
    expect(o.cpk).toBeCloseTo(1.1667, 4);
    expect(o.offCenterK).toBeCloseTo(0.3, 9);
    expect(o.cpm).toBeCloseTo(0.9245, 4);
    expect(o.status).toBe("marginal");
    expect(o.ppm).toBeCloseTo(232.6291, 3);
    expect(o.sigmaLevel).toBeCloseTo(3.5, 9);
  });

  it("mean shift in last ten subgroups is detected on the X-bar chart", () => {
    const r = solveSpc({ mean: 50, sigma: 1, subgroupSize: 4, usl: 55, lsl: 45, meanShiftSigma: 1.5 });
    expect(r.d2).toBe(2.059);
    expect(r.uclX).toBeCloseTo(51.5, 9);
    expect(r.lclX).toBeCloseTo(48.5, 9);
    expect(r.outMean).toBe(6);
    expect(r.outRange).toBe(0);
    expect(r.status).toBe("capable");
    expect(r.subgroups[0]!.mean).toBeCloseTo(49.47912, 4);
    expect(r.subgroups[0]!.meanOut).toBe(false);
    const outIdx = r.subgroups.filter((s) => s.meanOut).map((s) => s.index);
    expect(outIdx).toEqual([17, 18, 19, 22, 24, 25]);
    for (const s of r.subgroups.slice(15)) {
      expect(s.mean).toBeGreaterThan(r.clX);
    }
  });

  it("rejects invalid SPC inputs", () => {
    expect(() => solveSpc({ ...capable, sigma: 0 })).toThrow("input");
    expect(() => solveSpc({ ...capable, subgroupSize: 1 })).toThrow("input");
    expect(() => solveSpc({ ...capable, subgroupSize: 11 })).toThrow("input");
    expect(() => solveSpc({ ...capable, subgroupSize: 4.5 })).toThrow("input");
    expect(() => solveSpc({ ...capable, usl: 44, lsl: 44 })).toThrow("input");
    expect(() => solveSpc({ ...capable, usl: 43, lsl: 44 })).toThrow("input");
    expect(() => solveSpc({ ...capable, usl: 50.3, lsl: 50 })).toThrow("input");
    expect(() => solveSpc({ ...capable, meanShiftSigma: 3.5 })).toThrow("input");
    expect(() => solveSpc({ ...capable, mean: Number.NaN })).toThrow("input");
  });
});

describe("bjt-lab: 分压偏置共射放大器", () => {
  const std: BjtInput = {
    vcc: 12,
    r1: 47000,
    r2: 10000,
    rc: 2200,
    re: 470,
    bypassed: true,
    beta: 150,
    vbe: 0.7,
    rs: 600,
    rl: 4700,
  };

  it("standard stage is active with textbook Q point", () => {
    const r = solveBjt(std);
    expect(r.region).toBe("active");
    expect(r.baseVoltageV).toBeCloseTo(2.1053, 4);
    expect(r.biasResistanceOhm).toBeCloseTo(8245.6, 1);
    expect(r.baseCurrentUa).toBeCloseTo(17.74, 2);
    expect(r.collectorCurrentMa).toBeCloseTo(2.661, 3);
    expect(r.emitterCurrentMa).toBeCloseTo(2.6787, 3);
    expect(r.emitterVoltageV).toBeCloseTo(1.259, 3);
    expect(r.collectorVoltageV).toBeCloseTo(6.1459, 3);
    expect(r.vceV).toBeCloseTo(4.8869, 3);
    expect(r.vceSatV).toBe(0.2);
    expect(r.dcCutoffV).toBe(12);
    expect(r.dcShortCurrentMa).toBeCloseTo(4.494, 3);
  });

  it("bypassed emitter gives high gain and low input impedance", () => {
    const r = solveBjt(std);
    expect(r.acLoadOhm).toBeCloseTo(1498.6, 1);
    expect(r.gmS!).toBeCloseTo(0.10294, 5);
    expect(r.rpiOhm!).toBeCloseTo(1457.2, 1);
    expect(r.reDynamicOhm!).toBeCloseTo(9.65, 2);
    expect(r.voltageGain!).toBeCloseTo(-155.287, 3);
    expect(r.inputOhm!).toBeCloseTo(1238.3, 1);
    expect(r.outputOhm!).toBeCloseTo(2200, 9);
    expect(r.sourceGain!).toBeCloseTo(-104.604, 3);
    expect(r.currentGain!).toBeCloseTo(40.914, 3);
    expect(r.peakSwingV!).toBeCloseTo(3.9876, 4);
    expect(r.acCutoffV!).toBeCloseTo(8.8745, 4);
    expect(r.acShortCurrentMa!).toBeCloseTo(5.922, 3);
    expect(r.betaCurve).toHaveLength(27);
    expect(r.betaCurve[0]!.beta).toBeCloseTo(75, 9);
    expect(r.betaCurve[0]!.icMa).toBeCloseTo(2.3972, 4);
    expect(r.betaCurve[13]!.beta).toBeCloseTo(172.5, 9);
    expect(r.betaCurve[13]!.icMa).toBeCloseTo(2.6997, 4);
    expect(r.betaCurve[26]!.icMa).toBeCloseTo(2.7978, 4);
  });

  it("unbypassed emitter degenerates gain and raises input impedance", () => {
    const r = solveBjt({ ...std, bypassed: false });
    expect(r.collectorCurrentMa).toBeCloseTo(2.661, 3);
    expect(r.voltageGain!).toBeCloseTo(-3.124, 3);
    expect(r.inputOhm!).toBeCloseTo(7402.8, 1);
    expect(r.sourceGain!).toBeCloseTo(-2.89, 2);
    expect(r.currentGain!).toBeCloseTo(4.921, 3);
    expect(r.peakSwingV!).toBeCloseTo(3.9876, 4);
  });

  it("over-biased stage saturates and drops small-signal metrics", () => {
    const r = solveBjt({ ...std, r1: 22000 });
    expect(r.region).toBe("saturated");
    expect(r.vceV).toBeCloseTo(0.2, 9);
    expect(r.collectorCurrentMa).toBeCloseTo(4.4195, 3);
    expect(r.baseCurrentUa).toBeCloseTo(29.463, 2);
    expect(r.emitterVoltageV).toBeCloseTo(2.091, 3);
    expect(r.collectorVoltageV).toBeCloseTo(2.2772, 3);
    expect(r.voltageGain).toBeNull();
    expect(r.inputOhm).toBeNull();
    expect(r.outputOhm).toBeNull();
    expect(r.sourceGain).toBeNull();
    expect(r.currentGain).toBeNull();
    expect(r.peakSwingV).toBeNull();
    expect(r.acCutoffV).toBeNull();
  });

  it("high-gain stage clips positive swing before current limit", () => {
    const r = solveBjt({ ...std, r1: 68000, rc: 4700, beta: 250, rl: 22000 });
    expect(r.region).toBe("active");
    expect(r.collectorCurrentMa).toBeCloseTo(1.6546, 3);
    expect(r.vceV).toBeCloseTo(3.4427, 3);
    expect(r.acLoadOhm).toBeCloseTo(3872.7, 1);
    expect(r.gmS!).toBeCloseTo(0.06401, 5);
    expect(r.rpiOhm!).toBeCloseTo(3905.8, 1);
    expect(r.voltageGain!).toBeCloseTo(-248.869, 3);
    expect(r.inputOhm!).toBeCloseTo(2697.4, 1);
    expect(r.sourceGain!).toBeCloseTo(-203.584, 3);
    expect(r.peakSwingV!).toBeCloseTo(3.2427, 4);
    expect(r.acCutoffV!).toBeCloseTo(9.8503, 3);
    expect(r.acShortCurrentMa!).toBeCloseTo(2.544, 3);
    expect(r.betaCurve[0]!.icMa).toBeCloseTo(1.5427, 4);
  });

  it("rejects invalid BJT parameters", () => {
    expect(() => solveBjt({ ...std, vcc: 2 })).toThrow("input");
    expect(() => solveBjt({ ...std, r1: 500 })).toThrow("input");
    expect(() => solveBjt({ ...std, r2: 2e6 })).toThrow("input");
    expect(() => solveBjt({ ...std, rc: 50 })).toThrow("input");
    expect(() => solveBjt({ ...std, re: 0 })).toThrow("input");
    expect(() => solveBjt({ ...std, beta: 10 })).toThrow("input");
    expect(() => solveBjt({ ...std, vbe: 1.2 })).toThrow("input");
    expect(() => solveBjt({ ...std, rs: -1 })).toThrow("input");
    expect(() => solveBjt({ ...std, rl: 50 })).toThrow("input");
    expect(BJT_VT).toBeCloseTo(0.02585, 9);
  });
});

describe("mdof-lab: 两自由度剪切框架动力学", () => {
  const sym: MdofInput = { m1T: 100, m2T: 100, k1KnM: 20000, k2KnM: 20000, dampingRatio: 0.05, u1InitMm: 10, u2InitMm: 0 };

  it("symmetric frame has golden-ratio modes and 94.7% first-mode mass", () => {
    const r = solveMdof(sym);
    expect(r.totalMassT).toBe(200);
    expect(r.modes).toHaveLength(2);
    const [m1, m2] = r.modes;
    expect(m1.omegaRadS).toBeCloseTo(8.7403, 4);
    expect(m1.freqHz).toBeCloseTo(1.3911, 4);
    expect(m1.periodS).toBeCloseTo(0.7189, 4);
    expect(m1.shape[0]).toBe(1);
    expect(m1.shape[1]).toBeCloseTo(1.61803, 5);
    expect(m1.effectiveMassPct).toBeCloseTo(94.721, 3);
    expect(m1.participation).toBeCloseTo(13.7638, 3);
    expect(m1.modalMassT).toBe(1);
    expect(m2.omegaRadS).toBeCloseTo(22.8825, 4);
    expect(m2.freqHz).toBeCloseTo(3.6419, 4);
    expect(m2.periodS).toBeCloseTo(0.2746, 4);
    expect(m2.shape[1]).toBeCloseTo(-0.61803, 5);
    expect(m2.effectiveMassPct).toBeCloseTo(5.279, 3);
    expect(m1.effectiveMassPct + m2.effectiveMassPct).toBeCloseTo(100, 2);
    // 正交性校验
    const phi1 = m1.orthonormal;
    const phi2 = m2.orthonormal;
    expect(100 * phi1[0] * phi2[0] + 100 * phi1[1] * phi2[1]).toBeCloseTo(0, 9);
  });

  it("free vibration history satisfies initial condition and decays", () => {
    const r = solveMdof(sym);
    expect(r.durationS).toBeCloseTo(4.3132, 3);
    expect(r.points).toHaveLength(401);
    expect(r.points[0]!.u1Mm).toBeCloseTo(10, 9);
    expect(r.points[0]!.u2Mm).toBeCloseTo(0, 9);
    expect(r.points[0]!.driftMm).toBeCloseTo(-10, 9);
    expect(r.points[0]!.baseShearKn).toBeCloseTo(200, 9);
    expect(r.points[100]!.u1Mm).toBeCloseTo(0.0863, 3);
    expect(r.points[100]!.u2Mm).toBeCloseTo(-3.9087, 3);
    expect(r.points[200]!.u1Mm).toBeCloseTo(1.3925, 3);
    expect(r.points[200]!.u2Mm).toBeCloseTo(1.5441, 3);
    expect(r.maxAbsU1Mm).toBeCloseTo(10, 6);
    expect(r.maxAbsU2Mm).toBeCloseTo(6.1842, 3);
    expect(r.maxAbsDriftMm).toBeCloseTo(10.6072, 3);
    expect(r.maxAbsBaseShearKn).toBeCloseTo(200, 3);
  });

  it("asymmetric mass and stiffness split the modes", () => {
    const r = solveMdof({ m1T: 120, m2T: 80, k1KnM: 25000, k2KnM: 15000, dampingRatio: 0.05, u1InitMm: 8, u2InitMm: 4 });
    expect(r.modes[0].omegaRadS).toBeCloseTo(9.5313, 4);
    expect(r.modes[0].freqHz).toBeCloseTo(1.517, 3);
    expect(r.modes[0].shape[1]).toBeCloseTo(1.9399, 4);
    expect(r.modes[0].effectiveMassPct).toBeCloseTo(89.929, 3);
    expect(r.modes[1].omegaRadS).toBeCloseTo(20.7361, 3);
    expect(r.modes[1].shape[1]).toBeCloseTo(-0.77324, 4);
    expect(r.modes[1].effectiveMassPct).toBeCloseTo(10.071, 3);
    expect(r.durationS).toBeCloseTo(3.9553, 3);
    expect(r.maxAbsU1Mm).toBeCloseTo(8, 3);
    expect(r.maxAbsU2Mm).toBeCloseTo(8.4813, 3);
    expect(r.points[0]!.u2Mm).toBeCloseTo(4, 9);
  });

  it("soft storey concentrates drift and tuned frame localises response", () => {
    const soft = solveMdof({ m1T: 100, m2T: 100, k1KnM: 30000, k2KnM: 8000, dampingRatio: 0.05, u1InitMm: 5, u2InitMm: 10 });
    expect(soft.modes[0].omegaRadS).toBeCloseTo(7.746, 4);
    expect(soft.modes[0].shape[1]).toBeCloseTo(4, 3);
    expect(soft.modes[0].effectiveMassPct).toBeCloseTo(73.529, 3);
    expect(soft.modes[1].omegaRadS).toBeCloseTo(20, 3);
    expect(soft.modes[1].shape[1]).toBeCloseTo(-0.25, 3);
    expect(soft.maxAbsDriftMm).toBeCloseTo(7.7844, 3);
    expect(soft.maxAbsBaseShearKn).toBe(150);

    const near = solveMdof({ m1T: 100, m2T: 140, k1KnM: 18000, k2KnM: 12000, dampingRatio: 0.05, u1InitMm: 12, u2InitMm: -6 });
    expect(near.modes[0].freqHz).toBeCloseTo(1.0715, 4);
    expect(near.modes[1].freqHz).toBeCloseTo(2.9363, 4);
    expect(near.modes[0].shape[1]).toBeCloseTo(2.12228, 4);
    expect(near.modes[1].shape[1]).toBeCloseTo(-0.33657, 4);
    expect(near.maxAbsBaseShearKn).toBeCloseTo(216, 2);
    expect(near.maxAbsU2Mm).toBeCloseTo(6, 3);
  });

  it("rejects invalid MDOF inputs", () => {
    expect(() => solveMdof({ ...sym, m1T: 0 })).toThrow("input");
    expect(() => solveMdof({ ...sym, m2T: 2e4 })).toThrow("input");
    expect(() => solveMdof({ ...sym, k1KnM: 50 })).toThrow("input");
    expect(() => solveMdof({ ...sym, k2KnM: 2e8 })).toThrow("input");
    expect(() => solveMdof({ ...sym, dampingRatio: 0.6 })).toThrow("input");
    expect(() => solveMdof({ ...sym, dampingRatio: -0.01 })).toThrow("input");
    expect(() => solveMdof({ ...sym, u1InitMm: 600 })).toThrow("input");
    expect(() => solveMdof({ ...sym, u2InitMm: Number.POSITIVE_INFINITY })).toThrow("input");
  });
});
