/**
 * 字符串压缩 / 解压（deflate-raw + Base64URL），基于浏览器与 Node 均内置的 CompressionStream。
 * 适合把较长的文本压缩成便于复制粘贴的短字符串；解压输出上限 4 MB，防止压缩炸弹。
 */

const MAX_OUTPUT_BYTES = 4 * 1024 * 1024;

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 512) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 512));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array {
  const clean = text.replace(/\s+/g, "");
  if (!clean || !/^[A-Za-z0-9_-]+$/.test(clean) || clean.length % 4 === 1) throw new Error("invalid");
  const padded = clean.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (clean.length % 4)) % 4);
  let binary: string;
  try {
    binary = atob(padded);
  } catch {
    throw new Error("invalid");
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  return copy;
}

/** 把文本 deflate 压缩后编码成 Base64URL（无填充）。 */
export async function compressText(text: string): Promise<string> {
  const input = toArrayBuffer(new TextEncoder().encode(text));
  const stream = new Blob([input]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  const buffer = await new Response(stream).arrayBuffer();
  return toBase64Url(new Uint8Array(buffer));
}

/** 解压 compressText 生成的 Base64URL 文本；输入非法或解压结果超过 4 MB 时抛出 Error("invalid" / "tooLarge")。 */
export async function decompressText(input: string): Promise<string> {
  const raw = fromBase64Url(input);
  const stream = new Blob([toArrayBuffer(raw)]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > MAX_OUTPUT_BYTES) {
          try {
            await reader.cancel();
          } catch {
            /* 取消失败不应掩盖超限错误 */
          }
          throw new Error("tooLarge");
        }
        chunks.push(value);
      }
    }
  } catch (error) {
    if (error instanceof Error && error.message === "tooLarge") throw error;
    throw new Error("invalid");
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(out);
  } catch {
    throw new Error("invalid");
  }
}
