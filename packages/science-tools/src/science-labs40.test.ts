import { describe, expect, it } from "vitest";
import {
  DEFAULT_FOURBAR,
  DEFAULT_GATE_THETA,
  ENZYME_LIST,
  PRESETS,
  SAMPLE_PLASMID_FEATURES,
  analyzePlasmid,
  applyGate,
  basisLabel,
  blochVector,
  buildCrossplotLines,
  buildWellLog,
  circleIntersect,
  classifyFourBar,
  couplerCurve,
  dampedNaturalFrequency,
  dnaReverseComplement,
  equilibriumX,
  equilibriumY,
  featureOverlaps,
  findEnzymeSites,
  forcedResponse,
  gateLabel,
  gcContent,
  mccabeThiele,
  normalizeDna,
  parseFeatures,
  presetCircuit,
  qualityFactor,
  resonantPeak,
  runCircuit,
  samplePlasmidSequence,
  sampleWellLog,
  solveFourBar,
  steadyStateSeries,
  sweepResponse,
  validateCircuit,
} from "./index";

describe("quantum-circuit: state-vector simulator", () => {
  it("runs the Bell circuit step by step", () => {
    const steps = runCircuit(2, PRESETS.bell.gates);
    expect(steps).toHaveLength(3);
    expect(steps.map((step) => step.label)).toEqual(["", "H q0", "CNOT q0→q1"]);
    expect(steps[0]!.state[0]).toEqual({ re: 1, im: 0 });
    expect(steps[1]!.probabilities[0]).toBeCloseTo(0.5, 12);
    expect(steps[1]!.probabilities[1]).toBe(0);
    expect(steps[1]!.probabilities[2]).toBeCloseTo(0.5, 12);
    expect(steps[1]!.probabilities[3]).toBe(0);
    expect(steps[2]!.probabilities[0]).toBeCloseTo(0.5, 12);
    expect(steps[2]!.probabilities[3]).toBeCloseTo(0.5, 12);
    expect(steps[2]!.probabilities[1]).toBe(0);
    expect(steps[2]!.state[0]!.re).toBeCloseTo(Math.SQRT1_2, 12);
    expect(steps[2]!.state[3]!.re).toBeCloseTo(Math.SQRT1_2, 12);
    // 贝尔态的两个比特约化密度矩阵均为最大混合态 → Bloch 矢量在原点
    for (const qubit of [0, 1]) {
      const vector = blochVector(steps[2]!.state, 2, qubit);
      expect(vector.x).toBeCloseTo(0, 12);
      expect(vector.y).toBeCloseTo(0, 12);
      expect(vector.z).toBeCloseTo(0, 12);
    }
  });

  it("produces the GHZ state on three qubits", () => {
    const steps = runCircuit(3, PRESETS.ghz.gates);
    const last = steps[steps.length - 1]!.probabilities;
    expect(last[0]).toBeCloseTo(0.5, 12);
    expect(last[7]).toBeCloseTo(0.5, 12);
    expect(last.slice(1, 7).every((p) => Math.abs(p) < 1e-15)).toBe(true);
    expect(basisLabel(0, 3)).toBe("|000⟩");
    expect(basisLabel(5, 3)).toBe("|101⟩");
  });

  it("maps single-qubit states onto the Bloch sphere", () => {
    const plus = runCircuit(1, PRESETS.plus.gates);
    const bx = blochVector(plus[1]!.state, 1, 0);
    expect(bx.x).toBeCloseTo(1, 10);
    expect(bx.y).toBeCloseTo(0, 10);
    expect(bx.z).toBeCloseTo(0, 10);

    const sPhase = runCircuit(1, PRESETS["s-phase"].gates);
    const bs = blochVector(sPhase[2]!.state, 1, 0);
    expect(bs.x).toBeCloseTo(0, 10);
    expect(bs.y).toBeCloseTo(-1, 10);
    expect(bs.z).toBeCloseTo(0, 10);

    const tPhase = runCircuit(1, PRESETS["t-phase"].gates);
    const bt = blochVector(tPhase[2]!.state, 1, 0);
    expect(bt.x).toBeCloseTo(Math.SQRT1_2, 10);
    expect(bt.y).toBeCloseTo(-Math.SQRT1_2, 10);
    expect(bt.z).toBeCloseTo(0, 10);

    // Ry(π/2)|0⟩ = (|0⟩+|1⟩)/√2
    const ry = runCircuit(1, [{ type: "ry", qubits: [0], theta: Math.PI / 2 }]);
    expect(ry[1]!.probabilities[0]).toBeCloseTo(0.5, 10);
    expect(ry[1]!.probabilities[1]).toBeCloseTo(0.5, 10);
    const bry = blochVector(ry[1]!.state, 1, 0);
    expect(bry.x).toBeCloseTo(1, 10);

    // S 门后相位为 +i：|0⟩+i|1⟩ 叠加幅度正确
    expect(sPhase[2]!.state[0]!.re).toBeCloseTo(Math.SQRT1_2, 12);
    expect(sPhase[2]!.state[1]!.im).toBeCloseTo(Math.SQRT1_2, 12);
    // 初始态为 |0⟩，S 门单独作用不改变概率
    const sOnly = runCircuit(1, [{ type: "s", qubits: [0] }]);
    expect(sOnly[1]!.probabilities).toEqual([1, 0]);
  });

  it("keeps applyGate pure, labels gates, and validates circuits", () => {
    const zero = [
      { re: 1, im: 0 },
      { re: 0, im: 0 },
    ];
    const after = applyGate(zero, 1, { type: "x", qubits: [0] });
    expect(after[0]).toEqual({ re: 0, im: 0 });
    expect(after[1]).toEqual({ re: 1, im: 0 });
    expect(zero[0]).toEqual({ re: 1, im: 0 });
    expect(gateLabel({ type: "h", qubits: [1] })).toBe("H q1");
    expect(gateLabel({ type: "cnot", qubits: [0, 2] })).toBe("CNOT q0→q2");
    expect(gateLabel({ type: "rx", qubits: [0], theta: 1 })).toBe("Rx(θ) q0");
    expect(DEFAULT_GATE_THETA).toBeCloseTo(Math.PI / 2, 12);

    expect(() => validateCircuit(0, [])).toThrow("input");
    expect(() => validateCircuit(4, [])).toThrow("input");
    expect(() => validateCircuit(2, [{ type: "cnot", qubits: [1, 1] }])).toThrow("input");
    expect(() => validateCircuit(1, [{ type: "h", qubits: [1] }])).toThrow("input");
    expect(() => validateCircuit(1, [{ type: "rx", qubits: [0], theta: Number.NaN }])).toThrow("input");
    expect(() => applyGate(zero, 2, { type: "h", qubits: [0] })).toThrow("input");
    // 无法识别或不合法的门类型
    expect(() => validateCircuit(1, [{ type: "swap" as never, qubits: [0] }])).toThrow("input");
  });

  it("returns preset copies and rejects unknown preset ids", () => {
    const copy = presetCircuit("bell");
    copy.gates[0]!.qubits[0] = 1;
    expect(PRESETS.bell.gates[0]!.qubits).toEqual([0]);
    expect(() => presetCircuit("unknown" as never)).toThrow("input");
  });

  it("handles X, Y, Z, H composition and measure probability bounds", () => {
    const steps = runCircuit(1, [
      { type: "x", qubits: [0] },
      { type: "h", qubits: [0] },
    ]);
    expect(steps[1]!.state[1]).toEqual({ re: 1, im: 0 });
    expect(steps[2]!.state[0]!.re).toBeCloseTo(Math.SQRT1_2, 12);
    expect(steps[2]!.state[1]!.re).toBeCloseTo(-Math.SQRT1_2, 12);
    // Z 作用于 |1⟩ 只改变相位，不改变概率
    const zOnOne = runCircuit(1, [
      { type: "x", qubits: [0] },
      { type: "z", qubits: [0] },
    ]);
    expect(zOnOne[2]!.probabilities[0]).toBe(0);
    expect(zOnOne[2]!.probabilities[1]).toBe(1);
    expect(zOnOne[2]!.state[1]!.re).toBeCloseTo(-1, 12);
  });
});

