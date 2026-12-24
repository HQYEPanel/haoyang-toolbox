/**
 * PNG 元数据解析与文本块编辑（纯函数）。
 * - parsePng：解析签名、IHDR、pHYs、gAMA、tIME、tEXt / iTXt / zTXt 文本块并校验每个块的 CRC。
 * - buildPngWithText：保留原图的像素数据块，只替换文本块（tEXt / iTXt / zTXt），重新计算新块 CRC 后输出 PNG 字节。
 * 不依赖第三方库，也不做图像解码，文件只在本地处理。
 */

export const PNG_SIGNATURE = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  return table;
})();

/** 标准 PNG / ZIP CRC-32（IEEE 802.3） */
export function pngCrc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i += 1) {
    crc = CRC_TABLE[(crc ^ data[i]!) & 0xff]! ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export interface PngChunkInfo {
  type: string;
  length: number;
  crcOk: boolean;
}

export interface PngTextEntry {
  keyword: string;
  text: string;
  language?: string;
  translatedKeyword?: string;
  /** zTXt 或压缩的 iTXt 无法同步解压，text 为空串 */
  compressed?: boolean;
}

export interface PngInfo {
  width: number;
  height: number;
  bitDepth: number;
  colorType: number;
  colorTypeName: string;
  interlace: boolean;
  chunks: PngChunkInfo[];
  /** 按类型汇总的块数量（IHDR、IDAT、IEND 等） */
  chunkCounts: { type: string; count: number; bytes: number }[];
  texts: PngTextEntry[];
  phys: { xDensity: number; yDensity: number; unit: "meter" | "unknown" } | null;
  gamma: number | null;
  lastModified: string | null;
  /** APNG：存在 acTL 块 */
  animated: boolean;
  paletteColors: number | null;
  hasIcc: boolean;
  crcErrors: number;
}

const COLOR_TYPES: Record<number, string> = {
  0: "grayscale",
  2: "rgb",
  3: "indexed",
  4: "grayscale-alpha",
  6: "rgba",
};

const TEXT_CHUNKS = new Set(["tEXt", "iTXt", "zTXt"]);

function latin1(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 1) out += String.fromCharCode(bytes[i]!);
  return out;
}

const utf8Decoder = new TextDecoder("utf-8");

function readName(data: Uint8Array, start: number, limit: number): { name: string; next: number } {
  let end = start;
  while (end < limit && data[end] !== 0) end += 1;
  return { name: latin1(data.subarray(start, end)), next: Math.min(limit, end + 1) };
}

function parseTextChunk(type: string, data: Uint8Array): PngTextEntry | null {
  if (type === "tEXt") {
    const { name, next } = readName(data, 0, data.length);
    if (!name) return null;
    return { keyword: name, text: latin1(data.subarray(next)) };
  }
  if (type === "zTXt") {
    const { name } = readName(data, 0, data.length);
    if (!name) return null;
    return { keyword: name, text: "", compressed: true };
  }
  // iTXt：keyword \0 compressionFlag compressionMethod languageTag \0 translatedKeyword \0 text
  const { name, next } = readName(data, 0, data.length);
  if (!name || next + 1 >= data.length) return null;
  const flag = data[next]!;
  const lang = readName(data, next + 2, data.length);
  const trans = readName(data, lang.next, data.length);
  const body = data.subarray(trans.next);
  if (flag === 1) return { keyword: name, text: "", language: lang.name, translatedKeyword: trans.name, compressed: true };
  return {
    keyword: name,
    text: utf8Decoder.decode(body),
    language: lang.name,
    translatedKeyword: trans.name,
  };
}

function matchesSignature(bytes: Uint8Array): boolean {
  if (bytes.length < PNG_SIGNATURE.length) return false;
  for (let i = 0; i < PNG_SIGNATURE.length; i += 1) if (bytes[i] !== PNG_SIGNATURE[i]) return false;
  return true;
}

