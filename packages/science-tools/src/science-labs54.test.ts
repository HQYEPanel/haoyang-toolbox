import { describe, expect, it } from "vitest";
import {
  bishopSafety,
  sectionNM,
  solveBishop,
  solveEccolumn,
  solveKepler,
  solveObserver,
  solvePipeNet,
  solveZoh,
  type BishopInput,
  type EccolumnInput,
  type KeplerInput,
  type ObserverInput,
  type PipeNetInput,
  type ZohInput,
} from "./index";

describe("observer-lab: 状态观测器与极点配置", () => {
  const base: ObserverInput = {
    a11: 0,
    a12: 1,
    a21: -2,
    a22: -3,
    b1: 0,
    b2: 1,
    c1: 1,
    c2: 0,
    pole1: -4,
    pole2: -5,
  };

  it("标准对象（C=[1,0]）：能观性、观测器增益与误差收敛", () => {
    const r = solveObserver(base);
    expect(r.observable).toBe(true);
    expect(r.observabilityDet).toBeCloseTo(1, 9);
    expect(r.observabilityMatrix).toEqual([
      [1, 0],
      [0, 1],
    ]);
    expect(r.openPoles.map((p) => p.re).sort((a, b) => a - b)).toEqual([
      expect.closeTo(-2, 8),
      expect.closeTo(-1, 8),
    ]);
    expect(r.gainL).toEqual([expect.closeTo(6, 8), expect.closeTo(0, 8)]);
    expect(r.observerPoles.map((p) => p.re).sort((a, b) => a - b)).toEqual([
      expect.closeTo(-5, 8),
      expect.closeTo(-4, 8),
    ]);
    expect(r.charPoly).toEqual([
      expect.closeTo(20, 8),
      expect.closeTo(9, 8),
      1,
    ]);
    expect(r.aObs![0]![0]).toBeCloseTo(-6, 8);
    expect(r.aObs![1]![0]).toBeCloseTo(-2, 8);
    expect(r.aObs![1]![1]).toBeCloseTo(-3, 8);
    expect(r.initialErrNorm).toBeCloseTo(Math.sqrt(1.25), 6);
    expect(r.timeEndS).toBeCloseTo(2.5, 6);
    expect(r.series).toHaveLength(201);
    expect(r.finalErrNorm).not.toBeNull();
    expect(r.finalErrNorm!).toBeLessThan(1e-3);
    expect(r.settleTimeS).toBeCloseTo(0.688, 2);
    const last = r.series[r.series.length - 1]!;
    expect(last.y).toBeCloseTo(0.1951, 3);
    expect(Math.abs(last.y - last.yhat)).toBeLessThan(1e-3);
  });

  it("无阻尼振荡对象：重极点配置", () => {
    const r = solveObserver({ ...base, a21: -4, a22: 0, pole1: -3, pole2: -3 });
    expect(r.openPoles[0]!.re).toBeCloseTo(0, 8);
    expect(Math.abs(r.openPoles[0]!.im)).toBeCloseTo(2, 8);
    expect(r.gainL).toEqual([expect.closeTo(6, 8), expect.closeTo(5, 8)]);
    expect(r.observerPoles.every((p) => Math.abs(p.re + 3) < 1e-6)).toBe(true);
    expect(r.charPoly!.slice(0, 2)).toEqual([expect.closeTo(9, 8), expect.closeTo(6, 8)]);
    expect(r.settleTimeS).toBeCloseTo(2.2, 2);
    const last = r.series[r.series.length - 1]!;
    expect(last.y).toBeCloseTo(1.0209, 3);
    expect(r.finalErrNorm!).toBeLessThan(2e-3);
  });

  it("不稳定对象：观测器仍收敛，输出跟踪发散轨迹", () => {
    const r = solveObserver({ ...base, a21: 1, a22: 0.5, pole1: -3, pole2: -4 });
    const reSorted = r.openPoles.map((p) => p.re).sort((a, b) => a - b);
    expect(reSorted[0]!).toBeCloseTo(-0.781, 3);
    expect(reSorted[1]!).toBeCloseTo(1.281, 3);
    expect(r.gainL).toEqual([expect.closeTo(7.5, 8), expect.closeTo(16.75, 8)]);
    expect(r.observerPoles.map((p) => p.re).sort((a, b) => a - b)).toEqual([
      expect.closeTo(-4, 8),
      expect.closeTo(-3, 8),
    ]);
    const last = r.series[r.series.length - 1]!;
    expect(last.y).toBeGreaterThan(40);
    expect(Math.abs(last.y - last.yhat)).toBeLessThan(1e-2);
    expect(r.finalErrNorm!).toBeLessThan(1e-3);
    expect(r.settleTimeS).toBeCloseTo(2.083, 2);
  });

  it("部分状态测量 C=[1,1]：能观且增益正确", () => {
    const r = solveObserver({ ...base, a21: -4, a22: -1, c1: 1, c2: 1, pole1: -4, pole2: -5 });
    expect(r.observable).toBe(true);
    expect(r.observabilityDet).toBeCloseTo(4, 9);
    expect(r.observabilityMatrix).toEqual([
      [1, 1],
      [-4, 0],
    ]);
    expect(r.gainL).toEqual([expect.closeTo(-2, 8), expect.closeTo(10, 8)]);
    expect(r.observerPoles.map((p) => p.re).sort((a, b) => a - b)).toEqual([
      expect.closeTo(-5, 8),
      expect.closeTo(-4, 8),
    ]);
    expect(r.settleTimeS).toBeCloseTo(1.625, 2);
    const last = r.series[r.series.length - 1]!;
    expect(last.y).toBeCloseTo(0.5321, 3);
    expect(last.yhat).toBeCloseTo(last.y, 3);
  });

  it("不可观系统：无观测器增益，误差不收敛", () => {
    const r = solveObserver({ ...base, c1: 1, c2: 1 });
    expect(r.observable).toBe(false);
    expect(r.observabilityDet).toBeCloseTo(0, 9);
    expect(r.gainL).toBeNull();
    expect(r.aObs).toBeNull();
    expect(r.observerPoles).toEqual([]);
    expect(r.charPoly).toBeNull();
    expect(r.finalErrNorm).toBeNull();
    expect(r.settleTimeS).toBeNull();
    const last = r.series[r.series.length - 1]!;
    expect(last.yhat).toBe(0);
    expect(last.errNorm).toBeGreaterThan(0.1);
  });

  it("非法输入抛出异常", () => {
    expect(() => solveObserver({ ...base, c1: 0, c2: 0 })).toThrow();
    expect(() => solveObserver({ ...base, pole1: 1 })).toThrow();
    expect(() => solveObserver({ ...base, pole2: 0 })).toThrow();
    expect(() => solveObserver({ ...base, c2: 25 })).toThrow();
    expect(() => solveObserver({ ...base, a22: -60 })).toThrow();
    expect(() => solveObserver({ ...base, pole1: -80 })).toThrow();
  });
});

