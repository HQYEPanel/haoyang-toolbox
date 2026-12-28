import { describe, expect, it } from "vitest";
import {
  EXTRACTION_MODES,
  MOSFET_REGIONS,
  RC_STATUSES,
  designSpectrumAlpha,
  solveExtraction,
  solveKalman,
  solveMosfet,
  solveRcSection,
  solveSpectra,
  solveTransport,
  type ExtractionInput,
  type KalmanInput,
  type MosfetInput,
  type RcInput,
  type SpectraInput,
  type TransportInput,
} from "./index";

describe("mosfet-lab: NMOS 共源放大器", () => {
  const std: MosfetInput = {
    vdd: 12,
    vth: 1.5,
    knUaV2: 200,
    wl: 20,
    r1: 200000,
    r2: 100000,
    rd: 4700,
    rs: 1000,
    bypassed: true,
    lambda: 0.02,
    rsig: 10000,
    rl: 20000,
  };

  it("standard stage sits in saturation with lambda-corrected Q point", () => {
    const r = solveMosfet(std);
    expect(MOSFET_REGIONS).toEqual(["cutoff", "triode", "saturation"]);
    expect(r.kMaV2).toBeCloseTo(2, 9);
    expect(r.region).toBe("saturation");
    expect(r.vgV).toBeCloseTo(4, 9);
    expect(r.vsV).toBeCloseTo(1.623, 3);
    expect(r.vdV).toBeCloseTo(4.3721, 3);
    expect(r.vgsV).toBeCloseTo(2.377, 3);
    expect(r.vdsV).toBeCloseTo(2.7491, 3);
    expect(r.vovV).toBeCloseTo(0.877, 3);
    expect(r.idMa).toBeCloseTo(1.623, 3);
    expect(r.inputOhm).toBeCloseTo(66666.7, 1);
    expect(r.dcShortCurrentMa).toBeCloseTo(2.1053, 4);
  });

  it("small-signal gain and resistances with bypassed source resistor", () => {
    const r = solveMosfet(std);
    expect(r.gmMs!).toBeCloseTo(3.701, 3);
    expect(r.roOhm!).toBeCloseTo(1000 / (0.02 * r.idMa), 3);
    expect(r.roOhm!).toBeCloseTo(30807.8, 0);
    expect(r.acLoadOhm).toBeCloseTo(3805.7, 1);
    expect(r.acLoadEffectiveOhm!).toBeCloseTo(3387.2, 1);
    expect(r.voltageGain!).toBeCloseTo(-12.536, 3);
    expect(r.outputOhm!).toBeCloseTo(4077.9, 1);
    expect(r.sourceGain!).toBeCloseTo(-10.901, 3);
    expect(r.acCutoffV!).toBeCloseTo(8.2465, 3);
    expect(r.acShortCurrentMa!).toBeCloseTo(2.4346, 4);
    expect(r.peakSwingV!).toBeCloseTo(1.8721, 4);
  });

  it("transfer curve follows square law and passes Q current", () => {
    const r = solveMosfet(std);
    expect(r.transferCurve).toHaveLength(81);
    expect(r.transferCurve[0]).toEqual({ vgsV: 0, idMa: 0 });
    expect(r.transferCurve[40]!.vgsV).toBeCloseTo(6, 9);
    expect(r.transferCurve[40]!.idMa).toBeCloseTo(40.5, 6);
    expect(r.transferCurve[80]!.vgsV).toBeCloseTo(12, 9);
    expect(r.transferCurve[80]!.idMa).toBeCloseTo(220.5, 6);
  });

  it("unbypassed source resistor degenerates gain and keeps DC point", () => {
    const r = solveMosfet({ ...std, bypassed: false });
    expect(r.region).toBe("saturation");
    expect(r.idMa).toBeCloseTo(1.623, 3);
    expect(r.voltageGain!).toBeCloseTo(-2.667, 3);
    expect(r.sourceGain!).toBeCloseTo(-2.319, 3);
    expect(r.peakSwingV!).toBeCloseTo(1.8721, 4);
  });

  it("zero lambda removes output resistance and raises gain", () => {
    const r = solveMosfet({ ...std, lambda: 0 });
    expect(r.region).toBe("saturation");
    expect(r.idMa).toBeCloseTo(1.6044, 4);
    expect(r.roOhm).toBeNull();
    expect(r.acLoadEffectiveOhm!).toBeCloseTo(3805.7, 1);
    expect(r.voltageGain!).toBeCloseTo(-13.634, 3);
    expect(r.sourceGain!).toBeCloseTo(-11.856, 3);
    expect(r.outputOhm!).toBeCloseTo(4700, 9);
    expect(r.acCutoffV!).toBeCloseTo(8.9608, 3);
    expect(r.acShortCurrentMa!).toBeCloseTo(2.3546, 4);
    expect(r.peakSwingV!).toBeCloseTo(1.9595, 4);
  });

  it("over-driven gate pushes device into triode and drops small-signal metrics", () => {
    const r = solveMosfet({ ...std, r2: 200000 });
    expect(r.region).toBe("triode");
    expect(r.vgV).toBeCloseTo(6, 9);
    expect(r.idMa).toBeCloseTo(2.0664, 3);
    expect(r.vsV).toBeCloseTo(2.0664, 3);
    expect(r.vdV).toBeCloseTo(2.2878, 3);
    expect(r.vdsV).toBeCloseTo(0.2214, 3);
    expect(r.vovV).toBeCloseTo(2.4336, 3);
    expect(r.gmMs).toBeNull();
    expect(r.roOhm).toBeNull();
    expect(r.voltageGain).toBeNull();
    expect(r.outputOhm).toBeNull();
    expect(r.sourceGain).toBeNull();
    expect(r.peakSwingV).toBeNull();
    expect(r.acShortCurrentMa).toBeNull();
    expect(r.inputOhm).toBeCloseTo(100000, 6);
  });

  it("gate below threshold is cutoff and invalid inputs are rejected", () => {
    const cut = solveMosfet({ ...std, r1: 2000000, r2: 1000 });
    expect(cut.region).toBe("cutoff");
    expect(cut.idMa).toBe(0);
    expect(cut.voltageGain).toBeNull();
    expect(cut.vsV).toBe(0);
    expect(cut.vdV).toBeCloseTo(12, 9);
    expect(() => solveMosfet({ ...std, vdd: 2 })).toThrow("input");
    expect(() => solveMosfet({ ...std, vth: 0.1 })).toThrow("input");
    expect(() => solveMosfet({ ...std, knUaV2: 20 })).toThrow("input");
    expect(() => solveMosfet({ ...std, wl: 0 })).toThrow("input");
    expect(() => solveMosfet({ ...std, r1: 500 })).toThrow("input");
    expect(() => solveMosfet({ ...std, rd: 50 })).toThrow("input");
    expect(() => solveMosfet({ ...std, rs: 2e4 })).toThrow("input");
    expect(() => solveMosfet({ ...std, lambda: 0.5 })).toThrow("input");
    expect(() => solveMosfet({ ...std, rsig: -1 })).toThrow("input");
    expect(() => solveMosfet({ ...std, rl: 50 })).toThrow("input");
  });
});