describe("distillation: McCabe–Thiele stages", () => {
  const base = { alpha: 2.5, xF: 0.4, xD: 0.95, xW: 0.05, q: 1, reflux: 2 };

  it("computes the default saturated-liquid column", () => {
    const result = mccabeThiele(base);
    expect(result.stages).toBe(13);
    expect(result.feedStage).toBe(7);
    expect(result.rMin).toBeCloseTo(1.4444444444444444, 10);
    expect(result.refluxRatio).toBeCloseTo(1.3846153846153846, 10);
    expect(result.xq).toBeCloseTo(0.4, 12);
    expect(result.yq).toBeCloseTo(0.625, 10);
    expect(result.xi).toBeCloseTo(0.4, 12);
    expect(result.yi).toBeCloseTo(0.5833333333333333, 10);
    expect(result.rectifyingSlope).toBeCloseTo(2 / 3, 12);
    expect(result.rectifyingIntercept).toBeCloseTo(0.95 / 3, 12);
    expect(result.strippingSlope).toBeCloseTo(1.5238095238095233, 10);
    expect(result.strippingIntercept).toBeCloseTo(-0.026190476190476167, 10);
    expect(result.segments).toHaveLength(25);
    expect(result.segments[0]).toMatchObject({ stage: 1, kind: "horizontal", section: "rectifying" });
    expect(result.segments[0]!.x1).toBeCloseTo(0.95, 12);
    expect(result.segments[0]!.x2).toBeCloseTo(0.8837209302325579, 10);
    expect(result.segments[1]).toMatchObject({ stage: 1, kind: "vertical", section: "rectifying" });
    const last = result.segments[result.segments.length - 1]!;
    expect(last).toMatchObject({ stage: 13, kind: "horizontal", section: "stripping" });
    expect(last.y1).toBeCloseTo(last.y2, 12);
    expect(last.x2).toBeLessThanOrEqual(0.05 + 1e-12);
    // 每级至少一段；进入提馏段的级数不小于 feedStage
    const strippingStages = result.segments.filter((seg) => seg.section === "stripping").map((seg) => seg.stage);
    expect(Math.min(...strippingStages)).toBeGreaterThanOrEqual(result.feedStage);
    // 平衡线与反函数互逆
    expect(equilibriumY(0.4, 2.5)).toBeCloseTo(0.625, 12);
    expect(equilibriumX(0.625, 2.5)).toBeCloseTo(0.4, 12);
  });

  it("handles saturated-vapour (q = 0) and subcooled-liquid (q = 1.5) feeds", () => {
    const q0 = mccabeThiele({ ...base, q: 0, reflux: 5 });
    expect(q0.stages).toBe(9);
    expect(q0.feedStage).toBe(6);
    expect(q0.rMin).toBeCloseTo(2.9027777777777777, 10);
    expect(q0.xq).toBeCloseTo(0.21052631578947367, 10);
    expect(q0.yq).toBeCloseTo(0.4, 12);
    expect(q0.xi).toBeCloseTo(0.29, 12);
    expect(q0.yi).toBeCloseTo(0.4, 12);

    const q15 = mccabeThiele({ ...base, q: 1.5, reflux: 2 });
    expect(q15.stages).toBe(11);
    expect(q15.feedStage).toBe(6);
    expect(q15.rMin).toBeCloseTo(1.0814694110925138, 10);
    expect(q15.xq).toBeCloseTo(0.5065284751461053, 10);
    expect(q15.yq).toBeCloseTo(0.7195854254383159, 10);
    expect(q15.xi).toBeCloseTo(0.47857142857142854, 10);
    expect(q15.yi).toBeCloseTo(0.6357142857142857, 10);
  });

  it("rejects reflux below minimum and out-of-range inputs", () => {
    expect(() => mccabeThiele({ ...base, reflux: 1.4444 })).toThrow("belowMin");
    expect(() => mccabeThiele({ ...base, q: 0.5, reflux: 2 })).toThrow("belowMin");
    expect(() => mccabeThiele({ ...base, alpha: 1 })).toThrow("input");
    expect(() => mccabeThiele({ ...base, xF: 0.96 })).toThrow("input");
    expect(() => mccabeThiele({ ...base, xW: 0 })).toThrow("input");
    expect(() => mccabeThiele({ ...base, q: 3 })).toThrow("input");
    expect(() => mccabeThiele({ ...base, reflux: 0 })).toThrow("input");
    expect(() => mccabeThiele({ ...base, maxStages: 1 })).toThrow("maxStages");
    expect(() => mccabeThiele({ ...base, alpha: Number.NaN })).toThrow("input");
  });
});

