import { describe, expect, it } from "vitest";
import {
  SPECTRAL_NSAMPLES,
  SPECTRAL_WINDOW_SPECS,
  SPECTRAL_WINDOWS,
  SPECTRAL_ZEROPADS,
  closedLoopStep,
  cubicRoots,
  expInt1,
  polyRoots,
  solvePumping,
  solveRootLocus,
  solveSpectral,
  solveSteelConn,
  solveThinFilm,
  solveTwoWay,
  theisWellFunction,
  type PumpingInput,
  type RootLocusInput,
  type SpectralInput,
  type SteelConnInput,
  type ThinFilmInput,
  type TwoWayInput,
} from "./index";

describe("rootlocus-lab: 根轨迹与超前/滞后校正", () => {
  const base: RootLocusInput = {
    plantGainK: 2,
    poleA: 1,
    poleB: 4,
    compZero: 1,
    compPole: 10,
    compGainKc: 4,
  };

  it("cubicRoots 与 polyRoots 解析/迭代求解", () => {
    const r1 = cubicRoots(3, 2, 0)
      .map((r) => r.re)
      .sort((a, b) => a - b);
    expect(r1[0]!).toBeCloseTo(-2, 9);
    expect(r1[1]!).toBeCloseTo(-1, 9);
    expect(r1[2]!).toBeCloseTo(0, 9);
    const r2 = cubicRoots(6, 11, 6)
      .map((r) => r.re)
      .sort((a, b) => a - b);
    expect(r2).toEqual([
      expect.closeTo(-3, 8),
      expect.closeTo(-2, 8),
      expect.closeTo(-1, 8),
    ]);
    // 一个实根 + 一对共轭复根：(s+1)(s²+2s+5) = s³+3s²+7s+5
    const r3 = cubicRoots(3, 7, 5);
    const reals = r3.filter((r) => Math.abs(r.im) < 1e-9);
    expect(reals).toHaveLength(1);
    expect(reals[0]!.re).toBeCloseTo(-1, 8);
    const comp = r3.filter((r) => Math.abs(r.im) >= 1e-9);
    expect(comp).toHaveLength(2);
    expect(comp[0]!.re).toBeCloseTo(-1, 7);
    expect(Math.abs(comp[0]!.im)).toBeCloseTo(2, 7);
    // (s−1)(s−2)(s−3)(s−4) = s⁴−10s³+35s²−50s+24
    const r4 = polyRoots([24, -50, 35, -10, 1])
      .map((r) => r.re)
      .sort((a, b) => a - b);
    expect(r4).toEqual([
      expect.closeTo(1, 7),
      expect.closeTo(2, 7),
      expect.closeTo(3, 7),
      expect.closeTo(4, 7),
    ]);
  });

  it("一阶闭环阶跃响应与解析解一致", () => {
    const step = closedLoopStep([1], [1, 1], 4, 41);
    expect(step).toHaveLength(41);
    const at1 = step.find((s) => Math.abs(s.t - 1) < 1e-9);
    expect(at1!.y).toBeCloseTo(1 - Math.exp(-1), 4);
    expect(step[40]!.y).toBeCloseTo(1 - Math.exp(-4), 5);
    // 二阶欠阻尼验证终值趋于 1
    const step2 = closedLoopStep([1], [1, 0.4, 1], 30, 121);
    expect(step2[120]!.y).toBeCloseTo(1, 2);
  });

  it("标准对象：根轨迹特征量、未校正与超前校正裕度", () => {
    const r = solveRootLocus(base);
    expect(r.criticalK).toBeCloseTo(20, 9);
    expect(r.criticalOmega).toBeCloseTo(2, 9);
    expect(r.centroid).toBeCloseTo(-5 / 3, 9);
    expect(r.breakaway.re).toBeCloseTo(-0.464816, 5);
    expect(r.breakaway.k).toBeCloseTo(0.87942, 4);
    expect(r.asymptoteDeg).toEqual([60, 180, -60]);
    expect(r.kMax).toBeCloseTo(80, 9);
    expect(r.locus).toHaveLength(151);
    expect(r.locus[0]!.roots.map((x) => x.re).sort((a, b) => a - b)).toEqual([
      expect.closeTo(-4, 8),
      expect.closeTo(-1, 8),
      expect.closeTo(0, 8),
    ]);
    // 未校正闭环极点
    expect(r.uncompensatedPoles.map((p) => p.re).sort((a, b) => a - b)).toEqual([
      expect.closeTo(-4.15276, 4),
      expect.closeTo(-0.42362, 4),
      expect.closeTo(-0.42362, 4),
    ]);
    expect(r.uncompensated.wc).toBeCloseTo(0.45262, 4);
    expect(r.uncompensated.pmDeg).toBeCloseTo(59.1915, 3);
    expect(r.uncompensated.wg).toBeCloseTo(2, 5);
    expect(r.uncompensated.gmDb).toBeCloseTo(20, 4);
    expect(r.uncompensated.stable).toBe(true);
    // 超前校正后
    expect(r.compensatedPoles.map((p) => p.re).sort((a, b) => a - b)).toEqual([
      expect.closeTo(-10.1289, 4),
      expect.closeTo(-3.655, 3),
      expect.closeTo(-1, 5),
      expect.closeTo(-0.21609, 4),
    ]);
    expect(r.compensated.pmDeg).toBeCloseTo(86, 2);
    expect(r.compensated.pmDeg! > r.uncompensated.pmDeg!).toBe(true);
    expect(r.compensated.gmDb).toBeCloseTo(36.902, 2);
    expect(r.compensated.stable).toBe(true);
    expect(r.compOvershootPct).toBeCloseTo(0, 4);
    expect(r.compSettlingS).toBeCloseTo(18.395, 2);
    expect(r.stepComp[r.stepComp.length - 1]!.y).toBeCloseTo(1, 4);
    expect(Math.max(...r.stepUncomp.map((s) => s.y))).toBeCloseTo(1.08728, 3);
  });

  it("滞后校正预设：稳定但相位裕度降低、超调增大", () => {
    const r = solveRootLocus({
      ...base,
      plantGainK: 2,
      poleA: 0.8,
      poleB: 5,
      compZero: 0.25,
      compPole: 0.05,
      compGainKc: 1.2,
    });
    expect(r.criticalK).toBeCloseTo(23.2, 9);
    expect(r.criticalOmega).toBeCloseTo(2, 9);
    expect(r.breakaway.re).toBeCloseTo(-0.382706, 5);
    expect(r.uncompensated.pmDeg).toBeCloseTo(56.352, 3);
    expect(r.compensated.pmDeg).toBeCloseTo(30.214, 3);
    expect(r.compensated.pmDeg! < r.uncompensated.pmDeg!).toBe(true);
    expect(r.compensated.stable).toBe(true);
    expect(r.compOvershootPct).toBeCloseTo(49.644, 2);
    expect(r.compSettlingS).toBeCloseTo(18.745, 2);
  });

  it("临界增益对象：未校正临界稳定，超前校正后恢复稳定", () => {
    const r = solveRootLocus({
      ...base,
      plantGainK: 20,
      compZero: 1,
      compPole: 12,
      compGainKc: 6,
    });
    expect(r.uncompensated.pmDeg!).toBeLessThan(0.01);
    expect(r.uncompensated.gmDb!).toBeLessThan(0.01);
    expect(r.compensated.stable).toBe(true);
    expect(r.compensated.pmDeg).toBeCloseTo(51.365, 2);
    expect(r.compensatedPoles.every((p) => p.re < 0)).toBe(true);
    expect(r.compOvershootPct).toBeCloseTo(16.533, 2);
    expect(r.compSettlingS).toBeCloseTo(2.7, 2);
  });

  it("reports negative gain margin for an unstable high-gain plant instead of clamping to zero", () => {
    const r = solveRootLocus({ ...base, plantGainK: 100 });
    expect(r.uncompensated.stable).toBe(false);
    expect(r.uncompensated.pmDeg!).toBeLessThan(0);
    expect(r.uncompensated.wg).toBeCloseTo(2, 3);
    // |L(j2)| = 100 / (2·√5·√20) = 5 → GM = −20·lg 5 ≈ −13.98 dB
    expect(r.uncompensated.gmDb!).toBeCloseTo(-20 * Math.log10(5), 2);
  });

  it("非法输入抛出 input", () => {
    expect(() => solveRootLocus({ ...base, poleA: 1, poleB: 1 })).toThrow();
    expect(() => solveRootLocus({ ...base, plantGainK: 0 })).toThrow();
    expect(() => solveRootLocus({ ...base, compZero: 0.01 })).toThrow();
    expect(() => solveRootLocus({ ...base, compGainKc: 100 })).toThrow();
    expect(() => solveRootLocus({ ...base, poleA: Number.NaN })).toThrow();
  });
});

