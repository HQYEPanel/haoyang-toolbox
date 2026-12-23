import { describe, expect, it } from "vitest";
import { FX_CODES, parseFxRate } from "./fx";

describe("fx", () => {
  it("parses a rate and date from the currency-api payload", () => {
    const payload = { date: "2026-12-23", usd: { cny: 7.1234, jpy: 156.78 } };
    expect(parseFxRate(payload, "USD", "CNY")).toEqual({ rate: 7.1234, date: "2026-12-23" });
    expect(parseFxRate(payload, "usd", "JPY")).toEqual({ rate: 156.78, date: "2026-12-23" });
    expect(parseFxRate({ usd: { cny: 7 } }, "USD", "CNY").date).toBe("—");
  });

  it("throws pair for missing, non-numeric or non-positive rates", () => {
    expect(() => parseFxRate({}, "USD", "CNY")).toThrow("pair");
    expect(() => parseFxRate({ usd: { cny: "7" } }, "USD", "CNY")).toThrow("pair");
    expect(() => parseFxRate({ usd: { cny: 0 } }, "USD", "CNY")).toThrow("pair");
    expect(() => parseFxRate(null, "USD", "CNY")).toThrow("pair");
  });

  it("ships 12 default currency codes", () => {
    expect(FX_CODES).toHaveLength(12);
    expect(FX_CODES).toContain("CNY");
    expect(FX_CODES).toContain("USD");
  });
});
