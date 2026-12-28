import { describe, expect, it } from "vitest";
import {
  COLUMN_CURVES,
  DEWATER_MODES,
  IIR_MODES,
  IIR_TYPES,
  PID_METHODS,
  WAVEPLATES,
  columnChi,
  solveAnova,
  solveColumn,
  solveDewatering,
  solveIir,
  solvePidTune,
  solvePolar,
  type ColumnInput,
  type DewateringInput,
  type IirInput,
  type PidTuneInput,
  type PolarInput,
} from "./index";

describe("pidtune-lab: PID 参数整定与闭环仿真", () => {
  const base: PidTuneInput = {
    gainK: 1,
    tauS: 10,
    delayS: 2.5,
    lambdaRatio: 1,
    setpoint: 1,
    method: "znOpen",
  };

  it("computes ultimate gain and all four tuning rules for the standard plant", () => {
    const r = solvePidTune(base);
    expect(PID_METHODS).toEqual(["znOpen", "znClosed", "cohenCoon", "imc"]);
    expect(r.thetaRatio).toBeCloseTo(0.25, 9);
    expect(r.ku).toBeCloseTo(6.93451, 4);
    expect(r.tuS).toBeCloseTo(9.15645, 4);
    const by = Object.fromEntries(r.methods.map((m) => [m.method, m]));
    expect(by.znOpen!.kp).toBeCloseTo(4.8, 6);
    expect(by.znOpen!.ti).toBeCloseTo(5, 6);
    expect(by.znOpen!.td).toBeCloseTo(1.25, 6);
    expect(by.znClosed!.kp).toBeCloseTo(4.16071, 4);
    expect(by.znClosed!.ti).toBeCloseTo(4.57823, 4);
    expect(by.znClosed!.td).toBeCloseTo(1.14456, 4);
    expect(by.cohenCoon!.kp).toBeCloseTo(5.67, 6);
    expect(by.cohenCoon!.ti).toBeCloseTo(5.58333, 4);
    expect(by.cohenCoon!.td).toBeCloseTo(0.86957, 4);
    expect(by.imc!.kp).toBeCloseTo(3, 6);
    expect(by.imc!.ti).toBeCloseTo(11.25, 6);
    expect(by.imc!.td).toBeCloseTo(1.11111, 4);
    expect(r.responses.length).toBe(4);
    expect(r.responses[0]!.tS.length).toBe(1601);
    expect(r.responses[0]!.y.length).toBe(1601);
    expect(r.responses[0]!.u.length).toBe(1601);
    expect(r.timeEndS).toBeCloseTo(120, 9);
    expect(r.selected.method).toBe("znOpen");
    // finalY 与响应序列最后一个采样点严格一致（不再取多走一步的状态）
    expect(r.responses[0]!.y[r.responses[0]!.y.length - 1]).toBe(by.znOpen!.finalY);
  });

  it("closed-loop metrics: ZN aggressive, IMC smooth", () => {
    const r = solvePidTune(base);
    const by = Object.fromEntries(r.methods.map((m) => [m.method, m]));
    expect(by.znOpen!.stable).toBe(true);
    expect(by.znOpen!.overshootPct!).toBeCloseTo(60.67, 1);
    expect(by.znOpen!.riseTimeS!).toBeCloseTo(1.5, 2);
    expect(by.znOpen!.settlingTimeS!).toBeCloseTo(24.675, 1);
    expect(by.znOpen!.iae!).toBeCloseTo(6.56, 2);
    expect(by.znOpen!.ise!).toBeCloseTo(4.185, 2);
    expect(by.znOpen!.peakU!).toBeCloseTo(7.248, 2);
    expect(by.znOpen!.finalY!).toBeCloseTo(1, 4);

    expect(by.znClosed!.overshootPct!).toBeCloseTo(54.93, 1);
    expect(by.znClosed!.settlingTimeS!).toBeCloseTo(20.25, 1);
    expect(by.cohenCoon!.overshootPct!).toBeCloseTo(84.36, 1);
    expect(by.cohenCoon!.settlingTimeS!).toBeCloseTo(34.35, 1);

    expect(by.imc!.stable).toBe(true);
    expect(by.imc!.overshootPct!).toBeCloseTo(4.07, 1);
    expect(by.imc!.riseTimeS!).toBeCloseTo(3.075, 2);
    expect(by.imc!.settlingTimeS!).toBeCloseTo(23.475, 1);
    expect(by.imc!.iae!).toBeCloseTo(4.921, 2);
    expect(by.imc!.ise!).toBeCloseTo(3.656, 2);
    expect(by.imc!.peakU!).toBeCloseTo(3.68, 2);
    expect(by.imc!.overshootPct!).toBeLessThan(by.znOpen!.overshootPct!);
    expect(by.imc!.iae!).toBeLessThan(by.cohenCoon!.iae!);
  });

  it("delay-dominant and lag-dominant plants", () => {
    const delay = solvePidTune({ ...base, gainK: 1.5, tauS: 5, delayS: 4 });
    const dm = Object.fromEntries(delay.methods.map((m) => [m.method, m]));
    expect(delay.ku).toBeCloseTo(1.763, 3);
    expect(delay.tuS).toBeCloseTo(12.8322, 3);
    expect(dm.znOpen!.kp).toBeCloseTo(1, 6);
    expect(dm.znOpen!.overshootPct!).toBeCloseTo(13.34, 1);
    expect(dm.cohenCoon!.overshootPct!).toBeCloseTo(50.23, 1);
    expect(dm.imc!.overshootPct!).toBeCloseTo(4.59, 1);
    expect(dm.imc!.settlingTimeS!).toBeCloseTo(22.725, 1);
    expect(delay.methods.every((m) => m.stable)).toBe(true);

    const lag = solvePidTune({ ...base, gainK: 0.8, tauS: 20, delayS: 1.5, lambdaRatio: 1.5, method: "znClosed" });
    const lm = Object.fromEntries(lag.methods.map((m) => [m.method, m]));
    expect(lag.ku).toBeCloseTo(26.9813, 3);
    expect(lm.znClosed!.kp).toBeCloseTo(16.1888, 3);
    expect(lm.znClosed!.ti).toBeCloseTo(2.914, 3);
    expect(lm.znClosed!.overshootPct!).toBeCloseTo(71.55, 1);
    expect(lm.imc!.kp).toBeCloseTo(8.6458, 3);
    expect(lm.imc!.ti).toBeCloseTo(20.75, 6);
    expect(lm.imc!.overshootPct!).toBeCloseTo(1.82, 1);
    expect(lm.imc!.settlingTimeS!).toBeCloseTo(8.48, 1);
    expect(lag.selected.method).toBe("znClosed");
  });

  it("high-gain plant and lambda ratio effect on IMC", () => {
    const r = solvePidTune({ ...base, gainK: 3, tauS: 8, delayS: 1.2, lambdaRatio: 0.8, setpoint: 2, method: "imc" });
    const by = Object.fromEntries(r.methods.map((m) => [m.method, m]));
    expect(r.ku).toBeCloseTo(3.7058, 3);
    expect(by.imc!.kp).toBeCloseTo(1.8376, 4);
    expect(by.imc!.ti).toBeCloseTo(8.6, 6);
    expect(by.imc!.td).toBeCloseTo(0.5581, 4);
    expect(by.imc!.overshootPct!).toBeCloseTo(4.91, 1);
    expect(by.imc!.settlingTimeS!).toBeCloseTo(12.88, 1);
    expect(by.znOpen!.overshootPct!).toBeCloseTo(74, 1);
    expect(by.znOpen!.finalY!).toBeCloseTo(2, 4);
    expect(r.selected.method).toBe("imc");

    const slow = solvePidTune({ ...base, lambdaRatio: 3, method: "imc" });
    const fast = solvePidTune({ ...base, lambdaRatio: 0.5, method: "imc" });
    expect(slow.selected.kp).toBeLessThan(fast.selected.kp);
    expect(slow.selected.ti).toBeCloseTo(fast.selected.ti, 9);
    expect(slow.selected.overshootPct!).toBeLessThan(fast.selected.overshootPct!);
  });

  it("rejects invalid parameters", () => {
    expect(() => solvePidTune({ ...base, method: "ziegler" as never })).toThrow("input");
    expect(() => solvePidTune({ ...base, gainK: 0 })).toThrow("input");
    expect(() => solvePidTune({ ...base, gainK: 30 })).toThrow("input");
    expect(() => solvePidTune({ ...base, tauS: 0.1 })).toThrow("input");
    expect(() => solvePidTune({ ...base, delayS: 0.01 })).toThrow("input");
    expect(() => solvePidTune({ ...base, delayS: 40 })).toThrow("input");
    expect(() => solvePidTune({ ...base, lambdaRatio: 0.1 })).toThrow("input");
    expect(() => solvePidTune({ ...base, lambdaRatio: 6 })).toThrow("input");
    expect(() => solvePidTune({ ...base, setpoint: 0 })).toThrow("input");
    expect(() => solvePidTune({ ...base, setpoint: NaN })).toThrow("input");
  });
});