describe("spectra-lab: 振型分解反应谱法", () => {
  const std: SpectraInput = {
    m1T: 300,
    m2T: 300,
    m3T: 200,
    k1KnM: 30000,
    k2KnM: 30000,
    k3KnM: 30000,
    storyHeightM: 3.3,
    dampingRatio: 0.05,
    alphaMax: 0.16,
    tgS: 0.35,
  };

  it("standard frame gives three periods and roof-normalised mode shapes", () => {
    const r = solveSpectra(std);
    expect(r.modes).toHaveLength(3);
    expect(r.modes[0].periodS).toBeCloseTo(1.281, 3);
    expect(r.modes[1].periodS).toBeCloseTo(0.4677, 4);
    expect(r.modes[2].periodS).toBeCloseTo(0.338, 3);
    expect(r.modes[0].omegaRadS).toBeCloseTo((2 * Math.PI) / r.modes[0].periodS, 9);
    expect(r.modes[0].shape[2]).toBe(1);
    expect(r.modes[1].shape[2]).toBe(1);
    expect(r.modes[2].shape[2]).toBe(1);
    expect(r.modes[0].shape[0]).toBeCloseTo(0.47721, 4);
    expect(r.modes[0].shape[1]).toBeCloseTo(0.83961, 4);
    expect(r.modes[1].shape[0]).toBeCloseTo(-1.03968, 4);
    expect(r.modes[1].shape[1]).toBeCloseTo(-0.2031, 4);
    expect(r.modes[2].shape[0]).toBeCloseTo(0.8958, 4);
    expect(r.modes[2].shape[1]).toBeCloseTo(-1.30317, 4);
    expect(r.modes[0].modalMassT).toBeCloseTo(479.8, 1);
    expect(r.modes[0].participation).toBeCloseTo(1.2402, 4);
    expect(r.modes[0].effectiveMassPct).toBeCloseTo(92.246, 2);
    expect(r.modes[1].effectiveMassPct).toBeCloseTo(6.958, 2);
    expect(r.modes[2].effectiveMassPct).toBeCloseTo(0.796, 3);
    expect(r.effectiveMassSumPct).toBeCloseTo(100, 6);
    expect(r.totalMassT).toBe(800);
    expect(r.totalWeightKn).toBeCloseTo(7845.3, 1);
  });

  it("mode spectral ordinates and forces follow alpha-gamma-shape rule", () => {
    const r = solveSpectra(std);
    expect(r.modes[0].alpha).toBeCloseTo(0.04977, 5);
    expect(r.modes[1].alpha).toBeCloseTo(0.12325, 5);
    expect(r.modes[2].alpha).toBeCloseTo(0.16, 9);
    expect(r.modes[0].forcesKn[0]).toBeCloseTo(86.66, 2);
    expect(r.modes[0].forcesKn[1]).toBeCloseTo(152.48, 2);
    expect(r.modes[0].forcesKn[2]).toBeCloseTo(121.07, 2);
    expect(r.modes[0].baseShearKn).toBeCloseTo(360.21, 2);
    expect(r.modes[0].displacementsMm[0]).toBeCloseTo(12.007, 3);
    expect(r.modes[0].displacementsMm[2]).toBeCloseTo(25.1608, 3);
    expect(r.modalBaseShearsKn[0]).toBeCloseTo(360.21, 2);
    expect(r.modalBaseShearsKn[1]).toBeCloseTo(67.28, 2);
    expect(r.modalBaseShearsKn[2]).toBeCloseTo(9.99, 2);
  });

  it("SRSS combination gives floor forces, shears, drift and moment", () => {
    const r = solveSpectra(std);
    expect(r.srssForcesKn[0]).toBeCloseTo(153.11, 2);
    expect(r.srssForcesKn[1]).toBeCloseTo(162.28, 2);
    expect(r.srssForcesKn[2]).toBeCloseTo(146.22, 2);
    expect(r.baseShearKn).toBeCloseTo(461.6, 2);
    expect(r.baseShearModalSrssKn).toBeCloseTo(366.57, 2);
    expect(r.baseMomentKnM).toBeCloseTo(3023.8, 1);
    expect(r.storyShearsKn[0]).toBeCloseTo(461.6, 2);
    expect(r.storyShearsKn[1]).toBeCloseTo(308.49, 2);
    expect(r.storyShearsKn[2]).toBeCloseTo(146.22, 2);
    expect(r.srssDisplacementsMm[0]).toBeCloseTo(12.2192, 4);
    expect(r.srssDisplacementsMm[1]).toBeCloseTo(21.1353, 4);
    expect(r.srssDisplacementsMm[2]).toBeCloseTo(25.2559, 4);
    expect(r.srssDriftsMm[0]).toBeCloseTo(12.2192, 4);
    expect(r.srssDriftsMm[1]).toBeCloseTo(8.9161, 4);
    expect(r.srssDriftsMm[2]).toBeCloseTo(4.1206, 4);
    expect(r.maxDriftMm).toBeCloseTo(12.2192, 4);
    expect(r.driftAngle).toBeCloseTo(0.0037028, 6);
    expect(r.driftDenominator).toBeCloseTo(270.1, 1);
    expect(r.spectrum).toHaveLength(121);
  });

  it("soft, heavy and flexible frames shift demand as expected", () => {
    const soft = solveSpectra({ m1T: 300, m2T: 300, m3T: 180, k1KnM: 12000, k2KnM: 24000, k3KnM: 30000, storyHeightM: 3, dampingRatio: 0.05, alphaMax: 0.16, tgS: 0.45 });
    expect(soft.modes[0].periodS).toBeCloseTo(1.7817, 4);
    expect(soft.modes[0].alpha).toBeCloseTo(0.04637, 5);
    expect(soft.modes[0].effectiveMassPct).toBeCloseTo(97.651, 3);
    expect(soft.baseShearKn).toBeCloseTo(383.09, 2);
    expect(soft.srssDriftsMm[0]).toBeCloseTo(28.933, 3);
    expect(soft.srssDriftsMm[1]).toBeCloseTo(9.8792, 4);
    expect(soft.driftDenominator).toBeCloseTo(103.7, 1);

    const heavy = solveSpectra({ m1T: 500, m2T: 450, m3T: 400, k1KnM: 60000, k2KnM: 60000, k3KnM: 50000, storyHeightM: 3.6, dampingRatio: 0.08, alphaMax: 0.32, tgS: 0.3 });
    expect(heavy.modes[0].periodS).toBeCloseTo(1.2044, 4);
    expect(heavy.modes[0].alpha).toBeCloseTo(0.08269, 5);
    expect(heavy.modes[0].effectiveMassPct).toBeCloseTo(90.685, 3);
    expect(heavy.baseShearKn).toBeCloseTo(1301.56, 2);
    expect(heavy.baseMomentKnM).toBeCloseTo(9617.7, 1);
    expect(heavy.srssDriftsMm[2]).toBeCloseTo(8.2517, 4);
    expect(heavy.driftDenominator).toBeCloseTo(213, 1);

    const flex = solveSpectra({ ...std, m1T: 250, m2T: 250, m3T: 180, k1KnM: 12000, k2KnM: 12000, k3KnM: 12000, tgS: 0.65 });
    expect(flex.modes[0].periodS).toBeCloseTo(1.8797, 4);
    expect(flex.modes[0].alpha).toBeCloseTo(0.06153, 5);
    expect(flex.baseShearKn).toBeCloseTo(481.98, 2);
    expect(flex.maxDriftMm).toBeCloseTo(32.055, 3);
    expect(flex.driftDenominator).toBeCloseTo(102.9, 1);
  });

  it("design spectrum follows rising, plateau, curved and linear branches", () => {
    expect(designSpectrumAlpha(0, 0.16, 0.35, 0.05)).toBeCloseTo(0.072, 9);
    expect(designSpectrumAlpha(0.05, 0.16, 0.35, 0.05)).toBeCloseTo(0.116, 9);
    expect(designSpectrumAlpha(0.1, 0.16, 0.35, 0.05)).toBeCloseTo(0.16, 9);
    expect(designSpectrumAlpha(0.7, 0.16, 0.35, 0.05)).toBeCloseTo(0.0857419, 6);
    expect(designSpectrumAlpha(3.0, 0.16, 0.35, 0.05)).toBeCloseTo(0.0335878, 6);
    expect(designSpectrumAlpha(6.0, 0.16, 0.35, 0.05)).toBeCloseTo(0.0239878, 6);
    expect(designSpectrumAlpha(8.0, 0.16, 0.35, 0.05)).toBeCloseTo(0.0239878, 6);
    expect(designSpectrumAlpha(0.5, 0.16, 0.35, 0.1)).toBeCloseTo(0.0937252, 5);
    expect(designSpectrumAlpha(0.3, 0.16, 0.35, 0.1)).toBeCloseTo(0.1266667, 6);
    expect(designSpectrumAlpha(0.05, 0.16, 0.35, 0.1)).toBeCloseTo(0.0993333, 6);
    expect(designSpectrumAlpha(3.0, 0.16, 0.35, 0.1)).toBeCloseTo(0.0299291, 6);
  });

  it("rejects invalid spectra inputs", () => {
    expect(() => solveSpectra({ ...std, m1T: 5 })).toThrow("input");
    expect(() => solveSpectra({ ...std, m3T: 2e4 })).toThrow("input");
    expect(() => solveSpectra({ ...std, k1KnM: 500 })).toThrow("input");
    expect(() => solveSpectra({ ...std, k2KnM: 2e7 })).toThrow("input");
    expect(() => solveSpectra({ ...std, storyHeightM: 1 })).toThrow("input");
    expect(() => solveSpectra({ ...std, dampingRatio: 0.01 })).toThrow("input");
    expect(() => solveSpectra({ ...std, dampingRatio: 0.2 })).toThrow("input");
    expect(() => solveSpectra({ ...std, alphaMax: 0.01 })).toThrow("input");
    expect(() => solveSpectra({ ...std, tgS: 0.1 })).toThrow("input");
  });
});

