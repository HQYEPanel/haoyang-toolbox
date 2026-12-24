import { describe, expect, it } from "vitest";
import { parseIpv4, parseSubnet } from "./ipv4";
import { ipv4InCidr } from "./rdap";
import { weatherTheme } from "./weather";
import { classifyIp } from "./ip-info";

describe("weather theme ranges", () => {
  it("treats 80-82 as rain and 71-77 / 85-86 as snow", () => {
    expect(weatherTheme(80)).toBe("rain");
    expect(weatherTheme(81)).toBe("rain");
    expect(weatherTheme(82)).toBe("rain");
    expect(weatherTheme(71)).toBe("snow");
    expect(weatherTheme(77)).toBe("snow");
    expect(weatherTheme(85)).toBe("snow");
    expect(weatherTheme(86)).toBe("snow");
    expect(weatherTheme(95)).toBe("storm");
  });
});

describe("ipv4 literal validation", () => {
  it("rejects malformed octets instead of coercing them", () => {
    expect(() => parseIpv4("1..2.3")).toThrow("invalid");
    expect(() => parseIpv4("1e2.1.1.1")).toThrow("invalid");
    expect(() => parseIpv4("+1.2.3.4")).toThrow("invalid");
    expect(() => parseIpv4("192.168.1.256")).toThrow("invalid");
    expect(() => parseIpv4("192.168.1.1.5")).toThrow("invalid");
    expect(parseIpv4("192.168.1.1")).toBe(0xc0a80101);
    expect(parseSubnet("192.168.1.10/24").hosts).toBe(254);
  });

  it("rejects invalid ip literals in ipv4InCidr", () => {
    expect(ipv4InCidr("8.8.8.8", "8.8.8.0/24")).toBe(true);
    expect(ipv4InCidr("8.8.4.4", "8.8.8.0/24")).toBe(false);
    expect(ipv4InCidr("example.com", "8.8.8.0/24")).toBe(false);
    expect(ipv4InCidr("8.8.8", "8.8.8.0/24")).toBe(false);
    expect(ipv4InCidr("8.8.8.999", "8.8.8.0/24")).toBe(false);
  });
});

describe("classifyIp validation", () => {
  it("rejects octets above 255 and malformed IPv6 literals", () => {
    expect(classifyIp("192.168.1.1")).toBe("IPv4");
    expect(classifyIp("2400:3200::1")).toBe("IPv6");
    expect(classifyIp("::1")).toBe("IPv6");
    expect(classifyIp("1:2")).toBe("");
    expect(classifyIp("abc:def")).toBe("");
    expect(classifyIp("zzzz::1")).toBe("");
    expect(classifyIp("1:::2")).toBe("");
    expect(classifyIp("1.2.3")).toBe("");
    expect(classifyIp("192.168.1.256")).toBe("");
    expect(classifyIp("")).toBe("");
  });
});
