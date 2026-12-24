import { describe, expect, it } from "vitest";
import { analyzeResponseHeaders, parseHeaderBlock } from "./gzip-check";
import { combineFingerprint, fingerprintHash } from "./fingerprint";
import { calcPartition } from "./partition";
import { UA_VERSIONS, browsersForOs, buildUserAgent, randomUserAgent } from "./ua-generator";

describe("gzip response header check", () => {
  it("detects gzip / br encodings and parses headers", () => {
    const raw = [
      "HTTP/1.1 200 OK",
      "Server: nginx/1.24.0",
      "Content-Type: text/html; charset=utf-8",
      "Content-Encoding: gzip",
      "Content-Length: 12345",
      "Vary: Accept-Encoding, Origin",
      "Transfer-Encoding: chunked",
      "Date: Wed, 24 Dec 2026 10:00:00 GMT",
      "",
    ].join("\r\n");
    const a = analyzeResponseHeaders(raw);
    expect(a.compressed).toBe(true);
    expect(a.encodings).toEqual(["gzip"]);
    expect(a.contentLength).toBe(12345);
    expect(a.status).toBe("200 OK");
    expect(a.server).toBe("nginx/1.24.0");
    expect(a.varyAcceptEncoding).toBe(true);
    expect(a.transferEncoding).toBe("chunked");

    const br = analyzeResponseHeaders("HTTP/2 200\ncontent-encoding: br, identity\nvary: Accept-Encoding");
    expect(br.compressed).toBe(true);
    expect(br.encodings).toEqual(["br"]);
    expect(br.varyAcceptEncoding).toBe(true);

    // 重复编码去重；超出安全整数的 Content-Length 视为无效。
    const dup = analyzeResponseHeaders("HTTP/1.1 200 OK\nContent-Encoding: gzip, GZIP\nContent-Length: 99999999999999999999");
    expect(dup.encodings).toEqual(["gzip"]);
    expect(dup.contentLength).toBeNull();
  });

  it("reports uncompressed responses and handles folded headers", () => {
    const none = analyzeResponseHeaders("HTTP/1.1 200 OK\nContent-Type: text/plain\nVary: Origin");
    expect(none.compressed).toBe(false);
    expect(none.encodings).toEqual([]);
    expect(none.contentLength).toBeNull();
    expect(none.varyAcceptEncoding).toBe(false);

    const lines = parseHeaderBlock("X-Long: first\n   second\nBad Line Without Colon\nX-Ok: yes");
    expect(lines).toEqual([
      { name: "X-Long", value: "first second" },
      { name: "X-Ok", value: "yes" },
    ]);
    expect(analyzeResponseHeaders("").headers).toEqual([]);
  });
});

describe("fingerprint hashing", () => {
  it("computes deterministic FNV-1a 64-bit hashes", () => {
    expect(fingerprintHash("")).toBe("cbf29ce484222325");
    expect(fingerprintHash("hello")).toBe("a430d84680aabd0b");
    expect(fingerprintHash("hello")).toMatch(/^[0-9a-f]{16}$/);
    expect(fingerprintHash("hello")).not.toBe(fingerprintHash("Hello"));
    expect(combineFingerprint(["a", "b"])).not.toBe(combineFingerprint(["b", "a"]));
    expect(combineFingerprint(["x", "y"])).toBe(fingerprintHash("1:x|1:y"));
    // 单个值里带有旧分隔符时也不能与多段值碰撞。
    expect(combineFingerprint(["a\u241fb"])).not.toBe(combineFingerprint(["a", "b"]));
    expect(combineFingerprint(["a|1:b"])).not.toBe(combineFingerprint(["a", "b"]));
  });
});