describe("steelconn-lab: 螺栓群与角焊缝连接", () => {
  const base: SteelConnInput = {
    mode: "bolt",
    boltType: "friction",
    rows: 2,
    cols: 2,
    spacingXmm: 80,
    spacingYmm: 80,
    boltDiameterMm: 20,
    holeDiameterMm: 22,
    plateWidthMm: 240,
    plateThicknessMm: 12,
    pretensionKn: 125,
    slipCoeff: 0.4,
    steelFvMpa: 250,
    steelFcMpa: 470,
    steelFMpa: 215,
    shearKn: 170,
    eccentricityMm: 100,
    weldType: "side",
    weldHfMm: 8,
    weldLengthMm: 300,
    weldCount: 2,
    weldStrengthMpa: 160,
    weldForceKn: 320,
  };

  it("摩擦型螺栓群：单栓最大剪力、承载力、净截面", () => {
    const r = solveSteelConn(base);
    expect(r.boltCount).toBe(4);
    expect(r.rMaxMm).toBeCloseTo(56.5685, 4);
    expect(r.maxBoltForceKn).toBeCloseTo(42.5751, 3);
    expect(r.shearCapKn).toBeCloseTo(45, 9);
    expect(r.bearingCapKn).toBeCloseTo(112.8, 9);
    expect(r.boltCapacityKn).toBeCloseTo(45, 9);
    expect(r.boltUtil).toBeCloseTo(0.94611, 4);
    expect(r.netAreaMm2).toBeCloseTo(2352, 9);
    expect(r.netStressMpa).toBeCloseTo(54.2092, 3);
    expect(r.netUtil).toBeCloseTo(0.25214, 4);
    expect(r.governing).toBe("bolt");
    expect(r.passes).toBe(true);
    expect(r.boltLayout).toHaveLength(4);
    expect(r.boltLayout.filter((b) => b.isCritical)).toHaveLength(4);
    for (const b of r.boltLayout) expect(b.forceKn).toBeLessThanOrEqual(r.maxBoltForceKn! + 1e-9);
  });

  it("摩擦型偏心剪力增大时由螺栓承载力控制并超限", () => {
    const r = solveSteelConn({ ...base, shearKn: 200 });
    expect(r.maxBoltForceKn).toBeCloseTo(50.0884, 3);
    expect(r.boltUtil).toBeCloseTo(1.11308, 4);
    expect(r.governing).toBe("bolt");
    expect(r.passes).toBe(false);
  });

  it("承压型螺栓群：抗剪与承压取小值", () => {
    const r = solveSteelConn({
      ...base,
      boltType: "bearing",
      rows: 3,
      cols: 2,
      plateWidthMm: 260,
      plateThicknessMm: 16,
      shearKn: 320,
      eccentricityMm: 120,
    });
    expect(r.boltCount).toBe(6);
    expect(r.rMaxMm).toBeCloseTo(89.4427, 4);
    expect(r.maxBoltForceKn).toBeCloseTo(53.4309, 3);
    expect(r.shearCapKn).toBeCloseTo(78.5398, 4);
    expect(r.bearingCapKn).toBeCloseTo(150.4, 9);
    expect(r.boltCapacityKn).toBeCloseTo(78.5398, 4);
    expect(r.boltUtil).toBeCloseTo(0.6803, 4);
    expect(r.netAreaMm2).toBeCloseTo(3456, 9);
    expect(r.netStressMpa).toBeCloseTo(92.5926, 4);
    expect(r.netUtil).toBeCloseTo(0.43066, 4);
    expect(r.passes).toBe(true);
  });

  it("承压型净截面不折减而摩擦型折减 0.5·n1/n", () => {
    const friction = solveSteelConn(base);
    const bearing = solveSteelConn({ ...base, boltType: "bearing" });
    expect(friction.netStressMpa).toBeCloseTo((170 * 1000 * (1 - 0.5 * 2 / 4)) / 2352, 9);
    expect(bearing.netStressMpa).toBeCloseTo((170 * 1000) / 2352, 9);
    expect(bearing.netStressMpa).toBeGreaterThan(friction.netStressMpa);
  });

  it("单螺栓偏心输入被拒绝而轴心单螺栓可用", () => {
    expect(() => solveSteelConn({ ...base, rows: 1, cols: 1, eccentricityMm: 50 })).toThrow("input");
    const single = solveSteelConn({ ...base, rows: 1, cols: 1, eccentricityMm: 0, shearKn: 30 });
    expect(single.boltCount).toBe(1);
    expect(single.maxBoltForceKn).toBeCloseTo(30, 9);
    expect(Number.isFinite(single.boltUtil)).toBe(true);
    expect(single.boltLayout).toHaveLength(1);
  });

  it("角焊缝侧面/正面受轴心力", () => {
    const side = solveSteelConn({ ...base, mode: "weld", weldType: "side" });
    expect(side.effectiveThicknessMm).toBeCloseTo(5.6, 9);
    expect(side.effectiveLengthMm).toBeCloseTo(284, 9);
    expect(side.weldCapacityKn).toBeCloseTo(508.928, 3);
    expect(side.weldStressMpa).toBeCloseTo(100.6036, 3);
    expect(side.weldUtil).toBeCloseTo(0.62877, 4);
    expect(side.constructOk).toBe(true);
    expect(side.passes).toBe(true);

    const front = solveSteelConn({
      ...base,
      mode: "weld",
      weldType: "front",
      weldLengthMm: 160,
      weldForceKn: 250,
    });
    expect(front.effectiveLengthMm).toBeCloseTo(144, 9);
    expect(front.weldCapacityKn).toBeCloseTo(314.8186, 3);
    expect(front.weldStressMpa).toBeCloseTo(155.0099, 3);
    expect(front.weldUtil).toBeCloseTo(0.79411, 4);
    expect(front.passes).toBe(true);
  });

  it("焊缝构造长度不足与超限判定", () => {
    const r = solveSteelConn({
      ...base,
      mode: "weld",
      weldHfMm: 10,
      weldLengthMm: 70,
      weldCount: 2,
      weldForceKn: 400,
    });
    expect(r.effectiveLengthMm).toBeCloseTo(50, 9);
    expect(r.constructOk).toBe(false);
    expect(r.passes).toBe(false);
  });

  it("非法输入抛出异常", () => {
    expect(() => solveSteelConn({ ...base, rows: 1.5 })).toThrow();
    expect(() => solveSteelConn({ ...base, mode: "glue" as never })).toThrow();
    expect(() => solveSteelConn({ ...base, rows: 6, cols: 7 })).toThrow();
    expect(() => solveSteelConn({ ...base, holeDiameterMm: 18 })).toThrow();
    expect(() => solveSteelConn({ ...base, mode: "weld", weldCount: 0 })).toThrow();
    expect(() => solveSteelConn({ ...base, shearKn: Number.NaN })).toThrow();
  });
});