describe("linkage: planar four-bar kinematics", () => {
  it("classifies Grashof types", () => {
    expect(classifyFourBar(1, 2.5, 2, 2.5)).toBe("crank-rocker");
    expect(classifyFourBar(2, 2.5, 2, 1)).toBe("double-crank");
    expect(classifyFourBar(2, 1, 2, 2.5)).toBe("double-rocker");
    expect(classifyFourBar(1, 2, 2, 3.5)).toBe("non-grashof");
    expect(classifyFourBar(2, 2, 2, 2)).toBe("change-point");
    expect(() => classifyFourBar(0, 2, 2, 2)).toThrow("input");
    expect(() => classifyFourBar(1, 2, -1, 2)).toThrow("input");
    expect(() => classifyFourBar(1, Number.NaN, 2, 2)).toThrow("input");
  });

  it("solves open and crossed assemblies at 60°", () => {
    const open = solveFourBar(DEFAULT_FOURBAR)!;
    expect(open.A.x).toBeCloseTo(0.5, 12);
    expect(open.A.y).toBeCloseTo(0.8660254037844386, 12);
    expect(open.B.x).toBeCloseTo(2.7350250600783914, 10);
    expect(open.B.y).toBeCloseTo(1.9861427997843328, 10);
    expect(open.P.x).toBeCloseTo(1.2814773112392275, 10);
    expect(open.P.y).toBeCloseTo(2.096591619807903, 10);
    expect(open.couplerAngle).toBeCloseTo(26.618447710225027, 10);
    expect(open.rockerAngle).toBeCloseTo(83.25143474099326, 10);
    expect(open.transmissionAngle).toBeCloseTo(56.63298703076825, 10);
    expect(open.branch).toBe("open");

    const crossed = solveFourBar({ ...DEFAULT_FOURBAR, branch: "crossed" })!;
    expect(crossed.B.x).toBeCloseTo(1.2123433609742407, 10);
    expect(crossed.B.y).toBeCloseTo(-1.53033995568726, 10);
    expect(crossed.P.x).toBeCloseTo(1.5750812883286298, 10);
    expect(crossed.P.y).toBeCloseTo(-0.11845426765913858, 10);
    expect(crossed.couplerAngle).toBeCloseTo(-73.4448966029661, 10);
    expect(crossed.rockerAngle).toBeCloseTo(-130.07788363373436, 10);
    expect(crossed.transmissionAngle).toBeCloseTo(open.transmissionAngle, 10);
  });

  it("returns null when the linkage cannot be assembled", () => {
    expect(solveFourBar({ crank: 1, coupler: 2, rocker: 2, ground: 4.5, theta: 180 })).toBeNull();
    expect(circleIntersect({ x: 0, y: 0 }, 1, { x: 5, y: 0 }, 1, "open")).toBeNull();
    expect(circleIntersect({ x: 0, y: 0 }, 1, { x: 0, y: 0 }, 1, "open")).toBeNull();
    expect(() => solveFourBar({ ...DEFAULT_FOURBAR, theta: Number.NaN })).toThrow("input");
    expect(() => solveFourBar({ ...DEFAULT_FOURBAR, pointX: Number.NaN })).toThrow("input");
  });

  it("samples the coupler curve over a full crank rotation", () => {
    const curve = couplerCurve(DEFAULT_FOURBAR);
    expect(curve.assembled).toBe(181);
    expect(curve.points).toHaveLength(181);
    expect(curve.points[0]!.x).toBeCloseTo(1.15, 10);
    expect(curve.points[0]!.y).toBeCloseTo(1.45, 10);
    expect(curve.rockerMin).toBeCloseTo(78.46306086069755, 6);
    expect(curve.rockerMax).toBeCloseTo(143.12812123473216, 6);
    // 非 Grashof 机构部分角度无法装配，点数少于采样数
    const partial = couplerCurve({ crank: 1, coupler: 2, rocker: 2, ground: 4.5 }, 73);
    expect(partial.points.length).toBeGreaterThan(0);
    expect(partial.points.length).toBeLessThan(73);
  });
});

