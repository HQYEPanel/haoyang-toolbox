import { describe, expect, it } from "vitest";
import {
  areaRatioFromMach,
  bearingFactors,
  machFromAreaRatio,
  pressureRatioFromMach,
  solveBearing,
  solveGaussian,
  solveNozzle,
  solvePile,
  solveStateSpace,
  solveSymComp,
  type BearingInput,
  type GaussianInput,
  type NozzleInput,
  type PileInput,
  type StateSpaceInput,
  type SymCompInput,
} from "./index";

describe("statespace-lab: 状态空间极点配置与能控能观", () => {
  const base: StateSpaceInput = {
    a11: 0,
    a12: 1,
    a21: -2,
    a22: -3,
    b1: 0,
    b2: 1,
    pole1: -3,
    pole2: -4,
  };

  it("标准二阶系统：能控能观判定与 Ackermann 极点配置", () => {
    const r = solveStateSpace(base);
    expect(r.controllable).toBe(true);
    expect(r.controllabilityDet).toBeCloseTo(-1, 9);
    expect(r.controllabilityMatrix).toEqual([
      [0, 1],
      [1, -3],
    ]);
    expect(r.observable).toBe(true);
    expect(r.observabilityDet).toBeCloseTo(1, 9);
    expect(r.openPoles.map((p) => p.re).sort((a, b) => a - b)).toEqual([
      expect.closeTo(-2, 8),
      expect.closeTo(-1, 8),
    ]);
    expect(r.gainK).toEqual([expect.closeTo(10, 8), expect.closeTo(4, 8)]);
    expect(r.closedPoles.map((p) => p.re).sort((a, b) => a - b)).toEqual([
      expect.closeTo(-4, 8),
      expect.closeTo(-3, 8),
    ]);
    expect(r.closedCharPoly).toEqual([
      expect.closeTo(12, 8),
      expect.closeTo(7, 8),
      1,
    ]);
    expect(r.closedA![0]![0]).toBeCloseTo(0, 9);
    expect(r.closedA![0]![1]).toBeCloseTo(1, 9);
    expect(r.closedA![1]![0]).toBeCloseTo(-12, 8);
    expect(r.closedA![1]![1]).toBeCloseTo(-7, 8);
    expect(r.stableClosed).toBe(true);
    expect(r.steadyStateClosed).toBeCloseTo(1 / 12, 7);
    expect(r.timeEndS).toBeCloseTo(10 / 3, 6);
    expect(r.stepClosed![r.stepClosed!.length - 1]!.y).toBeCloseTo(1 / 12, 3);
    expect(r.stepOpen[r.stepOpen.length - 1]!.y).toBeCloseTo(0.465, 2);
    expect(r.peakClosed!).toBeLessThanOrEqual(1 / 12 + 1e-6);
  });

  it("振荡对象：极点由虚轴移到负实轴", () => {
    const r = solveStateSpace({ ...base, a21: -4, a22: 0, pole1: -2, pole2: -4 });
    expect(r.openPoles[0]!.re).toBeCloseTo(0, 8);
    expect(Math.abs(r.openPoles[0]!.im)).toBeCloseTo(2, 8);
    expect(r.gainK).toEqual([expect.closeTo(4, 8), expect.closeTo(6, 8)]);
    expect(r.closedPoles.map((p) => p.re).sort((a, b) => a - b)).toEqual([
      expect.closeTo(-4, 8),
      expect.closeTo(-2, 8),
    ]);
    expect(r.closedCharPoly!.slice(0, 2)).toEqual([expect.closeTo(8, 8), expect.closeTo(6, 8)]);
    expect(r.steadyStateClosed).toBeCloseTo(0.125, 7);
    expect(r.timeEndS).toBeCloseTo(5, 6);
  });

  it("不稳定对象：开环发散，闭环镇定", () => {
    const r = solveStateSpace({ ...base, a21: 1, a22: 0.5, pole1: -2, pole2: -3 });
    const reSorted = r.openPoles.map((p) => p.re).sort((a, b) => a - b);
    expect(reSorted[0]!).toBeCloseTo(-0.781, 3);
    expect(reSorted[1]!).toBeCloseTo(1.281, 3);
    expect(r.gainK).toEqual([expect.closeTo(7, 8), expect.closeTo(5.5, 8)]);
    expect(r.closedPoles.map((p) => p.re).sort((a, b) => a - b)).toEqual([
      expect.closeTo(-3, 8),
      expect.closeTo(-2, 8),
    ]);
    expect(r.stableClosed).toBe(true);
    expect(r.stepOpen[r.stepOpen.length - 1]!.y).toBeGreaterThan(100);
    expect(r.stepClosed![r.stepClosed!.length - 1]!.y).toBeCloseTo(1 / 6, 3);
    expect(r.steadyStateClosed).toBeCloseTo(1 / 6, 7);
  });

  it("伺服对象与不可观但能控的对象", () => {
    const servo = solveStateSpace({ ...base, a21: 0, a22: -2, b1: 0, b2: 2, pole1: -4, pole2: -5 });
    expect(servo.controllabilityDet).toBeCloseTo(-4, 9);
    expect(servo.gainK).toEqual([expect.closeTo(10, 8), expect.closeTo(3.5, 8)]);
    expect(servo.closedCharPoly!.slice(0, 2)).toEqual([expect.closeTo(20, 8), expect.closeTo(9, 8)]);
    expect(servo.steadyStateClosed).toBeCloseTo(0.1, 7);
    expect(servo.timeEndS).toBeCloseTo(2.5, 6);

    const unobs = solveStateSpace({
      a11: -1,
      a12: 0,
      a21: 0,
      a22: -2,
      b1: 1,
      b2: 1,
      pole1: -3,
      pole2: -4,
    });
    expect(unobs.controllable).toBe(true);
    expect(unobs.observable).toBe(false);
    expect(unobs.observabilityDet).toBe(0);
    expect(unobs.gainK).toEqual([expect.closeTo(6, 8), expect.closeTo(-2, 8)]);
    expect(unobs.closedPoles.map((p) => p.re).sort((a, b) => a - b)).toEqual([
      expect.closeTo(-4, 8),
      expect.closeTo(-3, 8),
    ]);
  });

  it("不可控系统：不能任意配置极点", () => {
    const r = solveStateSpace({
      a11: -1,
      a12: 0,
      a21: 0,
      a22: -2,
      b1: 1,
      b2: 0,
      pole1: -3,
      pole2: -4,
    });
    expect(r.controllable).toBe(false);
    expect(r.controllabilityDet).toBeCloseTo(0, 9);
    expect(r.gainK).toBeNull();
    expect(r.closedPoles).toEqual([]);
    expect(r.stepClosed).toBeNull();
    expect(r.closedCharPoly).toBeNull();
    expect(r.stableClosed).toBe(false);
  });

  it("非法输入抛出异常", () => {
    expect(() => solveStateSpace({ ...base, b1: 0, b2: 0 })).toThrow();
    expect(() => solveStateSpace({ ...base, pole1: 1 })).toThrow();
    expect(() => solveStateSpace({ ...base, pole2: 0 })).toThrow();
    expect(() => solveStateSpace({ ...base, a11: 200 })).toThrow();
    expect(() => solveStateSpace({ ...base, pole1: -80 })).toThrow();
    expect(() => solveStateSpace({ ...base, a21: Number.NaN })).toThrow();
  });
});

