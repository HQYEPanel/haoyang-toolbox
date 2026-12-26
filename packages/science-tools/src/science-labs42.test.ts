import { describe, expect, it } from "vitest";
import {
  DEFAULT_INPUT_PATTERNS,
  DIGITAL_MACHINE_IDS,
  FILTER_ORDERS,
  INDICATOR_DEFS,
  KW,
  MACHINES,
  analyzeFilter,
  beamAt,
  buildStateGraph,
  filterResponse,
  getMachine,
  indicatorColor,
  indicatorProgress,
  parseBitString,
  pitchRadii,
  prototypePoles,
  queueMetrics,
  queueWaitCurve,
  simulateMachine,
  solveBeam,
  solvePlanetary,
  stateBits,
  stateBitsText,
  stepMachine,
  titrationCurve,
  titrationPoint,
  validateMachine,
  type FilterInput,
  type TitrationSpec,
} from "./index";

describe("digital-lab: 同步时序逻辑与状态机", () => {
  it("parses bit strings and rejects malformed input", () => {
    expect(parseBitString("1011 0_1")).toEqual([1, 0, 1, 1, 0, 1]);
    expect(parseBitString("0,1")).toEqual([0, 1]);
    expect(() => parseBitString("")).toThrow("input");
    expect(() => parseBitString("102")).toThrow("input");
    expect(() => parseBitString("101", 2)).toThrow("input");
    expect(stateBits(5, 3)).toEqual([1, 0, 1]);
    expect(stateBitsText(3, 2)).toBe("11");
    expect(() => stateBits(4, 2)).toThrow("input");
  });

  it("simulates binary counter and mod-3 counter with enable", () => {
    const counter = simulateMachine("binary-counter", [1, 1, 1, 1, 1, 1, 1, 1]);
    expect(counter.states).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 0]);
    expect(counter.outputs).toEqual([0, 0, 0, 0, 0, 0, 0, 1, 0]);
    expect(counter.bits[7]).toEqual([1, 1, 1]);
    const held = simulateMachine("binary-counter", [1, 1, 0, 0, 1]);
    expect(held.states).toEqual([0, 1, 2, 2, 2, 3]);
    const mod3 = simulateMachine("mod3", [1, 1, 1, 0, 1]);
    expect(mod3.states).toEqual([0, 1, 2, 0, 0, 1]);
    expect(mod3.outputs).toEqual([0, 0, 1, 0, 0, 0]);
    expect(stepMachine("mod3", 2, 1)).toEqual({ state: 0, output: 0 });
  });

  it("runs Johnson counter and detects overlapping 1011 pattern", () => {
    const johnson = simulateMachine("johnson", [0, 1, 0, 1, 0, 1, 0]);
    expect(johnson.states).toEqual([0, 1, 3, 7, 6, 4, 0, 1]);
    expect(johnson.outputs).toEqual([0, 0, 0, 1, 1, 1, 0, 0]);
    const seq = simulateMachine("seq1011", parseBitString("1011011"));
    expect(seq.states).toEqual([0, 1, 2, 3, 4, 2, 3, 4]);
    expect(seq.outputs).toEqual([0, 0, 0, 0, 1, 0, 0, 1]);
    const none = simulateMachine("seq1011", parseBitString("100111"));
    expect(none.outputs.every((v) => v === 0)).toBe(true);
  });

  it("builds reachable state graphs and validates machine definitions", () => {
    const seq = buildStateGraph("seq1011");
    expect(seq.states.map((s) => s.state)).toEqual([0, 1, 2, 3, 4]);
    expect(seq.edges).toHaveLength(10);
    expect(seq.states[4]!.output).toBe(1);
    const johnson = buildStateGraph("johnson");
    expect(johnson.states.map((s) => s.state)).toEqual([0, 1, 3, 7, 6, 4]);
    expect(johnson.edges).toHaveLength(6);
    expect(johnson.edges.every((e) => e.input === null)).toBe(true);
    const counter = buildStateGraph("binary-counter");
    expect(counter.states).toHaveLength(8);
    expect(counter.edges).toHaveLength(16);
    const mod3 = buildStateGraph("mod3");
    expect(mod3.states).toHaveLength(3);
    expect(mod3.edges).toHaveLength(6);
    expect(DIGITAL_MACHINE_IDS).toHaveLength(4);
    for (const id of DIGITAL_MACHINE_IDS) {
      expect(() => validateMachine(MACHINES[id])).not.toThrow();
      expect(DEFAULT_INPUT_PATTERNS[id].length).toBeGreaterThan(0);
    }
    const broken = { ...MACHINES.mod3, transitions: MACHINES.mod3.transitions.slice(0, 2) };
    expect(() => validateMachine(broken)).toThrow("input");
    expect(() => getMachine("nope")).toThrow("input");
    expect(() => stepMachine("mod3", 3, 0)).toThrow("input");
  });
});

