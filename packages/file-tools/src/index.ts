export type JsonMode = "pretty" | "minify";

export interface JsonResult {
  ok: boolean;
  text: string;
  error: string;
}

export function transformJson(input: string, mode: JsonMode): JsonResult {
  if (input.trim() === "") return { ok: true, text: "", error: "" };
  try {
    const data: unknown = JSON.parse(input);
    const text = mode === "pretty" ? JSON.stringify(data, null, 2) : JSON.stringify(data);
    return { ok: true, text, error: "" };
  } catch (error) {
    return { ok: false, text: "", error: error instanceof Error ? error.message : String(error) };
  }
}

export type CodecMode = "base64-encode" | "base64-decode" | "url-encode" | "url-decode";

export interface CodecResult {
  ok: boolean;
  text: string;
  error: string;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });

export function encodeBase64(text: string): string {
  const bytes = encoder.encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function decodeBase64(text: string): string {
  const binary = atob(text.trim());
  const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
  return decoder.decode(bytes);
}

export function runCodec(input: string, mode: CodecMode): CodecResult {
  if (input === "") return { ok: true, text: "", error: "" };
  try {
    switch (mode) {
      case "base64-encode":
        return { ok: true, text: encodeBase64(input), error: "" };
      case "base64-decode":
        return { ok: true, text: decodeBase64(input), error: "" };
      case "url-encode":
        return { ok: true, text: encodeURIComponent(input), error: "" };
      case "url-decode":
        return { ok: true, text: decodeURIComponent(input), error: "" };
    }
  } catch (error) {
    return { ok: false, text: "", error: error instanceof Error ? error.message : String(error) };
  }
}

export { diffLines, testRegex, type DiffLine, type DiffLineType, type RegexHit } from "./text-ops";
export { hashText, type HashResult } from "./hash";
export {
  dateToUnixSeconds,
  parseLocalInputValue,
  toLocalInputValue,
  unixToDate,
} from "./timestamp";
export {
  generatePassword,
  generateUuids,
  PASSWORD_SETS,
  type PasswordCharset,
  type PasswordOptions,
} from "./generate";
