import { describe, expect, it } from "vitest";
import {
  DEFAULT_CSTR,
  DEFAULT_TRUSS,
  TRUSS_PRESETS,
  analyzeControl,
  bodeAnalysis,
  cstrDerivative,
  cstrRateConstant,
  doubleSlitIntensity,
  evaluateCover,
  findSteadyStates,
  gratingIntensity,
  gratingOrders,
  isClosedLoopStable,
  minimizeLogic,
  openLoopAt,
  operatingCurves,
  parseMinterms,
  resonanceParams,
  rlcAtFrequency,
  simulateCstr,
  solveTruss,
  steadyAtTemperature,
  stepResponse,
  sweepDoubleSlit,
  sweepGrating,
  sweepRlc,
  wavelengthToRgb,
  type CstrInput,
  type LogicResult,
} from "./index";

function equilibriumResidual(
  members: { a: string; b: string; force: number }[],
  nodes: { id: string; x: number; y: number }[],
  loads: { node: string; fx: number; fy: number }[],
  supports: { node: string; type: "pin" | "rollerY" | "rollerX" }[],
  reactions: { node: string; fx: number; fy: number }[],
  loadFactor: number,
): { id: string; fx: number; fy: number }[] {
  const pos = new Map(nodes.map((n) => [n.id, n]));
  const net = new Map<string, { fx: number; fy: number }>(nodes.map((n) => [n.id, { fx: 0, fy: 0 }]));
  for (const m of members) {
    const a = pos.get(m.a)!;
    const b = pos.get(m.b)!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const L = Math.hypot(dx, dy);
    const ux = dx / L;
    const uy = dy / L;
    const na = net.get(m.a)!;
    na.fx += m.force * ux;
    na.fy += m.force * uy;
    const nb = net.get(m.b)!;
    nb.fx -= m.force * ux;
    nb.fy -= m.force * uy;
  }
  for (const l of loads) {
    const n = net.get(l.node)!;
    n.fx += l.fx * loadFactor;
    n.fy += l.fy * loadFactor;
  }
  for (const r of reactions) {
    const n = net.get(r.node)!;
    n.fx += r.fx;
    n.fy += r.fy;
  }
  return nodes.map((n) => {
    const v = net.get(n.id)!;
    return { id: n.id, fx: v.fx, fy: v.fy };
  });
}

