import { describe, expect, it } from "vitest";
import {
  applyTransition,
  besselJ,
  eoqCostCurve,
  modulationBandwidth,
  motorAtSlip,
  newsvendorCurve,
  parseLpConstraints,
  psychroChart,
  reorderPolicy,
  saturationPressurePa,
  solveEoq,
  solveLp,
  solveMarkov,
  solveModulation,
  solveMotor,
  solveNewsvendor,
  solvePsychro,
  synchronousSpeedRpm,
  type MotorInput,
} from "./index";

describe("modulation-lab: 模拟调制波形、频谱与功率", () => {
  const base = { carrierAmp: 10, carrierFreq: 400, messageAmp: 5, messageFreq: 20 };

  it("AM: modulation index, bandwidth, sideband power and spectrum", () => {
    const r = solveModulation({ kind: "am", ...base });
    expect(r.modIndex).toBeCloseTo(0.5, 12);
    expect(r.overModulated).toBe(false);
    expect(r.bandwidthHz).toBe(40);
    expect(r.carrierPower).toBeCloseTo(50, 12);
    expect(r.sidebandPower).toBeCloseTo(6.25, 12);
    expect(r.totalPower).toBeCloseTo(56.25, 12);
    expect(r.efficiencyPct).toBeCloseTo((6.25 / 56.25) * 100, 10);
    expect(r.waveform).toHaveLength(801);
    expect(r.durationMs).toBeCloseTo(100, 10);
    // t=0: Ac(1+m)cos0
    expect(r.waveform[0]!.signal).toBeCloseTo(15, 12);
    expect(r.spectrum.map((s) => s.order)).toEqual([-1, 0, 1]);
    const carrier = r.spectrum.find((s) => s.order === 0)!;
    expect(carrier.amplitude).toBeCloseTo(10, 12);
    const upper = r.spectrum.find((s) => s.order === 1)!;
    expect(upper.amplitude).toBeCloseTo(2.5, 12);
    expect(upper.side).toBe("upper");

    const over = solveModulation({ kind: "am", ...base, messageAmp: 12 });
    expect(over.overModulated).toBe(true);
    expect(over.modIndex).toBeCloseTo(1.2, 12);
  });

  it("DSB: suppressed carrier with full sideband efficiency", () => {
    const r = solveModulation({ kind: "dsb", ...base });
    expect(r.carrierPower).toBe(0);
    expect(r.sidebandPower).toBeCloseTo(6.25, 12);
    expect(r.totalPower).toBeCloseTo(6.25, 12);
    expect(r.efficiencyPct).toBeCloseTo(100, 10);
    expect(r.spectrum).toHaveLength(2);
    expect(r.spectrum.map((s) => s.order)).toEqual([-1, 1]);
    expect(r.spectrum[0]!.amplitude).toBeCloseTo(2.5, 12);
  });

  it("FM: Bessel coefficients, Carson bandwidth and constant total power", () => {
    expect(besselJ(0, 0)).toBeCloseTo(1, 12);
    expect(besselJ(1, 0)).toBeCloseTo(0, 12);
    expect(besselJ(0, 1)).toBeCloseTo(0.7651976866, 8);
    expect(besselJ(1, 1)).toBeCloseTo(0.4400505857, 8);
    expect(besselJ(2, 1)).toBeCloseTo(0.1149034849, 8);

    const narrow = solveModulation({ kind: "fm", ...base, deviation: 10 });
    expect(narrow.modIndex).toBeCloseTo(0.5, 12);
    expect(narrow.bandwidthHz).toBe(60);
    expect(narrow.totalPower).toBeCloseTo(50, 10);
    expect(narrow.carrierPower).toBeCloseTo(50 * besselJ(0, 0.5) ** 2, 10);
    expect(narrow.efficiencyPct).toBeCloseTo(11.927442, 4);
    expect(narrow.spectrum).toHaveLength(9);
    const carrier = narrow.spectrum.find((s) => s.order === 0)!;
    expect(carrier.amplitude).toBeCloseTo(10 * besselJ(0, 0.5), 10);
    // 边带关于载波对称
    const pos = narrow.spectrum.find((s) => s.order === 1)!;
    const neg = narrow.spectrum.find((s) => s.order === -1)!;
    expect(pos.amplitude).toBeCloseTo(neg.amplitude, 12);
    expect(narrow.waveform[0]!.instantFreqHz).toBeCloseTo(410, 10);

    const wide = solveModulation({ kind: "fm", ...base, deviation: 50 });
    expect(wide.modIndex).toBeCloseTo(2.5, 12);
    expect(wide.bandwidthHz).toBe(140);
    expect(wide.totalPower).toBeCloseTo(50, 10);
    expect(wide.efficiencyPct).toBeGreaterThan(99);
    expect(wide.spectrum).toHaveLength(19);
    expect(wide.peakDeviationHz).toBe(50);
  });

  it("FM at beta = 20 keeps high-order sidebands and conserves power", () => {
    const r = solveModulation({ kind: "fm", ...base, deviation: 400 });
    expect(r.modIndex).toBeCloseTo(20, 12);
    expect(Math.max(...r.spectrum.map((line) => line.order))).toBe(30);
    expect(r.spectrum.some((line) => line.order === 25)).toBe(true);
    let power = 0;
    for (const line of r.spectrum) power += (line.amplitude * line.amplitude) / 2;
    expect(power).toBeCloseTo(r.totalPower, 6);
  });

  it("validates inputs and reports bandwidth", () => {
    expect(modulationBandwidth({ kind: "am", ...base })).toBe(40);
    expect(modulationBandwidth({ kind: "fm", ...base, deviation: 50 })).toBe(140);
    expect(() => solveModulation({ kind: "am", ...base, carrierFreq: 30 })).toThrow("input");
    expect(() => solveModulation({ kind: "am", ...base, carrierAmp: 0 })).toThrow("input");
    expect(() => solveModulation({ kind: "fm", ...base })).toThrow("input");
    expect(() => solveModulation({ kind: "fm", ...base, deviation: 0 })).toThrow("input");
    expect(() => solveModulation({ kind: "fm", ...base, deviation: 420 })).toThrow("input");
    expect(() => solveModulation({ kind: "am", ...base }, 50)).toThrow("input");
  });
});

