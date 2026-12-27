import { describe, expect, it } from "vitest";
import {
  fatigueLife,
  parseFlowEdges,
  solveEpidemic,
  solveFatigue,
  solveMaxFlow,
  solveSolar,
  solveThermal,
  solveTransient,
  type FatigueInput,
  type FlowInput,
  type SolarInput,
  type ThermalInput,
} from "./index";

describe("thermal-lab: 一维瞬态热传导隐式求解", () => {
  const copper: ThermalInput = {
    conductivity: 400,
    density: 8960,
    specificHeat: 385,
    thickness: 0.1,
    initialTemp: 20,
    leftTemp: 200,
    rightTemp: 20,
    leftBoundary: "dirichlet",
    rightBoundary: "dirichlet",
    duration: 600,
    nodes: 41,
    snapshots: 25,
  };

  it("solves the copper slab to the linear steady profile", () => {
    const r = solveThermal(copper);
    expect(r.alpha).toBeCloseTo(400 / (8960 * 385), 12);
    expect(r.dx).toBeCloseTo(0.0025, 12);
    expect(r.steps).toBe(576);
    expect(r.fourier).toBeCloseTo(6.9573284, 5);
    expect(r.gridFourier).toBeCloseTo(19.325912, 4);
    expect(r.snapshots).toHaveLength(25);
    expect(r.snapshots[0]!.centerTemp).toBe(20);
    expect(r.snapshots[1]!.centerTemp).toBeCloseTo(102.3157, 1);
    expect(r.final.centerTemp).toBeCloseTo(110, 6);
    expect(r.final.profile).toHaveLength(41);
    expect(r.final.profile[0]!.temp).toBe(200);
    expect(r.final.profile[40]!.temp).toBe(20);
    expect(r.final.minTemp).toBeCloseTo(20, 6);
    expect(r.final.maxTemp).toBeCloseTo(200, 6);
    expect(r.steady[20]!.temp).toBeCloseTo(110, 9);
    expect(r.fluxLeft).toBeCloseTo(720000, 1);
    expect(r.fluxRight).toBeCloseTo(720000, 1);
    for (let i = 1; i < r.final.profile.length; i += 1) {
      expect(r.final.profile[i]!.temp).toBeLessThanOrEqual(r.final.profile[i - 1]!.temp + 1e-9);
    }
  });

  it("handles an adiabatic boundary with zero flux and uniform steady state", () => {
    const r = solveThermal({
      ...copper,
      conductivity: 50,
      density: 7850,
      specificHeat: 460,
      thickness: 0.05,
      rightBoundary: "adiabatic",
      duration: 1800,
    });
    expect(r.final.centerTemp).toBeCloseTo(200, 4);
    expect(r.final.profile[40]!.temp).toBeCloseTo(200, 4);
    expect(r.final.minTemp).toBeGreaterThan(199.9);
    expect(r.fluxLeft).toBeCloseTo(0, 3);
    expect(r.fluxRight).toBe(0);
    expect(r.steady.every((p) => Math.abs(p.temp - 200) < 1e-9)).toBe(true);
    expect(r.fourier).toBeCloseTo(9.9695375, 5);
    expect(r.steps).toBe(576);
  });

  it("resolves the transient mid-plane temperature for low-diffusivity glass", () => {
    const r = solveThermal({
      conductivity: 1,
      density: 2500,
      specificHeat: 840,
      thickness: 0.02,
      initialTemp: 20,
      leftTemp: 100,
      rightTemp: 20,
      leftBoundary: "dirichlet",
      rightBoundary: "dirichlet",
      duration: 300,
      nodes: 41,
    });
    expect(r.alpha).toBeCloseTo(4.7619048e-7, 12);
    expect(r.fourier).toBeCloseTo(0.35714286, 8);
    expect(r.final.centerTemp).toBeCloseTo(58.4817, 1);
    expect(r.snapshots[3]!.centerTemp).toBeCloseTo(27.5467, 1);
    expect(r.final.minTemp).toBeCloseTo(20, 6);
    expect(r.final.maxTemp).toBeCloseTo(100, 6);
    expect(r.fluxLeft).toBeGreaterThan(0);
  });

  it("cools with negative left flux and supports insulated-insulated slabs", () => {
    const cooling = solveThermal({
      ...copper,
      conductivity: 50,
      density: 7850,
      specificHeat: 460,
      thickness: 0.05,
      initialTemp: 200,
      leftTemp: 20,
      rightTemp: 20,
      rightBoundary: "adiabatic",
      duration: 50,
      nodes: 21,
    });
    expect(cooling.final.centerTemp).toBeCloseTo(103.1223, 1);
    expect(cooling.fluxLeft).toBeLessThan(0);
    expect(cooling.fluxRight).toBe(0);

    const insulated = solveThermal({ ...copper, leftBoundary: "adiabatic", rightBoundary: "adiabatic", duration: 1000 });
    expect(insulated.final.maxTemp - insulated.final.minTemp).toBeLessThan(1e-9);
    expect(insulated.final.centerTemp).toBeCloseTo(20, 9);
    expect(insulated.fluxLeft).toBe(0);
    expect(insulated.fluxRight).toBe(0);
    expect(insulated.steady[0]!.temp).toBe(20);
  });

  it("validates inputs", () => {
    expect(() => solveThermal({ ...copper, thickness: 0 })).toThrow("input");
    expect(() => solveThermal({ ...copper, nodes: 5 })).toThrow("input");
    expect(() => solveThermal({ ...copper, nodes: 41.5 })).toThrow("input");
    expect(() => solveThermal({ ...copper, snapshots: 3 })).toThrow("input");
    expect(() => solveThermal({ ...copper, conductivity: 0 })).toThrow("input");
    expect(() => solveThermal({ ...copper, density: 50 })).toThrow("input");
    expect(() => solveThermal({ ...copper, duration: 0 })).toThrow("input");
    expect(() => solveThermal({ ...copper, leftBoundary: "robin" as ThermalInput["leftBoundary"] })).toThrow("input");
  });
});