describe("logic-lab: Quine–McCluskey 与卡诺图", () => {
  it("parses minterm text in several separators", () => {
    expect(parseMinterms("3, 5 6；7", 3)).toEqual([3, 5, 6, 7]);
    expect(parseMinterms("m(1,2,4)", 3)).toEqual([1, 2, 4]);
    expect(parseMinterms("  ", 4)).toEqual([]);
    expect(() => parseMinterms("1, 8", 3)).toThrow("input");
    expect(() => parseMinterms("a,b", 3)).toThrow("input");
  });

  it("minimizes 3-variable majority function to AB + AC + BC", () => {
    const result: LogicResult = minimizeLogic(3, [3, 5, 6, 7]);
    expect(result.expression).toBe("AB + AC + BC");
    expect(result.cover).toHaveLength(3);
    expect(result.literalCount).toBe(6);
    expect(result.gates).toEqual({ not: 0, and: 3, or: 1 });
    expect(result.rows).toHaveLength(8);
    expect(result.rows.filter((r) => r.output === "1").map((r) => r.index)).toEqual([3, 5, 6, 7]);
    // 卡诺图 2×4：列标签为 BC 格雷码
    expect(result.kmap.colLabels).toEqual(["00", "01", "11", "10"]);
    expect(result.kmap.cells[0]![0]!.value).toBe("0");
    const cell5 = result.kmap.cells.flat().find((c) => c.index === 5)!;
    expect(cell5.value).toBe("1");
    const cell7 = result.kmap.cells.flat().find((c) => c.index === 7)!;
    expect(cell7.terms.length).toBe(3);
    const cell0 = result.kmap.cells.flat().find((c) => c.index === 0)!;
    expect(cell0.value).toBe("0");
    expect(cell0.terms).toEqual([]);
  });

  it("handles don't-cares, all-ones, all-zeros and 4 variables", () => {
    const dc = minimizeLogic(2, [0], [1]);
    expect(dc.expression).toBe("A'");
    expect(dc.cover[0]!.covered).toEqual([0, 1]);
    expect(dc.gates).toEqual({ not: 1, and: 0, or: 0 });
    const all = minimizeLogic(3, [0, 1, 2, 3, 4, 5, 6, 7]);
    expect(all.expression).toBe("1");
    expect(all.literalCount).toBe(0);
    const none = minimizeLogic(3, []);
    expect(none.expression).toBe("0");
    expect(none.cover).toEqual([]);
    const four = minimizeLogic(4, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], [12, 13, 14, 15]);
    expect(four.expression).toBe("1");
    const check = minimizeLogic(2, [1, 3]);
    expect(check.expression).toBe("B");
    expect(evaluateCover(check.cover, 2, [0, 1])).toBe(true);
    expect(evaluateCover(check.cover, 2, [1, 0])).toBe(false);
    expect(() => minimizeLogic(2, [0], [0])).toThrow("input");
    expect(() => minimizeLogic(5, [0])).toThrow("input");
  });

  it("covers truth table with chosen implicants for every on-set minterm", () => {
    const result = minimizeLogic(4, [0, 1, 2, 5, 6, 7, 8, 9, 10, 14], [11, 15]);
    for (const term of result.cover) {
      for (const m of term.covered) {
        if (result.minterms.includes(m)) {
          const assignment = [3, 2, 1, 0].map((b) => (m >> b) & 1);
          expect(evaluateCover([term], 4, assignment)).toBe(true);
        }
      }
    }
    const onRowIndices = result.rows.filter((r) => r.output === "1").map((r) => r.index);
    for (const m of onRowIndices) {
      const assignment = [3, 2, 1, 0].map((b) => (m >> b) & 1);
      expect(evaluateCover(result.cover, 4, assignment)).toBe(true);
    }
  });
});

