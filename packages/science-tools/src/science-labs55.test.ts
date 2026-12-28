import { describe, expect, it } from "vitest";
import {
  solveBiElliptic,
  solveDigitalPid,
  solvePhase,
  solvePunch,
  solveRedObserver,
  solveTwoRing,
  type BiEllipticInput,
  type DigitalPidInput,
  type PhaseInput,
  type PunchInput,
  type RedObserverInput,
  type TwoRingInput,
} from "./index";

const roBase: RedObserverInput = {
  a11: 0,
  a12: 1,
  a21: -2,
  a22: -3,
  b1: 0,
  b2: 1,
  k1: 10,
  k2: 4,
  observerPole: -8,
  initialError: 1,
  setpoint: 1,
};

const dpBase: DigitalPidInput = {
  plantGain: 2,
  timeConstantS: 2,
  sampleTimeS: 0.1,
  kp: 1,
  ki: 0.8,
  kd: 0.3,
  uMax: 0,
  setpoint: 1,
};

const puBase: PunchInput = {
  mode: "punching",
  colC1Mm: 500,
  colC2Mm: 500,
  colType: "middle",
  slabThicknessMm: 200,
  effectiveDepthMm: 180,
  ftMpa: 1.43,
  loadKn: 380,
  beamWidthMm: 250,
  beamHeightMm: 500,
  fcMpa: 14.3,
  shearKn: 180,
  concentrated: false,
  shearSpanRatio: 2,
  stirrupLegs: 2,
  stirrupAreaMm2: 50.3,
  stirrupSpacingMm: 150,
  fyvMpa: 270,
};

const beamBase: PunchInput = {
  ...puBase,
  mode: "beam",
  effectiveDepthMm: 460,
};

const trBase: TwoRingInput = { flowM3S: 0.1, r1: 100, r2: 200, r3: 150, r4: 250, r5: 80 };

const biBase: BiEllipticInput = { muKm3S2: 398600, r1Km: 6771, r2Km: 42164, rbKm: 42164 };

const phBase: PhaseInput = {
  mode: "vanDerPol",
  mu: 1,
  x10: 0.2,
  x20: 0,
  damping: 0.3,
  gravity: 9.81,
  lengthM: 1,
  durationS: 30,
};