describe("fatigue-lab: Basquin 寿命与疲劳极限", () => {
  it("computes Basquin life and endurance cutoff", () => {
    expect(fatigueLife(100, 100, -0.1, 50)).toBeCloseTo(1e6, 6);
    expect(fatigueLife(200, 100, -0.1, 50)).toBeCloseTo(1e6 * Math.pow(2, -10), 6);
    expect(fatigueLife(80, 100, -0.1, 50)).toBeCloseTo(1e6 * Math.pow(0.8, -10), 4);
    expect(fatigueLife(50, 100, -0.1, 50)).toBe(Infinity);
    expect(fatigueLife(50, 100, -0.1, 0)).toBeCloseTo(1e6 * Math.pow(0.5, -10), 3);
    expect(() => fatigueLife(1e-10, 2000, -0.02, 0)).toThrow("toolarge");
    expect(() => fatigueLife(0, 100, -0.1, 0)).toThrow("input");
    expect(() => fatigueLife(100, 0, -0.1, 0)).toThrow("input");
    expect(() => fatigueLife(100, 100, 0.1, 0)).toThrow("input");
    expect(() => fatigueLife(100, 100, -0.01, 0)).toThrow("input");
    expect(() => fatigueLife(100, 100, -0.6, 0)).toThrow("input");
  });

  it("evaluates the steel spectrum below the endurance limit", () => {
    const input: FatigueInput = {
      sRef: 180,
      slope: -0.085,
      endurance: 100,
      blocks: [
        { stressAmp: 220, count: 20000 },
        { stressAmp: 150, count: 50000 },
        { stressAmp: 90, count: 100000 },
      ],
    };
    const r = solveFatigue(input);
    expect(r.blocks).toHaveLength(3);
    expect(r.blocks[0]!.life).toBeCloseTo(94341.725, 1);
    expect(r.blocks[0]!.damage).toBeCloseTo(0.212, 4);
    expect(r.blocks[1]!.life).toBeCloseTo(8541695.22, 1);
    expect(r.blocks[1]!.damage).toBeCloseTo(0.0058536, 5);
    expect(r.blocks[2]!.infinite).toBe(true);
    expect(r.blocks[2]!.damage).toBe(0);
    expect(r.totalDamage).toBeCloseTo(0.2178489, 6);
    expect(r.failed).toBe(false);
    expect(r.remainingLife).toBeCloseTo(0.7821511, 6);
    expect(r.blocksToFailure).toBeCloseTo(4.5903373, 5);
    expect(r.snCurve).toHaveLength(121);
    expect(r.snCurve[0]!.n).toBeCloseTo(1000, 9);
    expect(r.snCurve[60]!.n).toBeCloseTo(1e6, 3);
    expect(r.snCurve[60]!.stress).toBeCloseTo(180, 3);
    expect(r.snCurve[0]!.stress).toBeCloseTo(180 * Math.pow(0.001, -0.085), 4);
    expect(r.snCurve[120]!.n).toBeCloseTo(1e9, 0);
  });
});