describe("symcomp-lab: 对称分量与短路电流", () => {
  const base: SymCompInput = {
    faultType: "single",
    prefaultVoltageKv: 5.8,
    r1Ohm: 0.08,
    x1Ohm: 0.4,
    r2Ohm: 0.08,
    x2Ohm: 0.4,
    r0Ohm: 0.12,
    x0Ohm: 1.2,
  };

  it("单相接地：三序电流相等，故障相电流为三倍", () => {
    const r = solveSymComp(base);
    expect(r.i1.mag).toBeCloseTo(2.872, 3);
    expect(r.i1.angDeg).toBeCloseTo(-82.03, 1);
    expect(r.i2.mag).toBeCloseTo(r.i1.mag, 9);
    expect(r.i0.mag).toBeCloseTo(r.i1.mag, 9);
    expect(r.i0.angDeg).toBeCloseTo(r.i1.angDeg, 6);
    expect(r.ia.mag).toBeCloseTo(8.616, 3);
    expect(r.ia.angDeg).toBeCloseTo(-82.03, 1);
    expect(r.ib.mag).toBe(0);
    expect(r.ic.mag).toBe(0);
    expect(r.va.mag).toBeCloseTo(0, 9);
    expect(r.vb.mag).toBeCloseTo(7.3674, 3);
    expect(r.vb.angDeg).toBeCloseTo(-134.8, 1);
    expect(r.vc.mag).toBeCloseTo(7.0827, 3);
    expect(r.vc.angDeg).toBeCloseTo(137.14, 1);
    expect(r.maxCurrentKa).toBeCloseTo(8.616, 3);
    expect(r.phaseLabel).toBe("single");
  });

  it("两相短路：一相电流为零，两故障相电流相等反向", () => {
    const r = solveSymComp({ ...base, faultType: "lineLine" });
    expect(r.i0.mag).toBe(0);
    expect(r.i1.mag).toBeCloseTo(7.1092, 3);
    expect(r.i1.angDeg).toBeCloseTo(-78.69, 1);
    expect(r.i2.mag).toBeCloseTo(7.1092, 3);
    expect(r.i2.angDeg).toBeCloseTo(101.31, 1);
    expect(r.ia.mag).toBe(0);
    expect(r.ib.mag).toBeCloseTo(12.3135, 3);
    expect(r.ib.angDeg).toBeCloseTo(-168.69, 1);
    expect(r.ic.mag).toBeCloseTo(12.3135, 3);
    expect(r.ic.angDeg).toBeCloseTo(11.31, 1);
    expect(r.va.mag).toBeCloseTo(5.8, 9);
    expect(r.vb.mag).toBeCloseTo(2.9, 9);
    expect(r.vb.angDeg).toBeCloseTo(180, 3);
    expect(r.vc.mag).toBeCloseTo(2.9, 9);
    expect(r.maxCurrentKa).toBeCloseTo(12.3135, 3);
  });

  it("两相接地：B、C 相电压为零，零序电流反向分布", () => {
    const r = solveSymComp({ ...base, faultType: "doubleLineGround" });
    expect(r.i1.mag).toBeCloseTo(8.1351, 3);
    expect(r.i1.angDeg).toBeCloseTo(-79.3, 1);
    expect(r.i2.mag).toBeCloseTo(6.0844, 3);
    expect(r.i2.angDeg).toBeCloseTo(102.12, 1);
    expect(r.i0.mag).toBeCloseTo(2.058, 3);
    expect(r.i0.angDeg).toBeCloseTo(96.52, 1);
    expect(r.ia.mag).toBeCloseTo(0, 6);
    expect(r.ib.mag).toBeCloseTo(12.442, 3);
    expect(r.ic.mag).toBeCloseTo(12.9422, 3);
    expect(r.vb.mag).toBeCloseTo(0, 8);
    expect(r.vc.mag).toBeCloseTo(0, 8);
    expect(r.va.mag).toBeCloseTo(7.4459, 3);
    expect(r.maxCurrentKa).toBeCloseTo(12.9422, 3);
  });

  it("三相短路：仅正序电流，三相电流对称", () => {
    const r = solveSymComp({
      ...base,
      faultType: "threePhase",
      r1Ohm: 0.1,
      x1Ohm: 0.6,
      r2Ohm: 0.1,
      x2Ohm: 0.6,
      r0Ohm: 0.15,
      x0Ohm: 1.8,
    });
    expect(r.i0.mag).toBe(0);
    expect(r.i2.mag).toBe(0);
    expect(r.i1.mag).toBeCloseTo(9.5351, 3);
    expect(r.i1.angDeg).toBeCloseTo(-80.54, 1);
    expect(r.ia.mag).toBeCloseTo(9.5351, 3);
    expect(r.ib.mag).toBeCloseTo(9.5351, 3);
    expect(r.ic.mag).toBeCloseTo(9.5351, 3);
    expect(r.ib.angDeg).toBeCloseTo(159.46, 1);
    expect(r.ic.angDeg).toBeCloseTo(39.46, 1);
    expect(r.va.mag).toBeCloseTo(0, 8);
    expect(r.vb.mag).toBeCloseTo(0, 8);
    expect(r.vc.mag).toBeCloseTo(0, 8);
    expect(r.maxCurrentKa).toBeCloseTo(9.5351, 3);
  });

  it("高零序阻抗系统中单相接地电流显著受限", () => {
    const baseR = solveSymComp(base);
    const highZ0 = solveSymComp({ ...base, r0Ohm: 0.15, x0Ohm: 12 });
    expect(highZ0.ia.mag).toBeLessThan(baseR.ia.mag);
    expect(highZ0.i0.mag).toBeCloseTo(highZ0.i1.mag, 9);
    // 三相短路电流与零序无关
    const threeA = solveSymComp({ ...base, faultType: "threePhase" });
    const threeB = solveSymComp({ ...base, faultType: "threePhase", r0Ohm: 50, x0Ohm: 100 });
    expect(threeA.ia.mag).toBeCloseTo(threeB.ia.mag, 9);
  });

  it("非法输入抛出异常", () => {
    expect(() => solveSymComp({ ...base, prefaultVoltageKv: 0 })).toThrow();
    expect(() => solveSymComp({ ...base, x1Ohm: 0 })).toThrow();
    expect(() => solveSymComp({ ...base, x0Ohm: -1 })).toThrow();
    expect(() => solveSymComp({ ...base, r0Ohm: 500 })).toThrow();
    expect(() => solveSymComp({ ...base, faultType: "fourPhase" as never })).toThrow();
  });
});

