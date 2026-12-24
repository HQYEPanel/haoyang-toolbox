import { describe, expect, it } from "vitest";
import {
  COUNTRIES,
  ELEMENTS,
  ELEMENT_CATEGORIES,
  IPA_ITEMS,
  PLATE_NUMBERS,
  PLATE_PALETTES,
  actinides,
  digitMask,
  findElementConflicts,
  flagEmoji,
  generatePlate,
  ipaCount,
  ipaGroups,
  lanthanides,
  mainTableElements,
  normalizePlateAnswer,
  pickPlateRound,
  scorePlateTest,
  searchCountries,
  searchElements,
} from "./index";

describe("periodic table data", () => {
  it("contains 118 conflict-free elements with correct anchors", () => {
    expect(ELEMENTS).toHaveLength(118);
    expect(findElementConflicts()).toEqual([]);
    expect(ELEMENTS[0]).toMatchObject({ number: 1, symbol: "H", name: "氢", nameEn: "Hydrogen", mass: 1.008 });
    const gold = ELEMENTS.find((item) => item.symbol === "Au")!;
    expect(gold).toMatchObject({ number: 79, name: "金", period: 6, group: 11, category: "transition", mass: 196.97 });
    expect(ELEMENTS[117]).toMatchObject({ number: 118, symbol: "Og", nameEn: "Oganesson", group: 18 });
    expect(lanthanides()).toHaveLength(15);
    expect(actinides()).toHaveLength(15);
    expect(mainTableElements()).toHaveLength(88);
    const counts = ELEMENT_CATEGORIES.map((cat) => ELEMENTS.filter((item) => item.category === cat).length);
    expect(counts.reduce((a, b) => a + b, 0)).toBe(118);
    expect(ELEMENTS.filter((item) => item.category === "alkali")).toHaveLength(6);
    expect(ELEMENTS.filter((item) => item.category === "noble")).toHaveLength(7);
  });

  it("searches by symbol, Chinese name, English name, number and category", () => {
    expect(searchElements("氧").map((item) => item.symbol)).toEqual(["O"]);
    expect(searchElements("au").map((item) => item.symbol)).toEqual(["Au"]);
    expect(searchElements("8").map((item) => item.symbol)).toEqual(["O"]);
    expect(searchElements("german").map((item) => item.symbol)).toEqual(["Ge"]);
    expect(searchElements("", "halogen")).toHaveLength(6);
    expect(searchElements("a", "noble").map((item) => item.symbol)).toEqual(["Ar", "Rn", "Og"]);
    expect(searchElements("zzz")).toEqual([]);
  });
});

describe("world capitals data", () => {
  it("has a large, unique, searchable country list", () => {
    expect(COUNTRIES.length).toBeGreaterThanOrEqual(185);
    const codes = new Set(COUNTRIES.map((item) => item.code));
    expect(codes.size).toBe(COUNTRIES.length);
    expect(COUNTRIES.find((item) => item.name === "中国")).toMatchObject({ capital: "北京", code: "CN", continent: "asia" });
    expect(searchCountries("日本")).toEqual([
      { name: "日本", nameEn: "Japan", capital: "东京", capitalEn: "Tokyo", code: "JP", continent: "asia" },
    ]);
    expect(searchCountries("tokyo").map((item) => item.name)).toEqual(["日本"]);
    expect(searchCountries("华盛顿").map((item) => item.name)).toEqual(["美国"]);
    expect(searchCountries("", "europe").every((item) => item.continent === "europe")).toBe(true);
    expect(searchCountries("", "africa").length).toBeGreaterThan(50);
    expect(flagEmoji("CN")).toBe("🇨🇳");
    expect(flagEmoji("us")).toBe("🇺🇸");
    expect(flagEmoji("USA")).toBe("");
    expect(flagEmoji("1A")).toBe("");
  });
});

describe("English IPA chart data", () => {
  it("has 20 vowels and 28 consonants without duplicates", () => {
    expect(ipaCount("all")).toBe(48);
    expect(ipaCount("vowel")).toBe(20);
    expect(ipaCount("consonant")).toBe(28);
    expect(new Set(IPA_ITEMS.map((item) => item.symbol)).size).toBe(48);
    expect(ipaGroups("vowel").map((group) => group.kind)).toEqual(["monophthong", "diphthong"]);
    const groups = ipaGroups();
    expect(groups.flatMap((group) => group.items)).toHaveLength(48);
    expect(IPA_ITEMS.find((item) => item.symbol === "θ")).toMatchObject({ example: "think", kind: "fricative" });
  });
});

describe("color blind plate generator", () => {
  it("builds digit masks and deterministic dot plates", () => {
    const mask = digitMask("1");
    expect(mask).toMatchObject({ rows: 7, cols: 5 });
    expect(mask.cells.flat().filter(Boolean).length).toBeGreaterThan(5);
    expect(digitMask("12").cols).toBe(11);
    expect(digitMask("ab").cols).toBe(0);

    const palette = PLATE_PALETTES[0]!;
    const plate = generatePlate(12345, "8", palette, { size: 220 });
    const again = generatePlate(12345, "8", palette, { size: 220 });
    expect(plate).toEqual(again);
    expect(plate.length).toBeGreaterThan(300);
    for (const dot of plate) {
      expect(dot.x).toBeGreaterThanOrEqual(0);
      expect(dot.y).toBeGreaterThanOrEqual(0);
      expect(dot.x).toBeLessThanOrEqual(220);
      expect(dot.y).toBeLessThanOrEqual(220);
      expect(dot.color === palette.fg || palette.bg.includes(dot.color)).toBe(true);
    }
    const digitRatio = plate.filter((dot) => dot.digit).length / plate.length;
    expect(digitRatio).toBeGreaterThan(0.12);
    expect(digitRatio).toBeLessThan(0.45);
    expect(generatePlate(12345, "8", PLATE_PALETTES[1]!).filter((dot) => dot.digit).length).toBeGreaterThan(0);
  });

  it("normalizes answers, scores and picks deterministic rounds", () => {
    expect(normalizePlateAnswer(" ８ ")).toBe("8");
    expect(normalizePlateAnswer("看不清")).toBe("");
    expect(normalizePlateAnswer("1a2")).toBe("12");
    const score = scorePlateTest(["8", null, "6", "12"], ["8", "9", "6", "2"]);
    expect(score.correct).toBe(2);
    expect(score.total).toBe(4);
    expect(score.details.map((item) => item.ok)).toEqual([true, false, true, false]);
    const round = pickPlateRound(42, 6);
    expect(round).toEqual(pickPlateRound(42, 6));
    expect(round).toHaveLength(6);
    expect(new Set(round.map((item) => item.number)).size).toBe(6);
    expect(new Set(round.map((item) => item.palette.id)).size).toBe(6);
    expect(round.every((item) => (PLATE_NUMBERS as readonly string[]).includes(item.number))).toBe(true);
    expect(pickPlateRound(7, 99)).toHaveLength(PLATE_PALETTES.length);
  });
});