describe("zoh-lab: 采样控制与零阶保持离散化", () => {
  const base: ZohInput = { plantGainK: 1, plantA: 1, controllerKp: 2, sampleTimeS: 0.2 };

  it("ZOH 离散矩阵与稳态验证", () => {
    const r = solveZoh(base);
    expect(r.ad[0][0]).toBeCloseTo(1, 9);
    expect(r.ad[0][1]).toBeCloseTo(0.181269, 5);
    expect(r.ad[1][0]).toBe(0);
    expect(r.ad[1][1]).toBeCloseTo(0.818731, 5);
    expect(r.bd[0]).toBeCloseTo(0.01873, 5);
    expect(r.bd[1]).toBeCloseTo(0.181269, 5);
    // 连续闭环 s² + a·s + Kp·K = s² + s + 2
    expect(r.contPoles[0]!.re).toBeCloseTo(-0.5, 8);
    expect(Math.abs(r.contPoles[0]!.im)).toBeCloseTo(1.32288, 4);
    expect(r.contStable).toBe(true);
    expect(r.discStable).toBe(true);
    expect(r.maxPoleMag).toBeCloseTo(0.924, 3);
    expect(r.steadyState).toBe(1);
    expect(r.timeEndS).toBeCloseTo(20, 6);
    expect(r.series).toHaveLength(241);
    const end = r.series[r.series.length - 1]!;
    expect(end.yCont).toBeCloseTo(1, 3);
    expect(end.yDisc).toBeCloseTo(1, 2);
  });

  it("标准采样工况：极点、临界采样周期与连续性能指标", () => {
    const r = solveZoh(base);
    expect(r.discPoles[0]!.re).toBeCloseTo(0.8906, 3);
    expect(Math.abs(r.discPoles[0]!.im)).toBeCloseTo(0.2461, 3);
    expect(r.criticalSampleTimeS).toBeCloseTo(1.2564, 3);
    expect(r.contOvershootPct).toBeCloseTo(30.45, 2);
    expect(r.contSettlingS).toBeCloseTo(7.667, 2);
    // 采样保持输出与连续输出存在阶梯差异
    expect(r.series[40]!.yCont).toBeCloseTo(1.1245, 3);
    expect(r.series[40]!.yDisc).toBeCloseTo(1.1858, 3);
  });

  it("过阻尼对象：无超调、稳定裕度较大", () => {
    const r = solveZoh({ plantGainK: 1, plantA: 4, controllerKp: 2, sampleTimeS: 0.1 });
    expect(r.contPoles.map((p) => p.re).sort((a, b) => a - b)).toEqual([
      expect.closeTo(-3.4142, 4),
      expect.closeTo(-0.5858, 4),
    ]);
    expect(r.contOvershootPct).toBeCloseTo(0, 3);
    expect(r.contSettlingS).toBeCloseTo(6.971, 2);
    expect(r.maxPoleMag).toBeCloseTo(0.941, 3);
    expect(r.criticalSampleTimeS).toBeCloseTo(4.5, 2);
    expect(r.discStable).toBe(true);
    expect(r.timeEndS).toBeCloseTo(17.07, 2);
  });

  it("接近临界的大采样周期：离散闭环稳定但振荡明显", () => {
    const r = solveZoh({ ...base, sampleTimeS: 1.2 });
    expect(r.discStable).toBe(true);
    expect(r.maxPoleMag).toBeCloseTo(0.9879, 4);
    expect(r.criticalSampleTimeS).toBeCloseTo(1.2564, 3);
    expect(r.series[40]!.yDisc).toBeCloseTo(1.9767, 3);
    expect(r.series[120]!.yDisc).toBeCloseTo(0.5514, 3);
    const end = r.series[r.series.length - 1]!;
    expect(Math.abs(end.yDisc - 1)).toBeGreaterThan(0.2);
    // 连续响应与采样周期无关
    expect(end.yCont).toBeCloseTo(1, 3);
  });

  it("采样周期过大：离散闭环失稳", () => {
    const r = solveZoh({ ...base, sampleTimeS: 3 });
    expect(r.contStable).toBe(true);
    expect(r.discStable).toBe(false);
    expect(r.maxPoleMag).toBeCloseTo(2.3458, 3);
    expect(r.discPoles.some((p) => p.re < -2)).toBe(true);
    const end = r.series[r.series.length - 1]!;
    expect(Math.abs(end.yDisc)).toBeGreaterThan(100);
    expect(end.yCont).toBeCloseTo(1, 3);
  });

  it("非法输入抛出异常", () => {
    expect(() => solveZoh({ ...base, plantGainK: 0 })).toThrow();
    expect(() => solveZoh({ ...base, plantA: -1 })).toThrow();
    expect(() => solveZoh({ ...base, controllerKp: 30 })).toThrow();
    expect(() => solveZoh({ ...base, sampleTimeS: 0.0001 })).toThrow();
  });
});