describe("gaussian-lab: 高斯光束与薄透镜变换", () => {
  const base: GaussianInput = { waistUm: 200, wavelengthNm: 632.8, focalMm: 200, lensDistanceMm: 100 };

  it("标准 He-Ne 光束经透镜变换", () => {
    const r = solveGaussian(base);
    expect(r.waist0Mm).toBeCloseTo(0.2, 9);
    expect(r.rayleigh0Mm).toBeCloseTo(198.584, 2);
    expect(r.wAtLensMm).toBeCloseTo(0.22393, 4);
    expect(r.waistAfterMm).toBeCloseTo(0.1799, 4);
    expect(r.rayleighAfterMm).toBeCloseTo(160.681, 1);
    expect(r.waistAfterFromLensMm).toBeCloseTo(119.086, 1);
    expect(r.waistAfterPosMm).toBeCloseTo(219.086, 1);
    expect(r.magnification).toBeCloseTo(0.8995, 3);
    expect(r.divergence0Mrad).toBeCloseTo(1.0071, 3);
    expect(r.divergenceAfterMrad).toBeCloseTo(1.1195, 2);
    expect(r.collimated).toBe(false);
    expect(r.curveBefore).toHaveLength(33);
    expect(r.curveAfter).toHaveLength(65);
    expect(r.curveBefore[0]!.wMm).toBeCloseTo(0.2, 9);
    expect(r.curveBefore[r.curveBefore.length - 1]!.wMm).toBeCloseTo(0.22393, 4);
    expect(r.curveAfter[0]!.zMm).toBeCloseTo(100, 9);
    expect(r.curveAfter[0]!.wMm).toBeCloseTo(0.22393, 4);
    expect(r.curveAfter[r.curveAfter.length - 1]!.wMm).toBeGreaterThan(0.5);
  });

  it("束腰成像在透镜面：d1 满足波前曲率等于焦距", () => {
    const r = solveGaussian({ ...base, focalMm: 500, lensDistanceMm: 98.15 });
    expect(Math.abs(r.waistAfterFromLensMm)).toBeLessThan(0.05);
    expect(r.waistAfterPosMm).toBeCloseTo(98.15, 1);
    expect(r.waistAfterMm).toBeCloseTo(r.wAtLensMm, 4);
    expect(r.waistAfterMm).toBeCloseTo(0.2231, 3);
    expect(r.rayleighAfterMm).toBeCloseTo(247.09, 1);
  });

  it("短焦透镜压缩束腰与增大发散角", () => {
    const r = solveGaussian({ waistUm: 100, wavelengthNm: 632.8, focalMm: 100, lensDistanceMm: 200 });
    expect(r.rayleigh0Mm).toBeCloseTo(49.646, 2);
    expect(r.wAtLensMm).toBeCloseTo(0.4151, 3);
    expect(r.waistAfterMm).toBeCloseTo(0.08957, 4);
    expect(r.waistAfterFromLensMm).toBeCloseTo(180.23, 1);
    expect(r.waistAfterPosMm).toBeCloseTo(380.23, 1);
    expect(r.magnification).toBeLessThan(1);
    expect(r.divergenceAfterMrad).toBeGreaterThan(r.divergence0Mrad);
  });

  it("强聚焦：大束腰经短焦透镜得到小束腰", () => {
    const r = solveGaussian({ waistUm: 500, wavelengthNm: 1064, focalMm: 100, lensDistanceMm: 300 });
    expect(r.rayleigh0Mm).toBeCloseTo(738.16, 1);
    expect(r.wAtLensMm).toBeCloseTo(0.5397, 3);
    expect(r.waistAfterMm).toBeCloseTo(0.06538, 4);
    expect(r.rayleighAfterMm).toBeCloseTo(12.621, 2);
    expect(r.waistAfterFromLensMm).toBeCloseTo(103.42, 1);
    expect(r.magnification).toBeCloseTo(0.1308, 3);
    expect(r.divergenceAfterMrad).toBeCloseTo(5.18, 2);
  });

  it("虚束腰（新束腰在透镜前方）时出射曲线仍覆盖透镜后一段距离", () => {
    // 小瑞利长度 + 物距在 (0, f) 内且 d1(f−d1) > zR² → d2 < 0
    const r = solveGaussian({ waistUm: 10, wavelengthNm: 632.8, focalMm: 100, lensDistanceMm: 50 });
    expect(r.waistAfterFromLensMm).toBeLessThan(0);
    expect(r.waistAfterPosMm).toBeLessThan(r.input.lensDistanceMm);
    const last = r.curveAfter[r.curveAfter.length - 1]!;
    expect(last.zMm).toBeGreaterThan(r.input.lensDistanceMm + 10);
    expect(Number.isFinite(last.wMm)).toBe(true);
    expect(last.wMm).toBeGreaterThan(r.curveAfter[0]!.wMm);
  });

  it("非法输入抛出异常", () => {
    expect(() => solveGaussian({ ...base, waistUm: 5 })).toThrow();
    expect(() => solveGaussian({ ...base, wavelengthNm: 100 })).toThrow();
    expect(() => solveGaussian({ ...base, focalMm: 3000 })).toThrow();
    expect(() => solveGaussian({ ...base, lensDistanceMm: -1 })).toThrow();
    expect(() => solveGaussian({ ...base, focalMm: Number.NaN })).toThrow();
  });
});

