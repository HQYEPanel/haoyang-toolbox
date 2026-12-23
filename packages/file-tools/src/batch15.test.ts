import { describe, expect, it } from "vitest";
import { hashBytes, hashText } from "./hash";

const encoder = new TextEncoder();

describe("hashBytes", () => {
  it("matches known vectors for abc", async () => {
    const result = await hashBytes(encoder.encode("abc"));
    expect(result.md5).toBe("900150983cd24fb0d6963f7d28e17f72");
    expect(result.sha1).toBe("a9993e364706816aba3e25717850c26c9cd0d89d");
    expect(result.sha256).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(result.sha512).toHaveLength(128);
    expect(result.sha512.startsWith("ddaf35a193617aba")).toBe(true);
  });

  it("hashes binary bytes and stays consistent with hashText", async () => {
    const bytes = new Uint8Array([0, 255, 1, 128, 64]);
    const bin = await hashBytes(bytes);
    expect(bin.md5).toMatch(/^[0-9a-f]{32}$/);
    expect(bin.sha1).toMatch(/^[0-9a-f]{40}$/);
    expect(bin.sha256).toMatch(/^[0-9a-f]{64}$/);
    const text = await hashText("abc");
    expect(text).toEqual(await hashBytes(encoder.encode("abc")));
  });
});
