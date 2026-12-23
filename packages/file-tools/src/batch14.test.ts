import { describe, expect, it } from "vitest";
import {
  chmodOctal,
  chmodSymbolic,
  drawOne,
  flipCoin,
  fontUnits,
  octalToChmod,
  parseUrlParts,
  randomColors,
  randomInts,
  rollDice,
} from "./web-dev";
import { domainToAscii, domainToUnicode, punycodeDecode, punycodeEncode } from "./punycode";
import { DEFAULT_MASK_TYPES, maskText } from "./text-mask";

describe("batch 14 · 字号、权限、网址、脱敏、Punycode 与随机小工具", () => {
  it("字号换算", () => {
    expect(fontUnits(16, "px", 16)).toEqual({ px: 16, pt: 12, em: 1, rem: 1 });
    expect(fontUnits(12, "pt", 16)).toEqual({ px: 16, pt: 12, em: 1, rem: 1 });
    expect(fontUnits(1.5, "em", 16)).toEqual({ px: 24, pt: 18, em: 1.5, rem: 1.5 });
    expect(() => fontUnits(0, "px", 16)).toThrow("invalid");
    expect(() => fontUnits(16, "px", 4)).toThrow("invalid");
  });

  it("文件权限", () => {
    const user = { r: true, w: true, x: true };
    const group = { r: true, w: false, x: true };
    const other = { r: true, w: false, x: false };
    expect(chmodOctal(user, group, other)).toBe("754");
    expect(chmodSymbolic(user, group, other)).toBe("-rwxr-xr--");
    expect(octalToChmod("755")).toEqual({
      user: { r: true, w: true, x: true },
      group: { r: true, w: false, x: true },
      other: { r: true, w: false, x: true },
    });
    expect(octalToChmod("000")).toEqual({
      user: { r: false, w: false, x: false },
      group: { r: false, w: false, x: false },
      other: { r: false, w: false, x: false },
    });
    expect(() => octalToChmod("888")).toThrow("invalid");
  });

  it("网址拆解", () => {
    expect(parseUrlParts("example.com/a?x=1&y=2#top")).toEqual({
      href: "https://example.com/a?x=1&y=2#top",
      protocol: "https:",
      host: "example.com",
      hostname: "example.com",
      port: "443",
      pathname: "/a",
      search: "?x=1&y=2",
      hash: "#top",
      origin: "https://example.com",
      query: [
        { key: "x", value: "1" },
        { key: "y", value: "2" },
      ],
    });
    const http = parseUrlParts("http://localhost:8080/path");
    expect(http.port).toBe("8080");
    expect(http.origin).toBe("http://localhost:8080");
    expect(() => parseUrlParts("")).toThrow("empty");
  });

  it("Punycode 域名", () => {
    expect(domainToAscii("例子.测试")).toBe("xn--fsqu00a.xn--0zwm56d");
    expect(domainToUnicode("xn--fsqu00a.xn--0zwm56d")).toBe("例子.测试");
    expect(punycodeEncode("münchen")).toBe("mnchen-3ya");
    expect(punycodeDecode("mnchen-3ya")).toBe("münchen");
    expect(domainToAscii("www.例子.com")).toBe("www.xn--fsqu00a.com");
  });

  it("文本脱敏", () => {
    const masked = maskText(
      "电话 13800138000 邮箱 test@example.com 身份证 110101199001011234 卡 6222021234567890123",
      DEFAULT_MASK_TYPES,
    );
    expect(masked).toBe("电话 138****8000 邮箱 te***@example.com 身份证 110***********1234 卡 6222***********0123");
    expect(maskText("13800138000", { ...DEFAULT_MASK_TYPES, phone: false })).toBe("13800138000");
    expect(maskText("hello", DEFAULT_MASK_TYPES)).toBe("hello");
    expect(maskText("a@b.co", DEFAULT_MASK_TYPES)).toBe("a***@b.co");
  });

  it("随机颜色与随机数", () => {
    const colors = randomColors(5);
    expect(colors).toHaveLength(5);
    expect(colors.every((hex) => /^#[0-9a-f]{6}$/.test(hex))).toBe(true);
    expect(randomColors(0)).toHaveLength(1);
    expect(randomColors(99)).toHaveLength(24);

    const unique = randomInts(1, 10, 5, true);
    expect(unique).toHaveLength(5);
    expect(new Set(unique).size).toBe(5);
    expect(unique.every((n) => Number.isInteger(n) && n >= 1 && n <= 10)).toBe(true);
    const all = randomInts(-3, -3, 3, false);
    expect(all).toEqual([-3, -3, -3]);
    expect(() => randomInts(1, 3, 4, true)).toThrow("unique");
    expect(() => randomInts(1, 10, 201, false)).toThrow("count");
    expect(() => randomInts(10, 1, 1, false)).toThrow("invalid");
  });

  it("抛硬币、掷骰子与名单抽签", () => {
    expect(["heads", "tails"]).toContain(flipCoin());
    for (let i = 0; i < 20; i += 1) {
      const roll = rollDice(6);
      expect(roll).toBeGreaterThanOrEqual(1);
      expect(roll).toBeLessThanOrEqual(6);
    }
    expect(drawOne("看电影\n\n出去走走\n")).toMatch(/^(看电影|出去走走)$/);
    expect(drawOne("  \n ")).toBe("");
  });
});
