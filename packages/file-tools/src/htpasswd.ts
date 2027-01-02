/**
 * Apache htpasswd 密码条目生成（纯本地）：支持 APR1-MD5（$apr1$，htpasswd -m）、
 * SHA-1（{SHA}，htpasswd -s）与明文（htpasswd -p，不推荐）。
 * 说明：未包含 bcrypt（$2y$）方案。
 */

import { md5Bytes } from "./md5";

export type HtpasswdScheme = "apr1" | "sha1" | "plain";

export type HtpasswdError = "user" | "empty-password" | "invalid-salt";

export interface HtpasswdResult {
  ok: boolean;
  /** 可直接写入 .htpasswd 的整行（user:hash） */
  line: string;
  /** 密码哈希部分（明文方案下等于密码） */
  hash: string;
  /** APR1 使用的盐（8 位） */
  salt?: string;
  error?: HtpasswdError;
}

export const HTPASSWD_SALT_ALPHABET = "./0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

const encoder = new TextEncoder();

function utf8(text: string): Uint8Array {
  return encoder.encode(text);
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function md5Raw(input: Uint8Array): Uint8Array {
  return hexToBytes(md5Bytes(input));
}

function concatBytes(...parts: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const part of parts) total += part.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function to64(out: string[], value: number, count: number): void {
  let v = value;
  for (let i = 0; i < count; i += 1) {
    out.push(HTPASSWD_SALT_ALPHABET[v & 0x3f]!);
    v = Math.floor(v / 64);
  }
}

/** APR1-MD5 哈希（Apache htpasswd -m），salt 为 8 位 [./0-9A-Za-z] 字符。 */
export function apr1Md5(password: string, salt: string): string {
  const pw = utf8(password);
  const saltBytes = utf8(salt);
  const magicBytes = utf8("$apr1$");
  const initial: number[] = [...pw, ...magicBytes, ...saltBytes];
  const alt = md5Raw(concatBytes(pw, saltBytes, pw));
  for (let pl = pw.length; pl > 0; pl -= 16) {
    const take = Math.min(16, pl);
    for (let i = 0; i < take; i += 1) initial.push(alt[i]!);
  }
  for (let i = pw.length; i > 0; i >>= 1) {
    initial.push(i & 1 ? 0 : pw[0]!);
  }
  let digest = md5Raw(Uint8Array.from(initial));
  for (let round = 0; round < 1000; round += 1) {
    const buf: number[] = [];
    if (round & 1) buf.push(...pw);
    else buf.push(...digest);
    if (round % 3) buf.push(...saltBytes);
    if (round % 7) buf.push(...pw);
    if (round & 1) buf.push(...digest);
    else buf.push(...pw);
    digest = md5Raw(Uint8Array.from(buf));
  }
  const out: string[] = [];
  to64(out, (digest[0]! << 16) | (digest[6]! << 8) | digest[12]!, 4);
  to64(out, (digest[1]! << 16) | (digest[7]! << 8) | digest[13]!, 4);
  to64(out, (digest[2]! << 16) | (digest[8]! << 8) | digest[14]!, 4);
  to64(out, (digest[3]! << 16) | (digest[9]! << 8) | digest[15]!, 4);
  to64(out, (digest[4]! << 16) | (digest[10]! << 8) | digest[5]!, 4);
  to64(out, digest[11]!, 2);
  return `$apr1$${salt}$${out.join("")}`;
}

function rotl(value: number, bits: number): number {
  return ((value << bits) | (value >>> (32 - bits))) | 0;
}

/** 同步 SHA-1（用于 {SHA} 方案）。 */
export function sha1Bytes(data: Uint8Array): Uint8Array {
  const bitLenHi = Math.floor((data.length * 8) / 0x100000000) >>> 0;
  const bitLenLo = (data.length * 8) >>> 0;
  const withOne = new Uint8Array((((data.length + 8) >> 6) + 1) << 6);
  withOne.set(data);
  withOne[data.length] = 0x80;
  const view = new DataView(withOne.buffer);
  view.setUint32(withOne.length - 8, bitLenHi, false);
  view.setUint32(withOne.length - 4, bitLenLo, false);

  let h0 = 0x67452301;
  let h1 = 0xefcdab89 | 0;
  let h2 = 0x98badcfe | 0;
  let h3 = 0x10325476;
  let h4 = 0xc3d2e1f0 | 0;
  const w = new Int32Array(80);
  for (let offset = 0; offset < withOne.length; offset += 64) {
    for (let i = 0; i < 16; i += 1) w[i] = view.getUint32(offset + i * 4, false);
    for (let i = 16; i < 80; i += 1) w[i] = rotl(w[i - 3]! ^ w[i - 8]! ^ w[i - 14]! ^ w[i - 16]!, 1);
    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    for (let i = 0; i < 80; i += 1) {
      let f: number;
      let k: number;
      if (i < 20) {
        f = (b & c) | (~b & d);
        k = 0x5a827999;
      } else if (i < 40) {
        f = b ^ c ^ d;
        k = 0x6ed9eba1;
      } else if (i < 60) {
        f = (b & c) | (b & d) | (c & d);
        k = 0x8f1bbcdc | 0;
      } else {
        f = b ^ c ^ d;
        k = 0xca62c1d6 | 0;
      }
      const temp = (rotl(a, 5) + f + e + k + w[i]!) | 0;
      e = d;
      d = c;
      c = rotl(b, 30);
      b = a;
      a = temp;
    }
    h0 = (h0 + a) | 0;
    h1 = (h1 + b) | 0;
    h2 = (h2 + c) | 0;
    h3 = (h3 + d) | 0;
    h4 = (h4 + e) | 0;
  }
  const out = new Uint8Array(20);
  const outView = new DataView(out.buffer);
  [h0, h1, h2, h3, h4].forEach((value, index) => outView.setUint32(index * 4, value >>> 0, false));
  return out;
}

const BASE64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function base64(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] ?? 0;
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    const triple = (b0 << 16) | ((b1 ?? 0) << 8) | (b2 ?? 0);
    out += BASE64_ALPHABET[(triple >> 18) & 0x3f];
    out += BASE64_ALPHABET[(triple >> 12) & 0x3f];
    out += b1 === undefined ? "=" : BASE64_ALPHABET[(triple >> 6) & 0x3f];
    out += b2 === undefined ? "=" : BASE64_ALPHABET[triple & 0x3f];
  }
  return out;
}