describe("pile-lab: 桩基础竖向承载力", () => {
  const base: PileInput = {
    diameterMm: 600,
    lengthM: 20,
    layers: [
      { thicknessM: 6, sideKpa: 25, tipKpa: 800 },
      { thicknessM: 8, sideKpa: 35, tipKpa: 1500 },
      { thicknessM: 8, sideKpa: 45, tipKpa: 2500 },
    ],
    pileCount: 6,
    loadKn: 2400,
    concreteFcMpa: 30,
  };

  it("摩擦桩：侧阻主导，三层累计", () => {
    const r = solvePile(base);
    expect(r.diameterM).toBeCloseTo(0.6, 9);
    expect(r.perimeterM).toBeCloseTo(1.88496, 4);
    expect(r.areaM2).toBeCloseTo(0.282743, 5);
    expect(r.tipLayerIndex).toBe(2);
    expect(r.layerResults.map((l) => l.embedM)).toEqual([6, 8, 6]);
    expect(r.shaftTotalKn).toBeCloseTo(1319.469, 2);
    expect(r.tipTotalKn).toBeCloseTo(706.858, 2);
    expect(r.ultimateKn).toBeCloseTo(2026.327, 2);
    expect(r.characteristicKn).toBeCloseTo(1013.164, 2);
    expect(r.concreteCapacityKn).toBeCloseTo(8482.3, 1);
    expect(r.designCapacityKn).toBeCloseTo(1013.164, 2);
    expect(r.governing).toBe("shaft");
    expect(r.perPileKn).toBeCloseTo(400, 9);
    expect(r.totalCapacityKn).toBeCloseTo(6078.98, 1);
    expect(r.util).toBeCloseTo(0.3948, 3);
    expect(r.passes).toBe(true);
    expect(r.layerResults.map((l) => Number(l.sideCapacityKn.toFixed(2)))).toEqual([282.74, 527.79, 508.94]);
  });

  it("端承桩：端阻主导", () => {
    const r = solvePile({
      ...base,
      diameterMm: 800,
      lengthM: 15,
      layers: [
        { thicknessM: 8, sideKpa: 20, tipKpa: 600 },
        { thicknessM: 10, sideKpa: 40, tipKpa: 3500 },
      ],
      pileCount: 4,
      loadKn: 3600,
      concreteFcMpa: 35,
    });
    expect(r.tipLayerIndex).toBe(1);
    expect(r.layerResults.map((l) => l.embedM)).toEqual([8, 7]);
    expect(r.shaftTotalKn).toBeCloseTo(1105.841, 2);
    expect(r.tipTotalKn).toBeCloseTo(1759.292, 2);
    expect(r.ultimateKn).toBeCloseTo(2865.133, 2);
    expect(r.characteristicKn).toBeCloseTo(1432.566, 2);
    expect(r.governing).toBe("tip");
    expect(r.perPileKn).toBeCloseTo(900, 9);
    expect(r.util).toBeCloseTo(0.6282, 3);
    expect(r.passes).toBe(true);
  });

  it("软土长桩：薄壁小径桩承载力较低", () => {
    const r = solvePile({
      ...base,
      diameterMm: 500,
      lengthM: 28,
      layers: [
        { thicknessM: 10, sideKpa: 15, tipKpa: 300 },
        { thicknessM: 10, sideKpa: 22, tipKpa: 700 },
        { thicknessM: 10, sideKpa: 30, tipKpa: 1200 },
      ],
      pileCount: 8,
      loadKn: 1600,
      concreteFcMpa: 30,
    });
    expect(r.tipLayerIndex).toBe(2);
    expect(r.shaftTotalKn).toBeCloseTo(958.186, 2);
    expect(r.tipTotalKn).toBeCloseTo(235.619, 2);
    expect(r.characteristicKn).toBeCloseTo(596.903, 2);
    expect(r.governing).toBe("shaft");
    expect(r.util).toBeCloseTo(0.335, 3);
    expect(r.passes).toBe(true);
  });

  it("桩数不足时承载力不满足", () => {
    const r = solvePile({ ...base, pileCount: 2, loadKn: 2400 });
    expect(r.perPileKn).toBeCloseTo(1200, 9);
    expect(r.util).toBeCloseTo(1.184, 3);
    expect(r.passes).toBe(false);
  });

  it("非法输入抛出异常", () => {
    expect(() => solvePile({ ...base, lengthM: 30 })).toThrow();
    expect(() => solvePile({ ...base, layers: [] })).toThrow();
    expect(() => solvePile({ ...base, layers: [{ thicknessM: 30, sideKpa: 20, tipKpa: 500 }], lengthM: 5 })).not.toThrow();
    expect(() => solvePile({ ...base, pileCount: 1.5 })).toThrow();
    expect(() => solvePile({ ...base, diameterMm: 100 })).toThrow();
    expect(() => solvePile({ ...base, concreteFcMpa: 5 })).toThrow();
    expect(() =>
      solvePile({
        ...base,
        layers: [
          { thicknessM: 0.1, sideKpa: 20, tipKpa: 500 },
          { thicknessM: 25, sideKpa: 20, tipKpa: 500 },
        ],
      }),
    ).toThrow();
  });
});

