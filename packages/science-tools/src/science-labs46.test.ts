import { describe, expect, it } from "vitest";
import {
  ASSIGNMENT_SIZE_MAX,
  DIGITAL_MOD_MODES,
  FRACTURE_GEOMETRIES,
  RESPONSE_PERIOD_MAX,
  RESPONSE_PERIOD_MIN,
  digitalModTheory,
  geometryFactor,
  parsePinchStreams,
  solveAssignment,
  solveDigitalMod,
  solveFracture,
  solveLotka,
  solvePinch,
  solveResponse,
  type DigitalModMode,
  type FractureInput,
  type LotkaInput,
  type PinchStreamInput,
  type ResponseInput,
} from "./index";

describe("response-lab: 地震反应谱", () => {
  const base: ResponseInput = {
    pgaG: 0.2,
    dampingRatio: 0.05,
    sitePeriodS: 0.5,
    durationS: 20,
    structurePeriodS: 0.5,
  };

  it("solves spectrum, structure response and ground motion peaks", () => {
    const r = solveResponse(base);
    expect(r.pgaG).toBe(0.2);
    expect(r.pgvMs).toBeCloseTo(0.1127, 4);
    expect(r.pgdM).toBeCloseTo(0.0592, 4);
    expect(r.peak.periodS).toBeCloseTo(0.499, 3);
    expect(r.peak.saG).toBeCloseTo(0.9101, 4);
    expect(r.peak.svMs).toBeCloseTo(0.7088, 4);
    expect(r.peak.sdM).toBeCloseTo(0.0563, 4);
    expect(r.spectrum).toHaveLength(81);
    expect(r.spectrum[0]!.periodS).toBeCloseTo(RESPONSE_PERIOD_MIN, 12);
    expect(r.spectrum[0]!.saG).toBeCloseTo(0.2061, 4);
    expect(r.spectrum[40]!.periodS).toBeCloseTo(0.4472, 4);
    expect(r.spectrum[40]!.saG).toBeCloseTo(0.6654, 4);
    expect(r.spectrum[80]!.periodS).toBeCloseTo(RESPONSE_PERIOD_MAX, 12);
    expect(r.spectrum[80]!.saG).toBeCloseTo(0.0028, 4);
    expect(r.structure.sdM).toBeCloseTo(0.0564571, 7);
    expect(r.structure.svMs).toBeCloseTo(0.7094609, 6);
    expect(r.structure.saG).toBeCloseTo(0.9091126, 6);
    expect(r.structure.absAccG).toBeCloseTo(0.9137842, 6);
    expect(r.history).toHaveLength(1001);
    expect(r.history[0]!.timeS).toBe(0);
    expect(r.history[r.history.length - 1]!.uM).toBeCloseTo(0.00816, 5);
    const maxHist = Math.max(...r.history.map((h) => h.absAccG));
    expect(maxHist).toBeCloseTo(0.91, 2);
  });

  it("satisfies spectral relations and peak selection", () => {
    const r = solveResponse(base);
    for (const pt of r.spectrum) {
      const omega = (2 * Math.PI) / pt.periodS;
      expect(pt.svMs).toBeCloseTo(omega * pt.sdM, 9);
      expect(pt.saG).toBeCloseTo((omega * omega * pt.sdM) / 9.80665, 9);
    }
    let maxSa = 0;
    for (const pt of r.spectrum) maxSa = Math.max(maxSa, pt.saG);
    expect(r.peak.saG).toBeCloseTo(maxSa, 12);
    expect(r.history.every((h) => Number.isFinite(h.uM) && h.absAccG >= 0)).toBe(true);
  });

  it("reflects site period, intensity and damping", () => {
    const hard = solveResponse({ ...base, pgaG: 0.35, sitePeriodS: 0.3, durationS: 15, structurePeriodS: 0.3 });
    expect(hard.peak.periodS).toBeCloseTo(0.3048, 4);
    expect(hard.peak.saG).toBeCloseTo(1.6565, 4);
    expect(hard.structure.saG).toBeCloseTo(1.7175, 4);
    expect(hard.structure.absAccG).toBeCloseTo(1.7266, 4);
    expect(hard.pgvMs).toBeCloseTo(0.1172, 4);
    expect(hard.history).toHaveLength(751);

    const soft = solveResponse({ ...base, pgaG: 0.15, sitePeriodS: 0.9, durationS: 30, dampingRatio: 0.08, structurePeriodS: 0.9 });
    expect(soft.peak.periodS).toBeCloseTo(0.8629, 4);
    expect(soft.peak.saG).toBeCloseTo(0.4394, 4);
    expect(soft.pgdM).toBeCloseTo(0.4595, 4);
    expect(soft.history).toHaveLength(1501);

    const damped = solveResponse({ ...base, pgaG: 0.3, dampingRatio: 0.2, structurePeriodS: 0.75, points: 41 });
    expect(damped.peak.periodS).toBeCloseTo(0.4472, 4);
    expect(damped.peak.saG).toBeCloseTo(0.4887, 4);
    expect(damped.structure.saG).toBeCloseTo(0.1532, 4);
    expect(damped.spectrum).toHaveLength(41);
  });

  it("rejects invalid inputs", () => {
    expect(() => solveResponse({ ...base, pgaG: 0.01 })).toThrow("input");
    expect(() => solveResponse({ ...base, dampingRatio: 0 })).toThrow("input");
    expect(() => solveResponse({ ...base, dampingRatio: 0.6 })).toThrow("input");
    expect(() => solveResponse({ ...base, sitePeriodS: 0.05 })).toThrow("input");
    expect(() => solveResponse({ ...base, durationS: 4 })).toThrow("input");
    expect(() => solveResponse({ ...base, durationS: 61 })).toThrow("input");
    expect(() => solveResponse({ ...base, structurePeriodS: 5 })).toThrow("input");
    expect(() => solveResponse({ ...base, points: 20 })).toThrow("input");
    expect(() => solveResponse({ ...base, points: 80.5 })).toThrow("input");
  });
});