describe("extraction-lab: 液液萃取", () => {
  const std: ExtractionInput = {
    mode: "countercurrent",
    feedConc: 0.05,
    solventConc: 0,
    distributionK: 2,
    solventRatio: 1,
    feedFlowKmolH: 100,
    stages: 3,
  };

  it("countercurrent three stages with E=2 reaches 93.3% recovery", () => {
    const r = solveExtraction(std);
    expect(EXTRACTION_MODES).toEqual(["countercurrent", "crosscurrent"]);
    expect(r.totalFactor).toBeCloseTo(2, 9);
    expect(r.stageFactor).toBeCloseTo(2, 9);
    expect(r.xStar).toBe(0);
    expect(r.xOut).toBeCloseTo(0.0033333, 6);
    expect(r.yOut).toBeCloseTo(0.046667, 5);
    expect(r.recoveryPct).toBeCloseTo(93.333, 2);
    expect(r.removalPct).toBeCloseTo(93.333, 2);
    expect(r.extractedKmolH).toBeCloseTo(4.667, 3);
    expect(r.soluteInKmolH).toBeCloseTo(5, 9);
    expect(r.solventFlowKmolH).toBeCloseTo(100, 9);
    expect(r.stagePoints).toHaveLength(3);
    expect(r.stagePoints[0]).toEqual({ stage: 1, x: expect.closeTo(0.023333, 6), y: expect.closeTo(0.046667, 5) });
    expect(r.stagePoints[1]!.x).toBeCloseTo(0.01, 9);
    expect(r.stagePoints[1]!.y).toBeCloseTo(0.02, 9);
    expect(r.stagePoints[2]!.x).toBeCloseTo(0.0033333, 6);
    expect(r.stagePoints[2]!.y).toBeCloseTo(0.0066667, 6);
  });

  it("staircase path and operating line endpoints are consistent", () => {
    const r = solveExtraction(std);
    expect(r.opLine).not.toBeNull();
    expect(r.opLine!.x1).toBeCloseTo(r.xOut, 9);
    expect(r.opLine!.y1).toBeCloseTo(0, 9);
    expect(r.opLine!.x2).toBeCloseTo(0.05, 9);
    expect(r.opLine!.y2).toBeCloseTo(r.yOut, 9);
    expect(r.mccabePath).toHaveLength(7);
    expect(r.mccabePath[0]!.x).toBeCloseTo(0.05, 9);
    expect(r.mccabePath[0]!.y).toBeCloseTo(r.yOut, 9);
    expect(r.mccabePath[1]!.x).toBeCloseTo(0.023333, 5);
    expect(r.mccabePath[1]!.y).toBeCloseTo(r.yOut, 9);
    expect(r.mccabePath[2]!.x).toBeCloseTo(0.023333, 5);
    expect(r.mccabePath[2]!.y).toBeCloseTo(0.02, 9);
    expect(r.mccabePath[6]!.x).toBeCloseTo(r.xOut, 9);
    expect(r.mccabePath[6]!.y).toBeCloseTo(0, 9);
  });

  it("unit extraction factor halves by stage linearly", () => {
    const r = solveExtraction({ ...std, solventRatio: 0.5 });
    expect(r.totalFactor).toBeCloseTo(1, 9);
    expect(r.stageFactor).toBeCloseTo(1, 9);
    expect(r.xOut).toBeCloseTo(0.0125, 9);
    expect(r.yOut).toBeCloseTo(0.075, 9);
    expect(r.recoveryPct).toBeCloseTo(75, 9);
    expect(r.removalPct).toBeCloseTo(75, 9);
    expect(r.stagePoints[0]!.x).toBeCloseTo(0.0375, 9);
    expect(r.stagePoints[1]!.x).toBeCloseTo(0.025, 9);
    expect(r.stagePoints[2]!.x).toBeCloseTo(0.0125, 9);
    expect(r.stagePoints[0]!.y).toBeCloseTo(0.075, 9);
    expect(r.stagePoints[1]!.y).toBeCloseTo(0.05, 9);
    expect(r.stagePoints[2]!.y).toBeCloseTo(0.025, 9);
  });

  it("five countercurrent stages improve recovery at modest solvent ratio", () => {
    const r = solveExtraction({ ...std, distributionK: 1.5, solventRatio: 0.8, stages: 5 });
    expect(r.totalFactor).toBeCloseTo(1.2, 9);
    expect(r.stageFactor).toBeCloseTo(1.2, 9);
    expect(r.xOut).toBeCloseTo(0.0050353, 6);
    expect(r.yOut).toBeCloseTo(0.0562059, 5);
    expect(r.recoveryPct).toBeCloseTo(89.929, 2);
    expect(r.stagePoints).toHaveLength(5);
    expect(r.stagePoints[0]).toEqual({ stage: 1, x: expect.closeTo(0.037471, 5), y: expect.closeTo(0.056206, 5) });
    expect(r.stagePoints[3]!.x).toBeCloseTo(0.011078, 5);
    expect(r.stagePoints[4]!.x).toBeCloseTo(0.0050353, 6);
    expect(r.mccabePath).toHaveLength(11);
    expect(r.mccabePath[10]!.x).toBeCloseTo(r.xOut, 9);
    expect(r.mccabePath[10]!.y).toBeCloseTo(0, 9);
  });

  it("crosscurrent cascade splits solvent equally among stages", () => {
    const r = solveExtraction({ ...std, mode: "crosscurrent", solventRatio: 1.5 });
    expect(r.totalFactor).toBeCloseTo(3, 9);
    expect(r.stageFactor).toBeCloseTo(1, 9);
    expect(r.xOut).toBeCloseTo(0.00625, 9);
    expect(r.yOut).toBeCloseTo(0.0291667, 6);
    expect(r.recoveryPct).toBeCloseTo(87.5, 9);
    expect(r.removalPct).toBeCloseTo(87.5, 9);
    expect(r.extractedKmolH).toBeCloseTo(4.375, 9);
    expect(r.opLine).toBeNull();
    expect(r.mccabePath).toEqual([]);
    expect(r.cascadeX).toHaveLength(4);
    r.cascadeX.forEach((v, i) => expect(v).toBeCloseTo([0.05, 0.025, 0.0125, 0.00625][i]!, 9));
    expect(r.cascadeY).toHaveLength(3);
    r.cascadeY.forEach((v, i) => expect(v).toBeCloseTo([0.05, 0.025, 0.0125][i]!, 9));
    r.stagePoints.forEach((p, i) => expect(p.y).toBeCloseTo([0.05, 0.025, 0.0125][i]!, 9));
  });

  it("rejects invalid extraction inputs", () => {
    expect(() => solveExtraction({ ...std, feedConc: 0.0005 })).toThrow("input");
    expect(() => solveExtraction({ ...std, solventConc: 0.3 })).toThrow("input");
    expect(() => solveExtraction({ ...std, distributionK: 0.05 })).toThrow("input");
    expect(() => solveExtraction({ ...std, solventRatio: 0 })).toThrow("input");
    expect(() => solveExtraction({ ...std, feedFlowKmolH: 0 })).toThrow("input");
    expect(() => solveExtraction({ ...std, stages: 0 })).toThrow("input");
    expect(() => solveExtraction({ ...std, stages: 9 })).toThrow("input");
    expect(() => solveExtraction({ ...std, stages: 2.5 })).toThrow("input");
    expect(() => solveExtraction({ ...std, mode: "batch" as ExtractionInput["mode"] })).toThrow("input");
    expect(() => solveExtraction({ ...std, feedConc: 0.01, solventConc: 0.05, distributionK: 1 })).toThrow("input");
  });
});

