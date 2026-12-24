/** 迅雷（thunder://）与旋风（qqdl://）下载链接的编码 / 解码（纯函数，UTF-8）。 */

export type ThunderProtocol = "thunder" | "qqdl";

export interface ThunderDecodeResult {
  protocol: ThunderProtocol;
  url: string;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });

function toBase64(text: string): string {
  const bytes = encoder.encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(input: string): string {
  const clean = input.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
  if (!clean || !/^[A-Za-z0-9+/]+={0,2}$/.test(clean)) throw new Error("invalid");
  const padded = clean + "=".repeat((4 - (clean.length % 4)) % 4);
  try {
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
    return decoder.decode(bytes);
  } catch {
    throw new Error("invalid");
  }
}

function validateUrl(url: string): string {
  const value = url.trim();
  if (!value || /[\u0000-\u001f\u007f]/.test(value) || !/^[a-z][a-z0-9+.-]*:/i.test(value)) {
    throw new Error("invalid");
  }
  return value;
}

/** 编码为迅雷链接：thunder:// + Base64("AA" + URL + "ZZ")。 */
export function encodeThunder(url: string): string {
  const value = validateUrl(url);
  return `thunder://${toBase64(`AA${value}ZZ`)}`;
}

/** 编码为旋风链接：qqdl:// + Base64(URL)。 */
export function encodeQqdl(url: string): string {
  const value = validateUrl(url);
  return `qqdl://${toBase64(value)}`;
}

/** 解码迅雷或旋风链接；前缀不是 thunder:// / qqdl:// 或内容损坏时抛 "invalid"。 */
export function decodeThunder(input: string): ThunderDecodeResult {
  const value = input.trim();
  if (!value) throw new Error("empty");
  const match = /^(thunder|qqdl):\/\/(.+)$/i.exec(value);
  if (!match) throw new Error("invalid");
  const protocol = match[1]!.toLowerCase() as ThunderProtocol;
  const body = match[2]!.trim();
  if (protocol === "thunder") {
    const decoded = fromBase64(body);
    if (!decoded.startsWith("AA") || !decoded.endsWith("ZZ") || decoded.length < 4) throw new Error("invalid");
    return { protocol, url: validateUrl(decoded.slice(2, -2)) };
  }
  return { protocol, url: validateUrl(fromBase64(body)) };
}