describe("bishop-lab: 边坡稳定 Bishop 条分法", () => {
  const base: BishopInput = {
    heightM: 10,
    slopeRatioM: 1.5,
    gammaKnM3: 18,
    cohesionKpa: 20,
    frictionDeg: 20,
    poreRatio: 0.2,
    centerXM: -3,
    centerYM: 12,
  };

  it("标准均质土坡：圆弧几何、条分与安全系数", () => {
    const r = solveBishop(base);
    expect(r.radiusM).toBeCloseTo(12.369, 2);
    expect(r.leftXM).toBeCloseTo(-15.207, 2);
    expect(r.crestXM).toBe(-15);
    expect(r.sliceCount).toBe(16);
    expect(r.slices).toHaveLength(16);
    expect(r.factorOfSafety).toBeCloseTo(1.5261, 3);
    expect(r.iterations).toBe(5);
    expect(r.converged).toBe(true);
    expect(r.drivingKn).toBeCloseTo(415.19, 1);
    expect(r.resistingKn).toBeCloseTo(633.62, 1);
    expect(r.bottomYM).toBeCloseTo(-0.369, 3);
    const s0 = r.slices[0]!;
    expect(s0.xM).toBeCloseTo(-14.73, 2);
    expect(s0.heightM).toBeCloseTo(1.74, 2);
    expect(s0.weightKn).toBeCloseTo(29.8, 1);
    expect(s0.alphaDeg).toBeCloseTo(71.52, 1);
    const sLast = r.slices[15]!;
    expect(sLast.alphaDeg).toBeCloseTo(-11.78, 1);
    expect(sLast.sinAlpha).toBeCloseTo(-0.2, 2);
    expect(bishopSafety(base)).toBeCloseTo(r.factorOfSafety, 9);
  });

  it("软弱土层与孔压：安全系数小于 1", () => {
    const r = solveBishop({ ...base, gammaKnM3: 17, cohesionKpa: 10, frictionDeg: 15, poreRatio: 0.3 });
    expect(r.factorOfSafety).toBeCloseTo(0.8538, 3);
    expect(r.iterations).toBe(7);
    expect(r.converged).toBe(true);
    expect(r.drivingKn).toBeCloseTo(392.13, 1);
    expect(r.factorOfSafety).toBeLessThan(1);
  });

  it("干燥高坡率土坡：高安全系数且自动跳过无效条带", () => {
    const r = solveBishop({
      heightM: 8,
      slopeRatioM: 2,
      gammaKnM3: 19,
      cohesionKpa: 15,
      frictionDeg: 25,
      poreRatio: 0,
      centerXM: -2,
      centerYM: 10,
    });
    expect(r.radiusM).toBeCloseTo(10.198, 2);
    expect(r.leftXM).toBeCloseTo(-12, 2);
    expect(r.sliceCount).toBe(15);
    expect(r.factorOfSafety).toBeCloseTo(2.6204, 3);
    expect(r.iterations).toBe(6);
    expect(r.drivingKn).toBeCloseTo(136.89, 1);
    expect(r.slices[0]!.index).toBe(2);
  });

  it("深滑弧工况", () => {
    const r = solveBishop({
      heightM: 12,
      slopeRatioM: 1.75,
      gammaKnM3: 18,
      cohesionKpa: 25,
      frictionDeg: 22,
      poreRatio: 0.15,
      centerXM: -4,
      centerYM: 15,
    });
    expect(r.radiusM).toBeCloseTo(15.524, 2);
    expect(r.leftXM).toBeCloseTo(-19.232, 2);
    expect(r.sliceCount).toBe(16);
    expect(r.factorOfSafety).toBeCloseTo(1.9942, 3);
    expect(r.drivingKn).toBeCloseTo(500.24, 1);
  });

  it("非法输入抛出异常", () => {
    expect(() => solveBishop({ ...base, centerYM: 1 })).toThrow();
    expect(() => solveBishop({ ...base, centerXM: 0 })).toThrow();
    expect(() => solveBishop({ ...base, heightM: 1 })).toThrow();
    expect(() => solveBishop({ ...base, cohesionKpa: 200 })).toThrow();
    expect(() => solveBishop({ ...base, poreRatio: 0.9 })).toThrow();
  });
});

