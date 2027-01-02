import { describe, expect, it } from "vitest";
import { highlightJson } from "./json-highlight";

describe("highlightJson", () => {
  it("按类型切分键、字符串、数字、布尔、null 与标点", () => {
    const r = highlightJson('{"name":"昊炀","age":30,"ok":true,"nothing":null,"list":[1,2.5,-300]}', 0);
    expect(r.ok).toBe(true);
    expect(r.text).toBe('{"name":"昊炀","age":30,"ok":true,"nothing":null,"list":[1,2.5,-300]}');
    expect(r.lines).toHaveLength(1);
    const kinds = r.lines[0]!.tokens.map((t) => `${t.kind}:${t.text}`);
    expect(kinds).toContain(`key:"name"`);
    expect(kinds).toContain(`string:"昊炀"`);
    expect(kinds).toContain("number:30");
    expect(kinds).toContain("boolean:true");
    expect(kinds).toContain("null:null");
    expect(kinds).toContain("punct:{");
    expect(kinds).toContain("number:-300");
    expect(r.stats).toEqual({ lines: 1, keys: 5, strings: 1, numbers: 4, booleans: 1, nulls: 1 });
  });

  it("2 空格与 4 空格缩进分多行，压缩模式单行", () => {
    const r2 = highlightJson('{"a":{"b":1}}', 2);
    expect(r2.lines.map((l) => l.tokens.map((t) => t.text).join("")).join("\n")).toBe('{\n  "a": {\n    "b": 1\n  }\n}');
    expect(r2.stats!.lines).toBe(5);
    const r4 = highlightJson('{"a":{"b":1}}', 4);
    expect(r4.text).toBe('{\n    "a": {\n        "b": 1\n    }\n}');
    const r0 = highlightJson('{"a":{"b":1}}', 0);
    expect(r0.lines).toHaveLength(1);
    expect(r0.text).toBe('{"a":{"b":1}}');
  });

  it("保留字符串中的 HTML 字符与转义，不生成 HTML", () => {
    const r = highlightJson('{"html":"<b>&\\"x\\"</b>","nl":"a\\nb"}', 0);
    expect(r.ok).toBe(true);
    const stringTokens = r.lines[0]!.tokens.filter((t) => t.kind === "string").map((t) => t.text);
    expect(stringTokens[0]).toBe('"<b>&\\"x\\"</b>"');
    expect(stringTokens[1]).toBe('"a\\nb"');
  });

  it("根为数组或标量也能着色", () => {
    const arr = highlightJson("[1,2,3]", 2);
    expect(arr.ok).toBe(true);
    expect(arr.lines.map((l) => l.tokens.map((t) => t.text).join("")).join("\n")).toBe("[\n  1,\n  2,\n  3\n]");
    const scalar = highlightJson('"hi"', 2);
    expect(scalar.ok).toBe(true);
    expect(scalar.lines[0]!.tokens).toEqual([{ kind: "string", text: '"hi"' }]);
    const num = highlightJson("42", 0);
    expect(num.lines[0]!.tokens).toEqual([{ kind: "number", text: "42" }]);
  });

  it("空输入、非法 JSON 与超长输入返回错误码", () => {
    expect(highlightJson("   ")).toMatchObject({ ok: false, error: "empty" });
    const bad = highlightJson("{bad");
    expect(bad.ok).toBe(false);
    expect(bad.error).toBe("invalid");
    expect(bad.message && bad.message.length > 0).toBe(true);
    expect(bad.lines).toEqual([]);
    expect(highlightJson("1".repeat(2_000_001))).toMatchObject({ ok: false, error: "too-large" });
  });
});