describe("redobserver-lab", () => {
  it("standard preset: gain, poles, output metrics", () => {
    const r = solveRedObserver(roBase);
    expect(r.observabilityDet).toBe(1);
    expect(r.observerGainL).toBeCloseTo(5, 12);
    expect(r.closedLoopTrace).toBeCloseTo(-7, 12);
    expect(r.closedLoopDet).toBeCloseTo(12, 12);
    expect(r.closedLoopPoles.map((p) => p.re)).toEqual([-3, -4]);
    expect(r.closedLoopStable).toBe(true);
    expect(r.ySteady).toBeCloseTo(1 / 12, 9);
    expect(r.fullOvershootPct).toBeCloseTo(0, 6);
    expect(r.obsOvershootPct).toBeCloseTo(0, 6);
    expect(r.fullSettlingS).toBeCloseTo(1.71, 2);
    expect(r.obsSettlingS).toBeCloseTo(2.124, 2);
    expect(r.initialError).toBe(1);
    expect(r.finalError).toBeLessThan(1e-9);
    expect(r.errorSettleS).toBeCloseTo(0.486, 2);
    const first = r.series[0]!;
    expect(first.yFull).toBe(0);
    expect(first.x2hat).toBe(1);
    expect(first.err).toBe(-1);
    const last = r.series[r.series.length - 1]!;
    expect(last.yObs).toBeCloseTo(1 / 12, 4);
    expect(last.x2hat).toBeCloseTo(0, 3);
  });

  it("faster observer settles the state estimate earlier", () => {
    const r = solveRedObserver({ ...roBase, observerPole: -20, initialError: 1.5 });
    expect(r.observerGainL).toBeCloseTo(17, 12);
    expect(r.errorSettleS).toBeCloseTo(0.18, 2);
    expect(r.obsSettlingS).toBeCloseTo(1.944, 2);
    expect(r.initialError).toBe(1.5);
    expect(r.finalError).toBeLessThan(1e-9);
  });

  it("slow observer pole delays both error and output convergence", () => {
    const r = solveRedObserver({ ...roBase, observerPole: -0.6 });
    expect(r.observerGainL).toBeCloseTo(-2.4, 9);
    expect(r.timeEndS).toBeCloseTo(13.3333, 2);
    expect(r.errorSettleS).toBeCloseTo(6.5097, 2);
    expect(r.obsSettlingS).toBeCloseTo(9.4495, 2);
    expect(r.finalError).toBeCloseTo(0.000335, 5);
  });

  it("oscillator and unstable plants still track under observer feedback", () => {
    const osc = solveRedObserver({ ...roBase, a21: -4, a22: 0, k1: 4, k2: 3, observerPole: -6 });
    expect(osc.observerGainL).toBeCloseTo(6, 9);
    expect(osc.closedLoopTrace).toBeCloseTo(-3, 9);
    expect(osc.closedLoopDet).toBeCloseTo(8, 9);
    expect(osc.closedLoopPoles[0]!.re).toBeCloseTo(-1.5, 9);
    expect(osc.closedLoopPoles[0]!.im).toBeCloseTo(2.398, 2);
    expect(osc.ySteady).toBeCloseTo(0.125, 9);
    expect(osc.fullOvershootPct).toBeCloseTo(14.012, 2);
    expect(osc.obsOvershootPct).toBeCloseTo(15.182, 2);
    expect(osc.obsSettlingS).toBeCloseTo(3.15, 2);

    const uns = solveRedObserver({ ...roBase, a21: 1, a22: 0.5, k1: 6, k2: 2 });
    expect(uns.observerGainL).toBeCloseTo(8.5, 9);
    expect(uns.closedLoopTrace).toBeCloseTo(-1.5, 9);
    expect(uns.closedLoopDet).toBeCloseTo(5, 9);
    expect(uns.ySteady).toBeCloseTo(0.2, 9);
    expect(uns.fullOvershootPct).toBeCloseTo(32.676, 2);
    expect(uns.obsOvershootPct).toBeCloseTo(32.373, 2);
    expect(uns.errorSettleS).toBeCloseTo(0.48003, 4);
  });

  it("rejects unobservable or invalid configurations", () => {
    expect(() => solveRedObserver({ ...roBase, a12: 0 })).toThrow("input");
    expect(() => solveRedObserver({ ...roBase, observerPole: 1 })).toThrow("input");
    expect(() => solveRedObserver({ ...roBase, k1: -1 })).toThrow("input");
  });
});