describe("pipe-net-lab: 环状管网 Hardy Cross 平差", () => {
  const base: PipeNetInput = { r1: 100, r2: 200, r3: 150, r4: 250, flowM3S: 0.1 };

  it("标准单环：流量分配、水头损失与迭代收敛", () => {
    const r = solvePipeNet(base);
    expect(r.flows[0]).toBeCloseTo(0.05359, 4);
    expect(r.flows[1]).toBeCloseTo(0.05359, 4);
    expect(r.flows[2]).toBeCloseTo(-0.04641, 4);
    expect(r.flows[3]).toBeCloseTo(-0.04641, 4);
    expect(r.absHeadLosses[0]).toBeCloseTo(0.2872, 4);
    expect(r.absHeadLosses[1]).toBeCloseTo(0.5744, 4);
    expect(r.absHeadLosses[2]).toBeCloseTo(0.3231, 4);
    expect(r.absHeadLosses[3]).toBeCloseTo(0.5385, 4);
    expect(r.signedHeadLosses[0]! + r.signedHeadLosses[1]!).toBeCloseTo(0.8616, 4);
    expect(r.signedHeadLosses[2]! + r.signedHeadLosses[3]!).toBeCloseTo(-0.8616, 4);
    expect(r.totalHeadLossM).toBeCloseTo(0.8616, 4);
    expect(r.iterations).toBe(4);
    expect(r.converged).toBe(true);
    expect(r.initialClosure).toBeCloseTo(-0.25, 9);
    expect(Math.abs(r.finalClosure)).toBeLessThan(1e-9);
    expect(r.history).toHaveLength(4);
    expect(r.history[0]!.iter).toBe(1);
    expect(r.history[0]!.delta).toBeCloseTo(0.00357143, 8);
    // 节点连续与环路闭合
    expect(r.flows[0]).toBeCloseTo(r.flows[1]!, 9);
    expect(r.flows[2]).toBeCloseTo(r.flows[3]!, 9);
    expect(r.flows[0]! - r.flows[2]!).toBeCloseTo(0.1, 9);
    expect(r.signedHeadLosses.reduce((s, h) => s + h, 0)).toBeCloseTo(0, 8);
  });

  it("各管对称：初始流量即满足环方程，一次收敛", () => {
    const r = solvePipeNet({ r1: 120, r2: 120, r3: 120, r4: 120, flowM3S: 0.1 });
    expect(r.initialClosure).toBeCloseTo(0, 9);
    expect(r.flows).toEqual([expect.closeTo(0.05, 9), expect.closeTo(0.05, 9), expect.closeTo(-0.05, 9), expect.closeTo(-0.05, 9)]);
    expect(r.iterations).toBe(1);
    expect(r.converged).toBe(true);
    expect(r.totalHeadLossM).toBeCloseTo(0.6, 6);
    expect(r.history).toHaveLength(1);
  });

  it("瓶颈管段：阻力大的管流量减小", () => {
    const r = solvePipeNet({ r1: 50, r2: 800, r3: 150, r4: 150, flowM3S: 0.08 });
    expect(r.flows[0]).toBeCloseTo(0.02981, 4);
    expect(r.flows[2]).toBeCloseTo(-0.05019, 4);
    expect(r.initialClosure).toBeCloseTo(0.88, 6);
    expect(r.iterations).toBe(5);
    expect(r.converged).toBe(true);
    expect(r.totalHeadLossM).toBeCloseTo(0.7556, 3);
  });

  it("小流量工况", () => {
    const r = solvePipeNet({ r1: 200, r2: 100, r3: 300, r4: 250, flowM3S: 0.04 });
    expect(r.flows[0]).toBeCloseTo(0.02301, 4);
    expect(r.flows[2]).toBeCloseTo(-0.01699, 4);
    expect(r.totalHeadLossM).toBeCloseTo(0.1588, 4);
    expect(r.iterations).toBe(4);
    expect(r.initialClosure).toBeCloseTo(-0.1, 9);
    expect(r.converged).toBe(true);
  });

  it("非法输入抛出异常", () => {
    expect(() => solvePipeNet({ ...base, r1: 0.5 })).toThrow();
    expect(() => solvePipeNet({ ...base, r4: 50000 })).toThrow();
    expect(() => solvePipeNet({ ...base, flowM3S: 0 })).toThrow();
    expect(() => solvePipeNet({ ...base, flowM3S: 10 })).toThrow();
    expect(() => solvePipeNet({ ...base, r2: Number.NaN })).toThrow();
  });
});