describe("fatigue-lab: Miner 损伤与载荷谱", () => {
  it("flags spectra that exceed unit damage", () => {
    const overload = solveFatigue({
      sRef: 180,
      slope: -0.085,
      endurance: 100,
      blocks: [
        { stressAmp: 280, count: 50000 },
        { stressAmp: 200, count: 80000 },
        { stressAmp: 150, count: 100000 },
      ],
    });
    expect(overload.totalDamage).toBeCloseTo(9.3338238, 5);
    expect(overload.failed).toBe(true);
    expect(overload.remainingLife).toBe(0);
    expect(overload.blocksToFailure).toBeCloseTo(0.1071372, 6);
    expect(overload.blocks[0]!.life).toBeCloseTo(5527.4296, 2);
  });
});

describe("fatigue-lab: 无疲劳极限与输入校验", () => {
  it("handles no-endurance curves and remaining damage", () => {
    const aluminum = solveFatigue({
      sRef: 150,
      slope: -0.11,
      endurance: 0,
      blocks: [
        { stressAmp: 120, count: 100000 },
        { stressAmp: 90, count: 500000 },
      ],
    });
    expect(aluminum.totalDamage).toBeCloseTo(0.0179624, 6);
    expect(aluminum.blocksToFailure).toBeCloseTo(55.671707, 4);
    expect(aluminum.blocks[1]!.life).toBeCloseTo(103945768.6, 0);
    expect(aluminum.blocks[1]!.infinite).toBe(false);

    const welded = solveFatigue({
      sRef: 90,
      slope: -0.13,
      endurance: 0,
      blocks: [
        { stressAmp: 110, count: 200000 },
        { stressAmp: 70, count: 300000 },
      ],
    });
    expect(welded.totalDamage).toBeCloseTo(0.9797079, 5);
    expect(welded.failed).toBe(false);
    expect(welded.remainingLife).toBeCloseTo(0.0202921, 5);
    expect(welded.blocksToFailure).toBeCloseTo(1.0207124, 4);
  });
});

describe("fatigue-lab: 输入校验", () => {
  const base: FatigueInput = { sRef: 180, slope: -0.085, endurance: 100, blocks: [{ stressAmp: 200, count: 1000 }] };
  it("rejects invalid parameter ranges", () => {
    expect(() => solveFatigue({ ...base, sRef: 0 })).toThrow("input");
    expect(() => solveFatigue({ ...base, slope: 0.05 })).toThrow("input");
    expect(() => solveFatigue({ ...base, endurance: -1 })).toThrow("input");
    expect(() => solveFatigue({ ...base, endurance: 400 })).toThrow("input");
    expect(() => solveFatigue({ ...base, blocks: [] })).toThrow("input");
    expect(() => solveFatigue({ ...base, blocks: Array.from({ length: 7 }, () => ({ stressAmp: 100, count: 10 })) })).toThrow("input");
    expect(() => solveFatigue({ ...base, blocks: [{ stressAmp: 0, count: 10 }] })).toThrow("input");
    expect(() => solveFatigue({ ...base, blocks: [{ stressAmp: 100, count: 0 }] })).toThrow("input");
  });
});

describe("solar-lab: 光伏单二极管模型", () => {
  const stc: SolarInput = {
    irradiance: 1000,
    cellTempC: 25,
    cells: 60,
    ideality: 1.2,
    iPhRef: 8.5,
    i0Ref: 1e-9,
    rs: 0.35,
    rsh: 300,
  };

  it("computes STC I–V and P–V key points", () => {
    const r = solveSolar(stc);
    expect(r.iPh).toBeCloseTo(8.5, 12);
    expect(r.i0).toBeCloseTo(1e-9, 15);
    expect(r.thermalVoltage).toBeCloseTo(1.8498657, 6);
    expect(r.isc).toBeCloseTo(8.4900949, 4);
    expect(r.voc).toBeCloseTo(42.263177, 3);
    expect(r.vmp).toBeCloseTo(34.131273, 2);
    expect(r.imp).toBeCloseTo(7.916207, 3);
    expect(r.pmax).toBeCloseTo(270.19022, 2);
    expect(r.fillFactor).toBeCloseTo(0.7529999, 5);
    expect(r.curve).toHaveLength(201);
    expect(r.curve[0]!.current).toBeCloseTo(r.isc, 8);
    expect(r.curve[0]!.power).toBe(0);
    expect(r.curve[200]!.voltage).toBeCloseTo(r.voc, 8);
    expect(r.curve[200]!.current).toBeLessThan(1e-3);
    let maxPower = 0;
    for (const pt of r.curve) maxPower = Math.max(maxPower, pt.power);
    expect(maxPower).toBeLessThanOrEqual(r.pmax * 1.0001);
    expect(r.fillFactor).toBeGreaterThan(0.7);
    expect(r.fillFactor).toBeLessThan(0.85);
  });
});