describe("digitalpid-lab", () => {
  it("PID preset: discrete coefficients, poles and performance", () => {
    const r = solveDigitalPid(dpBase);
    expect(r.ad).toBeCloseTo(0.951229, 5);
    expect(r.bd).toBeCloseTo(0.097541, 5);
    expect(r.q0).toBeCloseTo(4.08, 9);
    expect(r.q1).toBeCloseTo(7, 9);
    expect(r.q2).toBeCloseTo(3, 9);
    expect(r.poles).toHaveLength(3);
    expect(r.maxPoleMag).toBeCloseTo(0.942594, 4);
    expect(r.stable).toBe(true);
    expect(r.overshootPct).toBeCloseTo(4.7506, 2);
    expect(r.riseTimeS).toBeCloseTo(1.81, 2);
    expect(r.settlingTimeS).toBeCloseTo(6.08, 2);
    expect(r.iae).toBeCloseTo(0.8555, 3);
    expect(r.ise).toBeCloseTo(0.3276, 3);
    expect(r.peakU).toBeCloseTo(4.08, 6);
    expect(r.saturatedSteps).toBe(0);
    expect(r.finalY).toBeCloseTo(1, 3);
    expect(r.curve.length).toBe(1601);
  });

  it("PI preset removes derivative and gives two complex poles plus a zero pole", () => {
    const r = solveDigitalPid({ ...dpBase, kp: 1.2, ki: 1.2, kd: 0 });
    expect(r.q0).toBeCloseTo(1.32, 9);
    expect(r.q1).toBeCloseTo(1.2, 9);
    expect(r.q2).toBe(0);
    expect(r.poles).toHaveLength(3);
    expect(r.poles.filter((p) => Math.abs(p.mag) < 1e-9)).toHaveLength(1);
    expect(r.maxPoleMag).toBeCloseTo(0.913335, 4);
    expect(r.overshootPct).toBeCloseTo(7.9626, 2);
    expect(r.settlingTimeS).toBeCloseTo(4.4, 2);
    expect(r.finalY).toBeCloseTo(1, 4);
  });

  it("proportional-only controller leaves steady-state error", () => {
    const r = solveDigitalPid({ ...dpBase, kp: 2, ki: 0, kd: 0 });
    expect(r.poles).toHaveLength(1);
    expect(r.poles[0]!.re).toBeCloseTo(0.756147, 4);
    expect(r.stable).toBe(true);
    expect(r.overshootPct).toBe(0);
    expect(r.riseTimeS).toBeNull();
    expect(r.settlingTimeS).toBeNull();
    expect(r.finalY).toBeCloseTo(0.8, 6);
    expect(r.iae).toBeCloseTo(3.4877, 2);
  });

  it("coarse sampling increases overshoot while remaining stable", () => {
    const r = solveDigitalPid({ ...dpBase, sampleTimeS: 0.8 });
    expect(r.ad).toBeCloseTo(0.67032, 4);
    expect(r.bd).toBeCloseTo(0.65936, 4);
    expect(r.overshootPct).toBeCloseTo(32.861, 2);
    expect(r.settlingTimeS).toBeCloseTo(8.88, 2);
    expect(r.stable).toBe(true);
    expect(r.maxPoleMag).toBeCloseTo(0.747569, 4);
  });

  it("actuator saturation saturates and recovers with anti-windup", () => {
    const r = solveDigitalPid({ ...dpBase, kp: 1.5, ki: 2, kd: 0.2, uMax: 0.7 });
    expect(r.peakU).toBeCloseTo(0.7, 9);
    expect(r.saturatedSteps).toBe(14);
    expect(r.stable).toBe(true);
    expect(r.overshootPct).toBeCloseTo(3.3321, 2);
    expect(r.settlingTimeS).toBeCloseTo(4.74, 2);
    expect(r.finalY).toBeCloseTo(1, 4);
  });

  it("very long sampling period destabilizes the loop", () => {
    const r = solveDigitalPid({ ...dpBase, sampleTimeS: 2.5, kp: 1, ki: 0.8, kd: 0.4 });
    expect(r.stable).toBe(false);
    expect(r.maxPoleMag).toBeCloseTo(3.674363, 3);
    expect(r.maxPoleMag).toBeGreaterThan(1);
    expect(r.overshootPct).toBeNull();
    expect(r.iae).toBeNull();
  });

  it("rejects invalid gains and time constants", () => {
    expect(() => solveDigitalPid({ ...dpBase, kp: 0, ki: 0, kd: 0 })).toThrow("input");
    expect(() => solveDigitalPid({ ...dpBase, kp: -1 })).toThrow("input");
    expect(() => solveDigitalPid({ ...dpBase, timeConstantS: 0 })).toThrow("input");
    expect(() => solveDigitalPid({ ...dpBase, sampleTimeS: 0 })).toThrow("input");
  });
});