describe("gear-lab: 行星齿轮系运动学", () => {
  it("solves ring-fixed, sun-fixed and carrier-fixed modes", () => {
    const ringFixed = solvePlanetary({ sunTeeth: 24, planetTeeth: 18, mode: "ring-fixed", inputSpeed: 600 });
    expect(ringFixed.ringTeeth).toBe(60);
    expect(ringFixed.inputMember).toBe("sun");
    expect(ringFixed.outputMember).toBe("carrier");
    expect(ringFixed.speeds.carrier).toBeCloseTo(600 * 24 / 84, 10);
    expect(ringFixed.speeds.planet).toBeCloseTo(-400, 9);
    expect(ringFixed.planetRelative).toBeCloseTo(-400 - 600 * 24 / 84, 9);
    expect(ringFixed.ratio).toBeCloseTo(24 / 84, 12);
    expect(ringFixed.signedRatio).toBeGreaterThan(0);
    expect(ringFixed.direction).toBe("same");
    expect(ringFixed.willisRatio).toBeCloseTo(-2.5, 12);
    expect(ringFixed.balanced).toBe(true);
    expect(ringFixed.planetCount).toBe(3);

    const sunFixed = solvePlanetary({ sunTeeth: 20, planetTeeth: 20, mode: "sun-fixed", inputSpeed: 600 });
    expect(sunFixed.ringTeeth).toBe(60);
    expect(sunFixed.inputMember).toBe("ring");
    expect(sunFixed.outputMember).toBe("carrier");
    expect(sunFixed.speeds.carrier).toBeCloseTo(450, 9);
    expect(sunFixed.speeds.planet).toBeCloseTo(900, 9);
    expect(sunFixed.ratio).toBeCloseTo(0.75, 12);
    expect(sunFixed.balanced).toBe(false);
    expect(sunFixed.planetCount).toBe(1);

    const carrierFixed = solvePlanetary({ sunTeeth: 20, planetTeeth: 20, mode: "carrier-fixed", inputSpeed: 600 });
    expect(carrierFixed.outputMember).toBe("ring");
    expect(carrierFixed.speeds.carrier).toBe(0);
    expect(carrierFixed.speeds.ring).toBeCloseTo(-200, 9);
    expect(carrierFixed.speeds.planet).toBeCloseTo(-600, 9);
    expect(carrierFixed.signedRatio).toBeCloseTo(-1 / 3, 12);
    expect(carrierFixed.ratio).toBeCloseTo(1 / 3, 12);
    expect(carrierFixed.direction).toBe("opposite");
  });

  it("satisfies Willis relation and pitch radii for random tooth counts", () => {
    for (const [zs, zp] of [
      [18, 12],
      [30, 15],
      [12, 24],
    ] as const) {
      for (const mode of ["ring-fixed", "sun-fixed", "carrier-fixed"] as const) {
        const r = solvePlanetary({ sunTeeth: zs, planetTeeth: zp, mode, inputSpeed: 1000 });
        const ws = r.speeds.sun;
        const wr = r.speeds.ring;
        const wc = r.speeds.carrier;
        expect((ws - wc) / (wr - wc)).toBeCloseTo(-r.ringTeeth / zs, 9);
        const radii = pitchRadii(zs, zp);
        expect(radii.ring).toBeCloseTo((zs + 2 * zp) / 2, 12);
      }
    }
    expect(pitchRadii(24, 18)).toEqual({ sun: 12, planet: 9, ring: 30, orbit: 21 });
    expect(() => solvePlanetary({ sunTeeth: 5, planetTeeth: 10, mode: "ring-fixed", inputSpeed: 100 })).toThrow("input");
    expect(() => solvePlanetary({ sunTeeth: 20, planetTeeth: 10.5, mode: "ring-fixed", inputSpeed: 100 })).toThrow("input");
    expect(() => solvePlanetary({ sunTeeth: 20, planetTeeth: 10, mode: "ring-fixed", inputSpeed: 0 })).toThrow("input");
  });
});

