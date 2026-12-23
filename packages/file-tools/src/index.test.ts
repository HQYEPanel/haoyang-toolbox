import { describe, expect, it } from "vitest";

import { decodeBase64, encodeBase64, runCodec, transformJson } from "./index";

describe("transformJson", () => {
  it("pretty prints and minifies", () => {
    const pretty = transformJson('{"a":1,"b":[1,2]}', "pretty");
    expect(pretty).toEqual({ ok: true, text: '{\n  "a": 1,\n  "b": [\n    1,\n    2\n  ]\n}', error: "" });
    const minified = transformJson('{\n "a": 1,\n "b": [1, 2]\n}', "minify");
    expect(minified).toEqual({ ok: true, text: '{"a":1,"b":[1,2]}', error: "" });
  });

  it("returns parse errors without throwing", () => {
    const result = transformJson("{bad}", "pretty");
    expect(result.ok).toBe(false);
    expect(result.text).toBe("");
    expect(result.error).not.toBe("");
  });

  it("treats empty input as empty success", () => {
    expect(transformJson("   ", "pretty")).toEqual({ ok: true, text: "", error: "" });
  });
});

describe("codec", () => {
  it("round-trips UTF-8 text through Base64", () => {
    const source = "昊炀开源工具箱 🚀 Hello";
    const encoded = encodeBase64(source);
    expect(encoded).toBe(Buffer.from(source, "utf8").toString("base64"));
    expect(decodeBase64(encoded)).toBe(source);
    expect(encodeBase64("hello")).toBe("aGVsbG8=");
  });

  it("round-trips URL encoding", () => {
    const source = "工具 box? a=1&b=中文";
    const encoded = runCodec(source, "url-encode");
    expect(encoded.ok).toBe(true);
    expect(encoded.text).not.toBe(source);
    expect(runCodec(encoded.text, "url-decode")).toEqual({ ok: true, text: source, error: "" });
  });

  it("reports invalid Base64 and malformed URL sequences", () => {
    const badBase64 = runCodec("!!!not-base64!!!", "base64-decode");
    expect(badBase64.ok).toBe(false);
    expect(badBase64.text).toBe("");
    const badUrl = runCodec("%E4%B8", "url-decode");
    expect(badUrl.ok).toBe(false);
  });

  it("returns empty output for empty input", () => {
    expect(runCodec("", "base64-encode")).toEqual({ ok: true, text: "", error: "" });
  });
});