describe("transport-lab: 运输问题", () => {
  const std: TransportInput = {
    supply: [20, 30, 25],
    demand: [15, 25, 20, 15],
    cost: [
      [4, 8, 8, 6],
      [5, 7, 6, 4],
      [6, 4, 5, 8],
    ],
  };

  it("standard balanced problem is optimised from 455 to 350", () => {
    const r = solveTransport(std);
    expect(r.balanced).toBe(true);
    expect(r.dummyRow).toBe(false);
    expect(r.dummyCol).toBe(false);
    expect(r.totalSupply).toBe(75);
    expect(r.totalDemand).toBe(75);
    expect(r.vogelCost).toBeCloseTo(455, 6);
    expect(r.totalCost).toBeCloseTo(350, 6);
    expect(r.iterations).toBe(3);
    expect(r.basicCount).toBe(6);
    expect(r.optimal).toBe(true);
    expect(r.matrix).toEqual([
      [15, 0, 0, 5],
      [0, 0, 20, 10],
      [0, 25, 0, 0],
    ]);
    expect(r.allocations).toHaveLength(5);
    expect(r.dualU).toEqual([0, -2, -4]);
    expect(r.dualV).toEqual([4, 8, 8, 6]);
    expect(r.reducedCost[0]).toEqual([0, 0, 0, 0]);
    expect(r.reducedCost[1]!.slice(0, 2)).toEqual([3, 1]);
    expect(r.reducedCost[2]![0]).toBeCloseTo(6, 9);
    expect(r.reducedCost[2]![2]).toBeCloseTo(1, 9);
    expect(r.rowTotals).toEqual([20, 30, 25]);
    expect(r.colTotals).toEqual([15, 25, 20, 15]);
  });

  it("dual potentials are feasible and complementary for the optimum", () => {
    const r = solveTransport(std);
    for (let i = 0; i < r.origRows; i += 1) {
      for (let j = 0; j < r.origCols; j += 1) {
        const rc = r.costAug[i]![j]! - r.dualU[i]! - r.dualV[j]!;
        expect(rc).toBeGreaterThanOrEqual(-1e-9);
        expect(r.reducedCost[i]![j]).toBeCloseTo(rc, 9);
        if (r.matrix[i]![j]! > 1e-9) expect(rc).toBeCloseTo(0, 9);
      }
    }
    const manual = r.matrix.reduce(
      (sum, row, i) => sum + row.reduce((acc, val, j) => acc + val * std.cost[i]![j]!, 0),
      0,
    );
    expect(r.totalCost).toBeCloseTo(manual, 9);
  });

  it("excess supply adds a zero-cost dummy sink", () => {
    const r = solveTransport({
      supply: [30, 40, 20],
      demand: [25, 35, 15],
      cost: [
        [5, 6, 4],
        [3, 5, 7],
        [6, 4, 5],
      ],
    });
    expect(r.balanced).toBe(false);
    expect(r.dummyCol).toBe(true);
    expect(r.dummyRow).toBe(false);
    expect(r.supplyAug).toEqual([30, 40, 20]);
    expect(r.demandAug).toEqual([25, 35, 15, 15]);
    expect(r.totalCost).toBeCloseTo(290, 6);
    expect(r.vogelCost).toBeCloseTo(290, 6);
    expect(r.iterations).toBe(1);
    expect(r.basicCount).toBe(6);
    expect(r.matrix).toEqual([
      [0, 0, 15, 15],
      [25, 15, 0, 0],
      [0, 20, 0, 0],
    ]);
    const dummy = r.allocations.find((a) => a.dummy)!;
    expect(dummy).toMatchObject({ from: 0, to: 3, amount: 15, unitCost: 0 });
    expect(r.allocations).toHaveLength(5);
    expect(r.dualU).toEqual([0, -1, -2]);
    expect(r.dualV).toEqual([4, 6, 4, 0]);
  });

  it("degenerate basis and already-optimal factory network keep six basic cells", () => {
    const deg = solveTransport({
      supply: [20, 20, 20],
      demand: [15, 15, 15, 15],
      cost: [
        [3, 5, 7, 6],
        [5, 4, 6, 8],
        [6, 7, 4, 5],
      ],
    });
    expect(deg.totalCost).toBeCloseTo(255, 6);
    expect(deg.vogelCost).toBeCloseTo(255, 6);
    expect(deg.iterations).toBe(0);
    expect(deg.basicCount).toBe(6);
    expect(deg.optimal).toBe(true);
    expect(deg.matrix).toEqual([
      [15, 0, 0, 5],
      [0, 15, 5, 0],
      [0, 0, 10, 10],
    ]);
    expect(deg.allocations).toHaveLength(6);

    const fac = solveTransport({
      supply: [40, 25, 15],
      demand: [20, 20, 20, 20],
      cost: [
        [3, 5, 7, 5],
        [6, 4, 3, 5],
        [5, 6, 4, 8],
      ],
    });
    expect(fac.totalCost).toBeCloseTo(315, 6);
    expect(fac.iterations).toBe(0);
    expect(fac.basicCount).toBe(6);
    expect(fac.matrix).toEqual([
      [20, 0, 0, 20],
      [0, 20, 5, 0],
      [0, 0, 15, 0],
    ]);
    expect(fac.dualU).toEqual([0, -1, 0]);
    expect(fac.dualV).toEqual([3, 5, 4, 5]);
  });

  it("transposing the standard problem keeps cost and mirrors allocations", () => {
    const transposed = solveTransport({
      supply: [15, 25, 20, 15],
      demand: [20, 30, 25],
      cost: [
        [4, 5, 6],
        [8, 7, 4],
        [8, 6, 5],
        [6, 4, 8],
      ],
    });
    expect(transposed.balanced).toBe(true);
    expect(transposed.dummyRow).toBe(false);
    expect(transposed.dummyCol).toBe(false);
    expect(transposed.supplyAug).toEqual([15, 25, 20, 15]);
    expect(transposed.demandAug).toEqual([20, 30, 25]);
    expect(transposed.totalCost).toBeCloseTo(350, 6);
    expect(transposed.iterations).toBe(1);
    expect(transposed.basicCount).toBe(6);
    expect(transposed.matrix).toEqual([
      [15, 0, 0],
      [0, 0, 25],
      [0, 20, 0],
      [5, 10, 0],
    ]);
  });

  it("rejects malformed transport data", () => {
    expect(() => solveTransport({ supply: [10], demand: [10, 5], cost: [[1, 2]] })).toThrow("input");
    expect(() => solveTransport({ supply: [10, 10], demand: [10], cost: [[1], [2]] })).toThrow("input");
    expect(() => solveTransport({ supply: [10, 10], demand: [10, 10], cost: [[1, 2]] })).toThrow("input");
    expect(() => solveTransport({ supply: [10, 10], demand: [10, 10], cost: [[1, 2], [3]] })).toThrow("input");
    expect(() => solveTransport({ ...std, supply: [20, -1, 25] })).toThrow("input");
    expect(() => solveTransport({ ...std, demand: [15, 0, 20, 15] })).toThrow("input");
    expect(() => solveTransport({ ...std, cost: [[4, 8, 8, 6], [5, 7, 6, 4], [6, -4, 5, 8]] })).toThrow("input");
    expect(() => solveTransport({ ...std, supply: [20, Number.NaN, 25] })).toThrow("input");
    expect(() => solveTransport({ ...std, cost: [[4, 8, 8], [5, 7, 6, 4], [6, 4, 5, 8]] })).toThrow("input");
  });
});