describe("digitalmod-lab: 数字调制与眼图", () => {
  it("BPSK at 4 dB has expected theory, simulated errors and eye diagram", () => {
    const r = solveDigitalMod({ mode: "bpsk", ebN0Db: 4 });
    expect(r.m).toBe(2);
    expect(r.bitsPerSymbol).toBe(1);
    expect(r.esN0Db).toBeCloseTo(4, 9);
    expect(r.berTheory).toBeCloseTo(0.0125008, 7);
    expect(r.serTheory).toBeCloseTo(r.berTheory, 12);
    expect(r.bitErrors).toBe(35);
    expect(r.symbolErrors).toBe(35);
    expect(r.berMeasured).toBeCloseTo(0.0175, 6);
    expect(r.serMeasured).toBeCloseTo(0.0175, 6);
    expect(r.symbolsTested).toBe(2000);
    expect(r.evmRmsPct).toBeCloseTo(63.85, 2);
    expect(r.evmTheoryPct).toBeCloseTo(63.1, 1);
    expect(r.spectralEfficiency).toBe(1);
    expect(r.points).toHaveLength(2);
    expect(r.points[0]).toEqual({ index: 0, i: 1, q: 0, bits: "0" });
    expect(r.received).toHaveLength(2000);
    expect(r.eyeI).toHaveLength(64);
    expect(r.eyeI[0]).toHaveLength(33);
    expect(r.eyeQ[0]).toHaveLength(33);
    expect(r.eyeSamplesPerSymbol).toBe(16);
    expect(r.rolloff).toBe(0.35);
  });

  it("QPSK at 6 dB matches Gray mapping and SER/BER theory", () => {
    const r = solveDigitalMod({ mode: "qpsk", ebN0Db: 6 });
    expect(r.m).toBe(4);
    expect(r.bitsPerSymbol).toBe(2);
    expect(r.esN0Db).toBeCloseTo(9.0103, 4);
    expect(r.berTheory).toBeCloseTo(0.00238829, 8);
    expect(r.serTheory).toBeCloseTo(0.00477088, 8);
    expect(r.bitErrors).toBe(7);
    expect(r.symbolErrors).toBe(7);
    expect(r.berMeasured).toBeCloseTo(0.00175, 6);
    expect(r.serMeasured).toBeCloseTo(0.0035, 6);
    expect(r.evmRmsPct).toBeCloseTo(35.62, 2);
    expect(r.evmTheoryPct).toBeCloseTo(35.44, 2);
    expect(r.points.map((p) => p.bits)).toEqual(["00", "01", "11", "10"]);
    for (const p of r.points) {
      expect(Math.hypot(p.i, p.q)).toBeCloseTo(1, 12);
    }
    expect(r.spectralEfficiency).toBe(2);
  });

  it("8PSK at 8 dB uses Gray order and unit circle", () => {
    const r = solveDigitalMod({ mode: "8psk", ebN0Db: 8 });
    expect(r.m).toBe(8);
    expect(r.bitsPerSymbol).toBe(3);
    expect(r.berTheory).toBeCloseTo(0.00618105, 8);
    expect(r.serTheory).toBeCloseTo(0.0185432, 7);
    expect(r.bitErrors).toBe(38);
    expect(r.symbolErrors).toBe(38);
    expect(r.evmRmsPct).toBeCloseTo(22.85, 2);
    expect(r.points).toHaveLength(8);
    expect(r.points.map((p) => p.bits)).toEqual([
      "000", "001", "011", "010", "110", "111", "101", "100",
    ]);
    for (const p of r.points) {
      expect(Math.hypot(p.i, p.q)).toBeCloseTo(1, 12);
    }
  });

  it("16QAM at 10 dB has unit average energy and Gray quadrant mapping", () => {
    const r = solveDigitalMod({ mode: "16qam", ebN0Db: 10 });
    expect(r.m).toBe(16);
    expect(r.bitsPerSymbol).toBe(4);
    expect(r.esN0Db).toBeCloseTo(16.0206, 4);
    expect(r.berTheory).toBeCloseTo(0.00175415, 8);
    expect(r.serTheory).toBeCloseTo(0.0070166, 7);
    expect(r.bitErrors).toBe(12);
    expect(r.symbolErrors).toBe(12);
    expect(r.berMeasured).toBeCloseTo(0.0015, 6);
    expect(r.serMeasured).toBeCloseTo(0.006, 6);
    expect(r.evmRmsPct).toBeCloseTo(15.68, 2);
    expect(r.points).toHaveLength(16);
    const energy = r.points.reduce((sum, p) => sum + p.i * p.i + p.q * p.q, 0) / 16;
    expect(energy).toBeCloseTo(1, 12);
    expect(r.points.map((p) => p.bits)).toContain("10" + "11");
    expect(r.points[0]!.i).toBeCloseTo(-3 / Math.sqrt(10), 12);
    expect(r.points[0]!.q).toBeCloseTo(-3 / Math.sqrt(10), 12);
    expect(r.spectralEfficiency).toBe(4);
  });

  it("is deterministic for the same seed and changes with another seed", () => {
    const a = solveDigitalMod({ mode: "qpsk", ebN0Db: 6, seed: 123 });
    const b = solveDigitalMod({ mode: "qpsk", ebN0Db: 6, seed: 123 });
    const c = solveDigitalMod({ mode: "qpsk", ebN0Db: 6, seed: 124 });
    expect(a.bitErrors).toBe(b.bitErrors);
    expect(a.received[0]).toEqual(b.received[0]);
    expect(a.evmRmsPct).toBeCloseTo(b.evmRmsPct, 12);
    expect(JSON.stringify(a.received[0])).not.toBe(JSON.stringify(c.received[0]));
  });

  it("rejects invalid modes and ranges", () => {
    expect(() => solveDigitalMod({ mode: "16psk" as DigitalModMode, ebN0Db: 10 })).toThrow("input");
    expect(() => solveDigitalMod({ mode: "bpsk", ebN0Db: -3 })).toThrow("input");
    expect(() => solveDigitalMod({ mode: "bpsk", ebN0Db: 25 })).toThrow("input");
    expect(() => solveDigitalMod({ mode: "bpsk", ebN0Db: 10, seed: 1.5 })).toThrow("input");
    expect(() => solveDigitalMod({ mode: "bpsk", ebN0Db: 10, seed: 0 })).toThrow("input");
    expect(() => digitalModTheory("bpsk", -5)).toThrow("input");
    expect(DIGITAL_MOD_MODES).toEqual(["bpsk", "qpsk", "8psk", "16qam"]);
  });
});