describe("iir-lab: 数字 IIR 滤波器（双线性变换）", () => {
  const base: IirInput = {
    filterType: "butterworth",
    mode: "lowpass",
    order: 4,
    sampleRateHz: 1000,
    cutoffHz: 100,
    rippleDb: 1,
  };

  it("4th-order Butterworth low-pass: SOS, cutoff gain and stopband attenuation", () => {
    const r = solveIir(base);
    expect(IIR_TYPES).toEqual(["butterworth", "chebyshev1"]);
    expect(IIR_MODES).toEqual(["lowpass", "highpass"]);
    expect(r.sections).toBe(2);
    expect(r.sos.length).toBe(2);
    expect(r.poles.length).toBe(4);
    expect(r.zeros.length).toBe(4);
    expect(r.prewarpOmega).toBeCloseTo(0.32492, 5);
    expect(r.gainAtCutoffDb).toBeCloseTo(-3.0103, 3);
    expect(r.stopbandFreqHz).toBeCloseTo(200, 6);
    expect(r.stopbandAttenDb).toBeCloseTo(27.9657, 2);
    expect(r.groupDelayAtEdge).toBeCloseTo(8.0946, 2);
    expect(r.maxPoleRadius).toBeCloseTo(0.79545, 4);
    expect(r.maxPoleRadius).toBeLessThan(1);
    const s0 = r.sos[0]!;
    const s1 = r.sos[1]!;
    expect(s0.b0).toBeCloseTo(0.004824, 5);
    expect(s0.b1).toBeCloseTo(0.009649, 5);
    expect(s0.b2).toBeCloseTo(0.004824, 5);
    expect(s0.a1).toBeCloseTo(-1.320913, 4);
    expect(s0.a2).toBeCloseTo(0.632739, 4);
    expect(s1.b0).toBeCloseTo(1, 9);
    expect(s1.b1).toBeCloseTo(2, 9);
    expect(s1.b2).toBeCloseTo(1, 9);
    expect(s1.a1).toBeCloseTo(-1.0486, 3);
    expect(s1.a2).toBeCloseTo(0.29614, 4);
    expect(r.poles[0]!.re).toBeCloseTo(0.6605, 3);
    expect(Math.abs(r.poles[0]!.im)).toBeCloseTo(0.4433, 3);
    expect(r.zeros.every((z) => z.re === -1 && z.im === 0)).toBe(true);
  });

  it("Butterworth low-pass frequency response is normalized and monotone", () => {
    const r = solveIir(base);
    expect(r.freqHz.length).toBe(241);
    expect(r.magDb.length).toBe(241);
    expect(r.phaseDeg.length).toBe(241);
    expect(r.freqHz[0]).toBe(0);
    expect(r.freqHz[240]).toBeCloseTo(500, 6);
    expect(r.magDb[0]!).toBeCloseTo(0, 4);
    expect(r.magDb[240]!).toBeLessThan(-200);
    const idxCut = 48;
    expect(r.freqHz[idxCut]!).toBeCloseTo(100, 1);
    expect(r.magDb[idxCut]!).toBeCloseTo(-3.0103, 2);
    expect(r.phaseDeg[0]!).toBeCloseTo(0, 6);
    expect(r.phaseDeg[240]!).toBeLessThan(-300);
    for (let i = 1; i < 241; i += 1) {
      expect(r.magDb[i]!).toBeLessThanOrEqual(r.magDb[i - 1]! + 1e-9);
    }
  });

  it("Chebyshev I low-pass: ripple normalization and sharper roll-off", () => {
    const r = solveIir({ ...base, filterType: "chebyshev1" });
    expect(r.gainAtCutoffDb).toBeCloseTo(-1, 3);
    expect(r.magDb[0]!).toBeCloseTo(-1, 3);
    expect(r.stopbandAttenDb).toBeCloseTo(38.2689, 2);
    expect(r.groupDelayAtEdge).toBeCloseTo(14.9773, 2);
    expect(r.maxPoleRadius).toBeCloseTo(0.92099, 4);
    expect(r.sos[0]!.b0).toBeCloseTo(0.001836, 5);
    expect(r.sos[0]!.b1).toBeCloseTo(0.003671, 5);
    expect(r.sos[0]!.b2).toBeCloseTo(0.001836, 5);
    expect(r.sos[0]!.a1).toBeCloseTo(-1.499554, 4);
    expect(r.sos[0]!.a2).toBeCloseTo(0.848219, 4);
    const butter = solveIir(base);
    expect(r.stopbandAttenDb).toBeGreaterThan(butter.stopbandAttenDb);
    expect(r.groupDelayAtEdge).toBeGreaterThan(butter.groupDelayAtEdge);
  });

  it("high-pass designs mirror zeros to z = +1 and normalize at Nyquist", () => {
    const r = solveIir({ ...base, mode: "highpass", sampleRateHz: 2000, cutoffHz: 200 });
    expect(r.sections).toBe(2);
    expect(r.gainAtCutoffDb).toBeCloseTo(-3.0103, 3);
    expect(r.stopbandFreqHz).toBeCloseTo(100, 6);
    expect(r.stopbandAttenDb).toBeCloseTo(24.9789, 2);
    expect(r.groupDelayAtEdge).toBeCloseTo(0.5166, 3);
    expect(r.sos[0]!.b0).toBeCloseTo(0.432847, 5);
    expect(r.sos[0]!.b1).toBeCloseTo(-0.865693, 5);
    expect(r.sos[0]!.b2).toBeCloseTo(0.432847, 5);
    expect(r.sos[1]!.b1).toBeCloseTo(-2, 9);
    expect(r.zeros.every((z) => z.re === 1 && z.im === 0)).toBe(true);
    expect(r.magDb[0]!).toBeLessThan(-200);
    expect(r.magDb[240]!).toBeCloseTo(0, 4);
    expect(r.prewarpOmega).toBeCloseTo(0.32492, 5);
  });

  it("odd-order Chebyshev high-pass has one first-order section", () => {
    const r = solveIir({ ...base, filterType: "chebyshev1", mode: "highpass", order: 3, cutoffHz: 150, rippleDb: 0.5 });
    expect(r.sections).toBe(2);
    expect(r.poles.length).toBe(3);
    expect(r.zeros.length).toBe(3);
    expect(r.gainAtCutoffDb).toBeCloseTo(-0.5, 3);
    expect(r.stopbandFreqHz).toBeCloseTo(75, 6);
    expect(r.stopbandAttenDb).toBeCloseTo(20.9671, 2);
    expect(r.groupDelayAtEdge).toBeCloseTo(0.7286, 3);
    expect(r.maxPoleRadius).toBeCloseTo(0.79317, 4);
    expect(r.sos[0]!.b2).toBe(0);
    expect(r.sos[0]!.a2).toBe(0);
    expect(r.sos[0]!.b1).toBeCloseTo(-r.sos[0]!.b0, 9);
    expect(r.sos[1]!.b1).toBeCloseTo(-2, 9);
    expect(r.magDb[240]!).toBeCloseTo(0, 4);
  });

  it("odd-order Butterworth low-pass and different orders stay stable", () => {
    const r1 = solveIir({ ...base, order: 1 });
    expect(r1.sections).toBe(1);
    expect(r1.sos[0]!.b2).toBe(0);
    expect(r1.sos[0]!.a2).toBe(0);
    expect(r1.gainAtCutoffDb).toBeCloseTo(-3.0103, 3);
    expect(r1.maxPoleRadius).toBeLessThan(1);
    for (const order of [1, 2, 3, 4, 5, 6]) {
      const r = solveIir({ ...base, order });
      expect(r.maxPoleRadius).toBeLessThan(1);
      expect(r.sections).toBe(Math.ceil(order / 2));
      expect(r.magDb[0]!).toBeCloseTo(0, 3);
      expect(r.gainAtCutoffDb).toBeCloseTo(-3.0103, 3);
      expect(r.groupDelayAtEdge).toBeGreaterThan(0);
    }
  });

  it("rejects invalid parameters", () => {
    expect(() => solveIir({ ...base, filterType: "elliptic" as never })).toThrow("input");
    expect(() => solveIir({ ...base, mode: "bandpass" as never })).toThrow("input");
    expect(() => solveIir({ ...base, order: 0 })).toThrow("input");
    expect(() => solveIir({ ...base, order: 7 })).toThrow("input");
    expect(() => solveIir({ ...base, order: 2.5 })).toThrow("input");
    expect(() => solveIir({ ...base, sampleRateHz: 50 })).toThrow("input");
    expect(() => solveIir({ ...base, cutoffHz: 0.4 })).toThrow("input");
    expect(() => solveIir({ ...base, cutoffHz: 500 })).toThrow("input");
    expect(() => solveIir({ ...base, rippleDb: 0 })).toThrow("input");
    expect(() => solveIir({ ...base, rippleDb: 10 })).toThrow("input");
    expect(() => solveIir({ ...base, order: NaN })).toThrow("input");
  });
});