describe("kalman-lab: 一维卡尔曼滤波", () => {
  const std: KalmanInput = { p0M: 0, v0Ms: 10, accelMs2: 0, dtS: 1, steps: 60, processStdM: 0.5, measStdM: 5, seed: 42 };

  it("standard linear motion reaches steady gain 0.36 and cuts RMSE by 40%", () => {
    const r = solveKalman(std);
    expect(r.sampleCount).toBe(61);
    expect(r.points).toHaveLength(61);
    expect(r.rmseMeasM).toBeCloseTo(5.437, 3);
    expect(r.rmseEstM).toBeCloseTo(3.2362, 4);
    expect(r.rmseVelMs).toBeCloseTo(1.4626, 4);
    expect(r.improvementPct).toBeCloseTo(40.48, 2);
    expect(r.avgNis).toBeCloseTo(1.051, 3);
    expect(r.finalGainPos).toBeCloseTo(0.36, 5);
    expect(r.finalStdPosM).toBeCloseTo(3, 4);
    expect(r.steadyGainPos).toBeCloseTo(0.36, 6);
    expect(r.steadyStdPosM).toBeCloseTo(3, 5);
    expect(r.finalPosM).toBeCloseTo(600.835, 3);
    expect(r.finalVelMs).toBeCloseTo(10.1729, 4);
  });

  it("first sample and mid-run estimates match recursion", () => {
    const r = solveKalman(std);
    expect(r.points[0]!.measPosM).toBeCloseTo(-4.781, 3);
    expect(r.points[0]!.estPosM).toBeCloseTo(-4.781, 3);
    expect(r.points[0]!.gainPos).toBeCloseTo(0.5, 9);
    expect(r.points[0]!.nis).toBeCloseTo(0, 9);
    expect(r.points[1]!.estPosM).toBeCloseTo(6.1968, 4);
    expect(r.points[1]!.estVelMs).toBeCloseTo(9.7646, 4);
    expect(r.points[1]!.stdPosM).toBeCloseTo(4.5229, 4);
    expect(r.points[30]!.measPosM).toBeCloseTo(310.4332, 4);
    expect(r.points[30]!.estPosM).toBeCloseTo(303.3737, 4);
    expect(r.points[30]!.estVelMs).toBeCloseTo(11.0171, 4);
    expect(r.points[30]!.gainPos).toBeCloseTo(0.36, 5);
    expect(r.points[60]!.measPosM).toBeCloseTo(598.7958, 4);
    expect(r.points[60]!.estPosM).toBeCloseTo(600.8347, 4);
    expect(r.points[60]!.truePosM).toBeCloseTo(600, 9);
    expect(r.points[60]!.estVelMs).toBeCloseTo(10.1729, 4);
  });

  it("accelerating target tracks velocity with larger steady gain", () => {
    const r = solveKalman({ p0M: 0, v0Ms: 5, accelMs2: 2, dtS: 1, steps: 90, processStdM: 1, measStdM: 4, seed: 7 });
    expect(r.sampleCount).toBe(91);
    expect(r.rmseMeasM).toBeCloseTo(4.2722, 4);
    expect(r.rmseEstM).toBeCloseTo(2.9095, 4);
    expect(r.rmseVelMs).toBeCloseTo(1.7367, 4);
    expect(r.improvementPct).toBeCloseTo(31.9, 2);
    expect(r.avgNis).toBeCloseTo(0.975, 3);
    expect(r.finalGainPos).toBeCloseTo(0.50514, 5);
    expect(r.finalStdPosM).toBeCloseTo(2.8429, 4);
    expect(r.steadyGainPos).toBeCloseTo(0.50514, 5);
    expect(r.steadyStdPosM).toBeCloseTo(2.8429, 4);
    expect(r.finalPosM).toBeCloseTo(8552.315, 3);
    expect(r.finalVelMs).toBeCloseTo(185.9074, 4);
    expect(r.points[90]!.truePosM).toBeCloseTo(8550, 9);
    expect(r.points[30]!.estVelMs).toBeCloseTo(65.8575, 4);
  });

  it("noisy measurements increase smoothing benefit", () => {
    const r = solveKalman({ p0M: 0, v0Ms: 10, accelMs2: 0, dtS: 1, steps: 80, processStdM: 0.2, measStdM: 15, seed: 11 });
    expect(r.sampleCount).toBe(81);
    expect(r.rmseMeasM).toBeCloseTo(15.2697, 4);
    expect(r.rmseEstM).toBeCloseTo(7.0474, 4);
    expect(r.rmseVelMs).toBeCloseTo(1.672, 3);
    expect(r.improvementPct).toBeCloseTo(53.85, 2);
    expect(r.avgNis).toBeCloseTo(0.989, 3);
    expect(r.finalGainPos).toBeCloseTo(0.15062, 5);
    expect(r.finalStdPosM).toBeCloseTo(5.8216, 4);
    expect(r.steadyGainPos).toBeCloseTo(0.15062, 5);
    expect(r.steadyStdPosM).toBeCloseTo(5.8216, 4);
    expect(r.finalPosM).toBeCloseTo(806.34, 2);
    expect(r.finalVelMs).toBeCloseTo(10.3885, 4);
    expect(r.points[0]!.measPosM).toBeCloseTo(-17.06, 2);
    expect(r.points[1]!.estVelMs).toBeCloseTo(3.30036, 4);
  });

  it("low process noise with sub-second sampling tightens covariance", () => {
    const r = solveKalman({ p0M: 0, v0Ms: 8, accelMs2: 1, dtS: 0.5, steps: 120, processStdM: 0.1, measStdM: 6, seed: 5 });
    expect(r.sampleCount).toBe(121);
    expect(r.points[1]!.tS).toBeCloseTo(0.5, 9);
    expect(r.points[120]!.tS).toBeCloseTo(60, 9);
    expect(r.rmseMeasM).toBeCloseTo(5.3225, 4);
    expect(r.rmseEstM).toBeCloseTo(2.8689, 4);
    expect(r.rmseVelMs).toBeCloseTo(1.7126, 4);
    expect(r.improvementPct).toBeCloseTo(46.1, 2);
    expect(r.avgNis).toBeCloseTo(0.764, 3);
    expect(r.finalGainPos).toBeCloseTo(0.08724, 5);
    expect(r.finalStdPosM).toBeCloseTo(1.7722, 4);
    expect(r.finalPosM).toBeCloseTo(2278.81, 2);
    expect(r.finalVelMs).toBeCloseTo(67.992, 3);
    expect(r.steadyGainPos).toBeCloseTo(r.finalGainPos, 4);
    expect(r.steadyStdPosM).toBeCloseTo(r.finalStdPosM, 3);
  });

  it("rejects invalid Kalman inputs", () => {
    expect(() => solveKalman({ ...std, steps: 5 })).toThrow("input");
    expect(() => solveKalman({ ...std, steps: 301 })).toThrow("input");
    expect(() => solveKalman({ ...std, steps: 10.5 })).toThrow("input");
    expect(() => solveKalman({ ...std, processStdM: 0 })).toThrow("input");
    expect(() => solveKalman({ ...std, processStdM: 25 })).toThrow("input");
    expect(() => solveKalman({ ...std, measStdM: 0.01 })).toThrow("input");
    expect(() => solveKalman({ ...std, measStdM: 60 })).toThrow("input");
    expect(() => solveKalman({ ...std, seed: 0 })).toThrow("input");
    expect(() => solveKalman({ ...std, seed: 1.5 })).toThrow("input");
    expect(() => solveKalman({ ...std, dtS: 0.05 })).toThrow("input");
    expect(() => solveKalman({ ...std, dtS: 6 })).toThrow("input");
    expect(() => solveKalman({ ...std, p0M: 2000 })).toThrow("input");
    expect(() => solveKalman({ ...std, v0Ms: 200 })).toThrow("input");
    expect(() => solveKalman({ ...std, accelMs2: 30 })).toThrow("input");
  });
});

