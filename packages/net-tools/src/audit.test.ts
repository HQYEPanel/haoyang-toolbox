import { describe, expect, it } from "vitest";
import { parseIpv4, parseSubnet } from "./ipv4";
import { ipv4InCidr } from "./rdap";
import { weatherTheme } from "./weather";
import { classifyIp, isIpv6Literal } from "./ip-info";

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

  it("validates full IPv6 group structure and rejects malformed literals", () => {
    for (const good of [
      "::",
      "::1",
      "1::",
      "2001:db8::1",
      "2001:0db8:0000:0000:0000:ff00:0042:8329",
      "1:2:3:4:5:6:7:8",
      "1:2:3:4:5:6:7::",
      "::ffff:192.168.1.1",
      "1:2:3:4:5:6:192.168.1.1",
    ]) {
      expect(classifyIp(good), good).toBe("IPv6");
    }
    for (const bad of [
      "1:2:3:4:5:6:7:8:9",
      "1:2:3::4:5:6:7:8",
      "::1:2:3:4:5:6:7:8",
      "1:2:3:4:5:6:7::8",
      "12345::1",
      "8::8::1",
      "192.168.1.1::",
      "::ffff:192.168.1.999",
      "1:2:",
      ":1:2:3:4:5:6:7",
    ]) {
      expect(classifyIp(bad), bad).toBe("");
    }
    expect(isIpv6Literal("2001:db8::1")).toBe(true);
    expect(isIpv6Literal("1:2:3")).toBe(false);
  });
});
