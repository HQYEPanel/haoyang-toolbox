import { describe, expect, it } from "vitest";
import { evalMath } from "./math-eval";
import { formatXml, jsonToXml, xmlToJson } from "./xml";
import { diffJson } from "./json-diff";
import { buildCron } from "./cron-gen";

describe("evalMath", () => {
  it("evaluates arithmetic, precedence, parentheses and functions", () => {
    expect(evalMath("12 * (3 + 4)")).toBe("84");
    expect(evalMath("sqrt(16) + 2^3")).toBe("12");
    expect(evalMath("2 * pi")).toBe("6.28318530718");
    expect(evalMath("-3 + 5")).toBe("2");
    expect(evalMath("log(100) + abs(-2)")).toBe("4");
    expect(evalMath("10 % 3")).toBe("1");
  });

  it("uses × ÷ π aliases and reports errors", () => {
    expect(evalMath("6 × 7 ÷ 2")).toBe("21");
    expect(() => evalMath("1 / 0")).toThrow("divZero");
    expect(() => evalMath("")).toThrow("empty");
    expect(() => evalMath("2 / 0")).toThrow("divZero");
    expect(() => evalMath("2pi")).toThrow("invalid");
    expect(() => evalMath("sqrt(-1)")).toThrow("invalid");
    expect(() => evalMath("1 +")).toThrow("invalid");
    expect(() => evalMath("a".repeat(201))).toThrow("tooLong");
  });
});

describe("xml helpers", () => {
  it("formats nested XML with two-space indentation", () => {
    const out = formatXml("<root><item>hello</item><item>world</item></root>");
    expect(out).toBe("<root>\n  <item>\n    hello\n  </item>\n  <item>\n    world\n  </item>\n</root>\n");
    expect(formatXml("  ")).toBe("");
  });

  it("converts JSON to XML with declaration, attributes and #text", () => {
    expect(jsonToXml('{"hello":"world"}')).toBe(
      '<?xml version="1.0" encoding="UTF-8"?>\n<root>\n  <hello>\n    world\n  </hello>\n</root>\n',
    );
    const withAttr = jsonToXml('{"@id":"1","#text":"tea","tag":["a","b"]}', "item");
    expect(withAttr).toContain('<item id="1">');
    expect(withAttr).toContain("<tag>\n    a\n  </tag>");
    expect(withAttr).toContain("<tag>\n    b\n  </tag>");
    expect(withAttr).toContain("\n  tea\n");
    expect(() => jsonToXml("{bad")).toThrow();
  });

  it("reports invalid when DOMParser is unavailable (non-browser runtime)", () => {
    expect(() => xmlToJson("<root><a/></root>")).toThrow("invalid");
  });
});

describe("diffJson", () => {
  it("reports changed and added fields with paths", () => {
    const rows = diffJson('{"name":"Ada","age":36}', '{"name":"Ada","age":37,"city":"Paris"}');
    expect(rows).toEqual([
      { path: "$.age", kind: "changed", left: "36", right: "37" },
      { path: "$.city", kind: "added", left: "", right: '"Paris"' },
    ]);
  });

  it("handles arrays, removals and identical documents", () => {
    expect(diffJson("[1,2]", "[1,3,4]")).toEqual([
      { path: "$[1]", kind: "changed", left: "2", right: "3" },
      { path: "$[2]", kind: "added", left: "", right: "4" },
    ]);
    expect(diffJson('{"a":1,"b":2}', '{"a":1}')).toEqual([
      { path: "$.b", kind: "removed", left: "2", right: "" },
    ]);
    expect(diffJson('{"a":[1,{"b":true}]}', '{"a":[1,{"b":true}]}')).toEqual([]);
    expect(() => diffJson("{bad", "{}")).toThrow();
  });
});

describe("buildCron", () => {
  it("builds all presets", () => {
    expect(buildCron({ preset: "min" })).toBe("* * * * *");
    expect(buildCron({ preset: "min5" })).toBe("*/5 * * * *");
    expect(buildCron({ preset: "hourly", minute: 15 })).toBe("15 * * * *");
    expect(buildCron({ preset: "daily", minute: 30, hour: 9 })).toBe("30 9 * * *");
    expect(buildCron({ preset: "weekdays", minute: 0, hour: 8 })).toBe("0 8 * * 1-5");
    expect(buildCron({ preset: "weekly", minute: 0, hour: 8, weekday: 1 })).toBe("0 8 * * 1");
    expect(buildCron({ preset: "monthly", minute: 5, hour: 0, monthDay: 15 })).toBe("5 0 15 * *");
  });

  it("clamps out-of-range fields and rejects unknown presets", () => {
    expect(buildCron({ preset: "daily", minute: 99, hour: -1 })).toBe("59 0 * * *");
    expect(buildCron({ preset: "monthly", monthDay: 0 })).toBe("0 0 1 * *");
    expect(buildCron()).toBe("0 0 * * *");
    expect(buildCron({ minute: 30, hour: 9 })).toBe("30 9 * * *");
    expect(() => buildCron({ preset: "zzz" as never })).toThrow("invalid");
  });
});