describe("well-log: synthetic logs and crossplot", () => {
  it("builds the default 2000–2100 m profile at 0.5 m", () => {
    const log = buildWellLog();
    expect(log.rows).toHaveLength(201);
    expect(log.rows[0]).toMatchObject({ depth: 2000, layer: "sandstone" });
    expect(log.rows[200]).toMatchObject({ depth: 2100, layer: "gas-sand" });
    expect(log.counts).toEqual({ sandstone: 60, shale: 50, limestone: 50, dolomite: 32, "gas-sand": 9 });
    expect(log.stats.gr.min).toBeCloseTo(7.000146106768163, 8);
    expect(log.stats.gr.max).toBeCloseTo(109.99997022663484, 8);
    expect(log.stats.gr.mean).toBeCloseTo(40.53866485530001, 8);
    expect(log.stats.rhob.mean).toBeCloseTo(2.5591488922539494, 8);
    expect(log.stats.nphi.mean).toBeCloseTo(0.15249049813593885, 8);
    expect(log.stats.rt.mean).toBeCloseTo(98.88248598145664, 8);
    expect(log.rows[0]!.gr).toBeCloseTo(27.43017436356042, 10);
    expect(log.rows[0]!.rhob).toBeCloseTo(2.3434126517214278, 10);
    expect(log.rows[0]!.nphi).toBeCloseTo(0.1635798642816358, 10);
    expect(log.rows[0]!.rt).toBeCloseTo(32.92852785387742, 10);
  });

  it("supports different sampling steps and rejects invalid ranges", () => {
    expect(buildWellLog(2000, 2100, 0.25).rows).toHaveLength(401);
    const fine = buildWellLog(2000, 2100, 0.1);
    expect(fine.rows).toHaveLength(1001);
    const totalCounts = Object.values(fine.counts).reduce((a, b) => a + b, 0);
    expect(totalCounts).toBe(1001);
    expect(buildWellLog(2000, 2001, 1).rows.map((row) => row.depth)).toEqual([2000, 2001]);
    expect(() => buildWellLog(1999, 2050, 0.5)).toThrow("input");
    expect(() => buildWellLog(2000, 2101, 0.5)).toThrow("input");
    expect(() => buildWellLog(2050, 2040, 0.5)).toThrow("input");
    expect(() => buildWellLog(2000, 2100, 0.05)).toThrow("input");
    expect(() => buildWellLog(2000, 2100, 20)).toThrow("input");
    expect(() => buildWellLog(2000, 2100, Number.NaN)).toThrow("input");
    expect(sampleWellLog(2150)).toBeNull();
    expect(sampleWellLog(2100)).toMatchObject({ layer: "gas-sand" });
  });

  it("builds schematic mineral crossplot lines", () => {
    const lines = buildCrossplotLines();
    expect(lines.map((line) => line.key)).toEqual(["sandstone", "limestone", "dolomite"]);
    expect(lines[0]!.points).toHaveLength(11);
    expect(lines[0]!.points[0]).toEqual({ rhob: 2.65, nphi: -0.02 });
    expect(lines[0]!.points[10]!.rhob).toBeCloseTo(1.9075, 10);
    expect(lines[0]!.points[10]!.nphi).toBeCloseTo(0.43, 10);
    expect(lines[1]!.points[10]!.rhob).toBeCloseTo(1.9405, 10);
    expect(lines[1]!.points[10]!.nphi).toBeCloseTo(0.45, 10);
    expect(lines[2]!.points[10]!.rhob).toBeCloseTo(2.0285, 10);
    expect(lines[2]!.points[10]!.nphi).toBeCloseTo(0.48, 10);
    expect(buildCrossplotLines(4)[0]!.points).toHaveLength(5);
  });
});

