import { describe, expect, it } from "vitest";
import {
  buildMailto,
  buildVcard,
  colorHarmony,
  decodeSafelink,
  hslToHex,
  randomToken,
  stripTracking,
} from "./index";

describe("randomToken 随机令牌", () => {
  it("generates hex / base64url / alnum tokens of the requested length", () => {
    const hex = randomToken(32, "hex");
    expect(hex).toMatch(/^[0-9a-f]{32}$/);
    const b64 = randomToken(32, "base64url");
    expect(b64).toMatch(/^[A-Za-z0-9_-]{32}$/);
    const alnum = randomToken(32, "alnum");
    expect(alnum).toMatch(/^[A-Za-z0-9]{32}$/);
    expect(randomToken(13, "base64url")).toHaveLength(13);
    expect(randomToken(5, "hex")).toHaveLength(5);
    expect(randomToken(32, "hex")).not.toBe(hex);
  });

  it("clamps length into 4–128", () => {
    expect(randomToken(2, "hex")).toHaveLength(4);
    expect(randomToken(500, "alnum")).toHaveLength(128);
    expect(randomToken(Number.NaN, "base64url")).toHaveLength(32);
  });
});

describe("buildMailto 邮件链接", () => {
  it("builds a bare mailto and adds encoded parameters", () => {
    expect(buildMailto({ to: "hello@example.com", cc: "", bcc: "", subject: "", body: "" })).toBe(
      "mailto:hello@example.com",
    );
    const href = buildMailto({
      to: " hello@example.com ",
      cc: "a@b.com",
      bcc: "c@d.com",
      subject: "你好 世界",
      body: "第一行\n第二行",
    });
    expect(href.startsWith("mailto:hello@example.com?")).toBe(true);
    expect(href).toContain("%20");
    expect(href).not.toContain("+");
    const params = new URLSearchParams(href.split("?")[1]);
    expect(params.get("cc")).toBe("a@b.com");
    expect(params.get("bcc")).toBe("c@d.com");
    expect(params.get("subject")).toBe("你好 世界");
    expect(params.get("body")).toBe("第一行\n第二行");
    expect(() => buildMailto({ to: "  ", cc: "", bcc: "", subject: "", body: "" })).toThrow("empty");
  });
});

describe("stripTracking 去掉追踪参数", () => {
  it("removes common tracking parameters and keeps the rest", () => {
    expect(
      stripTracking("https://example.com/zh-CN?utm_source=wechat&utm_medium=social&fbclid=abc&page=2"),
    ).toBe("https://example.com/zh-CN?page=2");
    expect(stripTracking("example.com/p?a=1&utm_campaign=x&gclid=9#frag")).toBe("https://example.com/p?a=1#frag");
    expect(stripTracking("https://example.com/path?a=1")).toBe("https://example.com/path?a=1");
    expect(stripTracking("https://example.com/?utm_source=x")).toBe("https://example.com/");
    expect(stripTracking("https://example.com/?utm=1&x=2")).toBe("https://example.com/?x=2");
    expect(stripTracking("https://example.com/?id=1&mc_eid=2&spm=3")).toBe("https://example.com/?id=1");
    expect(() => stripTracking("")).toThrow("empty");
  });
});

describe("decodeSafelink 安全链接还原", () => {
  it("decodes url / u / q parameters including nested encoding", () => {
    expect(
      decodeSafelink(
        "https://nam06.safelinks.protection.outlook.com/?url=https%3A%2F%2Fexample.com%2Fzh-CN&data=05",
      ),
    ).toBe("https://example.com/zh-CN");
    expect(decodeSafelink("https://x.safelinks.protection.outlook.com/?url=https%253A%252F%252Fexample.com%252Fa")).toBe(
      "https://example.com/a",
    );
    expect(decodeSafelink("https://example.com/redirect?u=https%3A%2F%2Fexample.com%2F")).toBe("https://example.com/");
    expect(decodeSafelink("https://example.com/r?q=https%3A%2F%2Fexample.com%2Fq")).toBe("https://example.com/q");
  });

  it("rejects missing or non-http targets", () => {
    expect(() => decodeSafelink("https://example.com/?data=05")).toThrow("invalid");
    expect(() => decodeSafelink("https://example.com/?url=ftp%3A%2F%2Fexample.com")).toThrow("invalid");
    expect(() => decodeSafelink("  ")).toThrow("empty");
  });
});

describe("buildVcard 电子名片", () => {
  it("builds vCard 3.0 with CRLF and optional fields", () => {
    const out = buildVcard({
      name: "Ada Lovelace",
      org: "Haoyang",
      tel: "13800138000",
      email: "ada@example.com",
      url: "https://example.com/",
    });
    expect(out.split("\r\n")).toEqual([
      "BEGIN:VCARD",
      "VERSION:3.0",
      "FN:Ada Lovelace",
      "N:Ada Lovelace;;;;",
      "ORG:Haoyang",
      "TEL:13800138000",
      "EMAIL:ada@example.com",
      "URL:https://example.com/",
      "END:VCARD",
    ]);
    const minimal = buildVcard({ name: "Ada", org: "", tel: "", email: "", url: "" });
    expect(minimal.split("\r\n")).toEqual(["BEGIN:VCARD", "VERSION:3.0", "FN:Ada", "N:Ada;;;;", "END:VCARD"]);
    const escaped = buildVcard({ name: "Doe, John; A\\B", org: "", tel: "", email: "", url: "" });
    expect(escaped).toContain("FN:Doe\\, John\\; A\\\\B");
    expect(() => buildVcard({ name: "  ", org: "", tel: "", email: "", url: "" })).toThrow("empty");
  });
});

describe("colorHarmony 配色方案", () => {
  it("computes complementary, analogous, triadic and split colors", () => {
    const red = colorHarmony("#ff0000");
    expect(red).toEqual({
      base: "#ff0000",
      complementary: "#00ffff",
      analogous: ["#ff0080", "#ff8000"],
      triadic: ["#00ff00", "#0000ff"],
      split: ["#00ff80", "#007fff"],
    });
    expect(colorHarmony("#f00").base).toBe("#ff0000");
    const teal = colorHarmony("#2aa88f");
    expect(teal.base).toBe("#2aa88f");
    for (const value of [teal.complementary, ...teal.analogous, ...teal.triadic, ...teal.split]) {
      expect(value).toMatch(/^#[0-9a-f]{6}$/);
    }
    expect(colorHarmony("#808080").complementary).toBe("#808080");
    expect(hslToHex(0, 1, 0.5)).toBe("#ff0000");
    expect(() => colorHarmony("zzz")).toThrow("invalid");
    expect(() => colorHarmony("#12")).toThrow("invalid");
  });
});