describe("control-lab: 伯德图、裕度与阶跃响应", () => {
  const pOnly = {
    plant: { gain: 1, omegaN: 1, zeta: 0.5 },
    pid: { kp: 2, ki: 0, kd: 0 },
  };

  it("computes analytic gain crossover and phase margin for proportional control", () => {
    const x = (1 + Math.sqrt(13)) / 2;
    const wc = Math.sqrt(x);
    const bode = bodeAnalysis(pOnly, 480, 3);
    expect(bode.stable).toBe(true);
    expect(bode.gainCrossover).toBeCloseTo(wc, 6);
    const expectedPm = (Math.atan(wc / (x - 1)) * 180) / Math.PI;
    expect(bode.phaseMargin).toBeCloseTo(expectedPm, 4);
    expect(bode.phaseCrossover).toBeNull();
    expect(bode.gainMarginDb).toBeNull();
    expect(bode.points).toHaveLength(480);
    // 低频增益趋于 20log10(2) dB
    const low = openLoopAt(pOnly, 0.001);
    expect(low.magDb).toBeCloseTo(20 * Math.log10(2), 2);
  });

  it("matches second-order step metrics for proportional control", () => {
    const step = stepResponse(pOnly);
    expect(step.stable).toBe(true);
    expect(step.steady).toBeCloseTo(2 / 3, 12);
    expect(step.finalValue).toBeCloseTo(2 / 3, 3);
    const zeta = 1 / (2 * Math.sqrt(3));
    const expectedOvershoot = Math.exp((-Math.PI * zeta) / Math.sqrt(1 - zeta * zeta)) * 100;
    expect(step.overshootPct!).toBeCloseTo(expectedOvershoot, 1);
    expect(step.riseTime!).toBeGreaterThan(0.5);
    expect(step.riseTime!).toBeLessThan(3);
    expect(step.settled).toBe(true);
    expect(step.settlingTime!).toBeGreaterThan(step.riseTime!);
    expect(step.points[0]).toEqual({ t: 0, y: 0 });
  });

  it("detects instability via Routh–Hurwitz and reports PID info", () => {
    const unstable = {
      plant: { gain: 1, omegaN: 1, zeta: 0.05 },
      pid: { kp: 10, ki: 10, kd: 0 },
    };
    expect(isClosedLoopStable(unstable)).toBe(false);
    const bode = bodeAnalysis(unstable);
    expect(bode.stable).toBe(false);
    const step = stepResponse(unstable, { tEnd: 8 });
    expect(step.stable).toBe(false);
    expect(step.steady).toBeNull();
    expect(step.overshootPct).toBeNull();

    const full = analyzeControl({
      plant: { gain: 1, omegaN: 1, zeta: 0.5 },
      pid: { kp: 3, ki: 2, kd: 1 },
    });
    expect(full.controllerForm).toBe("PID");
    expect(full.bode.stable).toBe(true);
    expect(full.step.stable).toBe(true);
    expect(full.step.steady).toBeCloseTo(1, 12);
    expect(full.step.finalValue).toBeCloseTo(1, 2);
    expect(full.step.overshootPct!).toBeGreaterThanOrEqual(0);
    expect(full.coefficients.a2).toBeCloseTo(2, 12);
    expect(full.coefficients.a1).toBeCloseTo(4, 12);
    expect(full.coefficients.a0).toBeCloseTo(2, 12);
    const pi = analyzeControl({
      plant: { gain: 1, omegaN: 1, zeta: 0.8 },
      pid: { kp: 4, ki: 3, kd: 0 },
    });
    expect(pi.controllerForm).toBe("PI");
    expect(pi.bode.phaseMargin).not.toBeNull();

    // 纯积分控制器：ω = ωn 处相位穿过 −180°，增益裕度为负且闭环不稳定
    const integrator = analyzeControl({
      plant: { gain: 1, omegaN: 1, zeta: 0.8 },
      pid: { kp: 0, ki: 3, kd: 0 },
    });
    expect(integrator.controllerForm).toBe("I");
    expect(integrator.bode.stable).toBe(false);
    expect(integrator.bode.phaseCrossover!).toBeCloseTo(1, 6);
    expect(integrator.bode.gainMarginDb!).toBeCloseTo(-20 * Math.log10(3 / 1.6), 4);
    expect(integrator.bode.gainCrossover).not.toBeNull();
    expect(integrator.bode.phaseMargin!).toBeLessThan(0);
    expect(integrator.step.stable).toBe(false);
    expect(() => bodeAnalysis({ plant: { gain: 1, omegaN: 1, zeta: 0.5 }, pid: { kp: 0, ki: 0, kd: 0 } })).toThrow(
      "input",
    );
    expect(() => stepResponse({ plant: { gain: -1, omegaN: 1, zeta: 0.5 }, pid: { kp: 1, ki: 0, kd: 0 } })).toThrow(
      "input",
    );
  });

  it("keeps the Bode frequency grid strictly increasing for extreme omegaN and spans", () => {
    const small = bodeAnalysis({ plant: { gain: 1, omegaN: 0.05, zeta: 0.5 }, pid: { kp: 2, ki: 0, kd: 0 } });
    for (let i = 1; i < small.points.length; i += 1) {
      expect(small.points[i]!.omega).toBeGreaterThan(small.points[i - 1]!.omega);
    }
    expect(small.points[0]!.omega).toBeCloseTo(1e-4, 12);
    expect(small.points[small.points.length - 1]!.omega).toBeCloseTo(50, 9);

    const wide = bodeAnalysis(
      { plant: { gain: 1, omegaN: 100, zeta: 0.5 }, pid: { kp: 2, ki: 1, kd: 1 } },
      240,
      6,
    );
    for (let i = 1; i < wide.points.length; i += 1) {
      expect(wide.points[i]!.omega).toBeGreaterThan(wide.points[i - 1]!.omega);
    }
    expect(wide.points[wide.points.length - 1]!.omega).toBeCloseTo(1e6, 6);

    expect(() =>
      bodeAnalysis({ plant: { gain: 1, omegaN: 0.0001, zeta: 0.5 }, pid: { kp: 2, ki: 0, kd: 0 } }),
    ).toThrow("input");
  });

  it("keeps RK4 stable for stiff high-gain stable loops", () => {
    const stiff = {
      plant: { gain: 100, omegaN: 1, zeta: 0.5 },
      pid: { kp: 100, ki: 1, kd: 100 },
    };
    expect(isClosedLoopStable(stiff)).toBe(true);
    const step = stepResponse(stiff);
    expect(step.stable).toBe(true);
    expect(step.points.length).toBeGreaterThan(1);
    expect(step.points.every((p) => Number.isFinite(p.y))).toBe(true);
    expect(step.finalValue).toBeCloseTo(1, 3);
    expect(step.overshootPct).not.toBeNull();
  });
});