describe("plasmid-map: sequence, features and enzyme sites", () => {
  it("normalizes DNA text", () => {
    expect(normalizeDna(">demo\nacgt uU 12\nACGT")).toBe("ACGTTTACGT");
    expect(normalizeDna("AUG")).toBe("ATG");
    expect(() => normalizeDna("   ")).toThrow("empty");
    expect(() => normalizeDna(">only header")).toThrow("empty");
    expect(() => normalizeDna("ACGN")).toThrow("invalid");
    expect(dnaReverseComplement("AAGCCT")).toBe("AGGCTT");
    expect(gcContent("GGCCAA")).toBeCloseTo((4 / 6) * 100, 12);
    expect(() => gcContent("")).toThrow("empty");
  });

  it("scans circular enzyme sites on both strands", () => {
    expect(findEnzymeSites("GAATTCAAAA", [ENZYME_LIST[0]!])).toEqual([
      { enzyme: "EcoRI", position: 1, strand: "+", motif: "GAATTC" },
    ]);
    // GAATTC 跨越原点（位置 7,8,1,2,3,4）
    expect(findEnzymeSites("ATTCCCGA", [ENZYME_LIST[0]!])).toEqual([
      { enzyme: "EcoRI", position: 7, strand: "+", motif: "GAATTC" },
    ]);
    // 非回文酶 BsaI（GGTCTC）反向互补 GAGACC 报在负链
    const bsaI = ENZYME_LIST.find((item) => item.name === "BsaI")!;
    expect(findEnzymeSites("TTGAGACCTT", [bsaI])).toEqual([{ enzyme: "BsaI", position: 3, strand: "-", motif: "GGTCTC" }]);
    expect(findEnzymeSites("TTGGTCTCTT", [bsaI])).toEqual([{ enzyme: "BsaI", position: 3, strand: "+", motif: "GGTCTC" }]);
    expect(findEnzymeSites("ACGTACGT", [bsaI])).toEqual([]);
  });

  it("analyzes the sample plasmid", () => {
    const seq = samplePlasmidSequence();
    expect(seq).toHaveLength(2400);
    expect(seq).toMatch(/^[ACGT]+$/);
    const analysis = analyzePlasmid(seq, SAMPLE_PLASMID_FEATURES);
    expect(analysis.length).toBe(2400);
    expect(analysis.gcPercent).toBeCloseTo(49.416666666666664, 10);
    expect(analysis.featureErrors).toEqual([]);
    expect(analysis.overlaps).toEqual([]);
    expect(analysis.features).toEqual([
      { name: "promoter", start: 480, end: 620, strand: "+", length: 141, wraps: false },
      { name: "MCS", start: 880, end: 960, strand: "+", length: 81, wraps: false },
      { name: "AmpR", start: 1400, end: 2250, strand: "-", length: 851, wraps: false },
      { name: "ori", start: 2300, end: 340, strand: "+", length: 441, wraps: true },
    ]);
    expect(analysis.sites.map((site) => `${site.enzyme}:${site.position}${site.strand}`)).toEqual([
      "SacI:53+",
      "XhoI:110+",
      "EcoRI:300+",
      "BamHI:900+",
      "NdeI:1214+",
      "HindIII:1500+",
      "XbaI:1617+",
      "XhoI:2000+",
      "BsaI:2221-",
      "PstI:2263+",
      "EcoRI:2372+",
    ]);
    // 注释文本可带 FASTA 头与空白
    const fasta = `>pDemo\n${seq}\n`;
    expect(analyzePlasmid(fasta, SAMPLE_PLASMID_FEATURES).sites).toHaveLength(11);
  });

  it("reports feature parse errors with line numbers", () => {
    const text = [
      "# comment",
      "",
      "good 10 20 +",
      "badline 10",
      "range 0 20",
      "over 1 99999",
      "strand 15 25 x",
      "good 30 40 +",
      "dec 1.5 20",
      "wide 20 15 -1",
    ].join("\n");
    const parsed = parseFeatures(text, 100);
    expect(parsed.features.map((f) => f.name)).toEqual(["good", "wide"]);
    expect(parsed.features[1]).toMatchObject({ name: "wide", start: 20, end: 15, strand: "-", length: 96, wraps: true });
    expect(parsed.errors).toEqual([
      { line: 4, code: "format" },
      { line: 5, code: "range" },
      { line: 6, code: "range" },
      { line: 7, code: "strand" },
      { line: 8, code: "duplicate" },
      { line: 9, code: "range" },
    ]);
    expect(() => parseFeatures("x 1 2", 0)).toThrow("input");
    // 超过 200 条时后续行记 tooMany
    const many = Array.from({ length: 205 }, (_, i) => `f${i} 1 2 +`).join("\n");
    const result = parseFeatures(many, 100);
    expect(result.features).toHaveLength(200);
    expect(result.errors.filter((err) => err.code === "tooMany")).toHaveLength(5);
  });

  it("detects circular overlaps and sequence-level failures", () => {
    const features = parseFeatures("ori 90 20 +\nprom 10 50 +\ngene 15 40 -\nother 60 80 +", 100).features;
    expect(featureOverlaps(features, 100)).toEqual([
      { a: "ori", b: "prom" },
      { a: "ori", b: "gene" },
      { a: "prom", b: "gene" },
    ]);
    const analysis = analyzePlasmid(samplePlasmidSequence(), "A 2300 250 +");
    expect(analysis.features).toHaveLength(1);
    expect(analysis.features[0]).toMatchObject({ length: 351, wraps: true });
    expect(analysis.featureErrors).toEqual([]);
    expect(() => analyzePlasmid("ACGT", "")).toThrow("toolarge");
    expect(() => analyzePlasmid("ACGTNACGTN", "")).toThrow("invalid");
    expect(() => analyzePlasmid("", "")).toThrow("empty");
  });
});

