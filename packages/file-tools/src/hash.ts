import { md5, md5Bytes } from "./md5";

export interface HashResult {
  md5: string;
  sha1: string;
  sha256: string;
  sha512: string;
}

const encoder = new TextEncoder();

function toHex(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** 同时计算字节数据的 MD5、SHA-1、SHA-256、SHA-512（MD5 为纯 TS 实现，SHA 系列使用 WebCrypto）。 */
export async function hashBytes(data: Uint8Array): Promise<HashResult> {
  const [sha1, sha256, sha512] = await Promise.all([
    crypto.subtle.digest("SHA-1", data as BufferSource),
    crypto.subtle.digest("SHA-256", data as BufferSource),
    crypto.subtle.digest("SHA-512", data as BufferSource),
  ]);
  return { md5: md5Bytes(data), sha1: toHex(sha1), sha256: toHex(sha256), sha512: toHex(sha512) };
}

/** 同时计算文本的 MD5、SHA-1、SHA-256、SHA-512（SHA 系列使用 WebCrypto）。 */
export async function hashText(text: string): Promise<HashResult> {
  const result = await hashBytes(encoder.encode(text));
  return { ...result, md5: md5(text) };
}