describe("disk integer partition", () => {
  it("matches reference values for NTFS and FAT32", () => {
    const samples: [number, number, number][] = [
      [1, 1028, 1024],
      [5, 5123, 5136],
      [10, 10245, 10276],
      [20, 20482, 20556],
      [40, 40963, 41116],
      [60, 61444, 61676],
      [100, 102407, 102796],
      [200, 204806, 205596],
    ];
    for (const [gb, ntfs, fat32] of samples) {
      const r = calcPartition(gb);
      expect([gb, r.ntfs, r.fat32]).toEqual([gb, ntfs, fat32]);
      expect(r.bytes % (512 * 255 * 63)).toBe(0);
    }
    expect(calcPartition(10).cylinders).toBe(1306);
  });

  it("rejects invalid capacities", () => {
    expect(() => calcPartition(0)).toThrow("invalid");
    expect(() => calcPartition(-5)).toThrow("invalid");
    expect(() => calcPartition(Number.NaN)).toThrow("invalid");
    expect(() => calcPartition(10485761)).toThrow("invalid");
    // 非整数（尤其是小于 1 的小数）会让 FAT32 经验公式得到负数，必须拒绝。
    expect(() => calcPartition(0.5)).toThrow("invalid");
    expect(() => calcPartition(1.5)).toThrow("invalid");
    expect(calcPartition(10485760).fat32).toBeGreaterThan(0);
  });
});

describe("User-Agent generator", () => {
  it("builds UA strings for supported platforms and browsers", () => {
    expect(buildUserAgent({ os: "win10x64", browser: "chrome" })).toBe(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.86 Safari/537.36",
    );
    const edge = buildUserAgent({ os: "win10x64", browser: "edge", version: "130.0.2849.68" });
    // Chrome 令牌用主版本 .0.0.0，真实版本号只出现在 Edg 令牌里。
    expect(edge).toContain("Chrome/130.0.0.0 Safari/537.36 Edg/130.0.2849.68");
    const edgeAndroid = buildUserAgent({ os: "android", browser: "edge", version: "131.0.2903.70" });
    expect(edgeAndroid).toContain("Chrome/131.0.0.0 Mobile Safari/537.36 EdgA/131.0.2903.70");
    expect(buildUserAgent({ os: "win7x64", browser: "firefox", version: "128.0" })).toBe(
      "Mozilla/5.0 (Windows NT 6.1; Win64; x64; rv:128.0) Gecko/20100101 Firefox/128.0",
    );
    expect(buildUserAgent({ os: "macos", browser: "safari", version: "18.1" })).toContain(
      "Version/18.1 Safari/605.1.15",
    );
    expect(buildUserAgent({ os: "android", browser: "chrome" })).toContain("Android 14; Pixel 8");
    expect(buildUserAgent({ os: "ios", browser: "safari" })).toContain("iPhone OS 17_5");
    expect(buildUserAgent({ os: "ios", browser: "chrome", version: "131.0" })).toContain("CriOS/131.0");
    expect(buildUserAgent({ os: "ios", browser: "firefox", version: "133.0" })).toContain("FxiOS/133.0");
  });

  it("validates combinations and supports random selection", () => {
    expect(browsersForOs("ios")).toEqual(["chrome", "firefox", "safari"]);
    expect(() => buildUserAgent({ os: "win7x32", browser: "edge" })).toThrow("combo");
    expect(() => buildUserAgent({ os: "ios", browser: "edge" })).toThrow("combo");
    expect(() => buildUserAgent({ os: "win10x64", browser: "chrome", version: "" })).toThrow("version");
    expect(() => buildUserAgent({ os: "win10x64", browser: "chrome", version: "bad version" })).toThrow("version");

    const first = randomUserAgent(() => 0);
    expect(first).toEqual({ os: "win10x64", browser: "chrome", version: UA_VERSIONS.chrome[0], ua: buildUserAgent({ os: "win10x64", browser: "chrome" }) });
    const last = randomUserAgent(() => 0.999999);
    expect(last.os).toBe("ios");
    expect(last.browser).toBe("safari");
    expect(last.ua).toContain("Safari/604.1");
  });
});
