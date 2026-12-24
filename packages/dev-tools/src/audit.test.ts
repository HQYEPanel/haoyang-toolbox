import { describe, expect, it } from "vitest";
import { evalMath } from "./math-eval";
import { formatXml } from "./xml";
import { viewJwt } from "./jwt";
import { jsonToTypeScript } from "./json-ts";

describe("evalMath number formatting", () => {
  it("keeps exponents intact for very large and very small results", () => {
    expect(evalMath("1e20")).toBe("1e+20");
    expect(evalMath("2 * 1e20")).toBe("2e+20");
    expect(evalMath("1e-10")).toBe("1e-10");
    expect(evalMath("1 / 1e10")).toBe("1e-10");
    expect(evalMath("1e21")).toBe("1e+21");
    expect(evalMath("1.5e-7")).toBe("1.5e-7");
    expect(evalMath("0.1 + 0.2")).toBe("0.3");
    expect(evalMath("1 / 3")).toBe("0.333333333333");
  });
});

describe("formatXml tokenization", () => {
  it("keeps comments and CDATA intact even when they contain > or <", () => {
    const out = formatXml("<root><!-- a > b --><desc><![CDATA[x < y && y > z]]></desc></root>");
    expect(out).toBe(
      [
        "<root>",
        "  <!-- a > b -->",
        "  <desc>",
        "    <![CDATA[x < y && y > z]]>",
        "  </desc>",
        "</root>",
        "",
      ].join("\n")
    );
  });

  it("keeps declaration, text and nested indentation", () => {
    expect(formatXml('<?xml version="1.0"?><root><a>1 > 0</a><b/></root>')).toBe(
      ['<?xml version="1.0"?>', "<root>", "  <a>", "    1 > 0", "  </a>", "  <b/>", "</root>", ""].join("\n")
    );
  });
});

describe("jwt decoding guards", () => {
  it("throws invalid for malformed base64/json and ignores out-of-range claim times", () => {
    const part = (value: unknown): string => Buffer.from(JSON.stringify(value)).toString("base64url");
    expect(() => viewJwt("!!!.abc")).toThrow("invalid");
    const huge = viewJwt(`${part({ alg: "HS256" })}.${part({ exp: 1e20 })}`);
    expect(huge.expiresAt).toBe("");
    const ok = viewJwt(`${part({ alg: "HS256" })}.${part({ exp: 1700000000, iat: 1700000000000 })}`);
    expect(ok.expiresAt).toBe(new Date(1700000000 * 1000).toISOString());
    expect(ok.issuedAt).toBe(new Date(1700000000000).toISOString());
  });
});

describe("jsonToTypeScript optionality", () => {
  it("treats prototype-named keys missing from some objects as optional", () => {
    const ts = jsonToTypeScript('{"items":[{"toString":"x"},{"name":"y"}]}');
    expect(ts).toContain("toString?: string;");
    expect(ts).toContain("name?: string;");
  });
});
