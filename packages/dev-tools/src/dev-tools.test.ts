import { describe, expect, it } from "vitest";
import {
  csvToJson,
  formatSql,
  formatYaml,
  jsonToCsv,
  jsonToTypeScript,
  jsonToYaml,
  nextCronDates,
  textToMarkdownTable,
  viewJwt,
  yamlToJson,
} from "./index";

describe("jsonToTypeScript", () => {
  it("generates interfaces and reuses identical shapes", () => {
    const out = jsonToTypeScript(
      JSON.stringify({
        user: { id: 1, name: "Ada" },
        meta: { id: 2, name: "Lin", extra: true },
        tags: ["a", "b"],
        items: [{ id: 1, name: "x" }, { id: 2 }],
      }),
    );
    expect(out).toContain("export interface User {");
    expect(out).toContain("  id: number;");
    expect(out).toContain("  name: string;");
    expect(out).toContain("  extra: boolean;");
    expect(out).toContain("export interface Root {");
    expect(out).toContain("  tags: string[];");
    expect(out).toContain("name?: string;");
    // 同结构对象应复用同一 interface（User），而不是重复定义
    expect(out.match(/export interface User \{/g)).toHaveLength(1);
  });

  it("produces a type alias for primitive roots", () => {
    expect(jsonToTypeScript("[1,2,3]")).toBe("export type Root = number[];\n");
    expect(jsonToTypeScript('"hi"')).toBe("export type Root = string;\n");
  });

  it("throws on invalid JSON and oversized input", () => {
    expect(() => jsonToTypeScript("{bad")).toThrowError("invalid");
    expect(() => jsonToTypeScript("x".repeat(200_001))).toThrowError("tooLarge");
  });
});

describe("CSV ↔ JSON and Markdown table", () => {
  it("converts CSV to JSON with headers and quoted cells", () => {
    const json = csvToJson('name,note\nAda,"hello, ""world"""\nLin,');
    expect(JSON.parse(json)).toEqual([
      { name: "Ada", note: 'hello, "world"' },
      { name: "Lin", note: "" },
    ]);
  });

  it("round-trips JSON to CSV with the chosen delimiter", () => {
    const csv = jsonToCsv('[{"name":"Ada","city":"London"},{"name":"Lin","city":"Taipei"}]', ";");
    expect(csv).toBe("name;city\nAda;London\nLin;Taipei");
    expect(JSON.parse(csvToJson(csv, ";"))).toHaveLength(2);
  });

  it("builds Markdown tables from CSV, TSV or pipe-separated text", () => {
    expect(textToMarkdownTable("姓名,城市\n张三,上海")).toBe("| 姓名 | 城市 |\n| --- | --- |\n| 张三 | 上海 |");
    expect(textToMarkdownTable("a\tb\n1\t2")).toBe("| a | b |\n| --- | --- |\n| 1 | 2 |");
    expect(textToMarkdownTable("| a | b |\n| 1 | 2 |")).toBe("| a | b |\n| --- | --- |\n| 1 | 2 |");
    expect(() => textToMarkdownTable("  \n ")).toThrowError("empty");
  });
});

describe("viewJwt", () => {
  const b64url = (obj: unknown) => Buffer.from(JSON.stringify(obj)).toString("base64url");

  it("decodes header, payload and time claims", () => {
    const token = `${b64url({ alg: "HS256", typ: "JWT" })}.${b64url({
      sub: "42",
      iat: 1_700_000_000,
      exp: 1_900_000_000,
    })}.sig`;
    const view = viewJwt(token);
    expect(view.algorithm).toBe("HS256");
    expect(view.payload.sub).toBe("42");
    expect(view.issuedAt).toBe("2023-11-14T22:13:20.000Z");
    expect(view.expiresAt).toBe("2030-03-17T17:46:40.000Z");
    expect(view.notBefore).toBe("");
    expect(view.headerText).toContain('"alg": "HS256"');
  });

  it("rejects malformed tokens", () => {
    expect(() => viewJwt("abc")).toThrowError("invalid");
    expect(() => viewJwt("a.b")).toThrowError();
    expect(viewJwt("e30.e30").algorithm).toBe("");
  });
});

describe("YAML and SQL", () => {
  it("converts between YAML and JSON and formats YAML", () => {
    expect(JSON.parse(yamlToJson("name: Haoyang\ntools:\n  - json\n  - yaml\n"))).toEqual({
      name: "Haoyang",
      tools: ["json", "yaml"],
    });
    expect(jsonToYaml('{"a":1,"b":["x"]}')).toBe("a: 1\nb:\n  - x");
    expect(formatYaml("a:   1\nb: [1,2]")).toBe("a: 1\nb:\n  - 1\n  - 2");
    expect(() => yamlToJson("a: [1, 2")).toThrow();
  });

  it("formats SQL with dialect and uppercase keywords", () => {
    const out = formatSql("select id,name from users where active=1", "mysql");
    expect(out).toContain("SELECT");
    expect(out).toContain("FROM");
    expect(out).toContain("WHERE");
    expect(out.split("\n").length).toBeGreaterThan(1);
  });
});

describe("nextCronDates", () => {
  it("computes upcoming runs in the given time zone", () => {
    const dates = nextCronDates("0 9 * * 1-5", 3, "Asia/Shanghai");
    expect(dates).toHaveLength(3);
    for (const date of dates) {
      expect(date).toBeInstanceOf(Date);
      expect(Number.isNaN(date.getTime())).toBe(false);
    }
  });

  it("throws on empty or invalid expressions", () => {
    expect(() => nextCronDates("  ")).toThrowError("empty");
    expect(() => nextCronDates("not a cron")).toThrow();
  });
});