describe("vibration-lab: single-degree-of-freedom forced response", () => {
  const base = { fn: 3, zeta: 0.05, ratio: 1, mass: 10, force: 50 };

  it("computes magnification, phase, transmissibility and amplitudes", () => {
    const atResonance = forcedResponse(base);
    expect(atResonance.magnification).toBeCloseTo(10, 10);
    expect(atResonance.phaseDeg).toBeCloseTo(90, 10);
    expect(atResonance.transmissibility).toBeCloseTo(10.04987562112089, 8);
    expect(atResonance.omegaN).toBeCloseTo(2 * Math.PI * 3, 12);
    expect(atResonance.omega).toBeCloseTo(2 * Math.PI * 3, 12);
    expect(atResonance.staticDeflection).toBeCloseTo(0.01407238661699136, 12);
    expect(atResonance.amplitude).toBeCloseTo(0.14072386616991361, 10);
    expect(atResonance.damping).toBeCloseTo(18.84955592153876, 8);

    const low = forcedResponse({ ...base, ratio: 0.5 });
    expect(low.magnification).toBeCloseTo(1.3303802104754787, 10);
    expect(low.phaseDeg).toBeCloseTo(3.8140748342903543, 8);
    expect(low.transmissibility).toBeCloseTo(1.3320421476762065, 10);
    const high = forcedResponse({ ...base, ratio: 2 });
    expect(high.magnification).toBeCloseTo(0.3325950526188697, 10);
    expect(high.phaseDeg).toBeCloseTo(176.18592516570965, 8);
    // r = 0：静载放大系数为 1、相位 0
    const zero = forcedResponse({ ...base, ratio: 0 });
    expect(zero.magnification).toBe(1);
    expect(zero.phaseDeg).toBe(0);
  });

  it("reports resonant peak, damped frequency and quality factor", () => {
    expect(resonantPeak(0.05)).toEqual({
      ratio: Math.sqrt(1 - 2 * 0.05 * 0.05),
      magnification: 1 / (0.1 * Math.sqrt(1 - 0.0025)),
    });
    expect(resonantPeak(0.1)!.ratio).toBeCloseTo(0.9899494936611666, 12);
    expect(resonantPeak(0.1)!.magnification).toBeCloseTo(5.02518907629606, 10);
    expect(resonantPeak(0.8)).toBeNull();
    expect(resonantPeak(Math.SQRT1_2)).toBeNull();
    expect(() => resonantPeak(0)).toThrow("input");
    expect(() => resonantPeak(2.5)).toThrow("input");

    expect(dampedNaturalFrequency(3, 0.05)).toBeCloseTo(2.9962476533157267, 10);
    expect(dampedNaturalFrequency(3, 1)).toBeNull();
    expect(dampedNaturalFrequency(3, 1.2)).toBeNull();
    expect(() => dampedNaturalFrequency(0, 0.1)).toThrow("input");
    expect(qualityFactor(3, 0.05)).toEqual({ q: 10, bandwidthHz: 0.30000000000000004 });
  });

  it("samples response curves and steady-state time series", () => {
    const sweep = sweepResponse(base.fn, base.zeta, base.mass, base.force, 5, 3);
    expect(sweep).toHaveLength(5);
    expect(sweep[0]).toEqual({ ratio: 0, magnification: 1, phaseDeg: 0, transmissibility: 1 });
    expect(sweep[1]!.ratio).toBe(0.75);
    expect(sweep[1]!.magnification).toBeCloseTo(2.2528508681446096, 10);
    expect(sweep[2]!.magnification).toBeCloseTo(0.7943014707895376, 10);
    expect(sweep[4]!.ratio).toBe(3);
    expect(sweep[4]!.magnification).toBeCloseTo(0.12491220196364759, 10);

    const series = steadyStateSeries(base, 2, 4);
    expect(series.points).toHaveLength(17);
    expect(series.period).toBeCloseTo(1 / 3, 12);
    expect(series.amplitude).toBeCloseTo(0.14072386616991361, 10);
    expect(series.phaseRad).toBeCloseTo(Math.PI / 2, 10);
    expect(series.points[0]).toEqual({ t: 0, x: -series.amplitude });
    // 稳态幅值包络不超过 X
    expect(series.points.every((point) => Math.abs(point.x) <= series.amplitude + 1e-12)).toBe(true);
  });

  it("handles the r = 0 static load case without NaN in the time series", () => {
    const series = steadyStateSeries({ ...base, ratio: 0 }, 2, 4);
    expect(series.omega).toBe(0);
    expect(series.phaseRad).toBe(0);
    expect(series.period).toBeCloseTo(1 / 3, 12);
    expect(series.points).toHaveLength(17);
    expect(series.points.every((p) => Number.isFinite(p.t) && Number.isFinite(p.x))).toBe(true);
    const staticDeflection = base.force / (base.mass * (2 * Math.PI * base.fn) ** 2);
    for (const point of series.points) expect(point.x).toBeCloseTo(staticDeflection, 12);
  });

  it("rejects out-of-range parameters", () => {
    expect(() => forcedResponse({ ...base, fn: 0 })).toThrow("input");
    expect(() => forcedResponse({ ...base, fn: 501 })).toThrow("input");
    expect(() => forcedResponse({ ...base, zeta: 0 })).toThrow("input");
    expect(() => forcedResponse({ ...base, zeta: 2.5 })).toThrow("input");
    expect(() => forcedResponse({ ...base, ratio: 6 })).toThrow("input");
    expect(() => forcedResponse({ ...base, mass: 0 })).toThrow("input");
    expect(() => forcedResponse({ ...base, force: 0 })).toThrow("input");
    expect(() => forcedResponse({ ...base, ratio: Number.NaN })).toThrow("input");
    expect(() => sweepResponse(3, 0.05, 10, 50, 5, 0)).toThrow("input");
    expect(() => forcedResponse({ ...base, ratio: 1, fn: 3, zeta: 0.05, mass: 10, force: 0.001 })).not.toThrow();
  });
});