/** 解析 PNG 字节；签名或块结构损坏时抛 "signature" / "truncated" / "ihdr"。 */
export function parsePng(bytes: Uint8Array): PngInfo {
  if (!matchesSignature(bytes)) throw new Error("signature");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunks: PngChunkInfo[] = [];
  const texts: PngTextEntry[] = [];
  const counts = new Map<string, { count: number; bytes: number }>();
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = false;
  let phys: PngInfo["phys"] = null;
  let gamma: number | null = null;
  let lastModified: string | null = null;
  let animated = false;
  let paletteColors: number | null = null;
  let hasIcc = false;
  let crcErrors = 0;
  let sawHeader = false;
  let sawEnd = false;
  let pos = PNG_SIGNATURE.length;

  while (pos + 12 <= bytes.length) {
    const length = view.getUint32(pos, false);
    if (length > 0x7fffffff || pos + 12 + length > bytes.length) throw new Error("truncated");
    const type = latin1(bytes.subarray(pos + 4, pos + 8));
    if (!/^[A-Za-z]{4}$/.test(type)) throw new Error("truncated");
    const dataStart = pos + 8;
    const dataEnd = dataStart + length;
    const storedCrc = view.getUint32(dataEnd, false);
    const actualCrc = pngCrc32(bytes.subarray(pos + 4, dataEnd));
    const crcOk = storedCrc === actualCrc;
    if (!crcOk) crcErrors += 1;
    chunks.push({ type, length, crcOk });
    const count = counts.get(type) ?? { count: 0, bytes: 0 };
    count.count += 1;
    count.bytes += length;
    counts.set(type, count);
    const data = bytes.subarray(dataStart, dataEnd);

    if (type === "IHDR") {
      if (length !== 13 || sawHeader) throw new Error("ihdr");
      sawHeader = true;
      width = view.getUint32(dataStart, false);
      height = view.getUint32(dataStart + 4, false);
      bitDepth = data[8]!;
      colorType = data[9]!;
      interlace = data[12] === 1;
    } else if (type === "PLTE") {
      paletteColors = Math.floor(length / 3);
    } else if (type === "pHYs" && length === 9) {
      phys = {
        xDensity: view.getUint32(dataStart, false),
        yDensity: view.getUint32(dataStart + 4, false),
        unit: data[8] === 1 ? "meter" : "unknown",
      };
    } else if (type === "gAMA" && length === 4) {
      gamma = view.getUint32(dataStart, false) / 100000;
    } else if (type === "tIME" && length === 7) {
      const pad = (n: number, w = 2): string => String(n).padStart(w, "0");
      const year = view.getUint16(dataStart, false);
      lastModified = `${pad(year, 4)}-${pad(data[2]!)}-${pad(data[3]!)} ${pad(data[4]!)}:${pad(data[5]!)}:${pad(data[6]!)}`;
    } else if (type === "acTL") {
      animated = true;
    } else if (type === "iCCP") {
      hasIcc = true;
    } else if (TEXT_CHUNKS.has(type)) {
      const entry = parseTextChunk(type, data);
      if (entry) texts.push(entry);
    }

    pos = dataEnd + 4;
    if (type === "IEND") {
      sawEnd = true;
      break;
    }
  }
  if (!sawHeader) throw new Error("ihdr");
  // 缺少 IEND（文件被截断）或存在无法完整解析的尾随数据
  if (!sawEnd || pos > bytes.length) throw new Error("truncated");

  return {
    width,
    height,
    bitDepth,
    colorType,
    colorTypeName: COLOR_TYPES[colorType] ?? "unknown",
    interlace,
    chunks,
    chunkCounts: [...counts.entries()].map(([type, value]) => ({ type, count: value.count, bytes: value.bytes })),
    texts,
    phys,
    gamma,
    lastModified,
    animated,
    paletteColors,
    hasIcc,
    crcErrors,
  };
}

/** 由 pHYs 计算 DPI（仅当单位为米时有效） */
export function pngDpi(info: Pick<PngInfo, "phys">): { x: number; y: number } | null {
  if (!info.phys || info.phys.unit !== "meter") return null;
  return {
    x: Math.round(info.phys.xDensity * 0.0254 * 100) / 100,
    y: Math.round(info.phys.yDensity * 0.0254 * 100) / 100,
  };
}

function encodeLatin1(text: string): Uint8Array | null {
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code > 0xff) return null;
    out[i] = code;
  }
  return out;
}