describe("beam-lab: 梁内力图与挠度", () => {
  it("solves simply supported beam under central point load and UDL", () => {
    const pOnly = solveBeam({ support: "simply-supported", length: 6, ei: 20000, pointLoad: 20, pointPosition: 3, udl: 0 });
    expect(pOnly.reactions.leftForce).toBeCloseTo(10, 10);
    expect(pOnly.reactions.rightForce).toBeCloseTo(10, 10);
    expect(pOnly.maxMoment.value).toBeCloseTo(30, 8);
    expect(pOnly.maxMoment.x).toBeCloseTo(3, 8);
    expect(pOnly.maxShear.value).toBeCloseTo(10, 8);
    expect(pOnly.maxDeflectionMm.value).toBeCloseTo(4.5, 6);

    const both = solveBeam({ support: "simply-supported", length: 6, ei: 20000, pointLoad: 20, pointPosition: 3, udl: 5 });
    expect(both.reactions.leftForce).toBeCloseTo(25, 10);
    expect(both.reactions.rightForce).toBeCloseTo(25, 10);
    expect(both.maxMoment.value).toBeCloseTo(52.5, 6);
    expect(both.maxDeflectionMm.value).toBeCloseTo(8.71875, 4);
    expect(both.maxDeflectionMm.x).toBeCloseTo(3, 8);
    // 集中力处剪力突变
    expect(beamAt(both, 3, false).shear).toBeCloseTo(10, 8);
    expect(beamAt(both, 3, true).shear).toBeCloseTo(-10, 8);
    expect(beamAt(both, 3, true).moment).toBeCloseTo(52.5, 8);
  });

  it("solves eccentric load and cantilever beam analytically", () => {
    const ecc = solveBeam({ support: "simply-supported", length: 6, ei: 20000, pointLoad: 20, pointPosition: 2, udl: 0 });
    expect(ecc.reactions.leftForce).toBeCloseTo(40 / 3, 8);
    expect(ecc.reactions.rightForce).toBeCloseTo(20 / 3, 8);
    expect(ecc.maxMoment.value).toBeCloseTo(80 / 3, 6);
    const d = 2;
    const maxDefl = ((20 * d * Math.pow(36 - d * d, 1.5)) / (9 * Math.sqrt(3) * 6 * 20000)) * 1000;
    expect(ecc.maxDeflectionMm.value).toBeCloseTo(maxDefl, 2);

    const cant = solveBeam({ support: "cantilever", length: 6, ei: 20000, pointLoad: 20, pointPosition: 6, udl: 5 });
    expect(cant.reactions.leftForce).toBeCloseTo(50, 10);
    expect(cant.reactions.rightForce).toBe(0);
    expect(cant.reactions.leftMoment).toBeCloseTo(210, 8);
    expect(cant.maxMoment.value).toBeCloseTo(-210, 6);
    expect(cant.maxMoment.x).toBeCloseTo(0, 8);
    expect(cant.maxShear.value).toBeCloseTo(50, 6);
    expect(cant.maxDeflectionMm.value).toBeCloseTo(112.5, 4);
    expect(cant.maxDeflectionMm.x).toBeCloseTo(6, 8);

    const mid = solveBeam({ support: "cantilever", length: 6, ei: 20000, pointLoad: 20, pointPosition: 3, udl: 0 });
    expect(mid.reactions.leftMoment).toBeCloseTo(60, 8);
    expect(beamAt(mid, 3).deflectionMm).toBeCloseTo(9, 6);
    expect(beamAt(mid, 6).deflectionMm).toBeCloseTo(22.5, 6);
    expect(beamAt(mid, 6).moment).toBeCloseTo(0, 9);
  });

  it("validates beam parameters", () => {
    const base = { support: "simply-supported" as const, length: 6, ei: 20000, pointLoad: 20, pointPosition: 3, udl: 0 };
    expect(() => solveBeam({ ...base, pointPosition: 7 })).toThrow("input");
    expect(() => solveBeam({ ...base, length: 0.2 })).toThrow("input");
    expect(() => solveBeam({ ...base, ei: 0 })).toThrow("input");
    expect(() => solveBeam({ ...base, udl: -1 })).toThrow("input");
    expect(() => beamAt(base, -1)).toThrow("input");
  });
});