describe("punching-lab", () => {
  it("punching middle column preset", () => {
    const r = solvePunch(puBase);
    expect(r.mode).toBe("punching");
    expect(r.betaS).toBe(2);
    expect(r.alphaS).toBe(40);
    expect(r.um).toBe(2720);
    expect(r.eta1).toBeCloseTo(1, 9);
    expect(r.eta2).toBeCloseTo(1.161765, 5);
    expect(r.eta).toBeCloseTo(1, 9);
    expect(r.betaH).toBe(1);
    expect(r.capacityKn).toBeCloseTo(490.0896, 3);
    expect(r.util).toBeCloseTo(0.775368, 5);
    expect(r.passes).toBe(true);
    expect(r.concreteKn).toBeNull();
    expect(r.alphaCv).toBeNull();
  });

  it("edge and corner columns reduce the punching capacity", () => {
    const edge = solvePunch({ ...puBase, colC1Mm: 600, colC2Mm: 400, colType: "edge", slabThicknessMm: 220, effectiveDepthMm: 200, ftMpa: 1.57, loadKn: 560 });
    expect(edge.alphaS).toBe(30);
    expect(edge.um).toBe(2800);
    expect(edge.eta2).toBeCloseTo(1.035714, 5);
    expect(edge.eta).toBeCloseTo(1, 9);
    expect(edge.capacityKn).toBeCloseTo(615.44, 3);
    expect(edge.util).toBeCloseTo(0.909918, 5);
    expect(edge.passes).toBe(true);

    const corner = solvePunch({ ...puBase, colC1Mm: 800, colC2Mm: 400, colType: "corner", slabThicknessMm: 220, effectiveDepthMm: 200, loadKn: 600 });
    expect(corner.alphaS).toBe(20);
    expect(corner.um).toBe(3200);
    expect(corner.eta1).toBeCloseTo(1, 9);
    expect(corner.eta2).toBeCloseTo(0.8125, 9);
    expect(corner.eta).toBeCloseTo(0.8125, 9);
    expect(corner.capacityKn).toBeCloseTo(520.52, 3);
    expect(corner.util).toBeCloseTo(1.152693, 5);
    expect(corner.passes).toBe(false);
  });

  it("slab thickness factor betaH applies only above 800 mm", () => {
    const thick = solvePunch({ ...puBase, slabThicknessMm: 1000, effectiveDepthMm: 900, loadKn: 100 });
    const expected = Math.pow(0.8, 0.25);
    expect(thick.betaH).toBeCloseTo(expected, 9);
    expect(thick.capacityKn).toBeCloseTo(0.7 * expected * 1.43 * 1 * 2 * (500 + 500 + 1800) * 900 / 1000, 3);
  });

  it("beam shear preset (uniform load)", () => {
    const r = solvePunch(beamBase);
    expect(r.mode).toBe("beam");
    expect(r.alphaCv).toBeCloseTo(0.7, 9);
    expect(r.concreteKn).toBeCloseTo(115.115, 3);
    expect(r.stirrupKn).toBeCloseTo(83.2968, 3);
    expect(r.capacityKn).toBeCloseTo(198.4118, 3);
    expect(r.sectionLimitKn).toBeCloseTo(411.125, 3);
    expect(r.util).toBeCloseTo(0.907204, 5);
    expect(r.ratioOk).toBe(true);
    expect(r.sectionOk).toBe(true);
    expect(r.passes).toBe(true);
    expect(r.stirrupRatio).toBeCloseTo(0.0026827, 6);
    expect(r.minStirrupRatio).toBeCloseTo(0.0012711, 6);
    expect(r.um).toBeNull();
  });

  it("concentrated load reduces concrete contribution via shear span ratio", () => {
    const r = solvePunch({ ...beamBase, concentrated: true, shearSpanRatio: 2, shearKn: 160 });
    expect(r.alphaCv).toBeCloseTo(1.75 / 3, 9);
    expect(r.concreteKn).toBeCloseTo(95.9292, 3);
    expect(r.capacityKn).toBeCloseTo(179.226, 3);
    expect(r.util).toBeCloseTo(0.892728, 5);
    expect(r.passes).toBe(true);
  });

  it("clamps shear span ratio to 1.5 until 3 for concentrated loads", () => {
    const low = solvePunch({ ...beamBase, concentrated: true, shearSpanRatio: 1, shearKn: 160 });
    const edge = solvePunch({ ...beamBase, concentrated: true, shearSpanRatio: 1.5, shearKn: 160 });
    expect(low.alphaCv).toBeCloseTo(1.75 / 2.5, 9);
    expect(low.alphaCv).toBeCloseTo(edge.alphaCv, 12);
    expect(low.concreteKn).toBeCloseTo(115.115, 3);
    expect(low.capacityKn).toBeCloseTo(198.4118, 3);
    expect(low.util).toBeCloseTo(160 / 198.4118, 4);
    const mid = solvePunch({ ...beamBase, concentrated: true, shearSpanRatio: 3, shearKn: 160 });
    expect(mid.alphaCv).toBeCloseTo(1.75 / 4, 9);
  });

  it("beam overload fails the shear check", () => {
    const r = solvePunch({ ...beamBase, shearKn: 260, stirrupSpacingMm: 200 });
    expect(r.capacityKn).toBeCloseTo(177.5876, 3);
    expect(r.stirrupKn).toBeCloseTo(62.4726, 3);
    expect(r.util).toBeCloseTo(1.464066, 5);
    expect(r.passes).toBe(false);
    expect(r.sectionOk).toBe(true);
  });

  it("rejects invalid geometry and stirrup input", () => {
    expect(() => solvePunch({ ...puBase, effectiveDepthMm: 200 })).toThrow("input");
    expect(() => solvePunch({ ...beamBase, stirrupLegs: 2.5 })).toThrow("input");
    expect(() => solvePunch({ ...beamBase, fcMpa: 0 })).toThrow("input");
    expect(() => solvePunch({ ...puBase, mode: "other" as unknown as PunchInput["mode"] })).toThrow("input");
  });
});