describe("rlc-lab: 串联谐振与频率响应", () => {
  const base = { resistance: 10, inductance: 10, capacitance: 1, voltage: 10 };

  it("computes resonance parameters and voltage magnification", () => {
    const res = resonanceParams(base);
    expect(res.z0).toBeCloseTo(100, 9);
    expect(res.q).toBeCloseTo(10, 9);
    expect(res.f0).toBeCloseTo(1591.5494309189535, 6);
    expect(res.bandwidth).toBeCloseTo(res.f0 / 10, 9);
    expect(res.fLow * res.fHigh).toBeCloseTo(res.f0 * res.f0, 6);
    expect(res.regime).toBe("underdamped");
    expect(res.dampingRatio).toBeCloseTo(0.05, 12);
    const at = rlcAtFrequency(base, res.f0);
    expect(at.current).toBeCloseTo(1, 9);
    expect(at.vR).toBeCloseTo(10, 9);
    expect(at.vL).toBeCloseTo(100, 6);
    expect(at.vC).toBeCloseTo(100, 6);
    expect(at.currentNorm).toBeCloseTo(1, 12);
    expect(at.vCNorm).toBeCloseTo(10, 6);
    expect(at.phaseDeg).toBeCloseTo(0, 9);
    expect(at.x).toBeCloseTo(0, 6);
  });

  it("half-power points give 1/√2 current and sweep is symmetric around f0", () => {
    const res = resonanceParams(base);
    const low = rlcAtFrequency(base, res.fLow);
    const high = rlcAtFrequency(base, res.fHigh);
    expect(low.currentNorm).toBeCloseTo(Math.SQRT1_2, 6);
    expect(high.currentNorm).toBeCloseTo(Math.SQRT1_2, 6);
    expect(low.phaseDeg).toBeCloseTo(-45, 3);
    expect(high.phaseDeg).toBeCloseTo(45, 3);
    expect(low.current).toBeCloseTo(high.current, 9);
    const sweep = sweepRlc(base, 241, 2);
    expect(sweep.points).toHaveLength(241);
    expect(sweep.points[120]!.freq).toBeCloseTo(sweep.resonance.f0, 6);
    expect(sweep.points[120]!.currentNorm).toBeCloseTo(1, 6);
    expect(sweep.points[0]!.currentNorm).toBeLessThan(0.02);
    expect(sweep.atResonance.vC).toBeCloseTo(100, 4);
  });

  it("classifies damping regimes and rejects invalid inputs", () => {
    expect(resonanceParams({ ...base, resistance: 500 }).regime).toBe("overdamped");
    expect(resonanceParams({ ...base, resistance: 500 }).dampingRatio).toBeCloseTo(2.5, 12);
    expect(() => resonanceParams({ ...base, resistance: 0 })).toThrow("input");
    expect(() => rlcAtFrequency(base, 0)).toThrow("input");
    expect(() => sweepRlc(base, 20)).toThrow("input");
  });
});

