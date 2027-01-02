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

describe("generateHtpasswd bcrypt 方案", () => {
  it("与 PHP crypt / password_hash 参考向量一致（$2y$）", () => {
    expect(generateHtpasswd("alice", "password", "bcrypt", "N9qo8uLOickgx2ZMRZoMye", 10)).toEqual({
      ok: true,
      salt: "N9qo8uLOickgx2ZMRZoMye",
      cost: 10,
      truncated: false,
      hash: "$2y$10$N9qo8uLOickgx2ZMRZoMye8fOsiTWZqYtkxvXkKm8BMzjT7t/vIdq",
      line: "alice:$2y$10$N9qo8uLOickgx2ZMRZoMye8fOsiTWZqYtkxvXkKm8BMzjT7t/vIdq",
    });
    expect(generateHtpasswd("bob", "p@ss word", "bcrypt", "abcdefghijklmnopqrstuu", 4)).toMatchObject({
      ok: true,
      salt: "abcdefghijklmnopqrstuu",
      cost: 4,
      hash: "$2y$04$abcdefghijklmnopqrstuuvw/ifNsWQhqQWZ91Qp73GgCj3VF2XGi",
    });
    expect(generateHtpasswd("李雷", "你好世界", "bcrypt", "abcdefghijklmnopqrstuu", 4)).toMatchObject({
      ok: true,
      hash: "$2y$04$abcdefghijklmnopqrstuum7w/7dJ0hZU5PnpSZ4c2Sq.EyE/QQEi",
      line: "李雷:$2y$04$abcdefghijklmnopqrstuum7w/7dJ0hZU5PnpSZ4c2Sq.EyE/QQEi",
    });
  });

  it("省略工作因子时默认 10，结果为 $2y$ 前缀", () => {
    const r = generateHtpasswd("alice", "password", "bcrypt", "N9qo8uLOickgx2ZMRZoMye");
    expect(r.ok).toBe(true);
    expect(r.cost).toBe(10);
    expect(r.hash).toBe("$2y$10$N9qo8uLOickgx2ZMRZoMye8fOsiTWZqYtkxvXkKm8BMzjT7t/vIdq");
  });

  it("省略盐时随机生成 22 位 bcrypt 盐，哈希前缀与盐一致", () => {
    const r = generateHtpasswd("alice", "password", "bcrypt", undefined, 4);
    expect(r.ok).toBe(true);
    expect(r.salt).toMatch(/^[./0-9A-Za-z]{22}$/);
    expect(r.cost).toBe(4);
    expect(r.hash.startsWith("$2y$04$")).toBe(true);
    expect(r.hash.slice(7, 29)).toBe(r.salt);
    expect(r.hash).toHaveLength(60);
    expect(r.line).toBe(`alice:${r.hash}`);
    const other = generateHtpasswd("alice", "password", "bcrypt", undefined, 4);
    expect(other.hash).not.toBe(r.hash);
  });

  it("工作因子超出 4–14 或不是整数时返回 invalid-cost", () => {
    const bad = [3, 15, 0, -1, 4.5, Number.NaN, Number.POSITIVE_INFINITY];
    for (const cost of bad) {
      expect(generateHtpasswd("alice", "pw", "bcrypt", "abcdefghijklmnopqrstuu", cost)).toMatchObject({
        ok: false,
        error: "invalid-cost",
      });
    }
  });

  it("盐必须是 22 位 bcrypt Base64 字符", () => {
    const badSalts = ["short", "abcdefghijklmnopqrstu", "abcdefghijklmnopqrstuvw", "abcdefghijklmnopqrstu!", "abcdefghijklmnopqrstu+/"];
    for (const salt of badSalts) {
      expect(generateHtpasswd("alice", "pw", "bcrypt", salt, 4)).toMatchObject({ ok: false, error: "invalid-salt" });
    }
  });

  it("密码超过 72 个 UTF-8 字节只取前 72 字节并标记 truncated", () => {
    const salt = "abcdefghijklmnopqrstuu";
    const at72 = generateHtpasswd("alice", "a".repeat(72), "bcrypt", salt, 4);
    const over = generateHtpasswd("alice", "a".repeat(72) + "tail", "bcrypt", salt, 4);
    expect(at72.truncated).toBe(false);
    expect(over.truncated).toBe(true);
    expect(over.hash).toBe(at72.hash);
    const cn24 = generateHtpasswd("alice", "你".repeat(24), "bcrypt", salt, 4);
    const cn25 = generateHtpasswd("alice", "你".repeat(25), "bcrypt", salt, 4);
    expect(cn24.truncated).toBe(false);
    expect(cn25.truncated).toBe(true);
    expect(cn25.hash).toBe(cn24.hash);
  });

  it("非 bcrypt 方案忽略 cost 参数且不返回 bcrypt 字段", () => {
    expect(generateHtpasswd("alice", "password", "apr1", "abcdefgh", 4)).toEqual({
      ok: true,
      salt: "abcdefgh",
      hash: "$apr1$abcdefgh$FBwExRW4dCc8aL.OvjpIE1",
      line: "alice:$apr1$abcdefgh$FBwExRW4dCc8aL.OvjpIE1",
    });
    expect(generateHtpasswd("alice", "password", "sha1", undefined, 3)).toEqual({
      ok: true,
      hash: "{SHA}W6ph5Mm5Pz8GgiULbPgzG37mj9g=",
      line: "alice:{SHA}W6ph5Mm5Pz8GgiULbPgzG37mj9g=",
    });
  });
});
