import { md5 } from "./md5";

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

/** 同时计算文本的 MD5、SHA-1、SHA-256、SHA-512（SHA 系列使用 WebCrypto）。 */
export async function hashText(text: string): Promise<HashResult> {
  const data = encoder.encode(text);
  const [sha1, sha256, sha512] = await Promise.all([
    crypto.subtle.digest("SHA-1", data),
    crypto.subtle.digest("SHA-256", data),
    crypto.subtle.digest("SHA-512", data),
  ]);
  return { md5: md5(text), sha1: toHex(sha1), sha256: toHex(sha256), sha512: toHex(sha512) };
}