describe("psychro-lab: 湿空气状态与焓湿图", () => {
  it("30 °C / 60% standard state", () => {
    const s = solvePsychro({ dryBulbC: 30, relativeHumidity: 0.6 });
    expect(s.input.pressureKpa).toBeCloseTo(101.325, 10);
    expect(s.saturationPressurePa).toBeCloseTo(4246.03, 1);
    expect(s.vaporPressureKpa).toBeCloseTo(2.54762, 4);
    expect(s.humidityRatioGkg).toBeCloseTo(16.0409, 3);
    expect(s.saturationHumidityRatio).toBeCloseTo(0.0272026, 6);
    expect(s.degreeOfSaturation).toBeCloseTo(s.humidityRatio / s.saturationHumidityRatio, 10);
    expect(s.degreeOfSaturation).toBeCloseTo(0.58968, 4);
    expect(s.enthalpyKjKg).toBeCloseTo(71.1934, 3);
    expect(s.specificVolumeM3Kg).toBeCloseTo(0.880938, 5);
    expect(s.densityKgM3).toBeCloseTo(1.15336, 4);
    expect(s.dewPointC).toBeCloseTo(21.388, 2);
    expect(s.wetBulbC).toBeCloseTo(23.8127, 2);
    expect(s.dewPointC).toBeLessThan(s.wetBulbC);
    expect(s.wetBulbC).toBeLessThan(30);
  });

  it("saturation, reduced pressure and dew point consistency", () => {
    const sat = solvePsychro({ dryBulbC: 25, relativeHumidity: 1 });
    expect(sat.dewPointC).toBeCloseTo(25, 4);
    expect(sat.wetBulbC).toBeCloseTo(25, 4);
    expect(sat.humidityRatio).toBeCloseTo(sat.saturationHumidityRatio, 12);
    expect(sat.degreeOfSaturation).toBeCloseTo(1, 10);
    expect(saturationPressurePa(0)).toBeCloseTo(611.2, 0);
    expect(saturationPressurePa(100)).toBeCloseTo(101418, -2);

    const low = solvePsychro({ dryBulbC: 10, relativeHumidity: 0.8, pressureKpa: 80 });
    expect(low.humidityRatioGkg).toBeCloseTo(7.7324, 3);
    expect(low.enthalpyKjKg).toBeCloseTo(29.5426, 3);
    expect(low.wetBulbC).toBeCloseTo(8.101, 2);
    expect(low.dewPointC).toBeCloseTo(6.713, 2);
    // 低压下同样含湿量对应的含湿量更大
    const highP = solvePsychro({ dryBulbC: 10, relativeHumidity: 0.8 });
    expect(low.humidityRatio).toBeGreaterThan(highP.humidityRatio);
  });

  it("chart curves stay within bounds and reject invalid input", () => {
    const chart = psychroChart();
    expect(chart.saturation).toHaveLength(84);
    expect(chart.rhCurves).toHaveLength(9);
    expect(chart.rhCurves[0]!.rh).toBeCloseTo(0.1, 10);
    expect(chart.rhCurves[0]!.points).toHaveLength(121);
    expect(chart.enthalpyLines.map((l) => l.h)).toEqual([0, 20, 40, 60, 80, 100, 120]);
    for (const curve of [chart.saturation, ...chart.rhCurves.map((c) => c.points)]) {
      for (const pt of curve) {
        expect(pt.humidityGkg).toBeGreaterThanOrEqual(-1e-9);
        expect(pt.humidityGkg).toBeLessThanOrEqual(chart.wMax + 1e-9);
      }
    }
    const narrow = psychroChart(101.325, 0, 40, 20);
    expect(narrow.tMax).toBe(40);
    expect(narrow.wMax).toBe(20);
    expect(() => psychroChart(101.325, 10, 10)).toThrow("input");
    expect(() => psychroChart(5)).toThrow("input");
    expect(() => solvePsychro({ dryBulbC: 30, relativeHumidity: 0 })).toThrow("input");
    expect(() => solvePsychro({ dryBulbC: 80, relativeHumidity: 0.5 })).toThrow("input");
    expect(() => solvePsychro({ dryBulbC: 25, relativeHumidity: 0.5, pressureKpa: 6 })).toThrow("input");
  });
});

