import { describe, expect, it } from "vitest";
import {
  acSize,
  bloodChildren,
  calcLease,
  calcParcel,
  calcParking,
  calcPowerBill,
  calcTrip,
  dewPoint,
  fuelEconomy,
  heatIndex,
  houseShare,
  monthlyGoal,
  ovulationPlan,
  scaleRecipe,
  tileNeed,
  windChill,
} from "./life-extra";

describe("batch 12 · 生活杂项估算", () => {
  it("合租分摊", () => {
    expect(houseShare({ rent: 4500, water: 80, electric: 220, gas: 60, net: 100, people: 3 })).toEqual({
      total: 4960,
      perPerson: 4960 / 3,
      people: 3,
    });
    expect(() => houseShare({ rent: 4500, water: 0, electric: 0, gas: 0, net: 0, people: 0 })).toThrow("invalid");
    expect(() => houseShare({ rent: -1, water: 0, electric: 0, gas: 0, net: 0, people: 2 })).toThrow("invalid");
  });

  it("血型遗传", () => {
    expect(bloodChildren("A", "B", "+", "-")).toEqual({ abo: ["A", "B", "AB", "O"], rh: ["+", "-"] });
    expect(bloodChildren("B", "A", "-", "-")).toEqual({ abo: ["A", "B", "AB", "O"], rh: ["-"] });
    expect(bloodChildren("O", "O", "-", "-")).toEqual({ abo: ["O"], rh: ["-"] });
    expect(bloodChildren("AB", "A", "+", "+")).toEqual({ abo: ["A", "B", "AB"], rh: ["+", "-"] });
    // @ts-expect-error 非法血型
    expect(() => bloodChildren("C", "A", "+", "+")).toThrow("invalid");
  });

  it("排卵期", () => {
    const r = ovulationPlan(new Date(2026, 8, 1), 28);
    expect(r.next).toEqual(new Date(2026, 8, 29, 12));
    expect(r.ovulation).toEqual(new Date(2026, 8, 15, 12));
    expect(r.fertileFrom).toEqual(new Date(2026, 8, 10, 12));
    expect(r.fertileTo).toEqual(new Date(2026, 8, 19, 12));
    expect(r.periodEnd).toEqual(new Date(2026, 8, 5, 12));
    expect(() => ovulationPlan(new Date(2026, 8, 1), 20)).toThrow("invalid");
    expect(() => ovulationPlan(new Date("x"), 28)).toThrow("invalid");
  });

  it("油耗计算", () => {
    expect(fuelEconomy(500, 40, 8)).toEqual({ per100: 8, perKm: 0.64, total: 320 });
    expect(fuelEconomy(500, 40, Number.NaN)).toEqual({ per100: 8, perKm: null, total: null });
    expect(() => fuelEconomy(0, 40, 8)).toThrow("invalid");
    expect(() => fuelEconomy(500, 0, 8)).toThrow("invalid");
  });

  it("阶梯电费", () => {
    expect(calcPowerBill({ kwh: 350, cap1: 240, cap2: 400, price1: 0.55, price2: 0.6, price3: 0.85 })).toEqual({
      q1: 240,
      q2: 110,
      q3: 0,
      cost1: 132,
      cost2: 66,
      cost3: 0,
      total: 198,
    });
    const high = calcPowerBill({ kwh: 500, cap1: 240, cap2: 400, price1: 0.5, price2: 0.6, price3: 0.8 });
    expect(high.q3).toBe(100);
    expect(high.cost3).toBe(80);
    expect(high.total).toBeCloseTo(120 + 96 + 80, 6);
    expect(() => calcPowerBill({ kwh: 100, cap1: 400, cap2: 240, price1: 0.5, price2: 0.6, price3: 0.8 })).toThrow("invalid");
  });

  it("快递体积重", () => {
    expect(calcParcel({ length: 40, width: 30, height: 20, kg: 2, divisor: 6000 })).toEqual({
      volume: 24000,
      volumetric: 4,
      actual: 2,
      chargeable: 4,
    });
    const heavy = calcParcel({ length: 10, width: 10, height: 10, kg: 5, divisor: 6000 });
    expect(heavy.chargeable).toBe(5);
    expect(() => calcParcel({ length: 0, width: 10, height: 10, kg: 1, divisor: 6000 })).toThrow("invalid");
  });

  it("租房费用", () => {
    expect(calcLease({ rent: 4500, deposit: 1, agency: 1 })).toEqual({
      depositPay: 4500,
      agencyPay: 4500,
      first: 13500,
      yearly: 54000,
    });
    expect(() => calcLease({ rent: 50, deposit: 1, agency: 1 })).toThrow("invalid");
  });

  it("出行油费", () => {
    expect(calcTrip({ km: 320, per100: 7.5, price: 7.8 })).toEqual({ liters: 24, cost: 187.2 });
    expect(() => calcTrip({ km: 320, per100: 1, price: 7.8 })).toThrow("invalid");
  });

  it("停车费", () => {
    expect(calcParking({ minutes: 90, free: 15, rate: 8, unit: 15, cap: 80 })).toEqual({ fee: 10, billable: 75, blocks: 5 });
    expect(calcParking({ minutes: 10, free: 15, rate: 8, unit: 15, cap: 0 })).toEqual({ fee: 0, billable: 0, blocks: 0 });
    const capped = calcParking({ minutes: 300, free: 0, rate: 10, unit: 30, cap: 20 });
    expect(capped.fee).toBe(20);
    const uncapped = calcParking({ minutes: 300, free: 0, rate: 10, unit: 30, cap: 0 });
    expect(uncapped.fee).toBe(50);
    expect(() => calcParking({ minutes: 90, free: 0, rate: 8, unit: 0, cap: 0 })).toThrow("invalid");
  });

  it("空调匹数", () => {
    expect(acSize(22)).toEqual({ hp: 1.5, watts: 3300, btu: 12100 });
    expect(acSize(9)).toEqual({ hp: 1, watts: 1350, btu: 4950 });
    expect(acSize(80)).toEqual({ hp: 5, watts: 12000, btu: 44000 });
    expect(() => acSize(4)).toThrow("invalid");
    expect(() => acSize(121)).toThrow("invalid");
  });

  it("瓷砖用量", () => {
    expect(tileNeed({ length: 4, width: 3.5, tileW: 60, tileH: 60, waste: 10 })).toEqual({ area: 14, pieces: 43 });
    expect(tileNeed({ length: 4, width: 3.5, tileW: 60, tileH: 60, waste: 0 }).pieces).toBe(39);
    expect(() => tileNeed({ length: 4, width: 3.5, tileW: 0, tileH: 60, waste: 10 })).toThrow("invalid");
  });

  it("食谱缩放", () => {
    expect(scaleRecipe("面粉 200 克\n牛奶 250 毫升\n鸡蛋 2 个", 2, 4)).toBe("面粉 400 克\n牛奶 500 毫升\n鸡蛋 4 个");
    expect(scaleRecipe("糖 3 勺 盐 1.5 克", 4, 2)).toBe("糖 1.5 勺 盐 0.75 克");
    expect(() => scaleRecipe("   ", 2, 4)).toThrow("invalid");
    expect(() => scaleRecipe("面粉 200 克", 0.1, 4)).toThrow("invalid");
  });

  it("体感温度", () => {
    const hot = heatIndex(32, 70);
    expect(hot.hiC).toBeCloseTo(40.409, 3);
    expect(hot.hiF).toBeCloseTo(104.737, 2);
    expect(hot.band).toBe("danger");
    const warm = heatIndex(26, 70);
    expect(warm.hiC).toBeCloseTo(26.242, 3);
    expect(warm.hiF).toBeCloseTo(79.235, 2);
    expect(warm.band).toBe("caution");
    expect(heatIndex(40, 90).band).toBe("extremeDanger");
    expect(() => heatIndex(60, 50)).toThrow("invalid");
  });

  it("风寒指数", () => {
    const cold = windChill(-5, 25);
    expect(cold.feels).toBeCloseTo(-12.335, 2);
    expect(cold.applicable).toBe(true);
    expect(windChill(15, 25)).toEqual({ feels: 15, applicable: false });
    expect(windChill(-5, 3)).toEqual({ feels: -5, applicable: false });
    expect(() => windChill(-5, 200)).toThrow("invalid");
  });

  it("露点温度", () => {
    expect(dewPoint(22, 60).dew).toBeCloseTo(13.87, 2);
    expect(dewPoint(22, 100).dew).toBeCloseTo(22, 1);
    expect(() => dewPoint(22, 5)).toThrow("invalid");
  });

  it("存款目标", () => {
    const r = monthlyGoal({ goal: 50000, months: 12, rate: 1.5 });
    expect(r.payment).toBeCloseTo(4138.098, 2);
    expect(r.months).toBe(12);
    expect(r.total).toBeCloseTo(49657.18, 1);
    expect(monthlyGoal({ goal: 12000, months: 12, rate: 0 })).toEqual({ payment: 1000, months: 12, total: 12000 });
    expect(() => monthlyGoal({ goal: 50000, months: 0, rate: 1.5 })).toThrow("invalid");
  });
});