describe("solar-lab: 辐照度、温度与寄生电阻影响", () => {
  const stc: SolarInput = { irradiance: 1000, cellTempC: 25, cells: 60, ideality: 1.2, iPhRef: 8.5, i0Ref: 1e-9, rs: 0.35, rsh: 300 };
  it("scales with irradiance and cell temperature", () => {
    const low = solveSolar({ ...stc, irradiance: 300 });
    expect(low.iPh).toBeCloseTo(2.55, 12);
    expect(low.isc).toBeCloseTo(2.5470285, 4);
    expect(low.voc).toBeCloseTo(39.967643, 3);
    expect(low.pmax).toBeCloseTo(77.802377, 2);
    expect(low.fillFactor).toBeCloseTo(0.7642765, 4);

    const hot = solveSolar({ ...stc, cellTempC: 60 });
    expect(hot.thermalVoltage).toBeCloseTo(2.0670225, 5);
    expect(hot.i0).toBeCloseTo(6.361351e-8, 3);
    expect(hot.iPh).toBeCloseTo(8.633875, 6);
    expect(hot.voc).toBeCloseTo(38.676241, 3);
    expect(hot.pmax).toBeCloseTo(241.048126, 2);
    expect(hot.fillFactor).toBeCloseTo(0.7227035, 4);
    expect(hot.voc).toBeLessThan(solveSolar(stc).voc);
  });

  it("degrades with series and shunt resistance", () => {
    const degraded = solveSolar({ ...stc, rs: 1.0, rsh: 80 });
    expect(degraded.pmax).toBeCloseTo(222.666568, 2);
    expect(degraded.fillFactor).toBeCloseTo(0.6288823, 4);
    expect(degraded.isc).toBeCloseTo(8.3950616, 4);
    expect(degraded.vmp).toBeCloseTo(29.914645, 2);
  });
});

describe("solar-lab: 输入校验", () => {
  const stc: SolarInput = { irradiance: 1000, cellTempC: 25, cells: 60, ideality: 1.2, iPhRef: 8.5, i0Ref: 1e-9, rs: 0.35, rsh: 300 };
  it("rejects out-of-range inputs", () => {
    expect(() => solveSolar({ ...stc, irradiance: 10 })).toThrow("input");
    expect(() => solveSolar({ ...stc, cellTempC: 100 })).toThrow("input");
    expect(() => solveSolar({ ...stc, cells: 0 })).toThrow("input");
    expect(() => solveSolar({ ...stc, cells: 1.5 })).toThrow("input");
    expect(() => solveSolar({ ...stc, ideality: 0.5 })).toThrow("input");
    expect(() => solveSolar({ ...stc, ideality: 2.5 })).toThrow("input");
    expect(() => solveSolar({ ...stc, i0Ref: 1 })).toThrow("input");
    expect(() => solveSolar({ ...stc, rs: 0 })).toThrow("input");
    expect(() => solveSolar({ ...stc, rsh: 1 })).toThrow("input");
    expect(() => solveSolar(stc, 20)).toThrow("input");
  });
});

describe("networkflow-lab: 最大流与最小割", () => {
  const make = (edges: string, nodeCount = 4, source = 0, sink = 3): FlowInput => ({
    nodeCount,
    source,
    sink,
    edges: parseFlowEdges(edges),
  });

  it("parses edge lists in several separators", () => {
    expect(parseFlowEdges("0 1 10; 1 2 20")).toEqual([
      { from: 0, to: 1, capacity: 10 },
      { from: 1, to: 2, capacity: 20 },
    ]);
    expect(parseFlowEdges("0, 1, 10\n2->3 5")).toEqual([
      { from: 0, to: 1, capacity: 10 },
      { from: 2, to: 3, capacity: 5 },
    ]);
    expect(() => parseFlowEdges("")).toThrow("input");
    expect(() => parseFlowEdges("0 1")).toThrow("input");
    expect(() => parseFlowEdges("0.5 1 10")).toThrow("input");
    expect(() => parseFlowEdges("0 1 abc")).toThrow("input");
    expect(() => parseFlowEdges(Array.from({ length: 16 }, (_, i) => `${i % 8} ${(i + 1) % 8} 1`).join("\n"))).toThrow("input");
  });

  it("solves the textbook network with min cut and edge flows", () => {
    const r = solveMaxFlow(make("0 1 10; 0 2 10; 1 2 2; 1 3 4; 2 3 8"));
    expect(r.maxFlow).toBe(12);
    expect(r.augmentations).toBe(2);
    expect(r.minCut.capacity).toBe(12);
    expect(r.minCut.sourceSide).toEqual([0, 1, 2]);
    expect(r.minCut.sinkSide).toEqual([3]);
    expect(r.minCut.edges).toEqual([
      { from: 1, to: 3, capacity: 4 },
      { from: 2, to: 3, capacity: 8 },
    ]);
    expect(r.edges.map((e) => e.flow)).toEqual([4, 8, 0, 4, 8]);
    expect(r.edges.map((e) => e.saturated)).toEqual([false, false, false, true, true]);
    expect(r.edges.map((e) => e.inCut)).toEqual([false, false, false, true, true]);
    expect(r.levels).toEqual([0, 1, 1, 2]);
    const net = [0, 0, 0, 0];
    for (const e of r.edges) {
      net[e.from]! -= e.flow;
      net[e.to]! += e.flow;
    }
    expect(net[0]).toBe(-12);
    expect(net[3]).toBe(12);
    expect(net[1]).toBe(0);
    expect(net[2]).toBe(0);
  });
});

