import { describe, expect, it } from "vitest";
import { apr1Md5, generateHtpasswd, sha1Bytes } from "./htpasswd";

const encoder = new TextEncoder();

function hex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

describe("apr1Md5", () => {
  it("与 OpenSSL htpasswd -m 参考向量一致", () => {
    expect(apr1Md5("password", "abcdefgh")).toBe("$apr1$abcdefgh$FBwExRW4dCc8aL.OvjpIE1");
    expect(apr1Md5("p@ss word", "12345678")).toBe("$apr1$12345678$wZOnDbrOMIP9Sjy8xm13g.");
    expect(apr1Md5("", "abcdefgh")).toBe("$apr1$abcdefgh$L.PT565ESX4Tp2bqNs7Ie.");
  });
});

describe("sha1Bytes", () => {
  it("匹配标准 SHA-1 向量", () => {
    expect(hex(sha1Bytes(encoder.encode("abc")))).toBe("a9993e364706816aba3e25717850c26c9cd0d89d");
    expect(hex(sha1Bytes(new Uint8Array(0)))).toBe("da39a3ee5e6b4b0d3255bfef95601890afd80709");
    expect(hex(sha1Bytes(encoder.encode("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq")))).toBe(
      "84983e441c3bd26ebaae4aa1f95129e5e54670f1"
    );
  });
});

describe("generateHtpasswd", () => {
  it("SHA-1 与明文方案", () => {
    expect(generateHtpasswd("alice", "password", "sha1")).toEqual({
      ok: true,
      hash: "{SHA}W6ph5Mm5Pz8GgiULbPgzG37mj9g=",
      line: "alice:{SHA}W6ph5Mm5Pz8GgiULbPgzG37mj9g=",
    });
    expect(generateHtpasswd("bob", "secret", "plain")).toEqual({
      ok: true,
      hash: "secret",
      line: "bob:secret",
    });
  });

  it("APR1 指定盐时输出确定，省略盐时随机生成 8 位盐", () => {
    const fixed = generateHtpasswd("alice", "password", "apr1", "abcdefgh");
    expect(fixed).toEqual({
      ok: true,
      salt: "abcdefgh",
      hash: "$apr1$abcdefgh$FBwExRW4dCc8aL.OvjpIE1",
      line: "alice:$apr1$abcdefgh$FBwExRW4dCc8aL.OvjpIE1",
    });
    const random = generateHtpasswd("alice", "password", "apr1");
    expect(random.ok).toBe(true);
    expect(random.salt).toMatch(/^[./0-9A-Za-z]{8}$/);
    expect(random.hash).toBe(`$apr1$${random.salt}$${random.hash.split("$")[3]}`);
    expect(random.hash.split("$")[3]).toHaveLength(22);
    expect(random.hash).not.toBe(fixed.hash);
  });

  it("用户名、密码与盐的校验", () => {
    expect(generateHtpasswd("", "x", "plain")).toMatchObject({ ok: false, error: "user" });
    expect(generateHtpasswd("a:b", "x", "plain")).toMatchObject({ ok: false, error: "user" });
    expect(generateHtpasswd("a\nb", "x", "plain")).toMatchObject({ ok: false, error: "user" });
    expect(generateHtpasswd("alice", "", "sha1")).toMatchObject({ ok: false, error: "empty-password" });
    expect(generateHtpasswd("alice", "x", "apr1", "short")).toMatchObject({ ok: false, error: "invalid-salt" });
    expect(generateHtpasswd("alice", "x", "apr1", "abcd!fgh")).toMatchObject({ ok: false, error: "invalid-salt" });
  });
});