describe("rc-lab: 单筋矩形截面受弯", () => {
  const std: RcInput = { fcNmm2: 14.3, fyNmm2: 360, widthMm: 250, heightMm: 500, coverMm: 40, momentKnM: 150 };

  it("standard beam gives as-required 1019.6 mm² and Mu 150 kN·m", () => {
    const r = solveRcSection(std);
    expect(RC_STATUSES).toEqual(["ok", "min", "over"]);
    expect(r.status).toBe("ok");
    expect(r.h0Mm).toBe(460);
    expect(r.xiB).toBeCloseTo(0.51765, 5);
    expect(r.rhoMin).toBeCloseTo(0.002, 9);
    expect(r.rhoMax).toBeCloseTo(0.02056, 5);
    expect(r.asMinMm2).toBeCloseTo(250, 6);
    expect(r.asMaxMm2).toBeCloseTo(2364.6, 1);
    expect(r.alphaS).toBeCloseTo(0.19829, 5);
    expect(r.xi!).toBeCloseTo(0.2232, 4);
    expect(r.xMm!).toBeCloseTo(102.67, 2);
    expect(r.leverArmMm!).toBeCloseTo(408.66, 2);
    expect(r.asReqMm2!).toBeCloseTo(1019.58, 2);
    expect(r.rhoReqPct!).toBeCloseTo(0.8157, 4);
    expect(r.muKnM).toBeCloseTo(150, 2);
    expect(r.muMaxKnM).toBeCloseTo(290.23, 2);
    expect(r.utilizationPct).toBeCloseTo(100, 2);
    expect(r.muCurve).toHaveLength(61);
    expect(r.muCurve[0]!.rhoPct).toBeCloseTo(0.04, 9);
    expect(r.muCurve[0]!.muKnM).toBeCloseTo(8.23, 2);
    expect(r.muCurve[30]!.rhoPct).toBeCloseTo(1.0995, 4);
    expect(r.muCurve[30]!.muKnM).toBeCloseTo(193.36, 2);
    expect(r.muCurve[60]!.rhoPct).toBeCloseTo(2.159, 3);
    expect(r.muCurve[60]!.muKnM).toBeCloseTo(314.9, 1);
    expect(r.rhoCurveMaxPct).toBeCloseTo(2.159, 3);
  });

  it("small moment falls below minimum reinforcement and uses As,min", () => {
    const r = solveRcSection({ ...std, momentKnM: 20 });
    expect(r.status).toBe("min");
    expect(r.alphaS).toBeCloseTo(0.02644, 5);
    expect(r.xi!).toBeCloseTo(0.05473, 5);
    expect(r.xMm!).toBeCloseTo(25.17, 2);
    expect(r.leverArmMm!).toBeCloseTo(447.41, 2);
    expect(r.asReqMm2!).toBeCloseTo(250, 9);
    expect(r.rhoReqPct!).toBeCloseTo(0.2, 9);
    expect(r.muKnM).toBeCloseTo(40.27, 2);
    expect(r.utilizationPct).toBeCloseTo(49.67, 2);
    expect(r.asReqMm2!).toBeCloseTo(r.asMinMm2, 9);
  });

  it("high moment exceeds xiB and is flagged over-reinforced", () => {
    const r = solveRcSection({ ...std, momentKnM: 320 });
    expect(r.status).toBe("over");
    expect(r.alphaS).toBeCloseTo(0.42302, 5);
    expect(r.xi!).toBeCloseTo(0.60762, 5);
    expect(r.xi!).toBeGreaterThan(r.xiB);
    expect(r.xMm!).toBeCloseTo(279.5, 1);
    expect(r.leverArmMm!).toBeCloseTo(320.25, 2);
    expect(r.asReqMm2!).toBeCloseTo(2775.62, 1);
    expect(r.rhoReqPct!).toBeCloseTo(2.2205, 4);
    expect(r.muKnM).toBeCloseTo(320, 2);
    expect(r.muMaxKnM).toBeCloseTo(290.23, 2);
    expect(r.muKnM).toBeGreaterThan(r.muMaxKnM);
    expect(r.asReqMm2!).toBeGreaterThan(r.asMaxMm2!);
  });

  it("alphaS at or above 0.5 reports over-reinforced without As", () => {
    const r = solveRcSection({ ...std, widthMm: 150, momentKnM: 300 });
    expect(r.alphaS).toBeGreaterThan(0.5);
    expect(r.status).toBe("over");
    expect(r.xi).toBeNull();
    expect(r.xMm).toBeNull();
    expect(r.leverArmMm).toBeNull();
    expect(r.asReqMm2).toBeNull();
    expect(r.rhoReqPct).toBeNull();
    expect(r.muKnM).toBeCloseTo(r.muMaxKnM, 9);
    expect(r.utilizationPct).toBeGreaterThan(100);
  });

  it("high-strength concrete and rebar use updated limits", () => {
    const r = solveRcSection({ fcNmm2: 19.1, fyNmm2: 435, widthMm: 300, heightMm: 600, coverMm: 45, momentKnM: 260 });
    expect(r.status).toBe("ok");
    expect(r.h0Mm).toBe(555);
    expect(r.xiB).toBeCloseTo(0.48219, 5);
    expect(r.rhoMin).toBeCloseTo(0.002, 9);
    expect(r.rhoMax).toBeCloseTo(0.02117, 5);
    expect(r.asMinMm2).toBeCloseTo(360, 9);
    expect(r.asMaxMm2).toBeCloseTo(3525.2, 1);
    expect(r.alphaS).toBeCloseTo(0.14731, 5);
    expect(r.xi!).toBeCloseTo(0.16013, 5);
    expect(r.xMm!).toBeCloseTo(88.87, 2);
    expect(r.leverArmMm!).toBeCloseTo(510.56, 2);
    expect(r.asReqMm2!).toBeCloseTo(1170.67, 2);
    expect(r.rhoReqPct!).toBeCloseTo(0.6504, 4);
    expect(r.muKnM).toBeCloseTo(260, 2);
    expect(r.muMaxKnM).toBeCloseTo(645.87, 1);
    expect(r.utilizationPct).toBeCloseTo(100, 2);
  });

  it("minimum reinforcement uses tabulated ft rather than 0.1 fc for high-strength concrete", () => {
    const r = solveRcSection({ ...std, fcNmm2: 27.5, momentKnM: 20 });
    expect(r.rhoMin).toBeCloseTo(Math.max(0.002, (0.45 * 2.04) / 360), 9);
    expect(r.rhoMin).toBeCloseTo(0.00255, 6);
    expect(r.asMinMm2).toBeCloseTo(r.rhoMin * 250 * 500, 6);
    const low = solveRcSection({ ...std, fcNmm2: 9.6 });
    expect(low.rhoMin).toBeCloseTo(Math.max(0.002, (0.45 * 1.1) / 360), 9);
  });

  it("rejects invalid RC inputs", () => {
    expect(() => solveRcSection({ ...std, fcNmm2: 4 })).toThrow("input");
    expect(() => solveRcSection({ ...std, fcNmm2: 40 })).toThrow("input");
    expect(() => solveRcSection({ ...std, fyNmm2: 180 })).toThrow("input");
    expect(() => solveRcSection({ ...std, fyNmm2: 600 })).toThrow("input");
    expect(() => solveRcSection({ ...std, widthMm: 50 })).toThrow("input");
    expect(() => solveRcSection({ ...std, heightMm: 150 })).toThrow("input");
    expect(() => solveRcSection({ ...std, coverMm: 10 })).toThrow("input");
    expect(() => solveRcSection({ ...std, coverMm: 100, heightMm: 200 })).toThrow("input");
    expect(() => solveRcSection({ ...std, momentKnM: 0 })).toThrow("input");
    expect(() => solveRcSection({ ...std, momentKnM: Number.NaN })).toThrow("input");
  });
});