describe("networkflow-lab: 六节点网络", () => {
  it("solves the transport network with its min cut", () => {
    const edges = parseFlowEdges("0 1 16; 0 2 13; 1 2 10; 2 1 4; 1 3 12; 3 2 9; 2 4 14; 4 3 7; 3 5 20; 4 5 4");
    const r = solveMaxFlow({ nodeCount: 6, source: 0, sink: 5, edges });
    expect(r.maxFlow).toBe(23);
    expect(r.minCut.capacity).toBe(23);
    expect(r.minCut.edges).toEqual([
      { from: 1, to: 3, capacity: 12 },
      { from: 4, to: 3, capacity: 7 },
      { from: 4, to: 5, capacity: 4 },
    ]);
    expect(r.minCut.sourceSide).toEqual([0, 1, 2, 4]);
    expect(r.minCut.sinkSide).toEqual([3, 5]);
    expect(r.levels).toEqual([0, 1, 1, 2, 2, 3]);
    expect(r.augmentations).toBe(3);
  });
});

describe("networkflow-lab: 瓶颈与菱形网络", () => {
  it("computes bottleneck and diamond max flows", () => {
    const b = solveMaxFlow({ nodeCount: 5, source: 0, sink: 4, edges: parseFlowEdges("0 1 100; 1 2 5; 2 4 100; 0 3 20; 3 4 20; 1 3 50; 2 3 10") });
    expect(b.maxFlow).toBe(25);
    expect(b.minCut.edges).toEqual([
      { from: 1, to: 2, capacity: 5 },
      { from: 3, to: 4, capacity: 20 },
    ]);
    expect(b.minCut.sourceSide).toEqual([0, 1, 3]);
    expect(b.edges.find((e) => e.from === 0 && e.to === 1)!.flow).toBe(5);

    const d = solveMaxFlow({ nodeCount: 4, source: 0, sink: 3, edges: parseFlowEdges("0 1 10; 0 2 10; 1 3 10; 2 3 10; 1 2 5") });
    expect(d.maxFlow).toBe(20);
    expect(d.minCut.edges.map((e) => `${e.from}>${e.to}`)).toEqual(["0>1", "0>2"]);
    expect(d.edges.find((e) => e.from === 1 && e.to === 2)!.flow).toBe(0);
  });
});

describe("networkflow-lab: 反向边", () => {
  it("supports antiparallel edges", () => {
    const r = solveMaxFlow({
      nodeCount: 2,
      source: 0,
      sink: 1,
      edges: [
        { from: 0, to: 1, capacity: 5 },
        { from: 1, to: 0, capacity: 3 },
      ],
    });
    expect(r.maxFlow).toBe(5);
    expect(r.minCut.edges).toEqual([{ from: 0, to: 1, capacity: 5 }]);
    expect(r.minCut.sourceSide).toEqual([0]);
  });
});

