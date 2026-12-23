import { describe, expect, it } from "vitest";
import { identifyExpress, normalizeExpressId } from "./express";
import { pxPerMm } from "./plans";
import { metronomeMs, midiToFreq, PIANO_KEYS } from "./sound";

describe("sound", () => {
  it("builds 25 keys from C4 to C6 with keyboard mapping", () => {
    expect(PIANO_KEYS).toHaveLength(25);
    expect(PIANO_KEYS[0]).toEqual({ midi: 60, name: "C4", black: false, kbd: "z" });
    expect(PIANO_KEYS[1]).toEqual({ midi: 61, name: "C#4", black: true, kbd: "s" });
    expect(PIANO_KEYS[24]).toEqual({ midi: 84, name: "C6", black: false, kbd: "i" });
    expect(PIANO_KEYS.filter((key) => key.black)).toHaveLength(10);
    expect(new Set(PIANO_KEYS.map((key) => key.kbd)).size).toBe(25);
  });

  it("converts midi notes to frequencies", () => {
    expect(midiToFreq(69)).toBe(440);
    expect(midiToFreq(60)).toBeCloseTo(261.6255653, 6);
    expect(midiToFreq(81)).toBeCloseTo(880, 6);
  });

  it("clamps bpm into 40-240 and never below 200ms", () => {
    expect(metronomeMs(120)).toBe(500);
    expect(metronomeMs(40)).toBe(1500);
    expect(metronomeMs(240)).toBe(250);
    expect(metronomeMs(300)).toBe(250);
    expect(metronomeMs(Number.NaN)).toBe(500);
  });
});

describe("express", () => {
  it("normalizes spaces, hyphens and case", () => {
    expect(normalizeExpressId(" sf 1234-5678-9012-3 ")).toBe("SF1234567890123");
    expect(normalizeExpressId("ea123456789cn")).toBe("EA123456789CN");
  });

  it("identifies explicit prefixes with high confidence", () => {
    expect(identifyExpress("SF1234567890123").matches).toEqual([
      { id: "sf", nameKey: "sf", confidence: "high" },
    ]);
    expect(identifyExpress("EA123456789CN").matches).toEqual([
      { id: "ems", nameKey: "ems", confidence: "high", noteKey: "emsNote" },
    ]);
    expect(identifyExpress("YT1234567890").matches.map((m) => m.id)).toEqual(["yt"]);
  });

  it("sorts numeric heuristics by confidence and dedupes carriers", () => {
    const twelve = identifyExpress("123456789012");
    expect(twelve.number).toBe("123456789012");
    expect(twelve.matches.map((m) => `${m.id}:${m.confidence}`)).toEqual(["sf:medium"]);
    const thirteen = identifyExpress("1991234567890");
    expect(thirteen.matches.map((m) => `${m.id}:${m.confidence}`)).toEqual(["yd:medium", "ems:medium", "jd:low"]);
    expect(identifyExpress("ZZ12345678").matches).toEqual([]);
  });

  it("rejects empty and malformed ids", () => {
    expect(() => identifyExpress("   ")).toThrow("empty");
    expect(() => identifyExpress("abc")).toThrow("invalid");
    expect(() => identifyExpress("SF!123456789")).toThrow("invalid");
  });
});

describe("pxPerMm", () => {
  it("converts ppi within 50-800", () => {
    expect(pxPerMm(96)).toBeCloseTo(3.779527559, 8);
    expect(pxPerMm(50)).toBeCloseTo(1.968503937, 8);
    expect(() => pxPerMm(49)).toThrow("invalid");
    expect(() => pxPerMm(Number.NaN)).toThrow("invalid");
  });
});