describe("filter-lab: 模拟滤波器设计", () => {
  it("computes Butterworth low-pass and high-pass responses", () => {
    const lp: FilterInput = { type: "butterworth", mode: "lowpass", order: 2, cutoffHz: 1000, rippleDb: 1 };
    const atCut = filterResponse(lp, 1000);
    expect(atCut.mag).toBeCloseTo(Math.SQRT1_2, 10);
    expect(atCut.magDb).toBeCloseTo(-3.0103, 3);
    const a2 = analyzeFilter(lp);
    expect(a2.cutoff3dbHz).toBeCloseTo(1000, 4);
    expect(a2.stopbandAttenuationDb).toBeCloseTo(40.00043, 3);
    expect(a2.phaseAtCutoffDeg).toBeCloseTo(-90, 4);
    expect(a2.dcGain).toBe(1);
    expect(a2.groupDelayAtDcMs).toBeCloseTo((Math.SQRT2 / (2 * Math.PI * 1000)) * 1000, 3);
    expect(a2.poles).toHaveLength(2);
    expect(a2.zeros).toHaveLength(0);
    expect(a2.poles.every((p) => p.re < 0)).toBe(true);
    expect(a2.points).toHaveLength(241);
    for (let i = 1; i < a2.points.length; i += 1) {
      expect(a2.points[i]!.phaseDeg).toBeLessThanOrEqual(a2.points[i - 1]!.phaseDeg + 1e-6);
    }

    const lp4: FilterInput = { type: "butterworth", mode: "lowpass", order: 4, cutoffHz: 500, rippleDb: 1 };
    expect(filterResponse(lp4, 1000).magDb).toBeCloseTo(-24.099, 2);
    const a4 = analyzeFilter(lp4);
    expect(a4.stopbandAttenuationDb).toBeCloseTo(80, 1);
    expect(a4.cutoff3dbHz).toBeCloseTo(500, 3);
    expect(FILTER_ORDERS).toEqual([1, 2, 3, 4]);

    const hp: FilterInput = { type: "butterworth", mode: "highpass", order: 2, cutoffHz: 1000, rippleDb: 1 };
    const hpCut = filterResponse(hp, 1000);
    expect(hpCut.mag).toBeCloseTo(Math.SQRT1_2, 10);
    const ahp = analyzeFilter(hp);
    expect(ahp.cutoff3dbHz).toBeCloseTo(1000, 3);
    expect(ahp.phaseAtCutoffDeg).toBeCloseTo(90, 3);
    expect(ahp.stopbandAttenuationDb).toBeCloseTo(40.00043, 3);
    expect(ahp.zeros).toHaveLength(2);
    expect(ahp.zeros.every((z) => z.re === 0 && z.im === 0)).toBe(true);
    expect(ahp.poles.every((p) => p.re < 0)).toBe(true);
    // 高通低频相位从接近 +180° 下降到 0°
    const lowPhase = filterResponse(hp, 10).phaseDeg;
    expect(lowPhase).toBeGreaterThan(170);
  });

  it("matches analytic Chebyshev-I magnitude with ripple", () => {
    const rippleDb = 1;
    const eps2 = Math.pow(10, rippleDb / 10) - 1;
    const cheb: FilterInput = { type: "chebyshev1", mode: "lowpass", order: 2, cutoffHz: 1000, rippleDb };
    const t2 = (x: number): number => 2 * x * x - 1;
    for (const x of [0.001, 0.25, 0.5, 1, 2, 10]) {
      const expected = 1 / Math.sqrt(1 + eps2 * t2(x) * t2(x));
      expect(filterResponse(cheb, x * 1000).mag).toBeCloseTo(expected, 7);
    }
    const a = analyzeFilter(cheb);
    expect(a.dcGain).toBeCloseTo(1 / Math.sqrt(1 + eps2), 10);
    expect(a.dcGainDb).toBeCloseTo(-1, 6);
    expect(a.passbandRippleDb).toBe(1);
    const expectedAtten = 10 * Math.log10(1 + eps2 * t2(10) * t2(10));
    expect(a.stopbandAttenuationDb).toBeCloseTo(expectedAtten, 4);
    expect(a.cutoff3dbHz).toBeGreaterThan(1000);
    expect(prototypePoles("chebyshev1", 2, rippleDb).every((p) => p.re < 0)).toBe(true);
    expect(prototypePoles("butterworth", 3).every((p) => p.re < 0)).toBe(true);
    const hp = analyzeFilter({ type: "chebyshev1", mode: "highpass", order: 2, cutoffHz: 1000, rippleDb });
    expect(filterResponse({ ...cheb, mode: "highpass" }, 1e6).mag).toBeCloseTo(a.dcGain, 5);
    expect(hp.zeros).toHaveLength(2);
  });

  it("computes Bessel delay-normalized response and validates input", () => {
    const bessel: FilterInput = { type: "bessel", mode: "lowpass", order: 2, cutoffHz: 1000, rippleDb: 1 };
    const at1 = filterResponse(bessel, 1000);
    expect(at1.mag).toBeCloseTo(3 / Math.sqrt(13), 9);
    expect(at1.magDb).toBeCloseTo(-1.5975, 3);
    expect(at1.phaseDeg).toBeCloseTo((-Math.atan2(3, 2) * 180) / Math.PI, 4);
    const a = analyzeFilter(bessel);
    expect(a.groupDelayAtDcMs).toBeCloseTo(1000 / (2 * Math.PI * 1000), 3);
    expect(a.cutoff3dbHz).toBeGreaterThan(1000);
    expect(a.passbandRippleDb).toBe(0);
    const b4 = analyzeFilter({ type: "bessel", mode: "lowpass", order: 4, cutoffHz: 1000, rippleDb: 1 });
    expect(b4.poles).toHaveLength(4);
    expect(b4.poles.every((p) => p.re < 0)).toBe(true);
    expect(() => prototypePoles("butterworth", 5)).toThrow("input");
    expect(() => analyzeFilter({ ...bessel, order: 0 })).toThrow("input");
    expect(() => analyzeFilter({ ...bessel, cutoffHz: 0 })).toThrow("input");
    expect(() => analyzeFilter({ ...bessel, rippleDb: 0.01 })).toThrow("input");
    expect(() => filterResponse(bessel, 0)).toThrow("input");
  });
});

