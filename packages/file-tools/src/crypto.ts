/** AES-GCM 加解密、HMAC 签名、Base32 与 TOTP（全部基于 WebCrypto，本地计算）。 */

const encoder = new TextEncoder();
const decoder = new TextDecoder();

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64ToBytes(text: string): Uint8Array {
  const binary = atob(text.trim());
  return Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
}

async function deriveAesKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", encoder.encode(password) as BufferSource, "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: salt as BufferSource, iterations: 120000, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

/**
 * 用密码加密明文：PBKDF2(SHA-256, 120000 次) 派生 256 位密钥，AES-GCM 加密。
 * 输出 Base64(16 字节盐 + 12 字节 IV + 密文)。
 */
export async function aesEncrypt(plain: string, password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(password, salt);
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv as BufferSource }, key, encoder.encode(plain) as BufferSource),
  );
  const out = new Uint8Array(16 + 12 + cipher.length);
  out.set(salt, 0);
  out.set(iv, 16);
  out.set(cipher, 28);
  return bytesToBase64(out);
}

/** 解密 aesEncrypt 的输出；密文过短抛出 Error("short")，密码错误或数据损坏时 WebCrypto 抛出异常。 */
export async function aesDecrypt(payload: string, password: string): Promise<string> {
  const bytes = base64ToBytes(payload);
  if (bytes.length < 29) throw new Error("short");
  const salt = bytes.subarray(0, 16);
  const iv = bytes.subarray(16, 28);
  const cipher = bytes.subarray(28);
  const key = await deriveAesKey(password, salt);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: iv as BufferSource }, key, cipher as BufferSource);
  return decoder.decode(plain);
}

export type HmacAlgorithm = "SHA-1" | "SHA-256" | "SHA-512";

/** 计算 HMAC 并返回小写十六进制摘要。 */
export async function hmacHex(algorithm: HmacAlgorithm, key: string, message: string): Promise<string> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(key) as BufferSource,
    { name: "HMAC", hash: algorithm },
    false,
    ["sign"],
  );
  const buffer = await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(message) as BufferSource);
  return [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** RFC 4648 Base32 编码（A–Z、2–7，无填充）。 */
export function encodeBase32(bytes: Uint8Array): string {
  let bits = 0;
  let acc = 0;
  let out = "";
  for (const byte of bytes) {
    acc = (acc << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      out += BASE32_ALPHABET[(acc >> bits) & 31];
    }
  }
  if (bits) out += BASE32_ALPHABET[(acc << (5 - bits)) & 31];
  return out;
}

/** 解码 Base32（忽略空白、大小写与尾部填充）；非法字符抛出 Error("invalid")。 */
export function decodeBase32(input: string): Uint8Array {
  const clean = input
    .toUpperCase()
    .replace(/=+$/g, "")
    .replace(/\s+/g, "");
  if (!clean) throw new Error("invalid");
  let bits = "";
  for (const ch of clean) {
    const value = BASE32_ALPHABET.indexOf(ch);
    if (value < 0) throw new Error("invalid");
    bits += value.toString(2).padStart(5, "0");
  }
  const size = Math.floor(bits.length / 8);
  const bytes = new Uint8Array(size);
  for (let i = 0; i < size; i += 1) bytes[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
  return bytes;
}

/** 生成 20 字节（160 位）随机 TOTP 密钥，以 Base32 返回。 */
export function randomTotpSecret(byteLength = 20): string {
  const n = Math.min(64, Math.max(10, Math.trunc(byteLength)));
  const bytes = new Uint8Array(n);
  crypto.getRandomValues(bytes);
  return encodeBase32(bytes);
}

/** 当前 30 秒窗口还剩多少秒。 */
export function totpRemain(now = Date.now(), period = 30): number {
  return period - (Math.floor(now / 1000) % period);
}

/** 计算 RFC 6238 TOTP 口令（默认 6 位、30 秒、HMAC-SHA1）。 */
export async function totpCode(secret: string, now = Date.now(), digits = 6, period = 30): Promise<string> {
  const keyBytes = decodeBase32(secret);
  const counter = Math.floor(now / 1000 / period);
  const buffer = new ArrayBuffer(8);
  const view = new DataView(buffer);
  view.setUint32(0, Math.floor(counter / 0x100000000));
  view.setUint32(4, counter >>> 0);
  const key = await crypto.subtle.importKey("raw", keyBytes as BufferSource, { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, buffer));
  const offset = mac[mac.length - 1] & 0x0f;
  const bin =
    ((mac[offset] & 0x7f) << 24) |
    ((mac[offset + 1] & 0xff) << 16) |
    ((mac[offset + 2] & 0xff) << 8) |
    (mac[offset + 3] & 0xff);
  return String(bin % 10 ** digits).padStart(digits, "0");
}

/** 生成 otpauth:// 链接，便于导入认证器。 */
export function totpUri(secret: string, label = "HaoyangToolbox", issuer = "HaoyangToolbox"): string {
  const clean = secret.replace(/\s+/g, "");
  return `otpauth://totp/${encodeURIComponent(label)}?secret=${clean}&issuer=${encodeURIComponent(issuer)}&digits=6&period=30`;
}
