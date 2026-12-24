import { describe, expect, it } from "vitest";
import {
  DYNASTIES,
  MINORITY_GROUPS,
  ZODIAC_BRANCHES,
  ZODIAC_KEYS,
  ZODIAC_RELATION_GROUPS,
  formatDynastyPeriod,
  formatYear,
  searchDynasties,
  searchMinorities,
  zodiacFromYear,
  zodiacRelations,
} from "./index";

describe("Chinese zodiac relations", () => {
  it("maps years and branches to the twelve animals", () => {
    expect(ZODIAC_KEYS).toHaveLength(12);
    expect(Object.keys(ZODIAC_BRANCHES)).toHaveLength(12);
    expect(zodiacFromYear(2024)).toBe("dragon");
    expect(zodiacFromYear(2025)).toBe("snake");
    expect(zodiacFromYear(2020)).toBe("rat");
    expect(zodiacFromYear(1990)).toBe("horse");
    expect(zodiacFromYear(1900)).toBe("rat");
    expect(() => zodiacFromYear(Number.NaN)).toThrow("year");
  });

  it("computes harmony, clash, harm and punishment relations", () => {
    expect(zodiacRelations("rat", "ox")).toEqual(["liuhe"]);
    expect(zodiacRelations("ox", "rat")).toEqual(["liuhe"]);
    expect(zodiacRelations("rat", "monkey")).toEqual(["sanhe"]);
    expect(zodiacRelations("monkey", "dragon")).toEqual(["sanhe"]);
    expect(zodiacRelations("rat", "horse")).toEqual(["chong"]);
    expect(zodiacRelations("rat", "goat")).toEqual(["hai"]);
    expect(zodiacRelations("rat", "rabbit")).toEqual(["xing"]);
    expect(zodiacRelations("tiger", "snake")).toEqual(["hai", "xing"]);
    expect(zodiacRelations("ox", "goat")).toEqual(["chong", "xing"]);
    expect(zodiacRelations("dragon", "rooster")).toEqual(["liuhe"]);
    expect(zodiacRelations("dragon", "dog")).toEqual(["chong"]);
    expect(zodiacRelations("rooster", "dog")).toEqual(["hai"]);
    expect(zodiacRelations("rat", "rat")).toEqual([]);
    expect(zodiacRelations("rat", "tiger")).toEqual([]);
    expect(ZODIAC_RELATION_GROUPS).toHaveLength(5);
    expect(ZODIAC_RELATION_GROUPS.find((group) => group.key === "sanhe")?.triples).toHaveLength(4);
  });
});

describe("Chinese dynasties timeline", () => {
  it("stores a chronological, searchable list", () => {
    expect(DYNASTIES.length).toBeGreaterThanOrEqual(24);
    expect(new Set(DYNASTIES.map((item) => item.id)).size).toBe(DYNASTIES.length);
    expect(DYNASTIES[0]).toMatchObject({ id: "xia", start: -2070, approx: true });
    expect(DYNASTIES.find((item) => item.id === "qin")).toMatchObject({
      name: "秦",
      start: -221,
      end: -207,
      capital: "咸阳",
      present: "陕西咸阳",
    });
    expect(DYNASTIES.find((item) => item.id === "tang")).toMatchObject({ start: 618, end: 907, capital: "长安" });
    expect(DYNASTIES.find((item) => item.id === "prc")?.end).toBeNull();
    expect(searchDynasties("唐").map((item) => item.name)).toContain("唐");
    expect(searchDynasties("长安").map((item) => item.id)).toEqual(expect.arrayContaining(["han-west", "sui", "tang"]));
    expect(searchDynasties("朱元璋").map((item) => item.id)).toEqual(["ming"]);
    expect(searchDynasties("")).toHaveLength(DYNASTIES.length);
    expect(searchDynasties("不存在")).toEqual([]);
  });

  it("formats years and periods", () => {
    expect(formatYear(-221)).toBe("前221");
    expect(formatYear(618)).toBe("618");
    expect(formatDynastyPeriod({ start: -2070, end: -1600, approx: true })).toBe("约前2070 — 前1600");
    expect(formatDynastyPeriod({ start: 1636, end: 1912, approx: false })).toBe("1636 — 1912");
    expect(formatDynastyPeriod({ start: 1949, end: null, approx: false })).toBe("1949 — 至今");
  });
});

describe("ethnic minority distribution data", () => {
  it("lists all 55 minority groups with regions", () => {
    expect(MINORITY_GROUPS).toHaveLength(55);
    expect(new Set(MINORITY_GROUPS.map((item) => item.name)).size).toBe(55);
    expect(MINORITY_GROUPS.every((item) => item.name.endsWith("族") && item.regions.length > 0)).toBe(true);
    expect(MINORITY_GROUPS.find((item) => item.name === "维吾尔族")?.regions).toEqual(["新疆"]);
    expect(MINORITY_GROUPS.find((item) => item.name === "壮族")?.regions).toContain("广西");
    expect(MINORITY_GROUPS.find((item) => item.name === "基诺族")?.regions).toEqual(["云南"]);
    const yunnan = searchMinorities("云南").map((item) => item.name);
    expect(yunnan).toEqual(expect.arrayContaining(["傣族", "白族", "纳西族", "哈尼族", "基诺族"]));
    expect(searchMinorities("赫哲族").map((item) => item.name)).toEqual(["赫哲族"]);
    expect(searchMinorities("黑龙江").map((item) => item.name)).toEqual(expect.arrayContaining(["赫哲族", "鄂伦春族", "达斡尔族"]));
    expect(searchMinorities("")).toHaveLength(55);
    expect(searchMinorities("不存在族")).toEqual([]);
  });
});