describe("titration-lab: 酸碱滴定曲线", () => {
  const strong: TitrationSpec = { kind: "strong", acidConc: 0.1, acidVolumeMl: 25, baseConc: 0.1, pKa1: 7, pKa2: 7 };
  const mono: TitrationSpec = { kind: "monoprotic", acidConc: 0.1, acidVolumeMl: 25, baseConc: 0.1, pKa1: 4.76, pKa2: 7 };
  const di: TitrationSpec = { kind: "diprotic", acidConc: 0.1, acidVolumeMl: 25, baseConc: 0.1, pKa1: 2.5, pKa2: 6.5 };

  it("titrates strong acid with exact stoichiometric points", () => {
    expect(KW).toBe(1e-14);
    const curve = titrationCurve(strong);
    expect(curve.veq1).toBeCloseTo(25, 10);
    expect(curve.veq2).toBeNull();
    expect(curve.firstEquivalence.pH).toBeCloseTo(7, 6);
    expect(curve.halfEquivalence.pH).toBeCloseTo(1.4771, 3);
    expect(titrationPoint(strong, 0).pH).toBeCloseTo(1, 3);
    expect(titrationPoint(strong, 50).pH).toBeCloseTo(12.5229, 3);
    expect(curve.points.length).toBeGreaterThan(300);
    for (let i = 1; i < curve.points.length; i += 1) {
      expect(curve.points[i]!.pH).toBeGreaterThanOrEqual(curve.points[i - 1]!.pH - 1e-9);
    }
    expect(curve.maxSlope.dpHdv).toBeGreaterThan(50);
    expect(Math.abs(curve.maxSlope.volumeMl - 25)).toBeLessThan(0.2);
    expect(curve.points[0]!.fractions.a).toBe(1);
  });

  it("reproduces weak monoprotic acid pKa, half and equivalence pH", () => {
    const curve = titrationCurve(mono);
    expect(curve.veq1).toBeCloseTo(25, 10);
    expect(titrationPoint(mono, 0).pH).toBeCloseTo(2.88, 1);
    expect(curve.halfEquivalence.pH).toBeCloseTo(4.76, 1);
    expect(curve.firstEquivalence.pH).toBeCloseTo(8.73, 1);
    const half = titrationPoint(mono, 12.5);
    expect(half.fractions.ha).toBeCloseTo(half.fractions.a, 1);
    for (const v of [0, 5, 12.5, 20, 25, 30, 50]) {
      const p = titrationPoint(mono, v);
      expect(p.fractions.h2a + p.fractions.ha + p.fractions.a).toBeCloseTo(1, 10);
      expect(p.h * p.oh).toBeCloseTo(KW, 22);
      expect(p.dpHdv).toBeGreaterThan(0);
    }
    expect(curve.maxSlope.dpHdv).toBeGreaterThan(5);
  });

  it("resolves two jumps for a diprotic acid and validates indicators", () => {
    const curve = titrationCurve(di);
    expect(curve.veq1).toBeCloseTo(25, 10);
    expect(curve.veq2).toBeCloseTo(50, 10);
    expect(curve.firstEquivalence.pH).toBeCloseTo(4.5, 1);
    expect(Math.abs(curve.halfEquivalence.pH - 2.5)).toBeLessThan(0.12);
    expect(titrationPoint(di, 37.5).pH).toBeCloseTo(6.5, 1);
    expect(curve.secondEquivalence!.pH).toBeCloseTo(9.51, 1);
    expect(curve.points.some((p) => p.fractions.h2a > 0.4)).toBe(true);
    expect(curve.points.some((p) => p.fractions.a > 0.8)).toBe(true);
    // 第一计量点之后继续加碱，pH 显著上升
    expect(titrationPoint(di, 20).pH).toBeLessThan(3.2);
    expect(titrationPoint(di, 30).pH).toBeGreaterThan(4.5);

    expect(INDICATOR_DEFS.phenolphthalein.highPh).toBeGreaterThan(INDICATOR_DEFS.phenolphthalein.lowPh);
    expect(indicatorProgress("none", 7)).toBeNull();
    expect(indicatorColor("none", 7)).toBeNull();
    expect(indicatorColor("phenolphthalein", 7)).toBe("rgb(248, 250, 252)");
    expect(indicatorColor("phenolphthalein", 10)).toBe("rgb(225, 29, 72)");
    expect(indicatorProgress("phenolphthalein", 9.1)).toBeCloseTo(0.5, 10);
    expect(indicatorColor("methyl-orange", 2)).toBe("rgb(220, 38, 38)");
    expect(indicatorColor("bromothymol-blue", 8)).toBe("rgb(37, 99, 235)");
    expect(() => indicatorProgress("unknown" as "none", 7)).toThrow("input");
  });

  it("rejects invalid titration parameters", () => {
    expect(() => titrationCurve({ ...mono, acidConc: 0 })).toThrow("input");
    expect(() => titrationCurve({ ...mono, pKa1: 15 })).toThrow("input");
    expect(() => titrationCurve({ ...di, pKa2: 2.4 })).toThrow("input");
    expect(() => titrationCurve({ ...mono, baseConc: 0 })).toThrow("input");
    expect(() => titrationPoint(mono, -1)).toThrow("input");
    expect(() => titrationPoint({ ...mono, kind: "weird" as "strong" }, 5)).toThrow("input");
  });
});

