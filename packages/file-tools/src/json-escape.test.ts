import { describe, expect, it } from "vitest";
import { escapeJsonText, unescapeJsonText } from "./json-escape";

describe("escapeJsonText", () => {
  it("压缩并转义 JSON 为带引号的字符串字面量", () => {
    const input = '{\n  "name": "昊炀",\n  "ok": true,\n  "list": [1, 2]\n}';
    const r = escapeJsonText(input);
    expect(r.ok).toBe(true);
    expect(r.text).toBe('"{\\"name\\":\\"昊炀\\",\\"ok\\":true,\\"list\\":[1,2]}"');
  });

  it("转义换行、制表符等控制字符", () => {
    const r = escapeJsonText('{"s": "a\\nb\\tc\\u0001"}');
    expect(r.ok).toBe(true);
    expect(r.text).toBe('"{\\"s\\":\\"a\\\\nb\\\\tc\\\\u0001\\"}"');
    // 反转义回来仍是合法 JSON，且还原出换行与制表符
    const back = unescapeJsonText(r.text);
    expect(back.ok).toBe(true);
    expect(JSON.parse(back.text).s).toBe("a\nb\tc\u0001");
  });

  it("支持标量 JSON 与数组", () => {
    expect(escapeJsonText(" 123 ").text).toBe('"123"');
    expect(escapeJsonText('"hi"').text).toBe('"\\"hi\\""');
    expect(escapeJsonText("[1,2]").text).toBe('"[1,2]"');
  });

  it("空输入、非法 JSON、超长输入返回错误码", () => {
    expect(escapeJsonText("  ")).toMatchObject({ ok: false, error: "empty" });
    expect(escapeJsonText("{bad")).toMatchObject({ ok: false, error: "invalid" });
    expect(escapeJsonText("1".repeat(1_000_001))).toMatchObject({ ok: false, error: "too-large" });
  });
});

describe("unescapeJsonText", () => {
  it("还原标准转义与 Unicode / 十六进制转义", () => {
    const r = unescapeJsonText('"a\\"b\\\\c\\/d\\n\\u4f60\\u597d\\x41"');
    expect(r.ok).toBe(true);
    expect(r.text).toBe('a"b\\c/d\n你好A');
  });

  it("接受单引号或没有引号的转义文本", () => {
    expect(unescapeJsonText("'a\\nb'").text).toBe("a\nb");
    expect(unescapeJsonText("a\\tb").text).toBe("a\tb");
    expect(unescapeJsonText('{"a":1}')).toEqual({ ok: true, text: '{"a":1}' });
  });

  it("反转义后可再次解析为 JSON", () => {
    const original = { a: [1, "x\ny"], b: { c: "中文" } };
    const escaped = escapeJsonText(JSON.stringify(original, null, 2));
    expect(escaped.ok).toBe(true);
    const back = unescapeJsonText(escaped.text);
    expect(back.ok).toBe(true);
    expect(JSON.parse(back.text)).toEqual(original);
  });

  it("非法转义、截断的 \\u 与空输入报错", () => {
    expect(unescapeJsonText("abc\\")).toMatchObject({ ok: false, error: "invalid" });
    expect(unescapeJsonText('"\\u12"')).toMatchObject({ ok: false, error: "invalid" });
    expect(unescapeJsonText('"\\xG1"')).toMatchObject({ ok: false, error: "invalid" });
    expect(unescapeJsonText('"\\q"')).toMatchObject({ ok: false, error: "invalid" });
    expect(unescapeJsonText("")).toMatchObject({ ok: false, error: "empty" });
  });
});