describe("twoway-lab: 双因素方差分析", () => {
  const interaction: TwoWayInput = {
    alpha: 0.05,
    grid: [
      [
        [10, 11, 9],
        [14, 15, 13],
      ],
      [
        [12, 13, 11],
        [22, 23, 21],
      ],
    ],
  };

  it("显著交互作用数据：主效应与交互作用均显著", () => {
    const r = solveTwoWay(interaction);
    expect(r.a).toBe(2);
    expect(r.b).toBe(2);
    expect(r.r).toBe(3);
    expect(r.hasReplication).toBe(true);
    expect(r.totalN).toBe(12);
    expect(r.grandMean).toBeCloseTo(14.5, 9);
    expect(r.ssA).toBeCloseTo(75, 8);
    expect(r.ssB).toBeCloseTo(147, 8);
    expect(r.ssAB).toBeCloseTo(27, 8);
    expect(r.ssE).toBeCloseTo(8, 8);
    expect(r.ssT).toBeCloseTo(257, 8);
    expect(r.sources.map((s) => s.key)).toEqual(["A", "B", "AB", "error"]);
    expect(r.sources[0]!.df).toBe(1);
    expect(r.sources[2]!.df).toBe(1);
    expect(r.sources[3]!.df).toBe(8);
    expect(r.sources[0]!.f).toBeCloseTo(75, 6);
    expect(r.sources[1]!.f).toBeCloseTo(147, 6);
    expect(r.sources[2]!.f).toBeCloseTo(27, 6);
    expect(r.sources[0]!.p).toBeCloseTo(2.45684e-5, 9);
    expect(r.sources[2]!.p).toBeCloseTo(0.000826275, 8);
    expect(r.sources[2]!.eta2).toBeCloseTo(27 / 35, 6);
    expect(r.rejectA).toBe(true);
    expect(r.rejectB).toBe(true);
    expect(r.rejectAB).toBe(true);
    expect(r.aMeans).toEqual([12, 17]);
    expect(r.bMeans).toEqual([11, 18]);
    expect(r.interaction).toHaveLength(2);
    expect(r.interaction[0]!.values[0]!.mean).toBeCloseTo(10, 9);
    expect(r.interaction[1]!.values[1]!.mean).toBeCloseTo(22, 9);
  });

  it("可加模型：交互作用不显著", () => {
    const r = solveTwoWay({
      alpha: 0.05,
      grid: [
        [
          [10, 11, 9],
          [20, 21, 19],
        ],
        [
          [16, 17, 15],
          [26, 27, 25],
        ],
      ],
    });
    expect(r.grandMean).toBeCloseTo(18, 9);
    expect(r.ssA).toBeCloseTo(108, 8);
    expect(r.ssB).toBeCloseTo(300, 8);
    expect(r.ssAB).toBeCloseTo(0, 8);
    expect(r.ssE).toBeCloseTo(8, 8);
    expect(r.sources[2]!.f).toBeCloseTo(0, 9);
    expect(r.sources[2]!.p).toBeCloseTo(1, 9);
    expect(r.rejectAB).toBe(false);
    expect(r.rejectA).toBe(true);
    expect(r.rejectB).toBe(true);
  });

  it("相似组数据：各效应均不显著", () => {
    const r = solveTwoWay({
      alpha: 0.05,
      grid: [
        [
          [50, 52, 49],
          [51, 50, 53],
        ],
        [
          [52, 50, 51],
          [50, 52, 51],
        ],
      ],
    });
    expect(r.rejectA).toBe(false);
    expect(r.rejectB).toBe(false);
    expect(r.rejectAB).toBe(false);
    expect(r.sources[0]!.f!).toBeLessThan(1);
    expect(r.sources[3]!.ms).toBeCloseTo(1.66667, 4);
  });

  it("单重复（无重复）：无交互项，以交互项作误差", () => {
    const r = solveTwoWay({
      alpha: 0.05,
      grid: [
        [[10], [15], [12]],
        [[18], [21], [25]],
      ],
    });
    expect(r.hasReplication).toBe(false);
    expect(r.a).toBe(2);
    expect(r.b).toBe(3);
    expect(r.r).toBe(1);
    expect(r.sources.map((s) => s.key)).toEqual(["A", "B", "error"]);
    expect(r.sources[2]!.df).toBe(2);
    expect(r.sources[2]!.ms).toBeCloseTo(6.5, 8);
    expect(r.sources[0]!.f).toBeCloseTo(18.6923, 3);
    expect(r.sources[1]!.f).toBeCloseTo(1.8718, 3);
    expect(r.rejectA).toBe(true);
    expect(r.rejectB).toBe(false);
    expect(r.rejectAB).toBeNull();
  });

  it("单重复且完全可加：误差为零，不计算 F", () => {
    const r = solveTwoWay({
      alpha: 0.05,
      grid: [
        [[10], [14]],
        [[16], [20]],
      ],
    });
    expect(r.hasReplication).toBe(false);
    expect(r.sources[2]!.ss).toBeCloseTo(0, 9);
    expect(r.sources[0]!.f).toBeNull();
    expect(r.rejectA).toBe(false);
    expect(r.rejectB).toBe(false);
  });

  it("非法输入抛出异常", () => {
    expect(() => solveTwoWay({ alpha: 0.5, grid: interaction.grid })).toThrow();
    expect(() => solveTwoWay({ alpha: 0.05, grid: [[[1, 2], [3]], [[4, 5], [6, 7]]] })).toThrow();
    expect(() => solveTwoWay({ alpha: 0.05, grid: [[[1]]] })).toThrow();
    expect(() =>
      solveTwoWay({
        alpha: 0.05,
        grid: [
          [
            [1, 2],
            [3, 4],
          ],
          [
            [5, 6],
            [7],
          ],
        ],
      }),
    ).toThrow();
    expect(() =>
      solveTwoWay({
        alpha: 0.05,
        grid: [
          [
            [1, Number.NaN],
            [3, 4],
          ],
          [
            [5, 6],
            [7, 8],
          ],
        ],
      }),
    ).toThrow();
  });
});