describe("queue-lab: M/M/c 排队系统", () => {
  it("matches classic M/M/1 metrics and distribution", () => {
    const m = queueMetrics({ arrivalRate: 0.6, serviceRate: 1, servers: 1 });
    expect(m.offeredLoad).toBeCloseTo(0.6, 12);
    expect(m.rho).toBeCloseTo(0.6, 12);
    expect(m.p0).toBeCloseTo(0.4, 12);
    expect(m.waitProbability).toBeCloseTo(0.6, 12);
    expect(m.avgQueue).toBeCloseTo(0.9, 12);
    expect(m.avgWait).toBeCloseTo(1.5, 12);
    expect(m.avgNumber).toBeCloseTo(1.5, 12);
    expect(m.avgTimeInSystem).toBeCloseTo(2.5, 12);
    expect(m.distribution[0]!.probability).toBeCloseTo(0.4, 12);
    expect(m.distribution[1]!.probability).toBeCloseTo(0.24, 12);
    const sum = m.distribution.reduce((acc, p) => acc + p.probability, 0);
    expect(sum).toBeCloseTo(1, 6);
    const tail = m.distribution.filter((p) => p.n >= 1).reduce((acc, p) => acc + p.probability, 0);
    expect(tail).toBeCloseTo(m.waitProbability, 6);
  });

  it("matches M/M/2 Erlang C fractions and server scaling", () => {
    const m = queueMetrics({ arrivalRate: 3, serviceRate: 2, servers: 2 });
    expect(m.offeredLoad).toBeCloseTo(1.5, 12);
    expect(m.rho).toBeCloseTo(0.75, 12);
    expect(m.p0).toBeCloseTo(1 / 7, 12);
    expect(m.waitProbability).toBeCloseTo(9 / 14, 12);
    expect(m.avgQueue).toBeCloseTo(27 / 14, 11);
    expect(m.avgWait).toBeCloseTo(9 / 14, 11);
    expect(m.avgTimeInSystem).toBeCloseTo(8 / 7, 11);
    expect(m.avgNumber).toBeCloseTo(24 / 7, 11);
    const tail = m.distribution.filter((p) => p.n >= 2).reduce((acc, p) => acc + p.probability, 0);
    expect(tail).toBeCloseTo(m.waitProbability, 6);
    expect(m.distribution[0]!.probability).toBeCloseTo(1 / 7, 12);
    expect(m.distribution[1]!.probability).toBeCloseTo((1 / 7) * 1.5, 12);

    const m3 = queueMetrics({ arrivalRate: 3, serviceRate: 2, servers: 3 });
    expect(m3.rho).toBeCloseTo(0.5, 12);
    expect(m3.avgWait).toBeLessThan(m.avgWait);
    expect(m3.avgWait).toBeGreaterThan(0);
  });

  it("builds waiting-time curves and flags unstable or invalid inputs", () => {
    const curve = queueWaitCurve({ serviceRate: 4, servers: 2 }, 81);
    expect(curve.points).toHaveLength(81);
    expect(curve.minLambda).toBeCloseTo(0.4, 12);
    expect(curve.maxLambda).toBeCloseTo(7.84, 12);
    expect(curve.points[80]!.avgWait).toBeGreaterThan(curve.points[0]!.avgWait);
    expect(curve.points[80]!.rho).toBeCloseTo(0.98, 12);
    expect(() => queueMetrics({ arrivalRate: 4, serviceRate: 2, servers: 2 })).toThrow("unstable");
    expect(() => queueMetrics({ arrivalRate: 1, serviceRate: 2, servers: 1.5 })).toThrow("input");
    expect(() => queueMetrics({ arrivalRate: 0, serviceRate: 2, servers: 1 })).toThrow("input");
    expect(() => queueWaitCurve({ serviceRate: 2, servers: 0 })).toThrow("input");
  });
});