describe("networkflow-lab: 输入校验", () => {
  it("rejects invalid networks", () => {
    const e = [{ from: 0, to: 1, capacity: 5 }];
    expect(() => solveMaxFlow({ nodeCount: 1, source: 0, sink: 0, edges: e })).toThrow("input");
    expect(() => solveMaxFlow({ nodeCount: 9, source: 0, sink: 1, edges: e })).toThrow("input");
    expect(() => solveMaxFlow({ nodeCount: 3, source: 1, sink: 1, edges: e })).toThrow("input");
    expect(() => solveMaxFlow({ nodeCount: 3, source: 3, sink: 1, edges: e })).toThrow("input");
    expect(() => solveMaxFlow({ nodeCount: 3, source: 0, sink: 1, edges: [] })).toThrow("input");
    expect(() => solveMaxFlow({ nodeCount: 3, source: 0, sink: 1, edges: [{ from: 1, to: 1, capacity: 2 }] })).toThrow("input");
    expect(() => solveMaxFlow({ nodeCount: 3, source: 0, sink: 1, edges: [{ from: 0, to: 1, capacity: 5 }, { from: 0, to: 1, capacity: 2 }] })).toThrow("input");
    expect(() => solveMaxFlow({ nodeCount: 3, source: 0, sink: 1, edges: [{ from: 0, to: 1, capacity: 0 }] })).toThrow("input");
    expect(() => solveMaxFlow({ nodeCount: 3, source: 0, sink: 1, edges: [{ from: 0, to: 2, capacity: -1 }] })).toThrow("input");
    expect(() => solveMaxFlow({ nodeCount: 3, source: 0, sink: 2, edges: [{ from: 0, to: 2, capacity: 1 }, { from: 0, to: 2, capacity: 1 }, { from: 0, to: 2, capacity: 1 }, { from: 0, to: 2, capacity: 1 }, { from: 0, to: 2, capacity: 1 }, { from: 0, to: 2, capacity: 1 }, { from: 0, to: 2, capacity: 1 }, { from: 0, to: 2, capacity: 1 }, { from: 0, to: 2, capacity: 1 }, { from: 0, to: 2, capacity: 1 }, { from: 0, to: 2, capacity: 1 }, { from: 0, to: 2, capacity: 1 }, { from: 0, to: 2, capacity: 1 }, { from: 0, to: 2, capacity: 1 }, { from: 0, to: 2, capacity: 1 }, { from: 0, to: 2, capacity: 1 }] })).toThrow("input");
  });
});

describe("transient-lab: RC 与 RL 一阶电路", () => {
  it("evaluates the RC step response", () => {
    const r = solveTransient({ kind: "rc", resistance: 1000, inductance: 0.01, capacitance: 1e-6, voltage: 10 });
    expect(r.tau).toBeCloseTo(0.001, 12);
    expect(r.durationMs).toBeCloseTo(5, 10);
    expect(r.regime).toBeNull();
    expect(r.steadyCurrent).toBe(0);
    expect(r.steadyVC).toBe(10);
    expect(r.peakCurrent).toBeCloseTo(0.01, 12);
    expect(r.curve).toHaveLength(601);
    expect(r.curve[0]!.current).toBeCloseTo(0.01, 12);
    expect(r.curve[0]!.vC).toBeCloseTo(0, 12);
    expect(r.curve[0]!.vR).toBeCloseTo(10, 12);
    expect(r.curve[0]!.vL).toBeNull();
    expect(r.curve[300]!.vC).toBeCloseTo(10 * (1 - Math.exp(-2.5)), 9);
    expect(r.curve[300]!.current).toBeCloseTo(0.01 * Math.exp(-2.5), 12);
    expect(r.finalVC).toBeCloseTo(10 * (1 - Math.exp(-5)), 9);
    expect(r.finalCurrent).toBeCloseTo(0.01 * Math.exp(-5), 12);
  });

  it("evaluates the RL step response", () => {
    const r = solveTransient({ kind: "rl", resistance: 10, inductance: 0.1, capacitance: 1e-6, voltage: 10 });
    expect(r.tau).toBeCloseTo(0.01, 12);
    expect(r.durationMs).toBeCloseTo(50, 9);
    expect(r.steadyCurrent).toBeCloseTo(1, 12);
    expect(r.steadyVC).toBeNull();
    expect(r.peakCurrent).toBeCloseTo(1, 12);
    expect(r.curve[0]!.current).toBeCloseTo(0, 12);
    expect(r.curve[0]!.vL).toBeCloseTo(10, 12);
    expect(r.curve[0]!.vC).toBeNull();
    expect(r.finalCurrent).toBeCloseTo(1 - Math.exp(-5), 12);
    expect(r.finalVL).toBeCloseTo(10 * Math.exp(-5), 12);
    expect(r.finalVR).toBeCloseTo(10 * (1 - Math.exp(-5)), 12);
  });
});