describe("tworing-lab", () => {
  it("standard preset satisfies continuity and loop closure", () => {
    const r = solveTwoRing(trBase);
    expect(r.converged).toBe(true);
    expect(r.iterations).toBe(3);
    expect(r.flows.q1).toBeCloseTo(0.058565, 5);
    expect(r.flows.q2).toBeCloseTo(0.041435, 5);
    expect(r.flows.q3).toBeCloseTo(0.056361, 5);
    expect(r.flows.q4).toBeCloseTo(0.043639, 5);
    expect(r.flows.q5).toBeCloseTo(0.002204, 5);
    expect(r.initialClosure.c1).toBeCloseTo(-0.25, 9);
    expect(r.initialClosure.c2).toBeCloseTo(-0.25, 9);
    expect(Math.abs(r.finalClosure.c1)).toBeLessThan(1e-8);
    expect(Math.abs(r.finalClosure.c2)).toBeLessThan(1e-8);
    expect(r.headLosses.h1).toBeCloseTo(0.34298, 4);
    expect(r.headLosses.h2).toBeCloseTo(0.34337, 4);
    expect(r.headLosses.h3).toBeCloseTo(0.47648, 4);
    expect(r.headLosses.h4).toBeCloseTo(0.47609, 4);
    expect(r.headLosses.h5).toBeCloseTo(0.00039, 4);
    expect(r.totalHeadLossM).toBeCloseTo(0.81947, 4);
    expect(r.nodeHeads.a).toBeCloseTo(0.81947, 4);
    expect(r.nodeHeads.b).toBeCloseTo(0.47648, 4);
    expect(r.nodeHeads.c).toBeCloseTo(0.47609, 4);
    expect(r.nodeHeads.d).toBeCloseTo(0, 9);
    const continuity = r.flows.q1 + r.flows.q2;
    expect(continuity).toBeCloseTo(0.1, 9);
    expect(r.flows.q3 + r.flows.q4).toBeCloseTo(0.1, 9);
    expect(r.flows.q3).toBeCloseTo(r.flows.q1 - r.flows.q5, 12);
    expect(r.history).toHaveLength(4);
  });

  it("balanced network converges immediately and splits equally", () => {
    const r = solveTwoRing({ ...trBase, r1: 120, r2: 120, r3: 120, r4: 120, r5: 120 });
    expect(r.iterations).toBe(0);
    expect(r.converged).toBe(true);
    expect(r.flows.q1).toBeCloseTo(0.05, 9);
    expect(r.flows.q5).toBeCloseTo(0, 9);
    expect(r.totalHeadLossM).toBeCloseTo(0.6, 9);
    expect(r.history).toHaveLength(1);
    expect(r.initialClosure.c1).toBeCloseTo(0, 9);
    expect(r.initialClosure.c2).toBeCloseTo(0, 9);
  });

  it("high bridge resistance suppresses cross flow", () => {
    const r = solveTwoRing({ ...trBase, r5: 800 });
    expect(r.converged).toBe(true);
    expect(r.flows.q5).toBeCloseTo(0.002027, 5);
    expect(r.headLosses.h5).toBeCloseTo(0.00329, 4);
    expect(r.totalHeadLossM).toBeCloseTo(0.81953, 4);
    expect(Math.abs(r.flows.q5)).toBeLessThan(0.0025);
  });

  it("cross-flow preset matches path head-loss equality", () => {
    const r = solveTwoRing({ ...trBase, r1: 80, r2: 300, r3: 260, r4: 120, r5: 40 });
    expect(r.converged).toBe(true);
    expect(r.iterations).toBe(4);
    expect(r.flows.q5).toBeCloseTo(0.024091, 5);
    expect(r.initialClosure.c1).toBeCloseTo(-0.55, 9);
    expect(r.initialClosure.c2).toBeCloseTo(0.35, 9);
    expect(r.headLosses.h1 + r.headLosses.h3).toBeCloseTo(r.headLosses.h2 + r.headLosses.h4, 9);
    expect(r.totalHeadLossM).toBeCloseTo(0.77948, 4);
  });

  it("rejects non-positive flow or resistance", () => {
    expect(() => solveTwoRing({ ...trBase, flowM3S: 0 })).toThrow("input");
    expect(() => solveTwoRing({ ...trBase, r3: 0 })).toThrow("input");
  });
});