function validateKeyword(keyword: string): void {
  if (!keyword || keyword.length > 79 || /[\0\r\n]/.test(keyword)) throw new Error("keyword");
  // PNG 规范：关键字只允许 Latin-1 可打印字符（32–126、161–255），且首尾不留空格。
  if (!/^[\x20-\x7e\xa1-\xff]+$/.test(keyword) || /^\s|\s$/.test(keyword)) throw new Error("keyword");
}

function concat(parts: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const part of parts) total += part.length;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const part of parts) {
    out.set(part, pos);
    pos += part.length;
  }
  return out;
}

function makeChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length, false);
  for (let i = 0; i < 4; i += 1) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, pngCrc32(out.subarray(4, 8 + data.length)), false);
  return out;
}

const utf8Encoder = new TextEncoder();

/** 把一条文本记录编码为 tEXt（Latin-1 可表示时）或 iTXt（UTF-8，支持中文）块。 */
export function buildPngTextChunk(entry: { keyword: string; text: string; language?: string; translatedKeyword?: string }): Uint8Array {
  const keyword = entry.keyword.trim();
  validateKeyword(keyword);
  const key = encodeLatin1(keyword)!;
  const text = entry.text;
  if (text.length > 1_000_000) throw new Error("toolarge");
  const latin = encodeLatin1(text);
  if (latin && !text.includes("\0")) {
    return makeChunk("tEXt", concat([key, new Uint8Array([0]), latin]));
  }
  const lang = encodeLatin1(entry.language ?? "") ?? new Uint8Array(0);
  const translated = encodeLatin1(entry.translatedKeyword ?? "") ?? new Uint8Array(0);
  return makeChunk(
    "iTXt",
    concat([key, new Uint8Array([0, 0, 0]), lang, new Uint8Array([0]), translated, new Uint8Array([0]), utf8Encoder.encode(text)]),
  );
}

/** 解析界面里的 "关键字=内容" 多行文本；每个非空行一条，`=` 之后的内容可包含等号。 */
export function parseTextEntryLines(input: string): PngTextEntry[] {
  const out: PngTextEntry[] = [];
  for (const rawLine of input.replace(/\r\n?/g, "\n").split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const keyword = line.slice(0, eq).trim();
    const text = line.slice(eq + 1).trim();
    if (keyword) out.push({ keyword, text });
  }
  return out;
}

/**
 * 用新的文本块替换原 PNG 中的所有 tEXt / iTXt / zTXt 块，其余块（含像素数据）原样保留。
 * 新文本块插入在 IHDR 之后；不合法关键字抛 "keyword"，缺少签名抛 "signature"，结构损坏抛 "truncated"。
 */
export function buildPngWithText(source: Uint8Array, entries: PngTextEntry[]): Uint8Array {
  if (!matchesSignature(source)) throw new Error("signature");
  const view = new DataView(source.buffer, source.byteOffset, source.byteLength);
  const pieces: Uint8Array[] = [source.subarray(0, PNG_SIGNATURE.length)];
  let pos = PNG_SIGNATURE.length;
  let inserted = false;
  let sawHeader = false;
  let sawEnd = false;

  // 先构造新文本块，关键字或长度不合法时在遍历前就抛错。
  const newChunks = entries.map((entry) => buildPngTextChunk(entry));

  while (pos + 12 <= source.length) {
    const length = view.getUint32(pos, false);
    if (length > 0x7fffffff || pos + 12 + length > source.length) throw new Error("truncated");
    const type = latin1(source.subarray(pos + 4, pos + 8));
    if (type === "IHDR" && pos === PNG_SIGNATURE.length) sawHeader = true;
    const raw = source.subarray(pos, pos + 12 + length);
    pos += 12 + length;
    if (type === "IHDR") {
      pieces.push(raw);
      if (!inserted) {
        pieces.push(...newChunks);
        inserted = true;
      }
      continue;
    }
    if (TEXT_CHUNKS.has(type)) continue;
    pieces.push(raw);
    if (type === "IEND") {
      sawEnd = true;
      break;
    }
  }
  if (!sawHeader) throw new Error("ihdr");
  if (!sawEnd || pos > source.length) throw new Error("truncated");
  // IEND 之后的尾随字节原样保留
  if (pos < source.length) pieces.push(source.subarray(pos));
  return concat(pieces);
}