function randomSalt(): string {
  const chars: string[] = [];
  const cryptoObj = (globalThis as { crypto?: { getRandomValues?: (arr: Uint8Array) => Uint8Array } }).crypto;
  if (cryptoObj?.getRandomValues) {
    const buf = new Uint8Array(8);
    cryptoObj.getRandomValues(buf);
    for (let i = 0; i < 8; i += 1) chars.push(HTPASSWD_SALT_ALPHABET[Math.floor((buf[i]! / 256) * 64)]!);
  } else {
    for (let i = 0; i < 8; i += 1) chars.push(HTPASSWD_SALT_ALPHABET[Math.floor(Math.random() * 64)]!);
  }
  return chars.join("");
}

/** 生成 htpasswd 条目；APR1 未指定 salt 时随机生成并回传。 */
export function generateHtpasswd(
  user: string,
  password: string,
  scheme: HtpasswdScheme,
  salt?: string
): HtpasswdResult {
  const name = user.trim();
  if (!name || /[:\r\n]/.test(name)) return { ok: false, line: "", hash: "", error: "user" };
  if (password.length === 0) return { ok: false, line: "", hash: "", error: "empty-password" };
  if (scheme === "plain") {
    return { ok: true, line: `${name}:${password}`, hash: password };
  }
  if (scheme === "sha1") {
    const hash = `{SHA}${base64(sha1Bytes(utf8(password)))}`;
    return { ok: true, line: `${name}:${hash}`, hash };
  }
  if (scheme === "apr1") {
    let usedSalt = salt ?? "";
    if (salt !== undefined && salt !== "") {
      if (salt.length !== 8 || /[^./0-9A-Za-z]/.test(salt)) {
        return { ok: false, line: "", hash: "", error: "invalid-salt" };
      }
      usedSalt = salt;
    } else {
      usedSalt = randomSalt();
    }
    const hash = apr1Md5(password, usedSalt);
    return { ok: true, line: `${name}:${hash}`, hash, salt: usedSalt };
  }
  return { ok: false, line: "", hash: "", error: "user" };
}