describe("column-lab: 钢柱稳定与压弯构件", () => {
  const base: ColumnInput = {
    curve: "b",
    areaCm2: 40,
    gyrationMm: 60,
    lengthM: 6,
    fyMpa: 235,
    eGpa: 206,
    axialKn: 300,
    momentKnm: 0,
    modulusCm3: 400,
    betaM: 1,
  };

  it("columnChi follows Perry formula and clamps at 1", () => {
    expect(COLUMN_CURVES).toEqual(["a", "b", "c", "d"]);
    expect(columnChi(0, 0.21)).toBe(1);
    expect(columnChi(0.1, 0.34)).toBe(1);
    expect(columnChi(1, 0.34)).toBeCloseTo(0.59702, 4);
    expect(columnChi(1, 0.49)).toBeLessThan(columnChi(1, 0.34));
    expect(columnChi(2, 0.76)).toBeLessThan(columnChi(2, 0.21));
    expect(() => columnChi(-1, 0.3)).toThrow("input");
  });

  it("stocky axially loaded column", () => {
    const r = solveColumn(base);
    expect(r.slenderness).toBeCloseTo(100, 9);
    expect(r.lambdaBar).toBeCloseTo(1.0751, 4);
    expect(r.lambdaPlastic).toBeCloseTo(93.014, 2);
    expect(r.alpha).toBeCloseTo(0.34, 9);
    expect(r.phi).toBeCloseTo(1.2267, 3);
    expect(r.chi).toBeCloseTo(0.55024, 4);
    expect(r.nbKn).toBeCloseTo(517.23, 2);
    expect(r.ncrKn).toBeCloseTo(813.26, 2);
    expect(r.nexPrimeKn).toBeCloseTo(739.32, 2);
    expect(r.axialUtil).toBeCloseTo(0.58, 4);
    expect(r.momentUtil).toBe(0);
    expect(r.totalUtil).toBeCloseTo(0.58, 4);
    expect(r.passes).toBe(true);
    expect(r.gammaX).toBe(1.05);
  });

  it("beam-column in-plane stability interaction", () => {
    const r = solveColumn({ ...base, curve: "c", areaCm2: 60, gyrationMm: 80, lengthM: 8, fyMpa: 345, axialKn: 450, momentKnm: 70, modulusCm3: 900 });
    expect(r.slenderness).toBeCloseTo(100, 9);
    expect(r.lambdaBar).toBeCloseTo(1.3026, 4);
    expect(r.chi).toBeCloseTo(0.3877, 4);
    expect(r.nbKn).toBeCloseTo(802.55, 2);
    expect(r.ncrKn).toBeCloseTo(1219.88, 2);
    expect(r.nexPrimeKn).toBeCloseTo(1108.98, 2);
    expect(r.axialUtil).toBeCloseTo(0.5607, 4);
    expect(r.momentUtil).toBeCloseTo(0.3179, 4);
    expect(r.totalUtil).toBeCloseTo(0.8786, 4);
    expect(r.passes).toBe(true);
    const fail = solveColumn({ ...base, curve: "c", areaCm2: 60, gyrationMm: 80, lengthM: 8, fyMpa: 345, axialKn: 600, momentKnm: 70, modulusCm3: 900 });
    expect(fail.totalUtil).toBeGreaterThan(1);
    expect(fail.passes).toBe(false);
  });

  it("slender column fails and stocky high-strength column passes", () => {
    const slender = solveColumn({ ...base, curve: "a", areaCm2: 50, gyrationMm: 45, lengthM: 12, axialKn: 150, momentKnm: 20, modulusCm3: 450, betaM: 0.85 });
    expect(slender.slenderness).toBeCloseTo(266.67, 2);
    expect(slender.lambdaBar).toBeCloseTo(2.8669, 3);
    expect(slender.chi).toBeCloseTo(0.11298, 4);
    expect(slender.nbKn).toBeCloseTo(132.76, 2);
    expect(slender.axialUtil).toBeCloseTo(1.1299, 3);
    expect(slender.momentUtil).toBeCloseTo(1.9979, 3);
    expect(slender.totalUtil).toBeCloseTo(3.1277, 3);
    expect(slender.passes).toBe(false);

    const stocky = solveColumn({ ...base, curve: "d", areaCm2: 80, gyrationMm: 90, lengthM: 3, fyMpa: 355, axialKn: 1200, momentKnm: 50, modulusCm3: 1000, betaM: 0.65 });
    expect(stocky.slenderness).toBeCloseTo(33.33, 2);
    expect(stocky.lambdaBar).toBeCloseTo(0.4405, 4);
    expect(stocky.chi).toBeCloseTo(0.82142, 4);
    expect(stocky.nbKn).toBeCloseTo(2332.85, 2);
    expect(stocky.ncrKn).toBeCloseTo(14638.6, 1);
    expect(stocky.axialUtil).toBeCloseTo(0.5144, 4);
    expect(stocky.momentUtil).toBeCloseTo(0.094, 4);
    expect(stocky.totalUtil).toBeCloseTo(0.6084, 4);
    expect(stocky.passes).toBe(true);
  });

  it("curves and interaction envelope are consistent", () => {
    const r = solveColumn(base);
    expect(r.curves.length).toBe(4);
    expect(r.curves[0]!.points.length).toBe(61);
    expect(r.curves.map((c) => c.curve)).toEqual(["a", "b", "c", "d"]);
    for (let i = 0; i < 4; i += 1) {
      const pts = r.curves[i]!.points;
      for (let j = 1; j < pts.length; j += 1) expect(pts[j]!.chi).toBeLessThanOrEqual(pts[j - 1]!.chi + 1e-12);
      expect(pts[60]!.chi).toBeLessThan(pts[20]!.chi);
    }
    expect(r.interactionCurve.length).toBe(61);
    expect(r.interactionCurve[0]!.axialKn).toBe(0);
    expect(r.interactionCurve[0]!.momentKnm).toBeCloseTo(98.7, 3);
    expect(r.interactionCurve[60]!.axialKn).toBeCloseTo(r.nbKn, 6);
    expect(r.interactionCurve[60]!.momentKnm).toBeCloseTo(0, 9);
    for (let j = 1; j < r.interactionCurve.length; j += 1) {
      expect(r.interactionCurve[j]!.momentKnm).toBeLessThan(r.interactionCurve[j - 1]!.momentKnm + 1e-9);
    }
  });

  it("rejects invalid parameters", () => {
    expect(() => solveColumn({ ...base, curve: "e" as never })).toThrow("input");
    expect(() => solveColumn({ ...base, areaCm2: 1 })).toThrow("input");
    expect(() => solveColumn({ ...base, gyrationMm: 5 })).toThrow("input");
    expect(() => solveColumn({ ...base, lengthM: 0.1 })).toThrow("input");
    expect(() => solveColumn({ ...base, fyMpa: 100 })).toThrow("input");
    expect(() => solveColumn({ ...base, eGpa: 100 })).toThrow("input");
    expect(() => solveColumn({ ...base, axialKn: -1 })).toThrow("input");
    expect(() => solveColumn({ ...base, momentKnm: -1 })).toThrow("input");
    expect(() => solveColumn({ ...base, modulusCm3: 1 })).toThrow("input");
    expect(() => solveColumn({ ...base, betaM: 0.2 })).toThrow("input");
    expect(() => solveColumn({ ...base, fyMpa: NaN })).toThrow("input");
  });
});