describe("bielliptic-lab", () => {
  it("degenerate case rb = r2 reproduces Hohmann transfer", () => {
    const r = solveBiElliptic(biBase);
    expect(r.ascending).toBe(true);
    expect(r.vc1KmS).toBeCloseTo(7.6726, 4);
    expect(r.vc2KmS).toBeCloseTo(3.0747, 4);
    expect(r.dv1KmS).toBeCloseTo(2.39947, 4);
    expect(r.dv2KmS).toBeCloseTo(1.45722, 4);
    expect(r.dv3KmS).toBeCloseTo(0, 9);
    expect(r.totalDvKmS).toBeCloseTo(3.85669, 4);
    expect(r.hohmannDvKmS).toBeCloseTo(3.85669, 4);
    expect(r.savingsKmS).toBeCloseTo(0, 9);
    expect(r.betterThanHohmann).toBe(false);
    expect(r.time1S).toBeCloseTo(19044.33, 1);
    expect(r.time2S).toBe(0);
    expect(r.transferTimeDays).toBeCloseTo(0.22042, 5);
    expect(r.e2).toBeCloseTo(0, 9);
  });

  it("LEO to GEO via larger apoapsis costs more delta-v", () => {
    const r = solveBiElliptic({ ...biBase, rbKm: 80000 });
    expect(r.dv1KmS).toBeCloseTo(2.74614, 4);
    expect(r.dv2KmS).toBeCloseTo(0.97273, 4);
    expect(r.dv3KmS).toBeCloseTo(0.44407, 4);
    expect(r.totalDvKmS).toBeCloseTo(4.16294, 4);
    expect(r.savingsKmS).toBeCloseTo(-0.30625, 4);
    expect(r.savingsPct).toBeCloseTo(-7.9408, 3);
    expect(r.betterThanHohmann).toBe(false);
    expect(r.e1).toBeCloseTo(0.84393, 5);
    expect(r.e2).toBeCloseTo(0.30971, 5);
    expect(r.time1S).toBeCloseTo(44967.44, 1);
    expect(r.time2S).toBeCloseTo(75119.22, 1);
    expect(r.transferTimeDays).toBeCloseTo(1.38989, 4);
  });

  it("very high intermediate apoapsis for GEO is even worse", () => {
    const r = solveBiElliptic({ ...biBase, rbKm: 200000 });
    expect(r.totalDvKmS).toBeCloseTo(4.34768, 4);
    expect(r.savingsPct).toBeCloseTo(-12.731, 2);
    expect(r.transferTimeDays).toBeCloseTo(4.34104, 4);
    expect(r.a1Km).toBeCloseTo(103385.5, 1);
    expect(r.a2Km).toBeCloseTo(121082, 1);
  });

  it("lunar transfer benefits from bi-elliptic staging", () => {
    const r = solveBiElliptic({ ...biBase, r2Km: 384400, rbKm: 500000 });
    expect(r.dv1KmS).toBeCloseTo(3.10536, 4);
    expect(r.dv2KmS).toBeCloseTo(0.68651, 4);
    expect(r.dv3KmS).toBeCloseTo(0.06451, 4);
    expect(r.totalDvKmS).toBeCloseTo(3.85638, 4);
    expect(r.hohmannDvKmS).toBeCloseTo(3.91261, 4);
    expect(r.savingsKmS).toBeCloseTo(0.05623, 4);
    expect(r.savingsPct).toBeCloseTo(1.4371, 3);
    expect(r.betterThanHohmann).toBe(true);
    expect(r.e1).toBeCloseTo(0.97328, 4);
    expect(r.e2).toBeCloseTo(0.13071, 4);
    expect(r.transferTimeDays).toBeCloseTo(24.281, 2);
  });

  it("Mars preset and descending transfer behave symmetrically in delta-v", () => {
    const mars = solveBiElliptic({ muKm3S2: 42828, r1Km: 3596, r2Km: 20480, rbKm: 50000 });
    expect(mars.totalDvKmS).toBeCloseTo(1.90585, 4);
    expect(mars.hohmannDvKmS).toBeCloseTo(1.706, 3);
    expect(mars.savingsKmS).toBeCloseTo(-0.19985, 4);
    expect(mars.e1).toBeCloseTo(0.86581, 4);
    expect(mars.e2).toBeCloseTo(0.41884, 4);

    const up = solveBiElliptic({ ...biBase, rbKm: 120000 });
    const down = solveBiElliptic({ ...biBase, r1Km: 42164, r2Km: 6771, rbKm: 120000 });
    expect(down.ascending).toBe(false);
    expect(down.totalDvKmS).toBeCloseTo(up.totalDvKmS, 9);
    expect(down.transferTimeS).toBeCloseTo(up.transferTimeS, 6);
    expect(down.e1).toBeCloseTo(up.e2, 9);
    expect(down.e2).toBeCloseTo(up.e1, 9);
  });

  it("rejects intermediate radius below the outer orbit or equal orbits", () => {
    expect(() => solveBiElliptic({ ...biBase, rbKm: 30000 })).toThrow("input");
    expect(() => solveBiElliptic({ ...biBase, r2Km: 6771 })).toThrow("input");
    expect(() => solveBiElliptic({ ...biBase, muKm3S2: 0 })).toThrow("input");
  });
});