describe("pinch-lab: 换热网络夹点分析", () => {
  const streams = (hot: string, cold: string, dt: number) => ({
    hot: parsePinchStreams(hot),
    cold: parsePinchStreams(cold),
    minApproachK: dt,
  });

  it("classic 2H2C problem has interior pinch at 110/100 °C", () => {
    const r = solvePinch(
      streams("H1 250 150 0.6; H2 120 40 0.5", "C1 100 200 1.0; C2 30 80 0.4", 10),
    );
    expect(r.hotDutyKw).toBeCloseTo(100, 9);
    expect(r.coldDutyKw).toBeCloseTo(120, 9);
    expect(r.minHeatingKw).toBeCloseTo(35, 9);
    expect(r.minCoolingKw).toBeCloseTo(15, 9);
    expect(r.maxRecoveryKw).toBeCloseTo(85, 9);
    expect(r.pinchHotC).toBeCloseTo(110, 9);
    expect(r.pinchColdC).toBeCloseTo(100, 9);
    expect(r.pinchHotC - r.pinchColdC).toBeCloseTo(10, 9);
    expect(r.multiplePinch).toBe(false);
    expect(r.hotDutyKw + r.minHeatingKw).toBeCloseTo(r.coldDutyKw + r.minCoolingKw, 9);
    expect(r.intervals).toHaveLength(6);
    expect(r.intervals[0]).toMatchObject({ upperShiftC: 245, lowerShiftC: 205, hotCp: 0.6, coldCp: 0 });
    expect(r.grandComposite).toHaveLength(7);
    expect(r.grandComposite[0]).toEqual({ tempC: 245, heatKw: 35 });
    expect(r.grandComposite[4]).toEqual({ tempC: 105, heatKw: 0 });
    expect(r.grandComposite[6]).toEqual({ tempC: 35, heatKw: 15 });
    expect(r.hotComposite[0]).toEqual({ tempC: 40, heatKw: 0 });
    expect(r.hotComposite[r.hotComposite.length - 1]).toEqual({ tempC: 250, heatKw: 100 });
    expect(r.coldComposite[0]).toEqual({ tempC: 30, heatKw: 15 });
    expect(r.coldComposite[r.coldComposite.length - 1]).toEqual({ tempC: 200, heatKw: 135 });
  });

  it("composite curves keep ΔTmin vertically and QH,min horizontally", () => {
    const r = solvePinch(
      streams("H1 250 150 0.6; H2 120 40 0.5", "C1 100 200 1.0; C2 30 80 0.4", 10),
    );
    const tempAt = (pts: { tempC: number; heatKw: number }[], heat: number): number | null => {
      for (let i = 1; i < pts.length; i += 1) {
        const a = pts[i - 1]!;
        const b = pts[i]!;
        if (heat >= a.heatKw - 1e-9 && heat <= b.heatKw + 1e-9 && b.heatKw - a.heatKw > 1e-12) {
          return a.tempC + ((b.tempC - a.tempC) * (heat - a.heatKw)) / (b.heatKw - a.heatKw);
        }
      }
      return null;
    };
    let minGap = Infinity;
    let maxGap = -Infinity;
    for (let x = 15; x <= 100; x += 0.01) {
      const th = tempAt(r.hotComposite, x);
      const tc = tempAt(r.coldComposite, x);
      if (th === null || tc === null) continue;
      const gap = th - tc;
      minGap = Math.min(minGap, gap);
      maxGap = Math.max(maxGap, gap);
    }
    expect(minGap).toBeGreaterThanOrEqual(10 - 1e-6);
    expect(minGap).toBeLessThan(10.02);
    expect(maxGap).toBeGreaterThan(10);
    // 夹点附近：热侧约 110 °C 与冷侧约 100 °C 位于相邻热量坐标；顶端水平间距 = QH,min
    expect(tempAt(r.hotComposite, 35)).toBeCloseTo(110, 9);
    expect(tempAt(r.coldComposite, 35.01)).toBeCloseTo(100.01, 6);
    expect(r.coldComposite[r.coldComposite.length - 1]!.heatKw - r.hotComposite[r.hotComposite.length - 1]!.heatKw).toBeCloseTo(
      r.minHeatingKw,
      9,
    );
  });

  it("compact 3H3C problem recovers 160 kW with pinch 140/130 °C", () => {
    const r = solvePinch(
      streams(
        "H1 210 50 0.5; H2 140 50 0.7; H3 180 60 0.5",
        "C1 60 180 0.8; C2 50 130 0.3; C3 80 200 0.5",
        10,
      ),
    );
    expect(r.hotDutyKw).toBeCloseTo(203, 9);
    expect(r.coldDutyKw).toBeCloseTo(180, 9);
    expect(r.minHeatingKw).toBeCloseTo(20, 9);
    expect(r.minCoolingKw).toBeCloseTo(43, 9);
    expect(r.maxRecoveryKw).toBeCloseTo(160, 9);
    expect(r.pinchHotC).toBeCloseTo(140, 9);
    expect(r.pinchColdC).toBeCloseTo(130, 9);
    expect(r.intervals).toHaveLength(7);
    expect(r.hotComposite).toHaveLength(5);
    expect(r.coldComposite).toHaveLength(6);
    expect(r.grandComposite).toHaveLength(8);
    expect(r.grandComposite[3]!.heatKw).toBeCloseTo(0, 9);
    expect(r.grandComposite[r.grandComposite.length - 1]!.heatKw).toBeCloseTo(43, 9);
    expect(r.hotComposite[r.hotComposite.length - 1]!.heatKw).toBeCloseTo(203, 9);
    expect(r.coldComposite[r.coldComposite.length - 1]!.heatKw).toBeCloseTo(223, 9);
  });

  it("balanced preset and high-duty preset match problem table", () => {
    const balanced = solvePinch(
      streams("H1 180 110 0.7; H2 140 40 0.8", "C1 80 200 0.8; C2 20 100 0.7", 20),
    );
    expect(balanced.hotDutyKw).toBeCloseTo(129, 9);
    expect(balanced.coldDutyKw).toBeCloseTo(152, 9);
    expect(balanced.minHeatingKw).toBeCloseTo(36, 9);
    expect(balanced.minCoolingKw).toBeCloseTo(13, 9);
    expect(balanced.maxRecoveryKw).toBeCloseTo(116, 9);
    expect(balanced.pinchHotC).toBeCloseTo(140, 9);
    expect(balanced.pinchColdC).toBeCloseTo(120, 9);
    expect(balanced.grandComposite[0]).toEqual({ tempC: 210, heatKw: 36 });
    expect(balanced.grandComposite[2]).toEqual({ tempC: 130, heatKw: 0 });

    const heavy = solvePinch(
      streams(
        "H1 200 20 0.7; H2 180 40 1.0; H3 160 90 0.8",
        "C1 50 130 1.0; C2 70 190 0.6; C3 30 190 0.9",
        10,
      ),
    );
    expect(heavy.hotDutyKw).toBeCloseTo(322, 9);
    expect(heavy.coldDutyKw).toBeCloseTo(296, 9);
    expect(heavy.minHeatingKw).toBeCloseTo(16, 9);
    expect(heavy.minCoolingKw).toBeCloseTo(42, 9);
    expect(heavy.maxRecoveryKw).toBeCloseTo(280, 9);
    expect(heavy.pinchHotC).toBeCloseTo(180, 9);
    expect(heavy.pinchColdC).toBeCloseTo(170, 9);
    expect(heavy.intervals).toHaveLength(8);
    expect(heavy.grandComposite).toHaveLength(9);
    expect(heavy.hotComposite[heavy.hotComposite.length - 1]!.heatKw).toBeCloseTo(322, 9);
    expect(heavy.coldComposite[heavy.coldComposite.length - 1]!.heatKw).toBeCloseTo(338, 9);
  });

  it("parses stream lists and rejects malformed input", () => {
    expect(parsePinchStreams("H1, 200, 100, 0.5；H2 150 80 0.3")).toEqual([
      { name: "H1", supplyC: 200, targetC: 100, cp: 0.5 },
      { name: "H2", supplyC: 150, targetC: 80, cp: 0.3 },
    ]);
    expect(() => parsePinchStreams("")).toThrow("input");
    expect(() => parsePinchStreams("H1 200 100")).toThrow("input");
    expect(() => parsePinchStreams("H1 200 100 abc")).toThrow("input");
    expect(() =>
      parsePinchStreams("H1 200 100 0.5\nH2 200 100 0.5\nH3 200 100 0.5\nH4 200 100 0.5\nH5 200 100 0.5"),
    ).toThrow("input");

    const hot: PinchStreamInput[] = [{ name: "H1", supplyC: 200, targetC: 100, cp: 0.5 }];
    const cold: PinchStreamInput[] = [{ name: "C1", supplyC: 50, targetC: 150, cp: 0.4 }];
    expect(() => solvePinch({ hot: [], cold, minApproachK: 10 })).toThrow("input");
    expect(() => solvePinch({ hot, cold: [], minApproachK: 10 })).toThrow("input");
    expect(() => solvePinch({ hot: [{ ...hot[0]!, supplyC: 100, targetC: 200 }], cold, minApproachK: 10 })).toThrow("input");
    expect(() => solvePinch({ hot, cold: [{ ...cold[0]!, supplyC: 150, targetC: 50 }], minApproachK: 10 })).toThrow("input");
    expect(() => solvePinch({ hot, cold, minApproachK: 0.5 })).toThrow("input");
    expect(() => solvePinch({ hot, cold, minApproachK: 120 })).toThrow("input");
    expect(() => solvePinch({ hot: [{ ...hot[0]!, cp: 0 }], cold, minApproachK: 10 })).toThrow("input");
    expect(() => solvePinch({ hot: [{ ...hot[0]!, name: " " }], cold, minApproachK: 10 })).toThrow("input");
  });
});