describe("anova-lab: 单因素方差分析与 Kruskal–Wallis", () => {
  const process = [[82, 85, 79, 84, 88], [75, 78, 72, 77, 74], [90, 93, 88, 91, 95]];

  it("ANOVA table and group statistics for a clear process difference", () => {
    const r = solveAnova({ groups: process, alpha: 0.05 });
    expect(r.k).toBe(3);
    expect(r.totalN).toBe(15);
    expect(r.grandMean).toBeCloseTo(83.4, 6);
    expect(r.ssBetween).toBeCloseTo(656.4, 6);
    expect(r.ssWithin).toBeCloseTo(97.2, 6);
    expect(r.ssTotal).toBeCloseTo(753.6, 6);
    expect(r.dfBetween).toBe(2);
    expect(r.dfWithin).toBe(12);
    expect(r.msBetween).toBeCloseTo(328.2, 6);
    expect(r.msWithin).toBeCloseTo(8.1, 6);
    expect(r.fStat).toBeCloseTo(40.5185, 3);
    expect(r.fP).toBeCloseTo(4.6042e-6, 9);
    expect(r.eta2).toBeCloseTo(0.87102, 4);
    expect(r.anovaReject).toBe(true);
    expect(r.groups.map((g) => g.mean)).toEqual([83.6, 75.2, 91.4]);
    expect(r.groups[0]!.sd).toBeCloseTo(3.3615, 3);
    expect(r.groups[1]!.sd).toBeCloseTo(2.3875, 3);
    expect(r.groups[2]!.sd).toBeCloseTo(2.7019, 3);
    expect(r.groups.map((g) => g.median)).toEqual([84, 75, 91]);
    expect(r.groups.map((g) => g.rankMean)).toEqual([8.1, 3, 12.9]);
    expect(r.groups[0]!.min).toBe(79);
    expect(r.groups[0]!.max).toBe(88);
    expect(r.strip.length).toBe(15);
    expect(r.strip.filter((s) => s.group === 0).every((s) => Math.abs(s.jitter) <= 0.4)).toBe(true);
  });

  it("Kruskal-Wallis H with tie correction", () => {
    const r = solveAnova({ groups: process, alpha: 0.05 });
    expect(r.kwH).toBeCloseTo(12.255, 3);
    expect(r.kwTieCorrection).toBeCloseTo(0.99821, 4);
    expect(r.kwHCorrected).toBeCloseTo(12.2769, 3);
    expect(r.kwDf).toBe(2);
    expect(r.kwP).toBeCloseTo(0.002158, 5);
    expect(r.epsilon2).toBeCloseTo(0.87692, 4);
    expect(r.kwReject).toBe(true);
    expect(r.kwHCorrected).toBeGreaterThanOrEqual(r.kwH);
  });

  it("similar groups are not significant in either test", () => {
    const r = solveAnova({
      groups: [[80, 84, 78, 82, 81], [79, 82, 85, 77, 83], [83, 80, 81, 86, 79]],
      alpha: 0.05,
    });
    expect(r.ssBetween).toBeCloseTo(1.7333, 4);
    expect(r.ssWithin).toBeCloseTo(91.6, 6);
    expect(r.fStat).toBeCloseTo(0.1135, 4);
    expect(r.fP).toBeCloseTo(0.893619, 5);
    expect(r.eta2).toBeCloseTo(0.01857, 4);
    expect(r.anovaReject).toBe(false);
    expect(r.kwH).toBeCloseTo(0.155, 3);
    expect(r.kwHCorrected).toBeCloseTo(0.1564, 3);
    expect(r.kwP).toBeCloseTo(0.924781, 4);
    expect(r.kwReject).toBe(false);
    expect(r.groups.map((g) => g.mean)).toEqual([81, 81.2, 81.8]);
  });

  it("outlier inflates within-group variance but rank test still detects shift", () => {
    const r = solveAnova({
      groups: [[50, 52, 49, 51, 48], [60, 62, 58, 61, 59], [70, 72, 68, 71, 95]],
      alpha: 0.05,
    });
    expect(r.fStat).toBeCloseTo(18.6214, 3);
    expect(r.fP).toBeCloseTo(0.0002094, 7);
    expect(r.eta2).toBeCloseTo(0.75631, 4);
    expect(r.kwH).toBeCloseTo(12.5, 6);
    expect(r.kwTieCorrection).toBeCloseTo(1, 9);
    expect(r.kwHCorrected).toBeCloseTo(12.5, 6);
    expect(r.kwP).toBeCloseTo(0.0019304, 6);
    expect(r.epsilon2).toBeCloseTo(0.89286, 4);
    expect(r.groups[2]!.mean).toBeCloseTo(75.2, 6);
    expect(r.groups[2]!.median).toBeCloseTo(71, 6);
    expect(r.groups[2]!.sd).toBeCloseTo(11.1669, 3);
    expect(r.groups[2]!.rankMean).toBeCloseTo(13, 6);
  });

  it("larger skewed dataset with ties", () => {
    const r = solveAnova({
      groups: [
        [12, 15, 14, 13, 16, 14, 15, 13],
        [20, 22, 18, 21, 19, 23, 17, 20],
        [30, 35, 28, 33, 31, 90, 29, 32],
      ],
      alpha: 0.05,
    });
    expect(r.totalN).toBe(24);
    expect(r.dfWithin).toBe(21);
    expect(r.ssBetween).toBeCloseTo(2609.3333, 3);
    expect(r.ssWithin).toBeCloseTo(3106, 6);
    expect(r.msBetween).toBeCloseTo(1304.6667, 3);
    expect(r.msWithin).toBeCloseTo(147.9048, 3);
    expect(r.fStat).toBeCloseTo(8.821, 3);
    expect(r.fP).toBeCloseTo(0.00165645, 7);
    expect(r.eta2).toBeCloseTo(0.45655, 4);
    expect(r.kwH).toBeCloseTo(20.48, 4);
    expect(r.kwTieCorrection).toBeCloseTo(0.99826, 4);
    expect(r.kwHCorrected).toBeCloseTo(20.5157, 3);
    expect(r.kwP).toBeCloseTo(3.5081e-5, 8);
    expect(r.epsilon2).toBeCloseTo(0.89199, 4);
    expect(r.groups[0]!.rankMean).toBeCloseTo(4.5, 6);
    expect(r.groups[1]!.rankMean).toBeCloseTo(12.5, 6);
    expect(r.groups[2]!.rankMean).toBeCloseTo(20.5, 6);
  });

  it("degenerate zero-variance cases stay finite", () => {
    const same = solveAnova({ groups: [[5, 5, 5], [5, 5, 5]], alpha: 0.05 });
    expect(same.fStat).toBe(0);
    expect(same.fP).toBe(1);
    expect(same.kwHCorrected).toBe(0);
    expect(same.kwP).toBe(1);
    expect(same.anovaReject).toBe(false);
    expect(same.kwReject).toBe(false);

    const separated = solveAnova({ groups: [[1, 1], [3, 3]], alpha: 0.05 });
    expect(separated.fStat).toBe(Number.POSITIVE_INFINITY);
    expect(separated.fP).toBe(0);
    expect(separated.anovaReject).toBe(true);
    expect(separated.kwH).toBeCloseTo(2.4, 9);
    expect(separated.kwTieCorrection).toBeCloseTo(0.8, 9);
    expect(separated.kwHCorrected).toBeCloseTo(3, 9);
    expect(separated.kwP).toBeCloseTo(0.08326, 4);
  });

  it("rejects invalid inputs", () => {
    expect(() => solveAnova({ groups: [process[0]!], alpha: 0.05 })).toThrow("input");
    expect(() => solveAnova({ groups: [[1], [2, 3]], alpha: 0.05 })).toThrow("input");
    expect(() => solveAnova({ groups: process, alpha: 0.5 })).toThrow("input");
    expect(() => solveAnova({ groups: process, alpha: 0 })).toThrow("input");
    expect(() => solveAnova({ groups: [[1, 2], [3, NaN]], alpha: 0.05 })).toThrow("input");
    expect(() => solveAnova({ groups: [[1, 2], [3, 4, 5]], alpha: 0.05 })).not.toThrow();
    expect(() => solveAnova({ groups: Array.from({ length: 9 }, () => [1, 2]), alpha: 0.05 })).toThrow("input");
    expect(() => solveAnova({ groups: [[1, 2], [1e10, 2]], alpha: 0.05 })).toThrow("input");
  });
});