describe("inventory-lab: 库存模型与再订货点", () => {
  it("EOQ basic and backorder models", () => {
    const basic = solveEoq({ demand: 12000, orderCost: 150, holdingCost: 10, unitCost: 25 });
    expect(basic.quantity).toBeCloseTo(600, 10);
    expect(basic.maxShortage).toBe(0);
    expect(basic.backorder).toBe(false);
    expect(basic.ordersPerYear).toBeCloseTo(20, 10);
    expect(basic.cycleDays).toBeCloseTo(18.25, 10);
    expect(basic.orderCost).toBeCloseTo(3000, 10);
    expect(basic.holdingCost).toBeCloseTo(3000, 10);
    expect(basic.totalCost).toBeCloseTo(6000, 10);
    expect(basic.purchaseCost).toBe(300000);

    const bo = solveEoq({ demand: 12000, orderCost: 150, holdingCost: 10, shortageCost: 20, unitCost: 25 });
    expect(bo.backorder).toBe(true);
    expect(bo.quantity).toBeCloseTo(Math.sqrt(540000), 9);
    expect(bo.maxShortage).toBeCloseTo((bo.quantity * 10) / 30, 9);
    expect(bo.totalCost).toBeCloseTo(4898.9795, 3);
    expect(bo.totalCost).toBeLessThan(basic.totalCost);
    expect(bo.orderCost + bo.holdingCost + bo.shortageCost).toBeCloseTo(bo.totalCost, 9);

    expect(() => solveEoq({ demand: 0, orderCost: 150, holdingCost: 10 })).toThrow("input");
    expect(() => solveEoq({ demand: 100, orderCost: 0, holdingCost: 10 })).toThrow("input");
    expect(() => solveEoq({ demand: 100, orderCost: 10, holdingCost: -1 })).toThrow("input");
    expect(() => solveEoq({ demand: 100, orderCost: 10, holdingCost: 10, shortageCost: -2 })).toThrow("input");
  });

  it("EOQ cost curve minimizes near the analytic quantity", () => {
    const input = { demand: 12000, orderCost: 150, holdingCost: 10 };
    const curve = eoqCostCurve(input);
    expect(curve).toHaveLength(121);
    let bestIdx = 0;
    curve.forEach((pt, i) => {
      if (pt.totalCost < curve[bestIdx]!.totalCost) bestIdx = i;
    });
    expect(curve[bestIdx]!.quantity).toBeGreaterThan(570);
    expect(curve[bestIdx]!.quantity).toBeLessThan(630);
    expect(curve[bestIdx]!.totalCost).toBeCloseTo(6000, 0);
    expect(curve[0]!.orderCost).toBeGreaterThan(curve[0]!.holdingCost);
    expect(curve[curve.length - 1]!.holdingCost).toBeGreaterThan(curve[curve.length - 1]!.orderCost);
    const boCurve = eoqCostCurve({ ...input, shortageCost: 20 });
    expect(boCurve.some((pt) => pt.shortageCost > 0)).toBe(true);
  });

  it("reorder point and safety stock", () => {
    const r = reorderPolicy({ dailyDemand: 12000 / 365, dailyDemandStd: 12, leadTimeDays: 7, serviceLevel: 0.95 });
    expect(r.z).toBeCloseTo(1.6448536, 5);
    expect(r.leadTimeStd).toBeCloseTo(12 * Math.sqrt(7), 9);
    expect(r.safetyStock).toBeCloseTo(52.2225, 3);
    expect(r.reorderPoint).toBeCloseTo(282.3595, 3);
    expect(r.demandDuringLeadTime).toBeCloseTo(230.137, 3);
    expect(r.cycleServiceLevel).toBe(0.95);
    expect(reorderPolicy({ dailyDemand: 10, dailyDemandStd: 0, leadTimeDays: 5, serviceLevel: 0.9 }).safetyStock).toBe(0);
    expect(() => reorderPolicy({ dailyDemand: 0, dailyDemandStd: 1, leadTimeDays: 5, serviceLevel: 0.9 })).toThrow("input");
    expect(() => reorderPolicy({ dailyDemand: 10, dailyDemandStd: 1, leadTimeDays: 5, serviceLevel: 0.5 })).toThrow("input");
    expect(() => reorderPolicy({ dailyDemand: 10, dailyDemandStd: 1, leadTimeDays: 5, serviceLevel: 0.99999 })).toThrow("input");
    expect(() => reorderPolicy({ dailyDemand: 10, dailyDemandStd: 1, leadTimeDays: 0, serviceLevel: 0.9 })).toThrow("input");
  });

  it("newsvendor critical ratio, optimal quantity and profit curve", () => {
    const n1 = solveNewsvendor({ meanDemand: 200, stdDemand: 40, cost: 12, price: 20, salvage: 4 });
    expect(n1.criticalRatio).toBeCloseTo(0.5, 12);
    expect(n1.z).toBeCloseTo(0, 8);
    expect(n1.quantity).toBeCloseTo(200, 8);
    expect(n1.expectedProfit).toBeCloseTo(1344.6769, 3);
    expect(n1.expectedShortage).toBeCloseTo(15.9577, 3);
    expect(n1.expectedLeftover).toBeCloseTo(15.9577, 3);
    expect(n1.expectedSales).toBeCloseTo(184.0423, 3);
    expect(n1.serviceLevel).toBeCloseTo(0.5, 10);

    const n2 = solveNewsvendor({ meanDemand: 1000, stdDemand: 250, cost: 30, price: 80, salvage: 10 });
    expect(n2.criticalRatio).toBeCloseTo(50 / 70, 10);
    expect(n2.z).toBeCloseTo(0.5659488, 5);
    expect(n2.quantity).toBeCloseTo(1141.4872, 2);
    expect(n2.expectedProfit).toBeCloseTo(44051.6533, 1);
    expect(newsvendorCurve({ meanDemand: 1000, stdDemand: 250, cost: 30, price: 80, salvage: 10 }).length).toBe(121);

    const curve = newsvendorCurve({ meanDemand: 200, stdDemand: 40, cost: 12, price: 20, salvage: 4 });
    expect(curve).toHaveLength(121);
    expect(curve[0]!.quantity).toBeCloseTo(60, 9);
    expect(curve[curve.length - 1]!.quantity).toBeCloseTo(340, 9);
    let best = 0;
    curve.forEach((pt, i) => {
      if (pt.profit > curve[best]!.profit) best = i;
    });
    expect(curve[best]!.quantity).toBeCloseTo(200, 1);

    const det = solveNewsvendor({ meanDemand: 100, stdDemand: 0, cost: 5, price: 12, salvage: 2 });
    expect(det.quantity).toBeCloseTo(100, 10);
    expect(det.expectedProfit).toBeCloseTo(700, 8);
    expect(det.expectedShortage).toBe(0);
    expect(newsvendorCurve({ meanDemand: 100, stdDemand: 0, cost: 5, price: 12, salvage: 2 })).toHaveLength(121);

    expect(() => solveNewsvendor({ meanDemand: 200, stdDemand: 40, cost: 20, price: 20, salvage: 4 })).toThrow("input");
    expect(() => solveNewsvendor({ meanDemand: 200, stdDemand: 40, cost: 12, price: 20, salvage: 12 })).toThrow("input");
    expect(() => solveNewsvendor({ meanDemand: 0, stdDemand: 40, cost: 12, price: 20, salvage: 4 })).toThrow("input");
    expect(() => solveNewsvendor({ meanDemand: 200, stdDemand: -1, cost: 12, price: 20, salvage: 4 })).toThrow("input");
  });
});