describe("thinfilm-lab: 薄膜干涉与增透膜", () => {
  const base: ThinFilmInput = {
    nFilm: 1.38,
    thicknessNm: 100,
    nSubstrate: 1.52,
    wavelengthNm: 550,
    angleDeg: 0,
  };

  it("MgF2 单层增透膜：反射率与曲线极值", () => {
    const r = solveThinFilm(base);
    expect(r.reflectanceS).toBeCloseTo(0.0126018, 7);
    expect(r.reflectanceP).toBeCloseTo(0.0126018, 7);
    expect(r.reflectanceAvg).toBeCloseTo(0.0126018, 7);
    expect(r.reflectanceNormal).toBeCloseTo(0.0126018, 7);
    expect(r.quarterWaveD).toBeCloseTo(99.6377, 3);
    expect(r.quarterWaveR).toBeCloseTo(0.0126008, 6);
    expect(r.idealIndex).toBeCloseTo(1.23288, 5);
    expect(r.phaseDeg).toBeCloseTo(90.3273, 3);
    expect(r.wavelengthCurve).toHaveLength(41);
    expect(r.thicknessCurve).toHaveLength(61);
    expect(r.lambdaMinNm).toBe(550);
    expect(r.rMin).toBeCloseTo(0.0126018, 7);
    expect(r.lambdaMaxNm).toBe(400);
    expect(r.rMax).toBeCloseTo(0.0222732, 6);
    // 曲线极值与当前点一致
    const at550 = r.wavelengthCurve.find((p) => p.x === 550)!;
    expect(at550.r).toBeCloseTo(r.reflectanceAvg, 9);
  });

  it("理想增透膜 n1 = √n2 时零反射", () => {
    const r = solveThinFilm({ ...base, nFilm: 1.233, thicknessNm: 111.5 });
    expect(r.reflectanceAvg).toBeLessThan(1e-7);
    expect(r.quarterWaveR).toBeLessThan(1e-7);
    expect(r.rMin).toBeLessThan(1e-7);
    expect(r.rMin).toBeLessThan(r.wavelengthCurve[0]!.r);
  });

  it("高折射率膜层与倾斜入射", () => {
    const tio2 = solveThinFilm({ ...base, nFilm: 2.3, thicknessNm: 60 });
    expect(tio2.reflectanceAvg).toBeCloseTo(0.306464, 5);
    expect(tio2.quarterWaveD).toBeCloseTo(59.7826, 3);
    expect(tio2.rMax).toBeCloseTo(0.306464, 5);
    expect(tio2.lambdaMaxNm).toBe(550);

    const ob = solveThinFilm({ ...base, thicknessNm: 120, angleDeg: 45 });
    expect(ob.angleFilmDeg).toBeCloseTo(30.8236, 3);
    expect(ob.reflectanceS).toBeCloseTo(0.0371562, 5);
    expect(ob.reflectanceP).toBeCloseTo(0.0009696, 6);
    expect(ob.reflectanceAvg).toBeCloseTo(0.0190629, 5);
    expect(ob.reflectanceAvg).toBeLessThan(ob.reflectanceS);
    expect(ob.reflectanceNormal).toBeCloseTo(0.0156694, 5);
    expect(ob.lambdaMinNm).toBe(570);
  });

  it("非法输入抛出异常", () => {
    expect(() => solveThinFilm({ ...base, nFilm: 0.9 })).toThrow();
    expect(() => solveThinFilm({ ...base, wavelengthNm: 200 })).toThrow();
    expect(() => solveThinFilm({ ...base, angleDeg: 90 })).toThrow();
    expect(() => solveThinFilm({ ...base, thicknessNm: -5 })).toThrow();
    expect(() => solveThinFilm({ ...base, nSubstrate: 5 })).toThrow();
  });
});

