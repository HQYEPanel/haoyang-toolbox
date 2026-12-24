/** 从 .docx（zip）抽取正文纯文本：只读取 word/document.xml，不保留样式与图片。 */

function readU16(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] ?? 0) | ((bytes[offset + 1] ?? 0) << 8);
}

function readU32(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] ?? 0) |
      ((bytes[offset + 1] ?? 0) << 8) |
      ((bytes[offset + 2] ?? 0) << 16) |
      ((bytes[offset + 3] ?? 0) << 24)) >>>
    0
  );
}

async function inflateRaw(bytes: Uint8Array): Promise<Uint8Array> {
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  const stream = new Blob([copy]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const out = new Uint8Array(await new Response(stream).arrayBuffer());
  if (out.length > 64 * 1024 * 1024) throw new Error("docx");
  return out;
}

/** 按 zip 中央目录找到指定条目并解压（支持 store 与 deflate）；找不到或无 EOCD 抛 "docx"。 */
async function zipEntry(bytes: Uint8Array, wanted: string): Promise<Uint8Array> {
  let eocd = -1;
  const start = Math.max(0, bytes.length - 22 - 65535);
  for (let i = bytes.length - 22; i >= start; i -= 1) {
    if (readU32(bytes, i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("docx");
  let cursor = readU32(bytes, eocd + 16);
  const end = cursor + readU32(bytes, eocd + 12);
  while (cursor + 46 <= end) {
    if (readU32(bytes, cursor) !== 0x02014b50) break;
    const method = readU16(bytes, cursor + 10);
    const compSize = readU32(bytes, cursor + 20);
    const nameLen = readU16(bytes, cursor + 28);
    const extraLen = readU16(bytes, cursor + 30);
    const commentLen = readU16(bytes, cursor + 32);
    const local = readU32(bytes, cursor + 42);
    const name = new TextDecoder().decode(bytes.subarray(cursor + 46, cursor + 46 + nameLen));
    if (name === wanted) {
      const dataStart = local + 30 + readU16(bytes, local + 26) + readU16(bytes, local + 28);
      const data = bytes.subarray(dataStart, dataStart + compSize);
      if (method === 0) return data;
      if (method === 8) return inflateRaw(data);
      throw new Error("docx");
    }
    cursor += 46 + nameLen + extraLen + commentLen;
  }
  throw new Error("docx");
}

function decodeXml(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (match: string, code: string) => {
      const value = Number(code);
      return Number.isFinite(value) && value >= 0 && value <= 0x10ffff ? String.fromCodePoint(value) : match;
    })
    .replace(/&amp;/g, "&");
}

/** 从 WordprocessingML 字符串抽纯文本：w:tab → 制表符、w:br → 换行、段落换行，合并 3 个以上空行。 */
export function docxXmlToText(xml: string): string {
  const text = xml
    .replace(/<w:tab\/>/g, "\t")
    .replace(/<w:br\/>/g, "\n")
    .replace(/<\/w:p>/g, "\n")
    .replace(/<w:t[^>]*>([^<]*)<\/w:t>/g, (_, value: string) => decodeXml(value))
    .replace(/<[^>]+>/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (!text) throw new Error("docx");
  return text;
}

/** 读取 .docx 的 ArrayBuffer 并返回正文纯文本；不是合法 zip、缺少 document.xml 或正文为空时抛 "docx"。 */
export async function docxPlainText(buffer: ArrayBuffer): Promise<string> {
  let xmlBytes: Uint8Array;
  try {
    xmlBytes = await zipEntry(new Uint8Array(buffer), "word/document.xml");
  } catch (error) {
    if (error instanceof Error && error.message === "docx") throw error;
    throw new Error("docx");
  }
  return docxXmlToText(new TextDecoder().decode(xmlBytes));
}