describe("transient-lab: RLC 欠阻尼", () => {
  it("evaluates the underdamped step response", () => {
    const r = solveTransient({ kind: "rlc", resistance: 200, inductance: 0.1, capacitance: 1e-6, voltage: 10 });
    expect(r.tau).toBeNull();
    expect(r.alpha).toBeCloseTo(1000, 9);
    expect(r.omega0).toBeCloseTo(3162.27766, 4);
    expect(r.zeta).toBeCloseTo(0.31622777, 6);
    expect(r.omegaD).toBeCloseTo(3000, 6);
    expect(r.regime).toBe("underdamped");
    expect(r.durationMs).toBeCloseTo(8, 9);
    expect(r.overshootPct).toBeCloseTo(35.09198, 3);
    expect(r.peakTimeMs).toBeCloseTo(1.0471976, 6);
    expect(r.peakCurrent).toBeCloseTo(0.0208527, 5);
    expect(r.steadyVC).toBe(10);
    expect(r.finalVC).toBeCloseTo(9.99958966, 4);
    const maxVC = Math.max(...r.curve.map((p) => p.vC ?? -1e9));
    expect(maxVC).toBeCloseTo(13.50854, 2);
  });
});

describe("transient-lab: RLC 临界", () => {
  it("classifies the critical response", () => {
    const c = solveTransient({ kind: "rlc", resistance: 632.4555, inductance: 0.1, capacitance: 1e-6, voltage: 10 });
    expect(c.regime).toBe("critical");
    expect(c.zeta).toBeCloseTo(1, 6);
    expect(c.overshootPct).toBeNull();
    expect(c.durationMs).toBeCloseTo(2.5298221, 4);
    expect(c.finalVC).toBeCloseTo(9.969808, 3);
    expect(c.peakCurrent).toBeCloseTo(0.0116334, 5);
  });
});

describe("transient-lab: RLC 过阻尼", () => {
  it("classifies the overdamped response", () => {
    const o = solveTransient({ kind: "rlc", resistance: 2000, inductance: 0.1, capacitance: 1e-6, voltage: 10 });
    expect(o.regime).toBe("overdamped");
    expect(o.zeta).toBeCloseTo(3.16227766, 5);
    expect(o.durationMs).toBeCloseTo(11.6921, 3);
    expect(o.finalVC).toBeCloseTo(9.974542, 3);
    expect(o.peakCurrent).toBeCloseTo(0.0046507, 5);
  });
});

describe("transient-lab: 输入校验", () => {
  it("rejects invalid circuit parameters", () => {
    const base = { kind: "rlc" as const, resistance: 200, inductance: 0.1, capacitance: 1e-6, voltage: 10 };
    expect(() => solveTransient({ ...base, resistance: 0 })).toThrow("input");
    expect(() => solveTransient({ ...base, voltage: 0 })).toThrow("input");
    expect(() => solveTransient({ ...base, capacitance: 1e-12 })).toThrow("input");
    expect(() => solveTransient({ kind: "rl", resistance: 10, inductance: 1e-9, capacitance: 1e-6, voltage: 10 })).toThrow("input");
    expect(() => solveTransient({ ...base, kind: "lc" as "rlc" })).toThrow("input");
    expect(() => solveTransient(base, 50)).toThrow("input");
    expect(() => solveTransient({ ...base, resistance: 1e6, inductance: 1e-6, capacitance: 10 })).toThrow("input");
  });
});

describe("epidemic-lab: SIR 模型", () => {
  it("simulates the standard outbreak with peaks above capacity", () => {
    const r = solveEpidemic({ population: 10000, initialInfected: 10, r0: 2.5, infectiousDays: 10, vaccinated: 0, days: 120, capacity: 500 });
    expect(r.beta).toBeCloseTo(0.25, 12);
    expect(r.gamma).toBeCloseTo(0.1, 12);
    expect(r.rEff).toBeCloseTo(2.4975, 10);
    expect(r.herdImmunity).toBeCloseTo(0.6, 12);
    expect(r.peakInfected).toBeCloseTo(2338.3201, 1);
    expect(r.peakDay).toBe(49);
    expect(r.totalInfected).toBeCloseTo(8916.6286, 1);
    expect(r.attackRate).toBeCloseTo(0.8916629, 4);
    expect(r.capacityExceeded).toBe(true);
    expect(r.finalSusceptible).toBeCloseTo(1083.3714, 1);
    expect(r.finalRecovered).toBeCloseTo(8886.0271, 1);
    expect(r.nonImmune).toBe(10000);
    expect(r.curve).toHaveLength(121);
    expect(r.curve[0]!.susceptible).toBeCloseTo(9990, 9);
    expect(r.curve[0]!.infected).toBeCloseTo(10, 9);
    expect(r.curve[0]!.recovered).toBe(0);
    expect(r.curve[0]!.rt).toBeCloseTo(2.4975, 9);
  });
});