describe("pumping-lab: 抽水试验与 Theis 井流", () => {
  const base: PumpingInput = {
    transmissivityM2d: 100,
    storativity: 1e-4,
    pumpingRateM3d: 500,
    distanceM: 50,
    timeD: 1,
  };

  it("指数积分 E1 与已知值一致", () => {
    expect(expInt1(1)).toBeCloseTo(0.2193839344, 9);
    expect(expInt1(0.5)).toBeCloseTo(0.5597735948, 9);
    expect(expInt1(5)).toBeCloseTo(0.0011482956, 10);
    expect(expInt1(2)).toBeCloseTo(0.0489005107, 9);
    // 大自变量不溢出、为正且单调递减
    const big = expInt1(30);
    expect(Number.isFinite(big)).toBe(true);
    expect(big).toBeGreaterThan(0);
    expect(big).toBeLessThan(expInt1(20));
    expect(expInt1(0.1)).toBeGreaterThan(expInt1(1));
    expect(theisWellFunction(1)).toBeCloseTo(expInt1(1), 12);
    expect(() => expInt1(0)).toThrow();
    expect(() => expInt1(-1)).toThrow();
  });

  it("标准抽水工况：降深、Jacob 近似与观测拟合反演", () => {
    const r = solvePumping(base);
    expect(r.u).toBeCloseTo(0.000625, 9);
    expect(r.wellFunction).toBeCloseTo(6.80117, 4);
    expect(r.drawdownM).toBeCloseTo(2.7061, 4);
    expect(r.jacobDrawdownM).toBeCloseTo(2.70659, 4);
    expect(r.jacobErrPct).toBeCloseTo(0.018035, 4);
    expect(r.jacobSlope).toBeCloseTo(0.91617, 4);
    expect(r.jacobT0D).toBeCloseTo(0.00111111, 7);
    expect(r.curve).toHaveLength(91);
    expect(r.curve[0]!.tD).toBeLessThan(r.curve[1]!.tD);
    expect(r.curve[90]!.sM).toBeGreaterThan(r.curve[50]!.sM);
    // Jacob 直线拟合
    const f = r.fit;
    expect(f.points).toHaveLength(14);
    expect(f.tFit).toBeCloseTo(100.0314, 1);
    expect(f.sFit).toBeCloseTo(9.96345e-5, 7);
    expect(f.r2).toBeCloseTo(0.999267, 5);
    expect(Math.abs(f.tErrPct)).toBeLessThan(0.1);
    expect(Math.abs(f.sErrPct)).toBeLessThan(0.5);
    expect(f.tFit / r.fit.t0D).toBeGreaterThan(0);
  });

  it("低渗透含水层与早期数据：拟合精度一致且 Jacob 误差符号变化", () => {
    const r = solvePumping({
      ...base,
      transmissivityM2d: 20,
      storativity: 5e-4,
      pumpingRateM3d: 300,
      distanceM: 30,
      timeD: 2,
    });
    expect(r.u).toBeCloseTo(0.0028125, 9);
    expect(r.drawdownM).toBeCloseTo(6.32555, 4);
    expect(r.jacobErrPct).toBeCloseTo(-0.018097, 4);
    expect(r.fit.tFit).toBeCloseTo(20.0063, 1);
    expect(r.fit.sFit).toBeCloseTo(4.98173e-4, 7);
    expect(Math.abs(r.fit.tErrPct)).toBeLessThan(0.1);
  });

  it("大 u 早期数据：Jacob 近似明显偏小，但直线段拟合仍可反演参数", () => {
    const r = solvePumping({
      ...base,
      transmissivityM2d: 50,
      storativity: 0.01,
      pumpingRateM3d: 400,
      distanceM: 20,
      timeD: 0.05,
    });
    expect(r.u).toBeCloseTo(0.4, 9);
    expect(r.wellFunction).toBeCloseTo(0.70238, 4);
    expect(r.drawdownM).toBeCloseTo(0.447149, 5);
    expect(r.jacobDrawdownM).toBeCloseTo(0.217041, 4);
    expect(r.jacobErrPct).toBeCloseTo(-51.461, 2);
    expect(r.fit.tFit).toBeCloseTo(50.0157, 1);
    expect(r.fit.sFit).toBeCloseTo(9.96345e-3, 6);
  });

  it("非法输入抛出异常", () => {
    expect(() => solvePumping({ ...base, transmissivityM2d: 0 })).toThrow();
    expect(() => solvePumping({ ...base, storativity: 2 })).toThrow();
    expect(() => solvePumping({ ...base, distanceM: 0 })).toThrow();
    expect(() => solvePumping({ ...base, timeD: 1000 })).toThrow();
    expect(() => solvePumping({ ...base, pumpingRateM3d: Number.NaN })).toThrow();
  });
});

