import { describe, expect, it } from "vitest";
import { decodeThunder, encodeQqdl, encodeThunder } from "./thunder";
import { jsonToQuery, queryToJson } from "./query";
import { decryptText, desEncryptBlock, encryptText } from "./sym-cipher";
import { buildUrlShortcut, normalizeShortcutUrl, shortcutFileName } from "./shortcut";

describe("thunder / qqdl links", () => {
  it("encodes and decodes both protocols", () => {
    const url = "https://example.com/文件/a.zip?x=1&y=2";
    const thunder = encodeThunder(url);
    expect(thunder.startsWith("thunder://")).toBe(true);
    expect(decodeThunder(thunder)).toEqual({ protocol: "thunder", url });
    const qqdl = encodeQqdl(url);
    expect(qqdl.startsWith("qqdl://")).toBe(true);
    expect(decodeThunder(qqdl)).toEqual({ protocol: "qqdl", url });
    expect(encodeThunder("magnet:?xt=urn:btih:abc")).toBe(`thunder://${btoa("AAmagnet:?xt=urn:btih:abcZZ")}`);
  });

  it("rejects invalid input", () => {
    expect(() => decodeThunder("")).toThrow("empty");
    expect(() => decodeThunder("http://example.com")).toThrow("invalid");
    expect(() => decodeThunder("thunder://not-base64!!")).toThrow("invalid");
    expect(() => decodeThunder(`thunder://${btoa("ABhttp://xZZ")}`)).toThrow("invalid");
    expect(() => encodeThunder("   ")).toThrow("invalid");
  });
});

describe("json <-> query string", () => {
  it("parses repeated keys and bracket paths", () => {
    expect(queryToJson("a=1&b[]=2&b[]=3&c[d]=4")).toBe(
      JSON.stringify({ a: "1", b: ["2", "3"], c: { d: "4" } }, null, 2),
    );
    expect(queryToJson("?a=hello+world&e=%E4%B8%AD")).toBe(JSON.stringify({ a: "hello world", e: "中" }, null, 2));
    expect(queryToJson("x[0]=a&x[2]=c")).toBe(JSON.stringify({ x: ["a", null, "c"] }, null, 2).replace('null', "null"));
    expect(queryToJson("")).toBe("{}");
  });

  it("flattens nested JSON to query string and round-trips", () => {
    expect(jsonToQuery('{"a":"1","b":["2","3"],"c":{"d":"4"}}')).toBe("a=1&b[0]=2&b[1]=3&c[d]=4");
    const query = jsonToQuery('{"q":"hello world","tags":["a","b"],"filter":{"min":1,"ok":true,"note":null}}');
    expect(query).toBe("q=hello%20world&tags[0]=a&tags[1]=b&filter[min]=1&filter[ok]=true&filter[note]=");
    expect(JSON.parse(queryToJson(query))).toEqual({
      q: "hello world",
      tags: ["a", "b"],
      filter: { min: "1", ok: "true", note: "" },
    });
    expect(() => jsonToQuery("{bad")).toThrow("invalid");
    expect(() => jsonToQuery("123")).toThrow("root");
    expect(jsonToQuery("[]")).toBe("");
  });
});

describe("symmetric ciphers", () => {
  it("matches the FIPS DES test vector", () => {
    const key = Uint8Array.from([0x13, 0x34, 0x57, 0x79, 0x9b, 0xbc, 0xdf, 0xf1]);
    const block = Uint8Array.from([0x01, 0x23, 0x45, 0x67, 0x89, 0xab, 0xcd, 0xef]);
    const encryptedBlock = desEncryptBlock(key, block);
    expect([...encryptedBlock].map((b) => b.toString(16).padStart(2, "0")).join("")).toBe("85e813540f0ab405");
    expect([...desEncryptBlock(key, encryptedBlock, true)]).toEqual([...block]);

    const spec = { algorithm: "des" as const, mode: "ecb" as const, key: "133457799BBCDFF1", keyFormat: "hex" as const, encoding: "hex" as const };
    const encrypted = encryptText("0123456789ABCDEF", spec);
    expect(encrypted).toHaveLength(48);
    expect(decryptText(encrypted, spec)).toBe("0123456789ABCDEF");
  });

  it("matches the RC4 test vector", () => {
    const spec = { algorithm: "rc4" as const, key: "Key", encoding: "hex" as const };
    expect(encryptText("Plaintext", spec)).toBe("bbf316e8d940af0ad3");
    expect(decryptText("bbf316e8d940af0ad3", spec)).toBe("Plaintext");
  });

  it("3DES equals DES when all three keys are identical", () => {
    const des = encryptText("Hello 世界", { algorithm: "des", key: "12345678", encoding: "hex" });
    const triple = encryptText("Hello 世界", {
      algorithm: "3des",
      key: "123456781234567812345678",
      encoding: "hex",
    });
    expect(triple).toBe(des);
    expect(decryptText(triple, { algorithm: "3des", key: "123456781234567812345678", encoding: "hex" })).toBe("Hello 世界");
  });

  it("supports CBC with IV and validates errors", () => {
    const spec = {
      algorithm: "des" as const,
      mode: "cbc" as const,
      key: "secret-key",
      keyFormat: "text" as const,
      iv: "12345678",
      ivFormat: "text" as const,
      encoding: "base64" as const,
    };
    const encrypted = encryptText("昊炀开源工具箱 DES-CBC round trip", spec);
    expect(encrypted).not.toContain("昊炀");
    expect(decryptText(encrypted, spec)).toBe("昊炀开源工具箱 DES-CBC round trip");
    expect(decryptText("", spec)).toBe("");
    expect(() => decryptText("not base64!!", spec)).toThrow("invalid");
    expect(() => encryptText("x", { algorithm: "des", key: "zz", keyFormat: "hex" })).toThrow("hex");
    expect(() => encryptText("x", { algorithm: "des", key: "" })).toThrow("key");
  });
});

describe("shortcut .url builder", () => {
  it("builds CRLF shortcut content and sanitizes file names", () => {
    expect(normalizeShortcutUrl("example.com/path")).toBe("https://example.com/path");
    expect(() => normalizeShortcutUrl("javascript:alert(1)")).toThrow("protocol");
    expect(() => normalizeShortcutUrl("")).toThrow("empty");
    expect(buildUrlShortcut({ url: "example.com" })).toBe("[InternetShortcut]\r\nURL=https://example.com/\r\n");
    expect(buildUrlShortcut({ url: "https://example.com/a", icon: "https://example.com/favicon.ico\r\nX=1" })).toBe(
      "[InternetShortcut]\r\nURL=https://example.com/a\r\nIconFile=https://example.com/favicon.ico X=1\r\nIconIndex=0\r\n",
    );
    expect(shortcutFileName('a<b>:c"/d\\e|f?g*')).toBe("abcdefg.url");
    expect(shortcutFileName("  ")).toBe("shortcut.url");
    expect(shortcutFileName("昊炀工具")).toBe("昊炀工具.url");
  });
});