describe("bearing-lab: 地基承载力与基础尺寸", () => {
  const base: BearingInput = {
    footingType: "strip",
    widthM: 2,
    lengthM: 3,
    depthM: 1.5,
    gammaKnM3: 18,
    cohesionKpa: 0,
    frictionDeg: 30,
    loadKn: 320,
    factorOfSafety: 3,
  };

  it("Terzaghi–Vesic 承载力系数", () => {
    expect(bearingFactors(0)).toEqual({ nc: 5.14, nq: 1, ngamma: 0 });
    const f30 = bearingFactors(30);
    expect(f30.nq).toBeCloseTo(18.4011, 3);
    expect(f30.nc).toBeCloseTo(30.1396, 3);
    expect(f30.ngamma).toBeCloseTo(22.4025, 3);
    const f45 = bearingFactors(45);
    expect(f45.nq).toBeCloseTo(134.874, 2);
    expect(f45.nc).toBeCloseTo(133.874, 2);
    expect(f45.ngamma).toBeCloseTo(271.748, 2);
    const r = solveBearing(base);
    expect(r.curve).toHaveLength(46);
    expect(r.curve[0]!.nc).toBeCloseTo(5.14, 9);
    expect(r.curve[30]!.nq).toBeCloseTo(f30.nq, 9);
  });

  it("条形基础砂土：承载力与基底压力验算", () => {
    const r = solveBearing(base);
    expect(r.nc).toBeCloseTo(30.1396, 3);
    expect(r.nq).toBeCloseTo(18.4011, 3);
    expect(r.ngamma).toBeCloseTo(22.4025, 3);
    expect(r.shapeCohesion).toBe(1);
    expect(r.shapeGamma).toBe(0.5);
    expect(r.overburdenKpa).toBeCloseTo(27, 9);
    expect(r.termCohesionKpa).toBeCloseTo(0, 9);
    expect(r.termSurchargeKpa).toBeCloseTo(496.8303, 2);
    expect(r.termWeightKpa).toBeCloseTo(403.2448, 2);
    expect(r.qUltimateKpa).toBeCloseTo(900.0751, 2);
    expect(r.qAllowableKpa).toBeCloseTo(300.025, 2);
    expect(r.selfWeightKpa).toBeCloseTo(27, 9);
    expect(r.basePressureKpa).toBeCloseTo(187, 9);
    expect(r.util).toBeCloseTo(0.6233, 4);
    expect(r.passes).toBe(true);
  });

  it("矩形基础黏土：形状系数与黏聚力项", () => {
    const r = solveBearing({
      ...base,
      footingType: "rect",
      widthM: 2.5,
      lengthM: 3.5,
      depthM: 1.2,
      gammaKnM3: 19,
      cohesionKpa: 30,
      frictionDeg: 12,
      loadKn: 1200,
      factorOfSafety: 2.5,
    });
    expect(r.nc).toBeCloseTo(9.2846, 3);
    expect(r.nq).toBeCloseTo(2.9735, 3);
    expect(r.ngamma).toBeCloseTo(1.6892, 3);
    expect(r.shapeCohesion).toBeCloseTo(1.214286, 5);
    expect(r.shapeGamma).toBeCloseTo(0.428571, 5);
    expect(r.termCohesionKpa).toBeCloseTo(338.2252, 2);
    expect(r.termSurchargeKpa).toBeCloseTo(67.7959, 2);
    expect(r.termWeightKpa).toBeCloseTo(34.3871, 2);
    expect(r.qUltimateKpa).toBeCloseTo(440.4082, 2);
    expect(r.qAllowableKpa).toBeCloseTo(176.1633, 2);
    expect(r.basePressureKpa).toBeCloseTo(159.9429, 3);
    expect(r.util).toBeCloseTo(0.9079, 4);
    expect(r.passes).toBe(true);
  });

  it("矩形基础宽度大于长度时按短边归一化形状系数", () => {
    const swapped: BearingInput = {
      ...base,
      footingType: "rect",
      widthM: 8,
      lengthM: 2,
      depthM: 1.2,
      gammaKnM3: 19,
      cohesionKpa: 30,
      frictionDeg: 12,
      loadKn: 1200,
      factorOfSafety: 2.5,
    };
    const wide = solveBearing(swapped);
    const long = solveBearing({ ...swapped, widthM: 2, lengthM: 8 });
    expect(wide.shapeCohesion).toBeCloseTo(1 + (0.3 * 2) / 8, 9);
    expect(wide.shapeGamma).toBeCloseTo(0.5 * (1 - (0.2 * 2) / 8), 9);
    expect(wide.shapeGamma).toBeGreaterThan(0);
    expect(wide.qUltimateKpa).toBeCloseTo(long.qUltimateKpa, 9);
    expect(wide.qUltimateKpa).toBeCloseTo(397.7146, 2);
    expect(wide.util).toBeCloseTo(0.6148, 4);
  });

  it("方形基础与超限示例", () => {
    const sq = solveBearing({
      ...base,
      footingType: "rect",
      widthM: 3,
      lengthM: 3,
      depthM: 1.5,
      gammaKnM3: 18,
      cohesionKpa: 5,
      frictionDeg: 28,
      loadKn: 1800,
      factorOfSafety: 3,
    });
    expect(sq.shapeCohesion).toBeCloseTo(1.3, 8);
    expect(sq.shapeGamma).toBeCloseTo(0.4, 8);
    expect(sq.termCohesionKpa).toBeCloseTo(167.7217, 2);
    expect(sq.termSurchargeKpa).toBeCloseTo(397.4368, 2);
    expect(sq.termWeightKpa).toBeCloseTo(361.0833, 2);
    expect(sq.qUltimateKpa).toBeCloseTo(926.2418, 2);
    expect(sq.basePressureKpa).toBeCloseTo(227, 9);
    expect(sq.util).toBeCloseTo(0.7352, 4);
    expect(sq.passes).toBe(true);

    const over = solveBearing({
      ...base,
      widthM: 1.5,
      depthM: 1,
      gammaKnM3: 17,
      cohesionKpa: 10,
      frictionDeg: 20,
      loadKn: 600,
      factorOfSafety: 3,
    });
    expect(over.qUltimateKpa).toBeCloseTo(325.8124, 2);
    expect(over.qAllowableKpa).toBeCloseTo(108.6041, 2);
    expect(over.basePressureKpa).toBeCloseTo(417, 9);
    expect(over.util).toBeCloseTo(3.8396, 3);
    expect(over.passes).toBe(false);
  });

  it("非法输入抛出异常", () => {
    expect(() => solveBearing({ ...base, frictionDeg: 50 })).toThrow();
    expect(() => solveBearing({ ...base, factorOfSafety: 1 })).toThrow();
    expect(() => solveBearing({ ...base, widthM: 0.1 })).toThrow();
    expect(() => solveBearing({ ...base, footingType: "ring" as never })).toThrow();
    expect(() => solveBearing({ ...base, cohesionKpa: 200 })).toThrow();
  });
});

