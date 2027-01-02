import { describe, expect, it } from "vitest";
import {
  JSFUCK_MAX_INPUT,
  obfuscateJs,
  wrapBase64,
  wrapHex,
  jsfuckEncode,
} from "./js-obfuscate";

function run(code: string): unknown {
  // eslint-disable-next-line no-eval
  return (0, eval)(code);
}

describe("jsfuckEncode", () => {
  it("编码结果只含六种字符且可以执行", () => {
    const encoded = obfuscateJs("return 1+1", { mode: "jsfuck" });
    expect(encoded.ok).toBe(true);
    expect(encoded.text).toMatch(/^[\[\]()!+]+$/);
    expect(run(encoded.text)).toBe(2);
    expect(encoded.length).toBe(encoded.text.length);
  });

  it("可执行更长的表达式与函数定义", () => {
    const src = "function add(a,b){return a+b} return add(2,3)";
    const encoded = jsfuckEncode(src, { wrapWithEval: true });
    expect(encoded).toMatch(/^[\[\]()!+]+$/);
    expect(run(encoded)).toBe(5);
  });

  it("未映射字符（引号、中文等）经转义后仍可执行", () => {
    const single = obfuscateJs("var a = 'ok'; return a", { mode: "jsfuck" });
    expect(single.ok).toBe(true);
    expect(single.text).toMatch(/^[\[\]()!+]+$/);
    expect(run(single.text)).toBe("ok");

    const unicode = obfuscateJs('var s = "你好，世界"; return s.length', { mode: "jsfuck" });
    expect(unicode.ok).toBe(true);
    expect(unicode.text).toMatch(/^[\[\]()!+]+$/);
    expect(run(unicode.text)).toBe(5);
  });

  it("wrapWithEval=false 时求值为源码字符串", () => {
    const encoded = jsfuckEncode("return 1+1", { wrapWithEval: false });
    expect(run(encoded)).toBe("return 1+1");
  });

  it("runInParentScope 在当前作用域 eval", () => {
    const encoded = jsfuckEncode("var obfScopeProbe = 7; obfScopeProbe", {
      wrapWithEval: true,
      runInParentScope: true,
    });
    expect(run(encoded + "; obfScopeProbe")).toBe(7);
  });
});

describe("wrapBase64 / wrapHex", () => {
  it("Base64 包装支持 UTF-8 与执行结果", () => {
    const wrapped = wrapBase64('var s = "你好"; s + "!"');
    expect(wrapped.startsWith('eval(decodeURIComponent(escape(atob("')).toBe(true);
    expect(run(wrapped)).toBe("你好!");
    expect(run(wrapBase64("1+2"))).toBe(3);
  });

  it("HEX 转义还原引号、换行与 Unicode", () => {
    const wrapped = wrapHex('"a\\nb" + "你好"');
    expect(run(wrapped)).toBe("a\nb你好");
    expect(run(wrapHex("6*7"))).toBe(42);
  });
});

describe("aaencode / jjencode", () => {
  it("AAEncode 输出可执行且结果正确", () => {
    const result = obfuscateJs('globalThis.__obfProbe = "你好" + (2 * 3);', { mode: "aaencode" });
    expect(result.ok).toBe(true);
    expect(result.text).not.toContain("globalThis.__obfProbe");
    run(result.text);
    expect((globalThis as unknown as { __obfProbe?: unknown }).__obfProbe).toBe("你好6");
  });

  it("JJEncode 输出可执行且结果正确", () => {
    const result = obfuscateJs('globalThis.__obfProbe2 = [1, 2, 3].map(function (n) { return n * n; }).join("-");', {
      mode: "jjencode",
    });
    expect(result.ok).toBe(true);
    expect(result.text.startsWith("$=~[];$=")).toBe(true);
    run(result.text);
    expect((globalThis as unknown as { __obfProbe2?: unknown }).__obfProbe2).toBe("1-4-9");
  });
});

describe("obfuscateJs 校验", () => {
  it("空输入与超长输入返回错误码", () => {
    expect(obfuscateJs("   ", { mode: "base64" })).toMatchObject({ ok: false, error: "empty" });
    const long = "a".repeat(JSFUCK_MAX_INPUT + 1);
    expect(obfuscateJs(long, { mode: "jsfuck" })).toMatchObject({ ok: false, error: "too-large" });
    expect(obfuscateJs(long, { mode: "base64" }).ok).toBe(true);
  });

  it("各模式返回长度", () => {
    for (const mode of ["jsfuck", "base64", "hex", "aaencode", "jjencode"] as const) {
      const result = obfuscateJs("var x = 1;", { mode });
      expect(result.ok).toBe(true);
      expect(result.length).toBe(result.text.length);
    }
  });
});