describe("lp-lab: 二维线性规划图解法", () => {
  it("solves the product-mix maximization", () => {
    const r = solveLp({
      sense: "max",
      objective: [40, 30],
      constraints: [
        { a: 1, b: 2, op: "<=", rhs: 40 },
        { a: 2, b: 1, op: "<=", rhs: 50 },
      ],
    });
    expect(r.status).toBe("optimal");
    expect(r.optimum?.x).toBeCloseTo(20, 9);
    expect(r.optimum?.y).toBeCloseTo(10, 9);
    expect(r.optimum?.value).toBeCloseTo(1100, 9);
    expect(r.vertices).toHaveLength(4);
    expect(r.optimum?.active.sort()).toEqual([0, 1]);
    expect(r.feasiblePolygon).toHaveLength(4);
    expect(r.bounds).toEqual({ xMax: 30, yMax: 24 });
    expect(r.userConstraints).toBe(2);
    const v0 = r.vertices.find((v) => Math.abs(v.x) < 1e-9 && Math.abs(v.y) < 1e-9)!;
    expect(v0.value).toBe(0);
  });

  it("solves a covering minimization and detects infeasible / unbounded / tie", () => {
    const min = solveLp({
      sense: "min",
      objective: [2.5, 4],
      constraints: [
        { a: 3, b: 1, op: ">=", rhs: 6 },
        { a: 1, b: 2, op: ">=", rhs: 4 },
      ],
    });
    expect(min.status).toBe("optimal");
    expect(min.optimum?.x).toBeCloseTo(1.6, 9);
    expect(min.optimum?.y).toBeCloseTo(1.2, 9);
    expect(min.optimum?.value).toBeCloseTo(8.8, 9);
    expect(min.vertices).toHaveLength(3);
    expect(min.bounds).toEqual({ xMax: 5, yMax: 8 });

    const infeasible = solveLp({
      sense: "max",
      objective: [1, 1],
      constraints: [
        { a: 1, b: 1, op: "<=", rhs: 2 },
        { a: 1, b: 1, op: ">=", rhs: 4 },
      ],
    });
    expect(infeasible.status).toBe("infeasible");
    expect(infeasible.vertices).toHaveLength(0);
    expect(infeasible.optimum).toBeNull();

    const unbounded = solveLp({
      sense: "max",
      objective: [1, 1],
      constraints: [
        { a: -1, b: 1, op: "<=", rhs: 2 },
        { a: 1, b: -2, op: "<=", rhs: 2 },
      ],
    });
    expect(unbounded.status).toBe("unbounded");
    expect(unbounded.optimum).toBeNull();
    expect(unbounded.vertices).toHaveLength(3);

    const unboundedMin = solveLp({
      sense: "min",
      objective: [-1, -1],
      constraints: [{ a: 1, b: 1, op: ">=", rhs: 1 }],
    });
    expect(unboundedMin.status).toBe("unbounded");

    const tie = solveLp({
      sense: "max",
      objective: [1, 1],
      constraints: [{ a: 1, b: 1, op: "<=", rhs: 2 }],
    });
    expect(tie.status).toBe("optimal");
    expect(tie.optimum?.value).toBeCloseTo(2, 9);
    expect(tie.vertices.filter((v) => Math.abs(v.value - 2) < 1e-9)).toHaveLength(2);

    // 等式约束：x = y 与 x + y <= 4 → 顶点 (0,0) 与 (2,2)
    const eq = solveLp({
      sense: "max",
      objective: [1, 0],
      constraints: [
        { a: 1, b: -1, op: "=", rhs: 0 },
        { a: 1, b: 1, op: "<=", rhs: 4 },
      ],
    });
    expect(eq.status).toBe("optimal");
    expect(eq.optimum?.x).toBeCloseTo(2, 9);
    expect(eq.optimum?.y).toBeCloseTo(2, 9);
  });

  it("parses constraint text and rejects invalid input", () => {
    expect(parseLpConstraints("1, 2, <=, 40\n2 1 <= 50")).toEqual([
      { a: 1, b: 2, op: "<=", rhs: 40 },
      { a: 2, b: 1, op: "<=", rhs: 50 },
    ]);
    expect(parseLpConstraints("1, -1, =, 0；3，1，≥，6")).toEqual([
      { a: 1, b: -1, op: "=", rhs: 0 },
      { a: 3, b: 1, op: ">=", rhs: 6 },
    ]);
    expect(() => parseLpConstraints("")).toThrow("input");
    expect(() => parseLpConstraints("1, 2, <=, 3, 4")).toThrow("input");
    expect(() => parseLpConstraints("1, 2, <, 3")).toThrow("input");
    expect(() => parseLpConstraints("x, y, <=, 3")).toThrow("input");
    expect(() => solveLp({ sense: "max", objective: [1, 1], constraints: [] })).toThrow("input");
    expect(() =>
      solveLp({ sense: "max", objective: [1, 1], constraints: [{ a: 0, b: 0, op: "<=", rhs: 3 }] }),
    ).toThrow("input");
    expect(() =>
      solveLp({ sense: "max", objective: [1, 1], constraints: Array.from({ length: 13 }, () => ({ a: 1, b: 0, op: "<=" as const, rhs: 5 })) }),
    ).toThrow("input");
  });
});

