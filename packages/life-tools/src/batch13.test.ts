import { describe, expect, it } from "vitest";
import {
  calcFuelTrip,
  calcHeartRate,
  calcWorktime,
  contrastRatio,
  curtainNeed,
  dueFromLmp,
  getJiaqi,
  luggageFee,
  numberStats,
  oneRepMax,
  paperPixels,
  passwordStrength,
  splitByParts,
  splitCash,
  wallpaperNeed,
  wcagLabel,
  wordCount,
} from "./life-misc";

describe("batch 13 · 生活杂项与文本小工具", () => {
  it("窗帘布", () => {
    const r = curtainNeed({ windowW: 2.4, drop: 2.6, fullness: 2, fabricW: 2.8 });
    expect(r.widths).toBe(2);
    expect(r.metres).toBeCloseTo(5.6, 6);
    expect(() => curtainNeed({ windowW: 0.1, drop: 2, fullness: 2, fabricW: 2.8 })).toThrow("invalid");
  });

  it("壁纸用量", () => {
    expect(wallpaperNeed({ length: 4, width: 3.5, height: 2.7, waste: 10 })).toEqual({ wall: 40.5, rolls: 9 });
    expect(() => wallpaperNeed({ length: 4, width: 3.5, height: 1, waste: 10 })).toThrow("invalid");
  });

  it("一次最大力量", () => {
    const r = oneRepMax(60, 8);
    expect(r.epley).toBeCloseTo(76, 6);
    expect(r.brzycki).toBeCloseTo(74.4827586, 5);
    expect(r.reps).toBe(8);
    expect(oneRepMax(60, 1)).toEqual({ epley: 60, brzycki: 60, reps: 1 });
    expect(() => oneRepMax(60, 21)).toThrow("invalid");
  });

  it("数字统计", () => {
    expect(numberStats("88 92 76 81 95")).toEqual({ count: 5, sum: 432, avg: 86.4, median: 88, min: 76, max: 95 });
    expect(numberStats("10, 20, -5 1.5")).toEqual({ count: 4, sum: 26.5, avg: 6.625, median: 5.75, min: -5, max: 20 });
    expect(() => numberStats("没有数字")).toThrow("invalid");
  });

  it("按份分钱", () => {
    expect(splitByParts(3000, "3:2:1")).toEqual([
      { index: 1, part: 3, share: 1500 },
      { index: 2, part: 2, share: 1000 },
      { index: 3, part: 1, share: 500 },
    ]);
    expect(splitByParts(1000, "3 1").map((r) => r.share)).toEqual([750, 250]);
    expect(() => splitByParts(1000, "3")).toThrow("invalid");
    expect(() => splitByParts(1000, "1,0")).toThrow("invalid");
  });

  it("行李额", () => {
    expect(luggageFee({ allow: 23, current: 26.5, extra: 200 })).toEqual({ over: 3.5, fee: 700 });
    expect(luggageFee({ allow: 23, current: 20, extra: 200 })).toEqual({ over: 0, fee: 0 });
    expect(() => luggageFee({ allow: 23, current: 20, extra: -1 })).toThrow("invalid");
  });

  it("预产期", () => {
    const lmp = new Date(2026, 0, 1);
    const r = dueFromLmp(lmp, new Date(2026, 2, 1));
    expect(r.due).toEqual(new Date(2026, 9, 8, 12));
    expect(r.elapsed).toBe(59);
    expect(r.remaining).toBe(221);
    expect(r.weeks).toBe(8);
    expect(r.weekDays).toBe(3);
    expect(dueFromLmp(lmp, lmp)).toMatchObject({ elapsed: 0, remaining: 280, weeks: 0, weekDays: 0 });
    expect(() => dueFromLmp(lmp, new Date(2025, 11, 1))).toThrow("future");
  });

  it("心率区间", () => {
    const r = calcHeartRate(30);
    expect(r.max).toBe(190);
    expect(r.rest).toBe(0);
    expect(r.z1).toEqual({ lo: 95, hi: 114 });
    expect(r.z5).toEqual({ lo: 171, hi: 190 });
    const k = calcHeartRate(30, 60);
    expect(k.rest).toBe(60);
    expect(k.z1).toEqual({ lo: 125, hi: 138 });
    expect(k.z5).toEqual({ lo: 177, hi: 190 });
    expect(() => calcHeartRate(9)).toThrow("invalid");
    expect(() => calcHeartRate(30, 20)).toThrow("invalid");
  });

  it("工时统计", () => {
    expect(calcWorktime({ start: "09:00", end: "18:00", breakMin: 60, days: 1 })).toEqual({
      perDay: 8,
      hours: 8,
      overtime: 0,
      days: 1,
    });
    expect(calcWorktime({ start: "22:00", end: "06:00", breakMin: 30, days: 5 })).toEqual({
      perDay: 7.5,
      hours: 37.5,
      overtime: 0,
      days: 5,
    });
    const ot = calcWorktime({ start: "09:00", end: "21:00", breakMin: 60, days: 2 });
    expect(ot.perDay).toBe(11);
    expect(ot.hours).toBe(22);
    expect(ot.overtime).toBe(6);
    expect(() => calcWorktime({ start: "9", end: "18:00", breakMin: 0, days: 1 })).toThrow("invalid");
  });

  it("钞票拆分", () => {
    const r = splitCash(186.7);
    expect(r.notes).toBe(9);
    expect(r.rows).toEqual([
      { label: "100", count: 1 },
      { label: "50", count: 1 },
      { label: "20", count: 1 },
      { label: "10", count: 1 },
      { label: "5", count: 1 },
      { label: "1", count: 1 },
      { label: "0.5", count: 1 },
      { label: "0.1", count: 2 },
    ]);
    expect(splitCash(0.1)).toEqual({ rows: [{ label: "0.1", count: 1 }], notes: 1 });
    expect(() => splitCash(0)).toThrow("invalid");
  });

  it("纸张尺寸", () => {
    const a4 = paperPixels(210, 297, 300);
    expect(a4.mmW).toBe(210);
    expect(a4.inchW).toBeCloseTo(8.2677, 3);
    expect(a4.pxW).toBe(2480);
    expect(a4.pxH).toBe(3508);
    const letter = paperPixels(215.9, 279.4, 96);
    expect(letter.inchW).toBeCloseTo(8.5, 6);
    expect(letter.pxW).toBe(816);
    expect(letter.pxH).toBe(1056);
    expect(() => paperPixels(210, 297, 10)).toThrow("invalid");
  });

  it("法定假期天数", () => {
    expect(getJiaqi("maternity")).toMatchObject({ nationalDays: 98, unit: "days" });
    expect(getJiaqi("maternity").provinceNotes?.length).toBe(3);
    expect(getJiaqi("annual")).toMatchObject({ nationalDays: null, unit: "see" });
    expect(getJiaqi("bereavement")).toMatchObject({ nationalDays: 1, unit: "days_range" });
    // @ts-expect-error 非法假别
    expect(() => getJiaqi("unknown")).toThrow("invalid");
  });

  it("油费花费", () => {
    expect(calcFuelTrip({ distanceKm: 300, litersPer100: 7.5, pricePerLiter: 8, roundTrip: false })).toEqual({
      distanceKm: 300,
      liters: 22.5,
      cost: 180,
      costPerKm: 0.6,
    });
    expect(calcFuelTrip({ distanceKm: 300, litersPer100: 7.5, pricePerLiter: 8, roundTrip: true })).toEqual({
      distanceKm: 600,
      liters: 45,
      cost: 360,
      costPerKm: 0.6,
    });
    expect(() => calcFuelTrip({ distanceKm: 0, litersPer100: 0, pricePerLiter: 8 })).toThrow("invalid");
    expect(() => calcFuelTrip({ distanceKm: -1, litersPer100: 7, pricePerLiter: 8 })).toThrow("invalid");
  });

  it("字数统计", () => {
    expect(wordCount("Hello world 你好\n第二行")).toEqual({ chars: 18, charsNoSpace: 15, words: 4, lines: 2, cjk: 5 });
    expect(wordCount("")).toEqual({ chars: 0, charsNoSpace: 0, words: 0, lines: 0, cjk: 0 });
  });

  it("颜色对比度", () => {
    expect(contrastRatio("#111111", "#ffffff")).toBeCloseTo(18.883, 3);
    expect(contrastRatio("#777", "#fff")).toBeCloseTo(4.478, 3);
    expect(wcagLabel(4.48)).toEqual({ aa: false, aaLarge: true, aaa: false, aaaLarge: false });
    expect(wcagLabel(4.5)).toEqual({ aa: true, aaLarge: true, aaa: false, aaaLarge: true });
    expect(wcagLabel(7)).toEqual({ aa: true, aaLarge: true, aaa: true, aaaLarge: true });
    expect(() => contrastRatio("zzz", "#fff")).toThrow("invalid");
  });

  it("密码强度", () => {
    expect(passwordStrength("abc")).toEqual({ score: 0, classes: 1, entropy: 14 });
    expect(passwordStrength("abcdefgh")).toEqual({ score: 1, classes: 1, entropy: 38 });
    expect(passwordStrength("Abcdefgh1234!")).toEqual({ score: 4, classes: 4, entropy: 85 });
    expect(passwordStrength("")).toEqual({ score: 0, classes: 0, entropy: 0 });
  });
});