describe("eccolumn-lab: 钢筋混凝土偏心受压柱 N–M 相关曲线", () => {
  const base: EccolumnInput = {
    widthMm: 300,
    heightMm: 500,
    coverMm: 40,
    steelAreaMm2: 1256,
    concreteFcMpa: 14.3,
    steelFyMpa: 360,
    axialKn: 1200,
    momentKnm: 250,
  };

  it("截面条带法单点计算", () => {
    const pt = sectionNM(300, 500, 40, 1256, 14.3, 360, 250);
    expect(pt.nKn).toBeGreaterThan(0);
    expect(pt.mKnm).toBeGreaterThan(0);
    expect(Number.isFinite(pt.nKn)).toBe(true);
    // 大中和轴时接近纯压
    const full = sectionNM(300, 500, 40, 1256, 14.3, 360, 1500);
    expect(full.nKn).toBeCloseTo(3049.3, 1);
    expect(Math.abs(full.mKnm)).toBeLessThan(1);
  });

  it("标准截面：N–M 曲线特征与设计点验算", () => {
    const r = solveEccolumn(base);
    expect(r.curve).toHaveLength(241);
    expect(r.pureCompressionKn).toBeCloseTo(3049.32, 1);
    expect(r.pureBendingMomentKnm).toBeCloseTo(193.1, 1);
    expect(r.maxMomentKnm).toBeCloseTo(314.1, 1);
    expect(r.maxMomentAxialKn).toBeCloseTo(883.7, 1);
    expect(r.momentCapacityKnm).toBeCloseTo(279.8, 1);
    expect(r.util).toBeCloseTo(0.893, 3);
    expect(r.passes).toBe(true);
    expect(r.outsideCurve).toBe(false);
    expect(r.steelRatioPct).toBeCloseTo(1.675, 3);
    expect(r.nMinKn).toBeCloseTo(-869, 0);
    expect(r.nMaxKn).toBeCloseTo(3049.3, 1);
    const last = r.curve[r.curve.length - 1]!;
    expect(last.nKn).toBeCloseTo(3049.32, 1);
    expect(Math.abs(last.mKnm)).toBeLessThan(1e-6);
  });

  it("小轴力与大轴力工况：抗弯承载力随轴力变化", () => {
    const low = solveEccolumn({ ...base, axialKn: 300, momentKnm: 200 });
    expect(low.momentCapacityKnm).toBeCloseTo(253.7, 1);
    expect(low.util).toBeCloseTo(0.788, 3);
    expect(low.passes).toBe(true);

    const high = solveEccolumn({ ...base, axialKn: 2600, momentKnm: 70 });
    expect(high.momentCapacityKnm).toBeCloseTo(84.5, 1);
    expect(high.util).toBeCloseTo(0.829, 3);
    expect(high.passes).toBe(true);
    expect(high.momentCapacityKnm!).toBeLessThan(low.momentCapacityKnm!);
  });

  it("超限与轴力超出曲线范围", () => {
    const over = solveEccolumn({ ...base, momentKnm: 450 });
    expect(over.momentCapacityKnm).toBeCloseTo(279.8, 1);
    expect(over.util).toBeCloseTo(1.608, 3);
    expect(over.passes).toBe(false);
    expect(over.outsideCurve).toBe(false);

    const huge = solveEccolumn({ ...base, axialKn: 8000, momentKnm: 100 });
    expect(huge.outsideCurve).toBe(true);
    expect(huge.momentCapacityKnm).toBeNull();
    expect(huge.util).toBeNull();
    expect(huge.passes).toBe(false);
  });

  it("非法输入抛出异常", () => {
    expect(() => solveEccolumn({ ...base, coverMm: 250 })).toThrow();
    expect(() => solveEccolumn({ ...base, widthMm: 100 })).toThrow();
    expect(() => solveEccolumn({ ...base, concreteFcMpa: 5 })).toThrow();
    expect(() => solveEccolumn({ ...base, steelFyMpa: 700 })).toThrow();
    expect(() => solveEccolumn({ ...base, momentKnm: 0 })).toThrow();
    expect(() => solveEccolumn({ ...base, axialKn: 40000 })).toThrow();
  });
});