describe("motor-lab: 三相异步电动机特性", () => {
  const base: MotorInput = {
    vLine: 380,
    freqHz: 50,
    polePairs: 2,
    r1: 0.5,
    x1: 0.8,
    x2: 0.8,
    r2: 0.4,
    xm: 30,
    loadTorque: 40,
  };

  it("synchronous speed, Thevenin peak torque and starting values", () => {
    expect(synchronousSpeedRpm(base)).toBe(1500);
    const r = solveMotor(base);
    expect(r.synchronousRpm).toBeCloseTo(1500, 10);
    expect(r.vPhase).toBeCloseTo(380 / Math.sqrt(3), 9);
    expect(r.maxTorque).toBeCloseTo(204.6264, 2);
    expect(r.criticalSlip).toBeCloseTo(0.241507, 5);
    expect(r.startingTorque).toBeCloseTo(106.2466, 2);
    expect(r.startingCurrent).toBeCloseTo(121.0857, 2);
    expect(r.stalled).toBe(false);
    expect(r.curve).toHaveLength(241);
    expect(r.curve[r.curve.length - 1]!.torqueNm).toBeCloseTo(r.startingTorque, 6);
    // Thevenin 近似峰值的自洽：s = smax 处电路转矩等于 Tmax
    const atPeak = motorAtSlip(base, r.criticalSlip);
    expect(atPeak.torqueNm).toBeCloseTo(r.maxTorque, 6);
  });

  it("operating point solves T(s) = load torque", () => {
    const r = solveMotor(base);
    const op = r.operating!;
    expect(op.slip).toBeCloseTo(0.0193078, 5);
    expect(op.speedRpm).toBeCloseTo(1471.038, 2);
    expect(op.torqueNm).toBeCloseTo(40, 8);
    expect(op.currentA).toBeCloseTo(12.4407, 3);
    expect(op.efficiencyPct).toBeCloseTo(94.5748, 2);
    expect(op.powerFactor).toBeCloseTo(0.7957, 4);
    expect(op.outputKw).toBeCloseTo(6.16187, 4);
    expect(op.inputKw).toBeCloseTo(6.51534, 4);

    const noLoad = solveMotor({ ...base, loadTorque: 0 });
    expect(noLoad.operating?.slip).toBe(0);
    expect(noLoad.operating?.speedRpm).toBeCloseTo(1500, 8);
    expect(noLoad.operating?.efficiencyPct).toBe(0);
    expect(noLoad.operating?.currentA).toBeCloseTo(7.12221, 4);

    const stall = solveMotor({ ...base, loadTorque: 250 });
    expect(stall.stalled).toBe(true);
    expect(stall.operating).toBeNull();
  });

  it("rotor resistance and voltage scaling", () => {
    const highRotor = solveMotor({ ...base, r2: 2 });
    expect(highRotor.maxTorque).toBeCloseTo(204.6264, 2);
    expect(highRotor.criticalSlip).toBeCloseTo(1.207536, 5);
    expect(highRotor.startingTorque).toBeCloseTo(201.8281, 2);
    expect(highRotor.startingCurrent).toBeCloseTo(74.7857, 2);
    expect(highRotor.operating!.slip).toBeCloseTo(0.096539, 5);
    expect(highRotor.operating!.efficiencyPct).toBeCloseTo(87.1269, 2);

    const lowV = solveMotor({ ...base, vLine: 300 });
    expect(lowV.maxTorque).toBeCloseTo(204.6264 * (300 / 380) ** 2, 2);
    expect(lowV.maxTorque).toBeCloseTo(127.5372, 2);
    expect(lowV.operating!.speedRpm).toBeCloseTo(1451.677, 2);
    expect(lowV.operating!.efficiencyPct).toBeCloseTo(92.2277, 2);

    const mid = motorAtSlip(base, 0.5);
    expect(mid.speedRpm).toBeCloseTo(750, 9);
    expect(mid.torqueNm).toBeCloseTo(168.4047, 2);
    expect(mid.currentA).toBeCloseTo(107.822, 2);
  });

  it("validates parameters", () => {
    expect(() => solveMotor({ ...base, vLine: 5 })).toThrow("input");
    expect(() => solveMotor({ ...base, polePairs: 0 })).toThrow("input");
    expect(() => solveMotor({ ...base, polePairs: 1.5 })).toThrow("input");
    expect(() => solveMotor({ ...base, r2: 0 })).toThrow("input");
    expect(() => solveMotor({ ...base, xm: 0 })).toThrow("input");
    expect(() => solveMotor({ ...base, loadTorque: -1 })).toThrow("input");
    expect(() => motorAtSlip(base, 1.2)).toThrow("input");
    expect(() => solveMotor(base, 10)).toThrow("input");
  });
});