describe("truss-lab: 平面桁架有限元", () => {
  it("solves the simple determinate truss exactly", () => {
    const result = solveTruss({ ...TRUSS_PRESETS.simple, e: 200, area: 20 });
    const react = new Map(result.reactions.map((r) => [r.node, r]));
    expect(react.get("A")!.fy).toBeCloseTo(5, 9);
    expect(react.get("B")!.fy).toBeCloseTo(5, 9);
    expect(react.get("A")!.fx).toBeCloseTo(0, 9);
    expect(react.get("B")!.fx).toBe(0);
    const [ab, ac, bc] = result.memberResults;
    expect(ab!.force).toBeCloseTo(10 / 3, 9);
    expect(ac!.force).toBeCloseTo((-5 * Math.sqrt(13)) / 3, 8);
    expect(bc!.force).toBeCloseTo((-5 * Math.sqrt(13)) / 3, 8);
    expect(ac!.state).toBe("compression");
    expect(ab!.state).toBe("tension");
    expect(ac!.stress).toBeCloseTo(((-5 * Math.sqrt(13)) / 3 / 20) * 10, 8);
    const c = result.displacements.find((d) => d.id === "C")!;
    expect(c.uyMm).toBeLessThan(0);
    // 水平杆 AB 伸长使滚轴 B 向右滑移，C 点水平位移为 AB 伸长量的一半
    expect(c.uxMm).toBeCloseTo(1 / 60, 9);
    const b = result.displacements.find((d) => d.id === "B")!;
    expect(b.uxMm).toBeCloseTo(1 / 30, 9);
    expect(b.uyMm).toBeCloseTo(0, 9);
    expect(result.maxCompression).toBeCloseTo((5 * Math.sqrt(13)) / 3, 8);
    expect(result.maxTension).toBeCloseTo(10 / 3, 8);
  });

  it("satisfies nodal equilibrium and energy balance for all presets", () => {
    for (const key of ["simple", "warren", "cantilever"] as const) {
      const preset = TRUSS_PRESETS[key];
      const input = { ...preset, e: 200, area: 20, loadFactor: 1 };
      const result = solveTruss(input);
      const residual = equilibriumResidual(
        result.memberResults,
        preset.nodes,
        preset.loads,
        preset.supports,
        result.reactions,
        1,
      );
      for (const r of residual) {
        expect(Math.abs(r.fx)).toBeLessThan(1e-6);
        expect(Math.abs(r.fy)).toBeLessThan(1e-6);
      }
      let externalWork = 0;
      for (const load of preset.loads) {
        const d = result.displacements.find((n) => n.id === load.node)!;
        externalWork += load.fx * d.ux + load.fy * d.uy;
      }
      const EA = 100 * input.e * input.area;
      let strainEnergy = 0;
      for (const m of result.memberResults) {
        strainEnergy += (m.force * m.force * m.length) / (2 * EA);
      }
      expect(strainEnergy).toBeCloseTo(0.5 * externalWork, 9);
      // 线性缩放：荷载系数加倍则位移与轴力加倍
      const doubled = solveTruss({ ...input, loadFactor: 2 });
      expect(doubled.maxDisplacementMm).toBeCloseTo(2 * result.maxDisplacementMm, 8);
      expect(doubled.maxTension).toBeCloseTo(2 * result.maxTension, 8);
    }
  });

  it("solves very small-stiffness models without a false singular error", () => {
    const result = solveTruss({ ...TRUSS_PRESETS.simple, e: 1e-8, area: 1e-8 });
    expect(Number.isFinite(result.maxDisplacementMm)).toBe(true);
    expect(result.maxDisplacementMm).toBeGreaterThan(0);
    // 刚度 EA 缩小 4e19 倍（e、A 各缩小 1e10），位移按同比例放大
    const ref = solveTruss({ ...TRUSS_PRESETS.simple, e: 200, area: 20 });
    expect(result.maxDisplacementMm / ref.maxDisplacementMm / 4e19).toBeCloseTo(1, 6);
  });

  it("rejects mechanisms and invalid models", () => {
    const mechanism = {
      ...TRUSS_PRESETS.simple,
      supports: [
        { node: "A", type: "pin" as const },
        { node: "B", type: "rollerX" as const },
      ],
    };
    expect(() => solveTruss({ ...mechanism, e: 200, area: 20 })).toThrow("singular");
    expect(() => solveTruss({ ...TRUSS_PRESETS.simple, e: 0, area: 20 })).toThrow("input");
    expect(() =>
      solveTruss({
        ...TRUSS_PRESETS.simple,
        members: [
          { a: "A", b: "B" },
          { a: "A", b: "C" },
          { a: "B", b: "Z" },
        ],
        e: 200,
        area: 20,
      }),
    ).toThrow("input");
    expect(DEFAULT_TRUSS.preset).toBe("warren");
  });
});

