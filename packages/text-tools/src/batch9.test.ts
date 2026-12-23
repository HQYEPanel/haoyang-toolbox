import { describe, expect, it } from "vitest";
import {
  fromRoman,
  inspectChars,
  loremText,
  normalizeEmail,
  obfuscateText,
  stripHtml,
  toNato,
  toRoman,
  toSlug,
} from "./index";

describe("loremText 占位假文", () => {
  it("generates paragraphs and clamps the count", () => {
    const two = loremText(2);
    expect(two.split("\n\n")).toHaveLength(2);
    expect(two.startsWith("Lorem ipsum dolor sit amet")).toBe(true);
    expect(two).toContain("Sed do eiusmod tempor");
    expect(loremText(0).split("\n\n")).toHaveLength(1);
    expect(loremText(Number.NaN).split("\n\n")).toHaveLength(1);
    expect(loremText(50).split("\n\n")).toHaveLength(12);
  });
});

describe("toSlug 网址别名", () => {
  it("pinyinizes Chinese and normalizes punctuation", () => {
    expect(toSlug("汉字转拼音 Hello World!")).toBe("han-zi-zhuan-pin-yin-hello-world");
    expect(toSlug("Hello, World! 2026")).toBe("hello-world-2026");
    expect(toSlug("  --A__B--  ")).toBe("a-b");
    expect(toSlug("你好")).toBe("ni-hao");
    expect(toSlug("!!!")).toBe("");
    expect(toSlug("汉".repeat(120)).length).toBeLessThanOrEqual(180);
  });
});

describe("roman 罗马数字", () => {
  it("converts both ways and rejects malformed numerals", () => {
    expect(toRoman(2026)).toBe("MMXXVI");
    expect(toRoman(4)).toBe("IV");
    expect(toRoman(3999)).toBe("MMMCMXCIX");
    expect(fromRoman("mmxxvi")).toBe(2026);
    expect(fromRoman("MCMXCIV")).toBe(1994);
    expect(() => fromRoman("IIII")).toThrow("invalid");
    expect(() => fromRoman("ABC")).toThrow("invalid");
    expect(() => toRoman(0)).toThrow("range");
    expect(() => toRoman(4000)).toThrow("range");
    expect(() => toRoman(1.5)).toThrow("range");
  });
});

describe("toNato 电话拼读", () => {
  it("spells letters and digits, turning whitespace into slashes", () => {
    expect(toNato("A1 b?")).toBe("Alfa One / Bravo ?");
    expect(toNato("haoyang")).toBe("Hotel Alfa Oscar Yankee Alfa November Golf");
    expect(toNato("")).toBe("");
  });
});

describe("normalizeEmail 邮箱规范化", () => {
  it("folds case and applies Gmail dot / plus rules", () => {
    expect(normalizeEmail("Ada.Lovelace+news@gmail.com")).toEqual({
      email: "ada.lovelace+news@gmail.com",
      local: "ada.lovelace+news",
      domain: "gmail.com",
      tag: "news",
      canonical: "adalovelace@gmail.com",
    });
    expect(normalizeEmail("User.Name+tag@Example.COM").canonical).toBe("user.name@example.com");
    expect(normalizeEmail("User.Name+tag@Example.COM").tag).toBe("tag");
    expect(normalizeEmail("a.b@googlemail.com").canonical).toBe("ab@gmail.com");
    expect(normalizeEmail("plain@example.com").tag).toBe("");
    for (const bad of ["a@b", "@x.com", "a b@c.com", "", "user@"]) {
      expect(() => normalizeEmail(bad)).toThrow("invalid");
    }
  });
});

describe("obfuscateText 文本打码", () => {
  it("masks the middle of words and keeps separators", () => {
    expect(obfuscateText("张三 13800138000 ada@example.com")).toBe("张* 1*********0 a*a@e*****e.c*m");
    expect(obfuscateText("A")).toBe("*");
    expect(obfuscateText("12345")).toBe("1***5");
  });
});

describe("stripHtml 去掉网页标签", () => {
  it("strips tags, scripts, styles and decodes common entities", () => {
    const out = stripHtml('<p>欢迎来到 <strong>昊炀</strong>。<a href="#">打开</a></p><script>alert(1)</script>');
    expect(out).toBe("欢迎来到 昊炀。 打开");
    expect(out).not.toContain("alert");
    expect(stripHtml("A &amp; B&nbsp;&lt;tag&gt; &#20013;&#x6587;")).toBe("A & B <tag> 中文");
    expect(stripHtml("<style>.a{color:red}</style><div>ok</div>")).toBe("ok");
  });
});

describe("inspectChars 字符码位", () => {
  it("lists code point, decimal and UTF-8 bytes", () => {
    const rows = inspectChars("A中 ");
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ index: 0, char: "A", hex: "U+0041", dec: "65", utf8: "41" });
    expect(rows[1]).toMatchObject({ index: 1, char: "中", hex: "U+4E2D", dec: "20013", utf8: "e4 b8 ad" });
    expect(rows[2]).toMatchObject({ index: 2, char: "␣", hex: "U+0020", dec: "32", utf8: "20" });
    expect(inspectChars("😀")[0]).toMatchObject({ hex: "U+1F600", dec: "128512", utf8: "f0 9f 98 80" });
    expect(inspectChars("a".repeat(250))).toHaveLength(200);
  });
});