describe("polar-lab: 偏振光与琼斯矩阵", () => {
  const base: PolarInput = {
    inputAngleDeg: 0,
    polarizerDeg: 0,
    waveplate: "none",
    waveplateDeg: 0,
    analyzerDeg: 60,
  };

  it("Malus law through polarizer and analyzer", () => {
    const r = solvePolar(base);
    expect(WAVEPLATES).toEqual(["none", "quarter", "half"]);
    expect(r.intensityAfterPolarizer).toBeCloseTo(1, 9);
    expect(r.stokes.s0).toBeCloseTo(1, 9);
    expect(r.stokes.s1).toBeCloseTo(1, 9);
    expect(r.stokes.s2).toBeCloseTo(0, 9);
    expect(r.stokes.s3).toBeCloseTo(0, 9);
    expect(r.orientationDeg).toBeCloseTo(0, 9);
    expect(r.ellipticityDeg).toBeCloseTo(0, 9);
    expect(r.axisMajor).toBeCloseTo(1, 9);
    expect(r.axisMinor).toBeCloseTo(0, 9);
    expect(r.handedness).toBe("none");
    expect(r.intensityAfterAnalyzer).toBeCloseTo(0.25, 9);
    expect(r.transmission).toBeCloseTo(0.25, 9);
    expect(r.maxIntensity).toBeCloseTo(1, 9);
    expect(r.minIntensity).toBeCloseTo(0, 9);
    expect(r.extinctionRatioDb).toBeNull();
    expect(r.analyzerCurve.length).toBe(91);
    expect(r.ellipse.length).toBe(73);
    expect(r.retardanceDeg).toBe(0);
    const fortyFive = solvePolar({ ...base, analyzerDeg: 45 });
    expect(fortyFive.intensityAfterAnalyzer).toBeCloseTo(0.5, 9);
    const crossed = solvePolar({ ...base, analyzerDeg: 90 });
    expect(crossed.intensityAfterAnalyzer).toBeCloseTo(0, 9);
  });

  it("general input angle with no waveplate obeys cos² projection twice", () => {
    const r = solvePolar({ inputAngleDeg: 20, polarizerDeg: 30, waveplate: "none", waveplateDeg: 0, analyzerDeg: 100 });
    const i1 = Math.cos((10 * Math.PI) / 180) ** 2;
    expect(r.intensityAfterPolarizer).toBeCloseTo(i1, 9);
    expect(r.intensityAfterAnalyzer).toBeCloseTo(i1 * Math.cos((70 * Math.PI) / 180) ** 2, 9);
    expect(r.orientationDeg).toBeCloseTo(30, 6);
    const blocked = solvePolar({ inputAngleDeg: 0, polarizerDeg: 90, waveplate: "quarter", waveplateDeg: 45, analyzerDeg: 0 });
    expect(blocked.intensityAfterPolarizer).toBeCloseTo(0, 12);
    expect(blocked.intensityAfterAnalyzer).toBeCloseTo(0, 12);
    expect(blocked.stokes.s0).toBeCloseTo(0, 12);
    expect(blocked.extinctionRatioDb).toBeNull();
    expect(blocked.handedness).toBe("none");
    expect(blocked.analyzerCurve.every((p) => p.intensity < 1e-18)).toBe(true);
  });

  it("quarter-wave plate at 45° produces circular polarization", () => {
    const r = solvePolar({ ...base, waveplate: "quarter", waveplateDeg: 45, analyzerDeg: 0 });
    expect(r.retardanceDeg).toBe(90);
    expect(r.stokes.s0).toBeCloseTo(1, 9);
    expect(r.stokes.s1).toBeCloseTo(0, 9);
    expect(r.stokes.s2).toBeCloseTo(0, 9);
    expect(r.stokes.s3).toBeCloseTo(-1, 9);
    expect(r.normStokes.s3).toBeCloseTo(-1, 9);
    expect(r.orientationDeg).toBe(0);
    expect(r.ellipticityDeg).toBeCloseTo(-45, 6);
    expect(r.axisMajor).toBeCloseTo(Math.SQRT1_2, 9);
    expect(r.axisMinor).toBeCloseTo(Math.SQRT1_2, 9);
    expect(r.handedness).toBe("right");
    expect(r.intensityAfterAnalyzer).toBeCloseTo(0.5, 9);
    expect(r.maxIntensity).toBeCloseTo(0.5, 9);
    expect(r.minIntensity).toBeCloseTo(0.5, 9);
    expect(r.extinctionRatioDb!).toBeCloseTo(0, 6);
    expect(r.analyzerCurve.every((p) => Math.abs(p.intensity - 0.5) < 1e-9)).toBe(true);
  });

  it("half-wave plate rotates linear polarization by twice its axis angle", () => {
    const r = solvePolar({ ...base, waveplate: "half", waveplateDeg: 22.5, analyzerDeg: 45 });
    expect(r.retardanceDeg).toBe(180);
    expect(r.stokes.s1).toBeCloseTo(0, 9);
    expect(r.stokes.s2).toBeCloseTo(1, 9);
    expect(r.stokes.s3).toBeCloseTo(0, 9);
    expect(r.orientationDeg).toBeCloseTo(45, 6);
    expect(r.ellipticityDeg).toBeCloseTo(0, 6);
    expect(r.axisMajor).toBeCloseTo(1, 9);
    expect(r.axisMinor).toBeCloseTo(0, 9);
    expect(r.handedness).toBe("none");
    expect(r.intensityAfterAnalyzer).toBeCloseTo(1, 9);
    expect(r.extinctionRatioDb).toBeNull();
    const other = solvePolar({ ...base, waveplate: "half", waveplateDeg: 30, analyzerDeg: 0 });
    expect(other.orientationDeg).toBeCloseTo(60, 6);
    expect(other.intensityAfterAnalyzer).toBeCloseTo(0.25, 9);
  });

  it("quarter-wave plate at 30° produces elliptical polarization", () => {
    const r = solvePolar({ ...base, waveplate: "quarter", waveplateDeg: 30, analyzerDeg: 0 });
    expect(r.stokes.s1).toBeCloseTo(0.25, 9);
    expect(r.stokes.s2).toBeCloseTo(0.433013, 6);
    expect(r.stokes.s3).toBeCloseTo(-0.866025, 6);
    expect(r.orientationDeg).toBeCloseTo(30, 6);
    expect(r.ellipticityDeg).toBeCloseTo(-30, 6);
    expect(r.axisMajor).toBeCloseTo(0.866025, 6);
    expect(r.axisMinor).toBeCloseTo(0.5, 6);
    expect(r.handedness).toBe("right");
    expect(r.intensityAfterAnalyzer).toBeCloseTo(0.625, 9);
    expect(r.maxIntensity).toBeCloseTo(0.75, 9);
    expect(r.minIntensity).toBeCloseTo(0.25, 9);
    expect(r.extinctionRatioDb!).toBeCloseTo(4.77121, 4);
    expect(r.axisMajor ** 2 + r.axisMinor ** 2).toBeCloseTo(r.stokes.s0, 9);
    for (const p of r.analyzerCurve) {
      expect(p.intensity).toBeGreaterThanOrEqual(0.25 - 1e-9);
      expect(p.intensity).toBeLessThanOrEqual(0.75 + 1e-9);
    }
  });

  it("rejects invalid inputs", () => {
    expect(() => solvePolar({ ...base, waveplate: "eighth" as never })).toThrow("input");
    expect(() => solvePolar({ ...base, analyzerDeg: 900 })).toThrow("input");
    expect(() => solvePolar({ ...base, inputAngleDeg: -800 })).toThrow("input");
    expect(() => solvePolar({ ...base, polarizerDeg: NaN })).toThrow("input");
  });
});