describe("kepler-lab: 霍曼转移轨道", () => {
  const base: KeplerInput = { muKm3S2: 398600, r1Km: 6771, r2Km: 42164 };

  it("地球 LEO 到 GEO 霍曼转移", () => {
    const r = solveKepler(base);
    expect(r.ascending).toBe(true);
    expect(r.circularV1KmS).toBeCloseTo(7.6726, 3);
    expect(r.circularV2KmS).toBeCloseTo(3.0747, 3);
    expect(r.transferV1KmS).toBeCloseTo(10.0721, 3);
    expect(r.transferV2KmS).toBeCloseTo(1.6174, 3);
    expect(r.dv1KmS).toBeCloseTo(2.3995, 3);
    expect(r.dv2KmS).toBeCloseTo(1.4572, 3);
    expect(r.totalDvKmS).toBeCloseTo(3.8567, 3);
    expect(r.aTransferKm).toBeCloseTo(24467.5, 1);
    expect(r.eccentricity).toBeCloseTo(0.7233, 4);
    expect(r.transferTimeS).toBeCloseTo(19044.3, 0);
    expect(r.radiusPeriKm).toBe(6771);
    expect(r.radiusApoKm).toBe(42164);
  });

  it("MEO 与月球轨道转移：速度增量与转移时间", () => {
    const meo = solveKepler({ ...base, r2Km: 26560 });
    expect(meo.totalDvKmS).toBeCloseTo(3.4181, 3);
    expect(meo.eccentricity).toBeCloseTo(0.5937, 4);
    expect(meo.aTransferKm).toBeCloseTo(16665.5, 1);
    expect(meo.transferTimeS).toBeCloseTo(10705.5, 0);

    const moon = solveKepler({ ...base, r2Km: 384400 });
    expect(moon.transferV2KmS).toBeCloseTo(0.1895, 3);
    expect(moon.dv1KmS).toBeCloseTo(3.0838, 3);
    expect(moon.totalDvKmS).toBeCloseTo(3.9126, 3);
    expect(moon.eccentricity).toBeCloseTo(0.9654, 4);
    expect(moon.transferTimeS).toBeCloseTo(430413.8, 0);
  });

  it("火星同步轨道与降轨转移", () => {
    const mars = solveKepler({ muKm3S2: 42828, r1Km: 3596, r2Km: 20430 });
    expect(mars.circularV1KmS).toBeCloseTo(3.4511, 3);
    expect(mars.circularV2KmS).toBeCloseTo(1.4479, 3);
    expect(mars.totalDvKmS).toBeCloseTo(1.7052, 3);
    expect(mars.eccentricity).toBeCloseTo(0.7007, 4);
    expect(mars.transferTimeS).toBeCloseTo(19987.7, 0);

    const down = solveKepler({ muKm3S2: 398600, r1Km: 42164, r2Km: 6771 });
    expect(down.ascending).toBe(false);
    expect(down.transferV1KmS).toBeCloseTo(1.6174, 3);
    expect(down.transferV2KmS).toBeCloseTo(10.0721, 3);
    expect(down.dv1KmS).toBeCloseTo(1.4572, 3);
    expect(down.dv2KmS).toBeCloseTo(2.3995, 3);
    expect(down.totalDvKmS).toBeCloseTo(3.8567, 3);
    expect(down.transferTimeS).toBeCloseTo(19044.3, 0);
  });

  it("非法输入抛出异常", () => {
    expect(() => solveKepler({ ...base, r2Km: 6771 })).toThrow();
    expect(() => solveKepler({ ...base, r1Km: 500 })).toThrow();
    expect(() => solveKepler({ ...base, r2Km: 2e6 })).toThrow();
    expect(() => solveKepler({ ...base, muKm3S2: 100 })).toThrow();
    expect(() => solveKepler({ ...base, muKm3S2: Number.NaN })).toThrow();
  });
});