describe("markov-lab: 状态分布演化与平稳分布", () => {
  it("weather chain converges to the stationary distribution", () => {
    const r = solveMarkov({ matrix: [[0.9, 0.1], [0.2, 0.8]], initial: [1, 0], steps: 40 });
    expect(r.uniqueStationary).toBe(true);
    expect(r.irreducible).toBe(true);
    expect(r.periodic).toBe(false);
    expect(r.period).toBe(1);
    expect(r.stationary![0]!).toBeCloseTo(2 / 3, 9);
    expect(r.stationary![1]!).toBeCloseTo(1 / 3, 9);
    expect(r.returnTimes![0]!).toBeCloseTo(1.5, 9);
    expect(r.returnTimes![1]!).toBeCloseTo(3, 9);
    expect(r.history).toHaveLength(41);
    expect(r.history[1]!.distribution[0]!).toBeCloseTo(0.9, 12);
    expect(r.final[0]!).toBeCloseTo(2 / 3, 3);
    expect(r.convergedAt).not.toBeNull();
    expect(r.convergedAt!).toBeGreaterThan(0);
    expect(r.convergedAt!).toBeLessThanOrEqual(40);
    // 首次收敛步之前一步仍未达到 1e-4 阈值
    const before = r.history[r.convergedAt! - 1]!;
    const target = r.stationary!;
    let tvBefore = 0;
    for (let j = 0; j < 2; j += 1) tvBefore += Math.abs(before.distribution[j]! - target[j]!);
    expect(tvBefore / 2).toBeGreaterThanOrEqual(1e-4);
  });

  it("three-state machine chain has textbook stationary fractions", () => {
    const machineMatrix = [
      [0.9, 0.08, 0.02],
      [0.1, 0.7, 0.2],
      [0.2, 0.2, 0.6],
    ];
    const r = solveMarkov({ matrix: machineMatrix, initial: [0, 0, 1], steps: 30 });
    expect(r.stationary![0]!).toBeCloseTo(40 / 69, 9);
    expect(r.stationary![1]!).toBeCloseTo(18 / 69, 9);
    expect(r.stationary![2]!).toBeCloseTo(11 / 69, 9);
    expect(r.convergedAt).toBe(29);
    expect(r.returnTimes![0]!).toBeCloseTo(69 / 40, 8);
    expect(r.returnTimes![2]!).toBeCloseTo(69 / 11, 8);
    expect(applyTransition(machineMatrix, [0, 0, 1])).toEqual([0.2, 0.2, 0.6]);
    expect(r.final[0]!).toBeCloseTo(40 / 69, 3);
  });

  it("periodic and reducible chains", () => {
    const cycle = solveMarkov({ matrix: [[0, 1], [1, 0]], initial: [1, 0], steps: 10 });
    expect(cycle.uniqueStationary).toBe(true);
    expect(cycle.stationary).toEqual([0.5, 0.5]);
    expect(cycle.periodic).toBe(true);
    expect(cycle.period).toBe(2);
    expect(cycle.convergedAt).toBeNull();
    expect(cycle.returnTimes).toEqual([2, 2]);
    expect(cycle.final).toEqual([1, 0]);
    expect(cycle.history[1]!.distribution).toEqual([0, 1]);

    // 可约吸收链：两个吸收态 → 平稳分布不唯一
    const absorbing = solveMarkov({
      matrix: [
        [1, 0, 0],
        [0, 1, 0],
        [0.4, 0.6, 0],
      ],
      initial: [0, 0, 1],
      steps: 10,
    });
    expect(absorbing.uniqueStationary).toBe(false);
    expect(absorbing.stationary).toBeNull();
    expect(absorbing.irreducible).toBe(false);
    expect(absorbing.period).toBeNull();
    expect(absorbing.returnTimes).toBeNull();
    expect(absorbing.final).toEqual([0.4, 0.6, 0]);
    expect(absorbing.convergedAt).toBeNull();

    // 单向吸收链：状态 1 吸收、状态 0 瞬态 → 唯一平稳分布
    const drift = solveMarkov({ matrix: [[0.5, 0.5], [0, 1]], initial: [1, 0], steps: 30 });
    expect(drift.uniqueStationary).toBe(true);
    expect(drift.stationary![0]!).toBeCloseTo(0, 12);
    expect(drift.stationary![1]!).toBeCloseTo(1, 12);
    expect(drift.irreducible).toBe(false);
    expect(drift.returnTimes).toBeNull();
    expect(drift.convergedAt).not.toBeNull();
  });

  it("four-state random walk has symmetric stationary weights", () => {
    const r = solveMarkov({
      matrix: [
        [0.5, 0.5, 0, 0],
        [0.2, 0.6, 0.2, 0],
        [0, 0.2, 0.6, 0.2],
        [0, 0, 0.5, 0.5],
      ],
      initial: [1, 0, 0, 0],
      steps: 40,
    });
    expect(r.stationary![0]!).toBeCloseTo(1 / 7, 9);
    expect(r.stationary![1]!).toBeCloseTo(5 / 14, 9);
    expect(r.stationary![2]!).toBeCloseTo(5 / 14, 9);
    expect(r.stationary![3]!).toBeCloseTo(1 / 7, 9);
    expect(r.convergedAt).toBe(34);
    expect(r.returnTimes![0]!).toBeCloseTo(7, 8);
    expect(r.returnTimes![1]!).toBeCloseTo(2.8, 8);
  });

  it("validates matrix, initial distribution and steps", () => {
    expect(() => solveMarkov({ matrix: [[0.5, 0.4], [0.5, 0.5]], initial: [1, 0], steps: 5 })).toThrow("input");
    expect(() => solveMarkov({ matrix: [[0.5, 0.5, 0], [0.5, 0.5, 0]], initial: [1, 0], steps: 5 })).toThrow("input");
    expect(() => solveMarkov({ matrix: [[1]], initial: [1], steps: 5 })).toThrow("input");
    expect(() => solveMarkov({ matrix: [[0.5, 0.5], [0.5, 0.5]], initial: [1, 0], steps: 0 })).toThrow("input");
    expect(() => solveMarkov({ matrix: [[0.5, 0.5], [0.5, 0.5]], initial: [1, 0], steps: 501 })).toThrow("input");
    expect(() => solveMarkov({ matrix: [[1.1, -0.1], [0.5, 0.5]], initial: [1, 0], steps: 5 })).toThrow("input");
    expect(() => solveMarkov({ matrix: [[0.5, 0.5], [0.5, 0.5]], initial: [1, 0, 0], steps: 5 })).toThrow("input");
    expect(() => solveMarkov({ matrix: [[0.5, 0.5], [0.5, 0.5]], initial: [0.4, 0.4], steps: 5 })).toThrow("input");
  });
});