describe("spectral-lab: 频谱分析与窗函数", () => {
  const base: SpectralInput = {
    amplitude: 1,
    freqHz: 125,
    sampleRateHz: 1000,
    nSamples: 256,
    window: "rect",
    zeroPad: 1,
  };

  it("整周期采样 + 矩形窗：无泄漏，峰值精确", () => {
    const r = solveSpectral(base);
    expect(r.dfHz).toBeCloseTo(3.90625, 9);
    expect(r.nfft).toBe(256);
    expect(r.binWidthHz).toBeCloseTo(3.90625, 9);
    expect(r.coherentGain).toBe(1);
    expect(r.peakBin).toBe(32);
    expect(r.peakFreqHz).toBe(125);
    expect(r.peakMag).toBeCloseTo(1, 9);
    expect(Math.abs(r.ampErrPct)).toBeLessThan(1e-9);
    expect(r.freqErrHz).toBeCloseTo(0, 9);
    expect(r.mainlobeMeasuredHz).toBeCloseTo(3.90625, 9);
    expect(r.mainlobeTheoryHz).toBeCloseTo(7.8125, 9);
    expect(r.sidelobeTheoryDb).toBeCloseTo(-13.3, 9);
    expect(r.sidelobeMeasuredDb).toBeNull();
    expect(r.bins).toHaveLength(129);
    expect(r.bins[32]!.mag).toBeCloseTo(1, 8);
    expect(r.bins[31]!.mag).toBeLessThan(1e-9);
  });

  it("非整周期 + Hann 窗 + 补零：峰值偏移缩小、旁瓣约 −31.6 dB", () => {
    const r = solveSpectral({ ...base, freqHz: 130, window: "hann", zeroPad: 2 });
    expect(r.nfft).toBe(512);
    expect(r.binWidthHz).toBeCloseTo(1.953125, 9);
    expect(r.coherentGain).toBeCloseTo(0.5, 9);
    expect(r.peakBin).toBe(67);
    expect(r.peakFreqHz).toBeCloseTo(130.8594, 3);
    expect(r.peakMag).toBeCloseTo(0.96562, 4);
    expect(r.ampErrPct).toBeCloseTo(-3.4377, 2);
    expect(r.freqErrHz).toBeCloseTo(0.85938, 3);
    expect(r.freqErrBins).toBeCloseTo(0.22, 3);
    expect(r.mainlobeTheoryHz).toBeCloseTo(15.625, 9);
    expect(r.sidelobeTheoryDb).toBeCloseTo(-31.5, 9);
    expect(r.sidelobeMeasuredDb).not.toBeNull();
    expect(r.sidelobeMeasuredDb!).toBeCloseTo(-31.6465, 2);
    expect(r.sidelobeMeasuredDb!).toBeLessThan(-25);
  });

  it("非整周期 + 矩形窗：明显泄漏、幅度低估与栅栏偏移", () => {
    const r = solveSpectral({ ...base, freqHz: 130 });
    expect(r.nfft).toBe(256);
    expect(r.peakBin).toBe(33);
    expect(r.peakFreqHz).toBeCloseTo(128.90625, 6);
    expect(r.peakMag).toBeCloseTo(0.87838, 4);
    expect(r.ampErrPct).toBeCloseTo(-12.162, 2);
    expect(r.freqErrHz).toBeCloseTo(-1.09375, 6);
    expect(r.sidelobeMeasuredDb!).toBeLessThan(-10);
    expect(r.sidelobeMeasuredDb!).toBeGreaterThan(-20);
    // 与 Hann 窗相比旁瓣更高
    const hann = solveSpectral({ ...base, freqHz: 130, window: "hann", zeroPad: 2 });
    expect(r.sidelobeMeasuredDb!).toBeGreaterThan(hann.sidelobeMeasuredDb!);
  });

  it("补零 8 倍 + Blackman 窗：高分辨率估计与低旁瓣", () => {
    const r = solveSpectral({
      amplitude: 2,
      freqHz: 437,
      sampleRateHz: 2000,
      nSamples: 1024,
      window: "blackman",
      zeroPad: 8,
    });
    expect(r.nfft).toBe(8192);
    expect(r.dfHz).toBeCloseTo(1.953125, 9);
    expect(r.binWidthHz).toBeCloseTo(0.244141, 5);
    expect(r.peakBin).toBe(1790);
    expect(r.peakFreqHz).toBeCloseTo(437.0117, 3);
    expect(r.peakMag).toBeCloseTo(1.99801, 4);
    expect(Math.abs(r.ampErrPct)).toBeLessThan(0.2);
    expect(Math.abs(r.freqErrHz)).toBeLessThan(0.05);
    expect(r.mainlobeTheoryHz).toBeCloseTo(11.71875, 6);
    expect(r.sidelobeTheoryDb).toBeCloseTo(-58.1, 9);
    expect(r.sidelobeMeasuredDb!).toBeCloseTo(-58.22, 1);
    expect(r.bins).toHaveLength(4097);
  });

  it("窗函数参数表与常量集合", () => {
    expect(SPECTRAL_WINDOWS).toEqual(["rect", "hann", "hamming", "blackman"]);
    expect(SPECTRAL_NSAMPLES).toEqual([64, 128, 256, 512, 1024]);
    expect(SPECTRAL_ZEROPADS).toEqual([1, 2, 4, 8]);
    expect(SPECTRAL_WINDOW_SPECS.hamming.coherentGain).toBeCloseTo(0.54, 9);
    expect(SPECTRAL_WINDOW_SPECS.rect.mainlobeBins).toBe(2);
    expect(SPECTRAL_WINDOW_SPECS.blackman.mainlobeBins).toBe(6);
    const r = solveSpectral({ ...base, window: "hamming" });
    expect(r.coherentGain).toBeCloseTo(0.54, 9);
    expect(r.peakFreqHz).toBeCloseTo(125, 9);
    expect(r.peakMag).toBeCloseTo(1, 2);
  });

  it("非法输入抛出异常", () => {
    expect(() => solveSpectral({ ...base, nSamples: 100 })).toThrow();
    expect(() => solveSpectral({ ...base, zeroPad: 3 })).toThrow();
    expect(() => solveSpectral({ ...base, freqHz: 500 })).toThrow();
    expect(() => solveSpectral({ ...base, freqHz: 0 })).toThrow();
    expect(() => solveSpectral({ ...base, window: "kaiser" as never })).toThrow();
    expect(() => solveSpectral({ ...base, amplitude: 0 })).toThrow();
  });
});
