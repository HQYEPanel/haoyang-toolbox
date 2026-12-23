import { describe, expect, it } from "vitest";
import { checkEan, checkImei, parsePhone } from "./codes";
import { parseTravelId } from "./travelid";
import { validateFapiao } from "./fapiao";
import { ADCODE_COUNT, lookupAdcode } from "./adcode";
import { areaRowCount, lookupAreaCode } from "./areacode";
import { lookupPostal, postalRowCount } from "./postal";
import { HOTLINE_ITEMS, hotlineDisplayName, searchHotlines } from "./hotline";
import { paintNeed, shiftDays } from "./plans";

describe("code validators", () => {
  it("validates EAN-13, EAN-8 and UPC-A", () => {
    expect(checkEan("6901234567892")).toEqual({ kind: "ean13", compact: "6901234567892", valid: true, check: "2" });
    expect(checkEan("96385074")).toEqual({ kind: "ean8", compact: "96385074", valid: true, check: "4" });
    expect(checkEan("036000291452")).toEqual({ kind: "upc", compact: "036000291452", valid: true, check: "2" });
    expect(checkEan("4006381333932").valid).toBe(false);
    expect(() => checkEan("123")).toThrow("invalid");
  });

  it("validates IMEI with Luhn and exposes TAC", () => {
    expect(checkImei("490154203237518")).toEqual({
      compact: "490154203237518",
      valid: true,
      check: "8",
      tac: "49015420",
    });
    expect(checkImei("490154203237519").valid).toBe(false);
    expect(() => checkImei("123")).toThrow("invalid");
  });

  it("maps phone prefixes to carriers", () => {
    expect(parsePhone("13800138000")).toEqual({ valid: true, number: "13800138000", carrier: "mobile", prefix: "138" });
    expect(parsePhone("19912345678").carrier).toBe("telecom");
    expect(parsePhone("17012345678").carrier).toBe("virtual");
    expect(parsePhone("12345")).toEqual({ valid: false, number: "12345", carrier: "unknown", prefix: "" });
  });

  it("recognizes travel document formats in order", () => {
    const passport = parseTravelId("E12345678");
    expect(passport.kind).toBe("passport");
    expect(passport.details).toContainEqual({ labelKey: "format", valueKey: "passportLetter8" });
    expect(parseTravelId("C12345678").kind).toBe("hkmo");
    expect(parseTravelId("AB1234567").details).toContainEqual({ labelKey: "format", valueKey: "passportTwoLetter7" });
    expect(parseTravelId("12345678").kind).toBe("twCompatriot");
    expect(parseTravelId("L12345678").kind).toBe("twPermit");
    expect(parseTravelId("C12345678").number).toBe("C12345678");
    expect(() => parseTravelId("!!")).toThrow("invalid");
  });

  it("checks invoice code and number combinations", () => {
    expect(validateFapiao("044031800111", "12345678")).toMatchObject({ ok: true, summaryKey: "okPaper" });
    expect(validateFapiao("", "24312000000000000000")).toMatchObject({ ok: true, summaryKey: "okDigital" });
    expect(validateFapiao("24312000000000000000", "")).toMatchObject({ ok: true, summaryKey: "okDigital" });
    expect(validateFapiao("", "12345678")).toMatchObject({ ok: false, summaryKey: "needCode" });
    expect(validateFapiao("123", "12345678")).toMatchObject({ ok: false, summaryKey: "mismatch" });
    expect(validateFapiao("", "  ")).toMatchObject({ ok: false, summaryKey: "empty" });
  });
});

describe("local lookup datasets", () => {
  it("looks up adcodes by code and name", () => {
    expect(ADCODE_COUNT).toBeGreaterThan(3000);
    const code = lookupAdcode("440300", 3);
    expect(code.ok).toBe(true);
    expect(code.hits[0]).toEqual({ code: "440300", name: "深圳市", path: "广东省 / 深圳市", level: "city" });
    expect(lookupAdcode("深圳", 3).hits[0]?.code).toBe("440300");
    expect(lookupAdcode("44", 5).hits.map((hit) => hit.code)).toEqual(["440000", "440100", "440200", "440300", "440400"]);
    expect(lookupAdcode("zzz").ok).toBe(false);
  });

  it("looks up telephone area codes", () => {
    expect(areaRowCount()).toBe(350);
    expect(lookupAreaCode("010")).toEqual({
      ok: true,
      mode: "code",
      query: "010",
      primary: "010",
      hits: [{ code: "010", name: "北京市" }],
    });
    expect(lookupAreaCode("深圳").primary).toBe("0755");
    expect(lookupAreaCode("755").hits[0]).toEqual({ code: "0755", name: "深圳市" });
  });

  it("looks up postal codes by zip and place name", () => {
    expect(postalRowCount()).toBe(2876);
    const zip = lookupPostal("100010");
    expect(zip.mode).toBe("zip");
    expect(zip.hits[0]).toEqual({ zip: "100010", name: "东城区", city: "北京市", province: "北京市" });
    const names = lookupPostal("南山").hits.map((hit) => hit.zip);
    expect(names).toContain("518000");
    expect(lookupPostal("zzzz").ok).toBe(false);
  });

  it("searches hotlines with localized names and categories", () => {
    expect(HOTLINE_ITEMS).toHaveLength(37);
    expect(hotlineDisplayName(HOTLINE_ITEMS[0]!, "en-US")).toBe("Government service hotline");
    expect(hotlineDisplayName(HOTLINE_ITEMS[0]!, "zh-TW")).toBe("政務服務便民熱線");
    expect(searchHotlines("10086").map((item) => item.number)).toEqual(["10086"]);
    expect(searchHotlines("", "bank")).toHaveLength(13);
    expect(searchHotlines("", "all")).toHaveLength(37);
  });
});

describe("shift and paint", () => {
  it("cycles a work/rest pattern from a start date", () => {
    const rows = shiftDays(new Date(2026, 8, 1), ["work", "work", "rest"], 7);
    expect(rows.map((row) => row.kind)).toEqual(["work", "work", "rest", "work", "work", "rest", "work"]);
    expect(rows[0]?.date.getDate()).toBe(1);
    expect(rows[6]?.date.getDate()).toBe(7);
    expect(() => shiftDays(new Date(2026, 8, 1), [], 7)).toThrow("invalid");
    expect(() => shiftDays(new Date(2026, 8, 1), ["work"], 3)).toThrow("invalid");
  });

  it("estimates paint liters and cans", () => {
    expect(paintNeed({ area: 40, coats: 2, coverage: 10, waste: 10, can: 5 })).toEqual({ liters: 8.8, cans: 2 });
    expect(paintNeed({ area: 100, coats: 2, coverage: 8, waste: 0, can: 5 }).cans).toBe(5);
    expect(() => paintNeed({ area: 0, coats: 2, coverage: 10, waste: 10, can: 5 })).toThrow("invalid");
  });
});