describe("nozzle-lab: 喷管等熵流动与壅塞", () => {
  const base: NozzleInput = {
    gamma: 1.4,
    gasConstant: 287,
    stagnationPressureKpa: 500,
    stagnationTempK: 300,
    throatAreaCm2: 10,
    areaRatio: 2.5,
    backPressureKpa: 25,
  };

  it("面积–马赫关系与等熵压力比", () => {
    expect(areaRatioFromMach(1.4, 1)).toBeCloseTo(1, 9);
    expect(areaRatioFromMach(1.4, 2)).toBeCloseTo(1.6875, 3);
    expect(machFromAreaRatio(1.4, areaRatioFromMach(1.4, 2), true)).toBeCloseTo(2, 6);
    expect(machFromAreaRatio(1.4, areaRatioFromMach(1.4, 0.3), false)).toBeCloseTo(0.3, 6);
    expect(machFromAreaRatio(1.4, 1, true)).toBe(1);
    expect(machFromAreaRatio(1.4, 1, false)).toBe(1);
    expect(pressureRatioFromMach(1.4, 1)).toBeCloseTo(0.52828, 4);
    expect(pressureRatioFromMach(1.4, 2)).toBeCloseTo(0.1278, 3);
  });

  it("设计工况：出口超声速、壅塞流量与临界参数", () => {
    const r = solveNozzle(base);
    expect(r.criticalRatio).toBeCloseTo(0.52828, 4);
    expect(r.criticalTempK).toBeCloseTo(250, 9);
    expect(r.criticalDensity).toBeCloseTo(3.6814, 3);
    expect(r.criticalVelocityMS).toBeCloseTo(316.94, 1);
    expect(r.chokedMassFlowKgS).toBeCloseTo(1.16678, 4);
    expect(r.choked).toBe(true);
    expect(r.machSub).toBeCloseTo(0.2395, 3);
    expect(r.pressureRatioSub).toBeCloseTo(0.9608, 3);
    expect(r.machSup).toBeCloseTo(2.4428, 3);
    expect(r.pressureRatioSup).toBeCloseTo(0.06398, 4);
    expect(r.exitMach).toBeCloseTo(2.4428, 3);
    expect(r.exitPressureKpa).toBeCloseTo(31.99, 2);
    expect(r.exitTempK).toBeCloseTo(136.77, 1);
    expect(r.exitDensity).toBeCloseTo(0.815, 3);
    expect(r.exitVelocityMS).toBeCloseTo(572.6, 1);
    expect(r.massFlowKgS).toBeCloseTo(1.16678, 4);
    expect(r.exitAreaCm2).toBeCloseTo(25, 9);
    expect(r.regime).toBe("design");
  });

  it("亚声速未壅塞工况", () => {
    const r = solveNozzle({ ...base, backPressureKpa: 490 });
    expect(r.choked).toBe(false);
    expect(r.exitMach).toBeCloseTo(0.1701, 3);
    expect(r.exitPressureKpa).toBeCloseTo(490, 6);
    expect(r.exitTempK).toBeCloseTo(298.27, 2);
    expect(r.massFlowKgS).toBeCloseTo(0.84282, 4);
    expect(r.massFlowKgS).toBeLessThan(r.chokedMassFlowKgS);
    expect(r.regime).toBe("subsonic");
  });

  it("收缩喷管（面积比 1）与过膨胀工况", () => {
    const choke = solveNozzle({
      ...base,
      stagnationPressureKpa: 300,
      throatAreaCm2: 5,
      areaRatio: 1,
      backPressureKpa: 120,
    });
    expect(choke.choked).toBe(true);
    expect(choke.exitMach).toBeCloseTo(1, 9);
    expect(choke.exitPressureKpa).toBeCloseTo(158.48, 1);
    expect(choke.exitTempK).toBeCloseTo(250, 9);
    expect(choke.massFlowKgS).toBeCloseTo(0.35003, 4);
    expect(choke.exitAreaCm2).toBeCloseTo(5, 9);
    expect(choke.regime).toBe("choked");

    const over = solveNozzle({ ...base, backPressureKpa: 45 });
    expect(over.choked).toBe(true);
    expect(over.regime).toBe("over");
    expect(over.exitMach).toBeCloseTo(2.4428, 3);
    expect(over.exitPressureKpa).toBeCloseTo(31.99, 2);
    expect(over.massFlowKgS).toBeCloseTo(1.16678, 4);
  });

  it("氦气大膨胀比喷管", () => {
    const r = solveNozzle({
      gamma: 1.667,
      gasConstant: 2077,
      stagnationPressureKpa: 1000,
      stagnationTempK: 400,
      throatAreaCm2: 5,
      areaRatio: 4,
      backPressureKpa: 10,
    });
    expect(r.criticalRatio).toBeCloseTo(0.48709, 4);
    expect(r.criticalTempK).toBeCloseTo(299.96, 2);
    expect(r.criticalVelocityMS).toBeCloseTo(1019.11, 1);
    expect(r.machSup).toBeCloseTo(3.4416, 3);
    expect(r.pressureRatioSup).toBeCloseTo(0.01836, 4);
    expect(r.exitMach).toBeCloseTo(3.4416, 3);
    expect(r.exitPressureKpa).toBeCloseTo(18.36, 2);
    expect(r.exitTempK).toBeCloseTo(80.81, 2);
    expect(r.exitVelocityMS).toBeCloseTo(1820.4, 1);
    expect(r.massFlowKgS).toBeCloseTo(0.39838, 4);
    expect(r.regime).toBe("design");
  });

  it("流量–背压比曲线：壅塞平台与亚声速分支", () => {
    const r = solveNozzle(base);
    expect(r.curve).toHaveLength(141);
    expect(r.curve[0]!.pr).toBeCloseTo(0.005, 9);
    expect(r.curve[0]!.mdot).toBeCloseTo(r.chokedMassFlowKgS, 9);
    // 壅塞平台：背压比低于亚声速临界值时流量不变
    for (const p of r.curve) {
      if (p.pr <= r.pressureRatioSub - 1e-9) {
        expect(p.mdot).toBeCloseTo(r.chokedMassFlowKgS, 9);
      }
    }
    expect(r.curve[140]!.mdot).toBeCloseTo(0.424856, 3);
    expect(r.curve[140]!.mdot).toBeLessThan(r.curve[0]!.mdot);
  });

  it("非法输入抛出异常", () => {
    expect(() => solveNozzle({ ...base, areaRatio: 0.8 })).toThrow();
    expect(() => solveNozzle({ ...base, backPressureKpa: 600 })).toThrow();
    expect(() => solveNozzle({ ...base, gamma: 0.9 })).toThrow();
    expect(() => solveNozzle({ ...base, stagnationTempK: 100 })).toThrow();
    expect(() => solveNozzle({ ...base, throatAreaCm2: 0 })).toThrow();
  });
});
