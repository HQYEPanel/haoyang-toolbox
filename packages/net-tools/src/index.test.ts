import { describe, expect, it } from "vitest";
import {
  basicAuthHeader,
  expandIpv4Range,
  formatIpv4,
  parseIpv4,
  parseSubnet,
  randomIpv6Ula,
  randomMac,
  randomPorts,
} from "./index";

describe("parseIpv4 / formatIpv4", () => {
  it("converts between dotted IPv4 and integer", () => {
    expect(parseIpv4("8.8.8.8")).toBe(134744072);
    expect(parseIpv4("0.0.0.0")).toBe(0);
    expect(parseIpv4("255.255.255.255")).toBe(4294967295);
    expect(formatIpv4(134744072)).toBe("8.8.8.8");
    expect(formatIpv4(0xffffffff)).toBe("255.255.255.255");
  });

  it("rejects malformed addresses", () => {
    expect(() => parseIpv4("256.1.1.1")).toThrowError("invalid");
    expect(() => parseIpv4("1.2.3")).toThrowError("invalid");
    expect(() => parseIpv4("a.b.c.d")).toThrowError("invalid");
  });
});

describe("parseSubnet", () => {
  it("computes network, broadcast, mask, range and host count", () => {
    expect(parseSubnet("192.168.1.10/24")).toEqual({
      ip: "192.168.1.10",
      prefix: 24,
      cidr: "192.168.1.0/24",
      network: "192.168.1.0",
      broadcast: "192.168.1.255",
      mask: "255.255.255.0",
      wildcard: "0.0.0.255",
      first: "192.168.1.1",
      last: "192.168.1.254",
      hosts: 254,
    });
  });

  it("accepts dotted masks", () => {
    const info = parseSubnet("10.0.0.5 255.255.255.0");
    expect(info.cidr).toBe("10.0.0.0/24");
    expect(parseSubnet("172.16.3.9/255.255.240.0").prefix).toBe(20);
    expect(parseSubnet("172.16.3.9/255.255.240.0").network).toBe("172.16.0.0");
  });

  it("handles /31, /32 and /0 edge cases", () => {
    expect(parseSubnet("192.168.1.1/31")).toMatchObject({ first: "192.168.1.0", last: "192.168.1.1", hosts: 2 });
    expect(parseSubnet("192.168.1.1/31").cidr).toBe("192.168.1.0/31");
    expect(parseSubnet("192.168.1.1/32")).toMatchObject({ hosts: 1, first: "192.168.1.1", last: "192.168.1.1" });
    expect(parseSubnet("1.2.3.4/0")).toMatchObject({ cidr: "0.0.0.0/0", mask: "0.0.0.0", hosts: 4294967294 });
  });

  it("rejects invalid masks and prefixes", () => {
    expect(() => parseSubnet("10.0.0.1 255.0.255.0")).toThrowError("invalid");
    expect(() => parseSubnet("10.0.0.1/33")).toThrowError("invalid");
    expect(() => parseSubnet("10.0.0.1")).toThrowError("invalid");
  });
});

describe("expandIpv4Range", () => {
  it("collapses aligned ranges into CIDR blocks", () => {
    expect(expandIpv4Range("192.168.1.0", "192.168.1.255")).toEqual(["192.168.1.0/24"]);
    expect(expandIpv4Range("10.0.0.0", "10.0.0.3")).toEqual(["10.0.0.0/30"]);
    expect(expandIpv4Range("192.168.0.0", "192.168.1.255")).toEqual(["192.168.0.0/23"]);
    expect(expandIpv4Range("192.168.1.1", "192.168.1.1")).toEqual(["192.168.1.1/32"]);
    expect(expandIpv4Range("0.0.0.0", "255.255.255.255")).toEqual(["0.0.0.0/0"]);
  });

  it("splits unaligned ranges and caps the list length", () => {
    expect(expandIpv4Range("192.168.1.1", "192.168.1.6")).toEqual([
      "192.168.1.1/32",
      "192.168.1.2/31",
      "192.168.1.4/31",
      "192.168.1.6/32",
    ]);
    expect(expandIpv4Range("10.0.0.0", "10.255.255.255")).toEqual(["10.0.0.0/8"]);
    expect(expandIpv4Range("1.0.0.5", "1.255.255.250").length).toBeLessThanOrEqual(64);
  });

  it("throws on reversed or invalid addresses", () => {
    expect(() => expandIpv4Range("10.0.0.5", "10.0.0.1")).toThrowError("order");
    expect(() => expandIpv4Range("bad", "10.0.0.1")).toThrowError("invalid");
  });
});

describe("random generators", () => {
  it("generates locally administered unicast MAC addresses", () => {
    const list = randomMac(5);
    expect(list).toHaveLength(5);
    for (const mac of list) {
      expect(mac).toMatch(/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/);
      const firstByte = parseInt(mac.slice(0, 2), 16);
      expect(firstByte & 0x02).toBe(2);
      expect(firstByte & 0x01).toBe(0);
    }
    expect(randomMac(100)).toHaveLength(20);
    expect(randomMac(0)).toHaveLength(1);
  });

  it("generates an RFC 4193 ULA /48 prefix", () => {
    const ula = randomIpv6Ula();
    expect(ula.prefix).toMatch(/^fd[0-9a-f]{2}:[0-9a-f]{4}:[0-9a-f]{4}::\/48$/);
    expect(ula.prefix.startsWith(ula.network)).toBe(true);
    expect(ula.first).toBe(`${ula.network}1`);
  });

  it("generates distinct sorted ports in range", () => {
    const ports = randomPorts(8, 49152, 65535);
    expect(ports).toHaveLength(8);
    expect(new Set(ports).size).toBe(8);
    expect([...ports].sort((a, b) => a - b)).toEqual(ports);
    for (const port of ports) {
      expect(port).toBeGreaterThanOrEqual(49152);
      expect(port).toBeLessThanOrEqual(65535);
    }
    expect(randomPorts(50, 80, 82)).toEqual([80, 81, 82]);
    expect(() => randomPorts(5, 0, 100)).toThrowError("invalid");
    expect(() => randomPorts(5, 100, 70000)).toThrowError("invalid");
  });
});

describe("basicAuthHeader", () => {
  it("builds the Authorization header (ASCII and UTF-8)", () => {
    const auth = basicAuthHeader("ada", "secret");
    expect(auth.token).toBe("YWRhOnNlY3JldA==");
    expect(auth.value).toBe("Basic YWRhOnNlY3JldA==");
    expect(auth.header).toBe("Authorization: Basic YWRhOnNlY3JldA==");
    // “昊:c” 的 UTF-8 Basic 令牌
    expect(basicAuthHeader("昊", "c").value).toBe(`Basic ${Buffer.from("昊:c", "utf8").toString("base64")}`);
  });
});
