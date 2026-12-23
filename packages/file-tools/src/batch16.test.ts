import { describe, expect, it } from "vitest";
import { lookupMacVendor, normalizeMac, ouiCount } from "./mac-oui";

describe("mac oui lookup", () => {
  it("normalizes and finds vendors in the bundled table", () => {
    expect(ouiCount()).toBe(510);
    expect(normalizeMac("00:1a:2b:3c:4d:5e")).toBe("001A2B3C4D5E");
    expect(lookupMacVendor("00:1A:2B:3C:4D:5E")).toEqual({
      mac: "001A2B3C4D5E",
      oui: "001A2B",
      vendor: "Ayecom",
      formatted: "00:1A:2B:3C:4D:5E",
    });
    expect(lookupMacVendor("001A2B")).toEqual({
      mac: "001A2B",
      oui: "001A2B",
      vendor: "Ayecom",
      formatted: "00:1A:2B",
    });
    expect(lookupMacVendor("525400123456").vendor).toBe("QEMU/KVM");
    expect(lookupMacVendor("FFFFFE112233").vendor).toBeNull();
  });

  it("rejects too short or odd-length inputs", () => {
    expect(() => lookupMacVendor("12")).toThrow("short");
    expect(() => lookupMacVendor("001A2B3C")).toThrow("length");
  });
});