describe("phaseplane-lab", () => {
  it("Van der Pol mu=1 converges to amplitude ~2 and period 6.663", () => {
    const r = solvePhase(phBase);
    expect(r.mode).toBe("vanDerPol");
    expect(r.limitCycleReached).toBe(true);
    expect(r.limitCycleAmp).toBeCloseTo(2.0078, 3);
    expect(r.ampVariationPct).toBeLessThan(0.1);
    expect(r.periodS).toBeCloseTo(6.6629, 3);
    expect(r.periodTheoryS).toBeCloseTo(2 * Math.PI, 12);
    expect(r.x1Max).toBeCloseTo(2.0083, 3);
    expect(r.x1Min).toBeCloseTo(-2.0086, 3);
    expect(r.samples).toHaveLength(501);
    expect(r.energyInitial).toBeNull();
    expect(r.zeta).toBeNull();
  });

  it("strong relaxation oscillator mu=3 has longer period and reaches limit cycle", () => {
    const r = solvePhase({ ...phBase, mu: 3, x10: 2.5, durationS: 40 });
    expect(r.limitCycleReached).toBe(true);
    expect(r.limitCycleAmp).toBeCloseTo(2.022, 3);
    expect(r.ampVariationPct).toBeLessThan(0.1);
    expect(r.periodS).toBeCloseTo(8.8593, 3);
    expect(r.x2Max).toBeCloseTo(5.061, 2);
    expect(r.x2Min).toBeCloseTo(-5.065, 2);
  });

  it("weak damping grows from inside to the limit cycle", () => {
    const r = solvePhase({ ...phBase, mu: 0.4, x10: 0.1, durationS: 60 });
    expect(r.limitCycleReached).toBe(true);
    expect(r.limitCycleAmp).toBeCloseTo(1.9996, 3);
    expect(r.periodS).toBeCloseTo(6.3462, 3);
    expect(r.ampVariationPct).toBeLessThan(1);
  });

  it("mu=0 is a conservative center with exact period 2 pi", () => {
    const r = solvePhase({ ...phBase, mu: 0, x10: 1.5, durationS: 20 });
    expect(r.periodS).toBeCloseTo(2 * Math.PI, 3);
    expect(Math.max(Math.abs(r.x1Max), Math.abs(r.x1Min))).toBeCloseTo(1.5, 5);
    expect(r.x2Max).toBeCloseTo(1.5, 5);
  });

  it("underdamped pendulum: period, damping ratio and energy decay", () => {
    const r = solvePhase({ ...phBase, mode: "pendulum", x10: 0.6 });
    expect(r.mode).toBe("pendulum");
    expect(r.omega0).toBeCloseTo(3.13209, 5);
    expect(r.zeta).toBeCloseTo(0.047891, 5);
    expect(r.dampingType).toBe("under");
    expect(r.periodS).toBeCloseTo(2.0084, 3);
    expect(r.periodTheoryS).toBeCloseTo(2.00607, 4);
    expect(r.energyInitial).toBeCloseTo(1.71346, 4);
    expect(r.energyRatio).toBeCloseTo(0.000119, 6);
    expect(r.maxAngleDeg).toBeCloseTo(34.3775, 3);
    expect(r.limitCycleAmp).toBeNull();
  });

  it("critical and overdamped pendulums do not oscillate", () => {
    const c = solvePhase({ ...phBase, mode: "pendulum", x10: 0.6, damping: 6.264, durationS: 6 });
    expect(c.dampingType).toBe("critical");
    expect(c.zeta).toBeCloseTo(0.99997, 4);
    expect(c.periodS).toBeNull();
    expect(c.energyRatio).toBeLessThan(1e-9);
    expect(Math.abs(c.finalAngleRad ?? 1)).toBeLessThan(1e-4);

    const o = solvePhase({ ...phBase, mode: "pendulum", x10: 0.6, damping: 10, durationS: 6 });
    expect(o.dampingType).toBe("over");
    expect(o.zeta).toBeCloseTo(1.59638, 4);
    expect(o.periodS).toBeNull();
    expect(o.finalAngleRad).toBeCloseTo(0.000957, 5);
    expect(o.energyRatio).toBeLessThan(1e-5);
  });

  it("large-amplitude pendulum has longer period than small-angle theory", () => {
    const r = solvePhase({ ...phBase, mode: "pendulum", x10: 2.4, damping: 0.1, durationS: 20 });
    expect(r.maxAngleDeg).toBeCloseTo(137.51, 2);
    expect(r.periodS).toBeCloseTo(2.11644, 3);
    expect(r.periodTheoryS).toBeCloseTo(2.00607, 4);
    expect(r.periodS!).toBeGreaterThan(r.periodTheoryS!);
    expect(r.energyInitial).toBeCloseTo(17.0438, 3);
    expect(r.energyRatio).toBeCloseTo(0.16, 2);
  });

  it("rejects invalid mode, duration or initial angle", () => {
    expect(() => solvePhase({ ...phBase, durationS: 0 })).toThrow("input");
    expect(() => solvePhase({ ...phBase, mu: -1 })).toThrow("input");
    expect(() => solvePhase({ ...phBase, mode: "pendulum", x10: 4 })).toThrow("input");
  });
});