describe("cstr-lab: CSTR 动态与稳态", () => {
  const base: CstrInput = DEFAULT_CSTR.input;

  it("computes Arrhenius rate and steady conversions", () => {
    const k = cstrRateConstant(base, 350);
    expect(k).toBeCloseTo(1e10 * Math.exp(-65 / (8.314e-3 * 350)), 6);
    const s = steadyAtTemperature(base, 350);
    expect(s.ca).toBeCloseTo(2 / (1 + 10 * k), 12);
    expect(s.conversion).toBeCloseTo(1 - s.ca / 2, 12);
    expect(s.rate).toBeCloseTo(k * s.ca, 12);
  });

  it("finds steady states whose energy residual vanishes", () => {
    const states = findSteadyStates(base);
    expect(states.length).toBeGreaterThanOrEqual(1);
    for (const state of states) {
      const again = steadyAtTemperature(base, state.temp);
      expect(Math.abs(again.residual)).toBeLessThan(1e-6);
      expect(state.ca).toBeCloseTo(again.ca, 9);
      expect(state.conversion).toBeGreaterThan(0);
      expect(state.conversion).toBeLessThan(1);
      expect(state.temp).toBeGreaterThan(300);
      expect(state.temp).toBeLessThan(500);
    }
    const curves = operatingCurves(base, 241);
    expect(curves.temps).toHaveLength(241);
    expect(curves.heatGen[0]).toBeGreaterThanOrEqual(0);
    const slope = curves.heatRem[curves.heatRem.length - 1]! - curves.heatRem[curves.heatRem.length - 2]!;
    expect(slope).toBeGreaterThan(0);
    const narrow = operatingCurves(base, 41, 320, 400);
    expect(narrow.temps[0]).toBe(320);
    expect(narrow.temps[narrow.temps.length - 1]).toBe(400);
    expect(() => operatingCurves(base, 41, 400, 320)).toThrow("input");
  });

  it("integrates the energy and mass balances toward a steady state", () => {
    const sim = simulateCstr(base, DEFAULT_CSTR.initial, DEFAULT_CSTR.tEnd);
    expect(sim.diverged).toBe(false);
    expect(sim.points.length).toBeGreaterThan(20);
    expect(sim.initial.ca).toBe(1);
    expect(sim.initial.temp).toBe(340);
    expect(sim.final.temp).toBeGreaterThan(340);
    expect(sim.final.ca).toBeLessThan(1);
    expect(sim.final.conversion).toBeGreaterThan(sim.initial.conversion);
    expect(sim.maxTemp).toBeGreaterThanOrEqual(sim.final.temp - 1e-9);
    const states = findSteadyStates(base);
    const nearest = states.reduce((best, s) => (Math.abs(s.temp - sim.final.temp) < Math.abs(best.temp - sim.final.temp) ? s : best));
    expect(Math.abs(sim.final.temp - nearest.temp)).toBeLessThan(0.05);
    expect(Math.abs(sim.final.ca - nearest.ca)).toBeLessThan(0.01);

    const d = cstrDerivative(base, { ca: 1, temp: 340 });
    const k = cstrRateConstant(base, 340);
    expect(d.rate).toBeCloseTo(k * 1, 12);
    expect(d.dCa).toBeCloseTo((2 - 1) / 10 - k, 10);
    expect(d.dT).toBeCloseTo((350 - 340) / 10 + (60 / 4) * k * 1 - 0.15 * (340 - 345), 10);
  });

  it("finds multiple steady states for strongly exothermic low-cooling operation", () => {
    const hot: CstrInput = {
      tau: 4.8,
      t0: 335.5,
      ca0: 1,
      k0: 1.446e11,
      ea: 83.5,
      deltaH: 239,
      rhoCp: 2.56,
      h: 0.039,
      tc: 324.7,
    };
    const states = findSteadyStates(hot);
    expect(states.length).toBeGreaterThanOrEqual(2);
    for (const s of states) {
      expect(Math.abs(steadyAtTemperature(hot, s.temp).residual)).toBeLessThan(1e-5);
    }
    expect(() => findSteadyStates({ ...base, tau: 0 })).toThrow("input");
    expect(() => simulateCstr(base, { ca: 1, temp: 340 }, 0)).toThrow("input");
  });
});