describe("epidemic-lab: 疫苗接种与守恒", () => {
  it("vaccination lowers the effective reproduction number and peak", () => {
    const r = solveEpidemic({ population: 10000, initialInfected: 10, r0: 2.5, infectiousDays: 10, vaccinated: 4000, days: 120, capacity: 500 });
    expect(r.rEff).toBeCloseTo(1.4975, 10);
    expect(r.peakInfected).toBeCloseTo(384.783, 1);
    expect(r.peakDay).toBe(103);
    expect(r.totalInfected).toBeCloseTo(2568.4588, 1);
    expect(r.attackRate).toBeCloseTo(0.2568459, 4);
    expect(r.capacityExceeded).toBe(false);
    expect(r.nonImmune).toBe(6000);
    for (const pt of r.curve) {
      expect(pt.susceptible + pt.infected + pt.recovered).toBeCloseTo(6000, 5);
    }
    expect(r.curve[0]!.susceptible).toBeCloseTo(5990, 9);
  });
});

describe("epidemic-lab: 低传播与麻疹", () => {
  it("handles slow epidemics and high-R0 measles", () => {
    const slow = solveEpidemic({ population: 10000, initialInfected: 10, r0: 1.2, infectiousDays: 14, vaccinated: 0, days: 300, capacity: 500 });
    expect(slow.rEff).toBeCloseTo(1.1988, 10);
    expect(slow.herdImmunity).toBeCloseTo(1 / 6, 12);
    expect(slow.peakInfected).toBeCloseTo(155.6562, 1);
    expect(slow.peakDay).toBe(285);
    expect(slow.totalInfected).toBeCloseTo(1836.3069, 1);
    expect(slow.attackRate).toBeCloseTo(0.1836307, 4);
    expect(slow.capacityExceeded).toBe(false);
    expect(slow.finalSusceptible).toBeCloseTo(8163.6931, 1);

    const measles = solveEpidemic({ population: 10000, initialInfected: 10, r0: 12, infectiousDays: 8, vaccinated: 0, days: 60, capacity: 1000 });
    expect(measles.herdImmunity).toBeCloseTo(11 / 12, 12);
    expect(measles.peakInfected).toBeCloseTo(7092.2433, 1);
    expect(measles.peakDay).toBe(7);
    expect(measles.totalInfected).toBeCloseTo(9999.9378, 1);
    expect(measles.attackRate).toBeGreaterThan(0.9999);
    expect(measles.capacityExceeded).toBe(true);
    expect(measles.finalSusceptible).toBeLessThan(0.1);
  });
});

describe("epidemic-lab: 低 R0 与输入校验", () => {
  it("has no herd-immunity threshold when R0 ≤ 1", () => {
    const r = solveEpidemic({ population: 1000, initialInfected: 5, r0: 0.8, infectiousDays: 5, vaccinated: 0, days: 30, capacity: 0 });
    expect(r.herdImmunity).toBe(0);
    expect(r.rEff).toBeCloseTo(0.796, 12);
    expect(r.peakInfected).toBeCloseTo(5, 6);
    expect(r.peakDay).toBe(0);
    expect(r.capacityExceeded).toBe(false);
    expect(r.curve[r.curve.length - 1]!.infected).toBeLessThan(5);
  });

  it("rejects invalid inputs", () => {
    const b = { population: 10000, initialInfected: 10, r0: 2.5, infectiousDays: 10, vaccinated: 0, days: 120, capacity: 500 };
    expect(() => solveEpidemic({ ...b, population: 50 })).toThrow("input");
    expect(() => solveEpidemic({ ...b, population: 10000.5 })).toThrow("input");
    expect(() => solveEpidemic({ ...b, initialInfected: 0 })).toThrow("input");
    expect(() => solveEpidemic({ ...b, vaccinated: 9995 })).toThrow("input");
    expect(() => solveEpidemic({ ...b, r0: 0.01 })).toThrow("input");
    expect(() => solveEpidemic({ ...b, r0: 30 })).toThrow("input");
    expect(() => solveEpidemic({ ...b, infectiousDays: 0 })).toThrow("input");
    expect(() => solveEpidemic({ ...b, days: 4 })).toThrow("input");
    expect(() => solveEpidemic({ ...b, days: 1001 })).toThrow("input");
    expect(() => solveEpidemic({ ...b, days: 10.5 })).toThrow("input");
    expect(() => solveEpidemic({ ...b, capacity: -1 })).toThrow("input");
    expect(() => solveEpidemic({ ...b, capacity: 20000 })).toThrow("input");
  });
});