describe("hungarian-lab: 指派问题", () => {
  it("solves 3x3 and 4x4 cost minimization", () => {
    const small = solveAssignment({
      costs: [
        [7, 2, 9],
        [4, 6, 3],
        [8, 5, 4],
      ],
      sense: "min",
    });
    expect(small.assignment).toEqual([1, 0, 2]);
    expect(small.selected).toEqual([2, 4, 4]);
    expect(small.totalCost).toBe(10);
    expect(small.size).toBe(3);

    const standard = solveAssignment({
      costs: [
        [4, 2, 8, 3],
        [3, 6, 5, 7],
        [9, 4, 3, 6],
        [5, 7, 2, 8],
      ],
      sense: "min",
    });
    expect(standard.assignment).toEqual([3, 0, 1, 2]);
    expect(standard.selected).toEqual([3, 3, 4, 2]);
    expect(standard.totalCost).toBe(12);
  });

  it("supports maximization by negating costs", () => {
    const r = solveAssignment({
      costs: [
        [12, 7, 9, 8],
        [8, 11, 6, 10],
        [14, 9, 12, 7],
        [6, 10, 8, 11],
      ],
      sense: "max",
    });
    expect(r.sense).toBe("max");
    expect(r.assignment).toEqual([0, 1, 2, 3]);
    expect(r.selected).toEqual([12, 11, 12, 11]);
    expect(r.totalCost).toBe(46);
  });

  it("solves larger matrices with permutation assignments", () => {
    const large5 = solveAssignment({
      costs: [
        [10, 5, 13, 15, 16],
        [3, 9, 18, 13, 6],
        [10, 7, 2, 2, 12],
        [7, 11, 9, 7, 12],
        [7, 9, 10, 4, 12],
      ],
      sense: "min",
    });
    expect(large5.assignment).toEqual([1, 4, 2, 0, 3]);
    expect(large5.totalCost).toBe(24);

    const large6 = solveAssignment({
      costs: [
        [12, 9, 14, 11, 8, 10],
        [7, 13, 10, 6, 12, 9],
        [15, 8, 11, 14, 9, 7],
        [9, 12, 6, 10, 13, 11],
        [11, 7, 13, 9, 10, 14],
        [8, 14, 9, 12, 7, 13],
      ],
      sense: "min",
    });
    expect(large6.assignment).toEqual([4, 3, 5, 2, 1, 0]);
    expect(large6.totalCost).toBe(42);
    expect([...large6.assignment].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(large6.rowPotentials).toHaveLength(6);
    expect(large6.colPotentials).toHaveLength(6);
  });

  it("rejects invalid matrices and senses", () => {
    expect(() => solveAssignment({ costs: [[1, 2], [3, 4]], sense: "min" })).toThrow("input");
    expect(() => solveAssignment({ costs: [[1, 2, 3], [4, 5, 6]], sense: "min" })).toThrow("input");
    expect(() => solveAssignment({ costs: [[1, 2, 3], [4, 5, 6], [7, 8, NaN]], sense: "min" })).toThrow("input");
    expect(() => solveAssignment({ costs: [[1, 2, 1e7], [4, 5, 6], [7, 8, 9]], sense: "min" })).toThrow("input");
    expect(() => solveAssignment({ costs: [[1, 2, 3], [4, 5, 6], [7, 8, 9]], sense: "both" as "min" })).toThrow("input");
    expect(() =>
      solveAssignment({
        costs: Array.from({ length: ASSIGNMENT_SIZE_MAX + 1 }, () => new Array(ASSIGNMENT_SIZE_MAX + 1).fill(1)),
        sense: "min",
      }),
    ).toThrow("input");
  });
});

describe("fracture-lab: 断裂力学与 Paris 裂纹扩展", () => {
  const base: FractureInput = {
    geometry: "edge",
    crackMm: 5,
    widthMm: 100,
    stressMpa: 200,
    toughness: 80,
    stressRangeMpa: 150,
    parisC: 1e-9,
    parisM: 3,
  };

  it("edge crack preset computes K_I, critical size and fatigue life", () => {
    const r = solveFracture(base);
    expect(r.geometryFactor).toBeCloseTo(1.1323, 4);
    expect(r.kI).toBeCloseTo(28.3826, 4);
    expect(r.safetyFactor).toBeCloseTo(2.8186, 4);
    expect(r.safe).toBe(true);
    expect(r.criticalCrackMm).not.toBeNull();
    expect(r.criticalCrackMm!).toBeCloseTo(23.7231, 4);
    expect(r.criticalWithinRange).toBe(true);
    expect(r.criticalStressMpa).toBeCloseTo(563.73, 2);
    expect(r.deltaK).toBeCloseTo(21.2869, 4);
    expect(r.dadnMmPerCycle).toBeCloseTo(9.6458e-6, 9);
    expect(r.cyclesToFailure!).toBeCloseTo(471275, 0);
    expect(r.growthCurve).toHaveLength(41);
    expect(r.growthCurve[0]!.crackMm).toBeCloseTo(5, 9);
    expect(r.growthCurve[0]!.cycles).toBe(0);
    expect(r.growthCurve[40]!.crackMm).toBeCloseTo(r.criticalCrackMm!, 6);
    expect(r.growthCurve[40]!.cycles).toBeCloseTo(r.cyclesToFailure!, 6);
    expect(r.growthCurve[40]!.deltaK).toBeCloseTo(60, 4);
    for (let i = 1; i < r.growthCurve.length; i += 1) {
      expect(r.growthCurve[i]!.cycles).toBeGreaterThan(r.growthCurve[i - 1]!.cycles);
      expect(r.growthCurve[i]!.crackMm).toBeGreaterThan(r.growthCurve[i - 1]!.crackMm);
    }
  });

  it("center crack preset matches finite-width solution", () => {
    const r = solveFracture({
      geometry: "center",
      crackMm: 8,
      widthMm: 200,
      stressMpa: 250,
      toughness: 60,
      stressRangeMpa: 120,
      parisC: 2e-9,
      parisM: 3,
    });
    expect(r.geometryFactor).toBeCloseTo(1.00397, 5);
    expect(r.kI).toBeCloseTo(39.7905, 4);
    expect(r.safetyFactor).toBeCloseTo(1.5079, 4);
    expect(r.safe).toBe(true);
    expect(r.criticalCrackMm!).toBeCloseTo(17.6356, 4);
    expect(r.criticalStressMpa).toBeCloseTo(376.97, 2);
    expect(r.deltaK).toBeCloseTo(19.0994, 4);
    expect(r.dadnMmPerCycle).toBeCloseTo(1.3934e-5, 8);
    expect(r.cyclesToFailure!).toBeCloseTo(369024, 0);
    expect(r.growthCurve).toHaveLength(41);
    expect(r.growthCurve[40]!.deltaK).toBeCloseTo(28.8, 4);
  });

  it("flags brittle fracture when initial K_I exceeds toughness", () => {
    const r = solveFracture({
      geometry: "edge",
      crackMm: 2,
      widthMm: 80,
      stressMpa: 600,
      toughness: 35,
      stressRangeMpa: 200,
      parisC: 5e-10,
      parisM: 3.5,
    });
    expect(r.geometryFactor).toBeCloseTo(1.12049, 4);
    expect(r.kI).toBeCloseTo(53.2905, 4);
    expect(r.safetyFactor).toBeCloseTo(0.6568, 4);
    expect(r.safe).toBe(false);
    expect(r.criticalCrackMm!).toBeCloseTo(0.8655, 4);
    expect(r.criticalCrackMm!).toBeLessThan(2);
    expect(r.cyclesToFailure).toBe(0);
    expect(r.growthCurve).toHaveLength(1);
  });

  it("small center crack yields long life and honors point count", () => {
    const r = solveFracture({
      geometry: "center",
      crackMm: 1,
      widthMm: 300,
      stressMpa: 150,
      toughness: 90,
      stressRangeMpa: 100,
      parisC: 1e-9,
      parisM: 3,
      points: 21,
    });
    expect(r.geometryFactor).toBeCloseTo(1.00003, 5);
    expect(r.kI).toBeCloseTo(8.4077, 4);
    expect(r.safetyFactor).toBeCloseTo(10.7045, 4);
    expect(r.criticalCrackMm!).toBeCloseTo(78.2363, 4);
    expect(r.cyclesToFailure!).toBeCloseTo(9874325, -1);
    expect(r.growthCurve).toHaveLength(21);
    expect(r.growthCurve[20]!.crackMm).toBeCloseTo(r.criticalCrackMm!, 6);
  });

  it("returns null critical size outside the polynomial validity range", () => {
    const r = solveFracture({ ...base, stressMpa: 30, toughness: 200, stressRangeMpa: 30 });
    expect(r.criticalCrackMm).toBeNull();
    expect(r.criticalWithinRange).toBe(false);
    expect(r.cyclesToFailure).toBeNull();
    expect(r.growthCurve).toHaveLength(0);
    expect(geometryFactor("edge", 60, 100)).toBeCloseTo(4.02642, 4);
  });

  it("rejects invalid geometry and parameters", () => {
    expect(() => solveFracture({ ...base, geometry: "double" as "edge" })).toThrow("input");
    expect(() => solveFracture({ ...base, crackMm: 0.05 })).toThrow("input");
    expect(() => solveFracture({ ...base, crackMm: 61 })).toThrow("input");
    expect(() => solveFracture({ ...base, widthMm: 4 })).toThrow("input");
    expect(() => solveFracture({ ...base, stressMpa: 0 })).toThrow("input");
    expect(() => solveFracture({ ...base, toughness: 4 })).toThrow("input");
    expect(() => solveFracture({ ...base, parisC: 0 })).toThrow("input");
    expect(() => solveFracture({ ...base, parisM: 1 })).toThrow("input");
    expect(() => solveFracture({ ...base, points: 10 })).toThrow("input");
    expect(() => solveFracture({ ...base, geometry: "center", crackMm: 50, widthMm: 100 })).toThrow("input");
    expect(() => geometryFactor("center", 50, 100)).toThrow("input");
    expect(() => geometryFactor("edge", 61, 100)).toThrow("input");
    expect(FRACTURE_GEOMETRIES).toEqual(["center", "edge"]);
  });
});

describe("lotka-lab: 捕食者–猎物动力学", () => {
  const base: LotkaInput = {
    alpha: 1.1,
    beta: 0.4,
    gamma: 0.4,
    delta: 0.1,
    prey0: 10,
    predator0: 5,
    duration: 60,
    carryingCapacity: 0,
  };

  it("classic Lotka-Volterra orbit conserves H and reaches expected extrema", () => {
    const r = solveLotka(base);
    expect(r.equilibrium).toEqual({ prey: 4, predator: 2.75 });
    expect(r.maxPrey).toBeCloseTo(13.676, 3);
    expect(r.minPrey).toBeCloseTo(0.5085, 4);
    expect(r.maxPredator).toBeCloseTo(6.1554, 4);
    expect(r.minPredator).toBeCloseTo(0.9158, 4);
    expect(r.finalPrey).toBeCloseTo(1.1702, 4);
    expect(r.finalPredator).toBeCloseTo(1.2502, 4);
    expect(r.points).toHaveLength(401);
    expect(r.points[0]).toEqual({ t: 0, prey: 10, predator: 5 });
    expect(r.points[r.points.length - 1]!.t).toBeCloseTo(60, 9);
    expect(r.points[200]!.predator).toBeCloseTo(0.969, 3);
    expect(r.invariant).not.toBeNull();
    expect(r.invariant!.initial).toBeCloseTo(0.308584, 6);
    expect(r.invariant!.final).toBeCloseTo(0.308584, 6);
    expect(r.invariant!.driftPct).toBeLessThan(1e-3);
    expect(r.predatorCollapsed).toBe(false);
  });

  it("logistic prey approaches a stable coexistence equilibrium", () => {
    const r = solveLotka({
      alpha: 0.8,
      beta: 0.3,
      gamma: 0.5,
      delta: 0.15,
      prey0: 5,
      predator0: 2,
      duration: 80,
      carryingCapacity: 20,
    });
    expect(r.equilibrium!.prey).toBeCloseTo(10 / 3, 12);
    expect(r.equilibrium!.predator).toBeCloseTo(20 / 9, 12);
    expect(r.maxPrey).toBeCloseTo(5, 4);
    expect(r.minPrey).toBeCloseTo(2.4257, 4);
    expect(r.maxPredator).toBeCloseTo(2.9659, 4);
    expect(r.minPredator).toBeCloseTo(1.773, 3);
    expect(r.finalPrey).toBeCloseTo(3.3315, 3);
    expect(r.finalPredator).toBeCloseTo(2.2262, 3);
    expect(r.invariant).toBeNull();
    expect(r.predatorCollapsed).toBe(false);
    expect(r.points).toHaveLength(401);
  });

  it("detects predator extinction when carrying capacity is below threshold", () => {
    const r = solveLotka({
      alpha: 1.0,
      beta: 0.5,
      gamma: 1.0,
      delta: 0.4,
      prey0: 2,
      predator0: 2,
      duration: 60,
      carryingCapacity: 1.5,
    });
    expect(r.equilibrium).toBeNull();
    expect(r.maxPrey).toBeCloseTo(2, 9);
    expect(r.finalPrey).toBeCloseTo(1.5, 3);
    expect(r.finalPredator).toBeLessThan(1e-6);
    expect(r.predatorCollapsed).toBe(true);
    expect(r.invariant).toBeNull();
    expect(r.points.every((p) => p.prey >= 0 && p.predator >= 0)).toBe(true);
  });

  it("large-amplitude classic orbit stays finite and conservative", () => {
    const r = solveLotka({ ...base, alpha: 1.5, beta: 0.5, gamma: 0.5, delta: 0.1, prey0: 20, predator0: 1 });
    expect(r.equilibrium).toEqual({ prey: 5, predator: 3 });
    expect(r.maxPrey).toBeCloseTo(28.1965, 3);
    expect(r.minPrey).toBeCloseTo(0.1023, 4);
    expect(r.maxPredator).toBeCloseTo(9.3055, 4);
    expect(r.minPredator).toBeCloseTo(0.4932, 4);
    expect(r.finalPrey).toBeCloseTo(2.1969, 3);
    expect(r.finalPredator).toBeCloseTo(8.9152, 3);
    expect(r.invariant!.driftPct).toBeLessThan(1e-3);
    expect(r.predatorCollapsed).toBe(false);
  });

  it("rejects invalid parameters", () => {
    expect(() => solveLotka({ ...base, alpha: 0 })).toThrow("input");
    expect(() => solveLotka({ ...base, beta: 0 })).toThrow("input");
    expect(() => solveLotka({ ...base, gamma: 0 })).toThrow("input");
    expect(() => solveLotka({ ...base, delta: 0 })).toThrow("input");
    expect(() => solveLotka({ ...base, prey0: 0 })).toThrow("input");
    expect(() => solveLotka({ ...base, predator0: 0 })).toThrow("input");
    expect(() => solveLotka({ ...base, duration: 4 })).toThrow("input");
    expect(() => solveLotka({ ...base, duration: 501 })).toThrow("input");
    expect(() => solveLotka({ ...base, carryingCapacity: -1 })).toThrow("input");
    expect(() => solveLotka({ ...base, carryingCapacity: 0.05 })).toThrow("input");
  });
});

describe("batch 46 exported constants", () => {
  it("exposes period bounds for the UI", () => {
    expect(RESPONSE_PERIOD_MIN).toBe(0.05);
    expect(RESPONSE_PERIOD_MAX).toBe(4);
  });
});