describe("optics-lab: 双缝干涉与光栅衍射", () => {
  const dbl = { wavelengthNm: 550, slitSpacingUm: 100, slitWidthUm: 40, screenDistanceM: 1, halfWidthMm: 15 };

  it("computes double-slit fringe spacing, envelope zeros and intensities", () => {
    const sweep = sweepDoubleSlit(dbl, 401);
    expect(sweep.fringeSpacingMm).toBeCloseTo(5.5, 9);
    expect(sweep.angularSpacingRad).toBeCloseTo(5.5e-3, 12);
    expect(sweep.envelopeZerosMm).toHaveLength(1);
    expect(sweep.envelopeZerosMm[0]!).toBeCloseTo(Math.tan(Math.asin(0.01375)) * 1000, 6);
    expect(doubleSlitIntensity(dbl, 0)).toBeCloseTo(1, 12);
    // 半条纹间距处为暗纹
    expect(doubleSlitIntensity(dbl, 2.75)).toBeCloseTo(0, 10);
    // 第一个包络零点处光强为零
    expect(Math.abs(doubleSlitIntensity(dbl, sweep.envelopeZerosMm[0]!))).toBeLessThan(1e-4);
    // 第一亮纹受包络调制小于 1 且大于 0.5
    const firstBright = doubleSlitIntensity(dbl, 5.5);
    expect(firstBright).toBeGreaterThan(0.5);
    expect(firstBright).toBeLessThan(0.6);
    expect(sweep.points).toHaveLength(401);
    expect(sweep.points[200]!.yMm).toBeCloseTo(0, 12);
    expect(() => sweepDoubleSlit({ ...dbl, slitWidthUm: 200 })).toThrow("input");
    expect(() => doubleSlitIntensity({ ...dbl, wavelengthNm: 900 }, 0)).toThrow("input");
  });

  it("computes grating orders, dispersion, resolving power and peak intensities", () => {
    const gr = { wavelengthNm: 550, gratingSpacingUm: 20, slitWidthUm: 4, slitCount: 12, screenDistanceM: 1, halfWidthMm: 250 };
    const sweep = sweepGrating(gr, 1201);
    expect(sweep.maxOrder).toBe(36);
    expect(sweep.orders).toHaveLength(73);
    expect(sweep.visibleOrders.map((o) => o.order)).toEqual([-8, -7, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(sweep.firstOrderAngleDeg!).toBeCloseTo((Math.asin(0.0275) * 180) / Math.PI, 9);
    expect(sweep.firstOrderYMm!).toBeCloseTo((Math.tan(Math.asin(0.0275)) * 1000), 6);
    expect(sweep.resolvingPowerFirst).toBe(12);
    expect(sweep.angularDispersionDegPerNm!).toBeCloseTo((1 / (20e-6 * Math.cos(Math.asin(0.0275)))) * 1e-9 * 180 / Math.PI, 12);
    expect(sweep.peakIntensity).toBeCloseTo(1, 6);
    // 0 级主极大
    expect(gratingIntensity(gr, 0)).toBeCloseTo(1, 9);
    // 第一级主极大处强度等于单缝包络
    const env = Math.sin(0.2 * Math.PI) / (0.2 * Math.PI);
    expect(gratingIntensity(gr, sweep.firstOrderYMm!)).toBeCloseTo(env * env, 4);
    expect(gratingOrders(gr).find((o) => o.order === 0)!.yMm).toBeCloseTo(0, 12);
    expect(gratingOrders(gr).find((o) => o.order === 36)!.inside).toBe(false);
    expect(() => sweepGrating({ ...gr, slitCount: 1 })).toThrow("input");
    expect(() => sweepGrating({ ...gr, slitWidthUm: 30 })).toThrow("input");
    expect(wavelengthToRgb(550).r).toBeCloseTo(40 / 70, 9);
    expect(wavelengthToRgb(450).b).toBe(1);
    expect(wavelengthToRgb(300).r).toBe(1);
    expect(wavelengthToRgb(300).b).toBe(1);
    expect(wavelengthToRgb(780)).toEqual({ r: 1, g: 0, b: 0 });
  });
});
