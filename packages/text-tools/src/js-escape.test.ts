import { describe, expect, it } from "vitest";
import { jsEscape, jsUnescape } from "./js-escape";

describe("jsEscape", () => {
  it("保留安全字符并编码空格、符号与 ASCII", () => {
    expect(jsEscape("a b@c*_+-./")).toBe("a%20b@c*_+-./");
    expect(jsEscape("100%")).toBe("100%25");
    expect(jsEscape("line1\nline2")).toBe("line1%0Aline2");
    expect(jsEscape("A=1&2")).toBe("A%3D1%262");
  });

  it("非 ASCII 字符按 UTF-16 码元编码为 %uXXXX（含代理对）", () => {
    expect(jsEscape("你好", )).toBe("%u4F60%u597D");
    expect(jsEscape("😀")).toBe("%uD83D%uDE00");
    expect(jsEscape("é")).toBe("%E9");
  });
});

describe("jsUnescape", () => {
  it("还原 %XX 与 %uXXXX", () => {
    expect(jsUnescape("%u4F60%u597D%20%41")).toBe("你好 A");
    expect(jsUnescape("%uD83D%uDE00")).toBe("😀");
    expect(jsUnescape("%e4%f6")).toBe("äö");
  });

  it("非法或不完整的转义保持原样", () => {
    expect(jsUnescape("%zz%u12%u1234")).toBe("%zz%u12\u1234");
    expect(jsUnescape("abc%")).toBe("abc%");
    expect(jsUnescape("")).toBe("");
  });

  it("与 jsEscape 往返一致", () => {
    const sample = "昊炀工具箱 v1.0\nA B? = 100% 你好 😀";
    expect(jsUnescape(jsEscape(sample))).toBe(sample);
  });
});