describe("dewatering-lab: 基坑降水与井流", () => {
  const base: DewateringInput = {
    mode: "single",
    aquiferThicknessM: 20,
    permeabilityMPerDay: 10,
    drawdownM: 6,
    wellRadiusM: 0.3,
    areaM2: 400,
    wellCount: 4,
    obsDistanceM: 20,
  };

  it("single complete well in unconfined aquifer", () => {
    const r = solveDewatering(base);
    expect(DEWATER_MODES).toEqual(["single", "pit"]);
    expect(r.radiusM).toBeCloseTo(0.3, 9);
    expect(r.influenceRadiusM).toBeCloseTo(170.005, 2);
    expect(r.totalQ).toBeCloseTo(1010.891, 1);
    expect(r.singleQ).toBeNull();
    expect(r.headAtRadiusM).toBeCloseTo(14, 9);
    expect(r.drawdownAtObs).toBeCloseTo(1.8028, 3);
    expect(r.profile.length).toBe(61);
    expect(r.profile[0]!.r).toBeCloseTo(0.3, 6);
    expect(r.profile[0]!.s).toBeCloseTo(6, 6);
    expect(r.profile[0]!.h).toBeCloseTo(14, 6);
    expect(r.profile[60]!.r).toBeCloseTo(170.005, 2);
    expect(r.profile[60]!.s).toBeCloseTo(0, 6);
    expect(r.qCurve.length).toBe(50);
    for (let i = 1; i < r.profile.length; i += 1) {
      expect(r.profile[i]!.s).toBeLessThan(r.profile[i - 1]!.s + 1e-9);
    }
    for (let i = 1; i < r.qCurve.length; i += 1) {
      expect(r.qCurve[i]!.q).toBeGreaterThan(r.qCurve[i - 1]!.q);
    }
    expect(r.qCurve[49]!.q).toBeCloseTo(1346.49, 1);
    const atWell = solveDewatering({ ...base, obsDistanceM: 0.1 });
    expect(atWell.drawdownAtObs).toBeCloseTo(6, 9);
    const beyond = solveDewatering({ ...base, obsDistanceM: 200 });
    expect(beyond.drawdownAtObs).toBe(0);
  });

  it("low-permeability clay gives much smaller yield", () => {
    const r = solveDewatering({ ...base, aquiferThicknessM: 15, permeabilityMPerDay: 0.2, drawdownM: 5, obsDistanceM: 10 });
    expect(r.influenceRadiusM).toBeCloseTo(17.6205, 3);
    expect(r.totalQ).toBeCloseTo(19.283, 2);
    expect(r.headAtRadiusM).toBeCloseTo(10, 9);
    expect(r.drawdownAtObs).toBeGreaterThan(0);
    expect(r.drawdownAtObs).toBeLessThan(5);
    const far = solveDewatering({ ...base, aquiferThicknessM: 15, permeabilityMPerDay: 0.2, drawdownM: 5, obsDistanceM: 20 });
    expect(far.drawdownAtObs).toBe(0);
  });

  it("pit treated as an equivalent large well", () => {
    const r = solveDewatering({ ...base, mode: "pit", aquiferThicknessM: 18, permeabilityMPerDay: 8, drawdownM: 6, wellRadiusM: 0.4, areaM2: 400, wellCount: 8, obsDistanceM: 30 });
    expect(r.radiusM).toBeCloseTo(11.2838, 3);
    expect(r.influenceRadiusM).toBeCloseTo(155.2838, 2);
    expect(r.totalQ).toBeCloseTo(1725.434, 1);
    expect(r.singleQ).toBeCloseTo(215.679, 2);
    expect(r.headAtRadiusM).toBeCloseTo(12, 9);
    expect(r.drawdownAtObs).toBeCloseTo(3.4697, 3);
    expect(r.profile[0]!.r).toBeCloseTo(11.2838, 3);
    expect(r.profile[0]!.s).toBeCloseTo(6, 6);
    expect(r.profile[60]!.s).toBeCloseTo(0, 6);
    const inside = solveDewatering({ ...base, mode: "pit", aquiferThicknessM: 18, permeabilityMPerDay: 8, drawdownM: 6, wellRadiusM: 0.4, areaM2: 400, wellCount: 8, obsDistanceM: 5 });
    expect(inside.drawdownAtObs).toBeCloseTo(6, 9);
    const outside = solveDewatering({ ...base, mode: "pit", aquiferThicknessM: 18, permeabilityMPerDay: 8, drawdownM: 6, wellRadiusM: 0.4, areaM2: 400, wellCount: 8, obsDistanceM: 300 });
    expect(outside.drawdownAtObs).toBe(0);
  });

  it("deep foundation pit with more wells", () => {
    const r = solveDewatering({ ...base, mode: "pit", aquiferThicknessM: 25, permeabilityMPerDay: 15, drawdownM: 10, wellRadiusM: 0.5, areaM2: 1600, wellCount: 12, obsDistanceM: 30 });
    expect(r.radiusM).toBeCloseTo(22.5676, 3);
    expect(r.influenceRadiusM).toBeCloseTo(409.866, 2);
    expect(r.totalQ).toBeCloseTo(6501.38, 1);
    expect(r.singleQ).toBeCloseTo(541.782, 2);
    expect(r.drawdownAtObs).toBeCloseTo(8.7434, 3);
    expect(r.profile[60]!.s).toBeCloseTo(0, 6);
    expect(r.qCurve[49]!.q).toBeCloseTo(7655.89, 1);
  });

  it("rejects invalid parameters", () => {
    expect(() => solveDewatering({ ...base, mode: "trench" as never })).toThrow("input");
    expect(() => solveDewatering({ ...base, aquiferThicknessM: 1 })).toThrow("input");
    expect(() => solveDewatering({ ...base, permeabilityMPerDay: 0 })).toThrow("input");
    expect(() => solveDewatering({ ...base, drawdownM: 0.05 })).toThrow("input");
    expect(() => solveDewatering({ ...base, drawdownM: 19 })).toThrow("input");
    expect(() => solveDewatering({ ...base, wellRadiusM: 0.01 })).toThrow("input");
    expect(() => solveDewatering({ ...base, areaM2: 1 })).toThrow("input");
    expect(() => solveDewatering({ ...base, wellCount: 0 })).toThrow("input");
    expect(() => solveDewatering({ ...base, wellCount: 2.5 })).toThrow("input");
    expect(() => solveDewatering({ ...base, obsDistanceM: 0 })).toThrow("input");
    expect(() => solveDewatering({ ...base, aquiferThicknessM: NaN })).toThrow("input");
  });
});
