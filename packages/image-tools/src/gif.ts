/**
 * GIF 拆帧（纯函数）：解析 GIF87a / GIF89a，LZW 解码每帧像素，按处置方式（disposal）合成到逻辑画布，
 * 输出每帧的 RGBA 像素与延迟。不依赖第三方库，图像数据只在本地解析。
 */

export interface GifFrame {
  index: number;
  left: number;
  top: number;
  width: number;
  height: number;
  /** 帧延迟（毫秒） */
  delayMs: number;
  disposal: number;
  transparentIndex: number;
  interlaced: boolean;
  /** 合成后的整幅逻辑画布 RGBA（width × height × 4） */
  rgba: Uint8ClampedArray;
}

export interface GifDecoded {
  width: number;
  height: number;
  version: string;
  /** 循环次数，0 表示无限循环 */
  loopCount: number;
  frames: GifFrame[];
  durationMs: number;
}

const MAX_SCREEN_PIXELS = 16_777_216;
const MAX_FRAMES = 200;
const MAX_TOTAL_PIXELS = 30_000_000;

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

function readSubBlocks(bytes: Uint8Array, start: number): { data: Uint8Array; next: number } {
  const parts: Uint8Array[] = [];
  let pos = start;
  for (;;) {
    if (pos >= bytes.length) throw new Error("gif-truncated");
    const size = bytes[pos]!;
    pos += 1;
    if (size === 0) break;
    if (pos + size > bytes.length) throw new Error("gif-truncated");
    parts.push(bytes.subarray(pos, pos + size));
    pos += size;
  }
  return { data: concat(parts), next: pos };
}

/** LZW 解码：LSB 优先的变长码流，返回颜色索引；长度不足 expected 时抛 "gif-data"。 */
export function lzwDecode(minCodeSize: number, data: Uint8Array, expected: number): Uint8Array {
  if (minCodeSize < 2 || minCodeSize > 8) throw new Error("gif-lzw");
  const clearCode = 1 << minCodeSize;
  const endCode = clearCode + 1;
  const out = new Uint8Array(expected);
  let outLen = 0;
  let codeSize = minCodeSize + 1;
  let nextCode = endCode + 1;
  let table: (Uint8Array | null)[] = [];
  const reset = (): void => {
    table = new Array<Uint8Array | null>(4096).fill(null);
    for (let i = 0; i < clearCode; i += 1) table[i] = Uint8Array.of(i);
    codeSize = minCodeSize + 1;
    nextCode = endCode + 1;
  };
  reset();

  let bitPos = 0;
  let prev: Uint8Array | null = null;
  const totalBits = data.length * 8;
  const readCode = (): number | null => {
    if (bitPos + codeSize > totalBits) return null;
    let code = 0;
    for (let i = 0; i < codeSize; i += 1) {
      const bit = bitPos + i;
      const byte = data[bit >> 3]!;
      if ((byte >> (bit & 7)) & 1) code |= 1 << i;
    }
    bitPos += codeSize;
    return code;
  };

  for (;;) {
    const code = readCode();
    if (code === null) break;
    if (code === clearCode) {
      reset();
      prev = null;
      continue;
    }
    if (code === endCode) break;
    let entry: Uint8Array;
    if (code < nextCode && table[code]) {
      entry = table[code]!;
    } else if (code === nextCode && prev) {
      entry = new Uint8Array(prev.length + 1);
      entry.set(prev);
      entry[prev.length] = prev[0]!;
    } else {
      throw new Error("gif-data");
    }
    for (let i = 0; i < entry.length && outLen < expected; i += 1) out[outLen++] = entry[i]!;
    if (prev && nextCode < 4096) {
      const merged = new Uint8Array(prev.length + 1);
      merged.set(prev);
      merged[prev.length] = entry[0]!;
      table[nextCode] = merged;
      nextCode += 1;
      if (nextCode === 1 << codeSize && codeSize < 12) codeSize += 1;
    }
    prev = entry;
  }
  if (outLen < expected) throw new Error("gif-data");
  return out;
}

function rowOrder(height: number, interlaced: boolean): number[] {
  if (!interlaced) {
    const rows = new Array<number>(height);
    for (let y = 0; y < height; y += 1) rows[y] = y;
    return rows;
  }
  const rows: number[] = [];
  const starts = [0, 4, 2, 1];
  const steps = [8, 8, 4, 2];
  for (let pass = 0; pass < 4; pass += 1) {
    for (let y = starts[pass]!; y < height; y += steps[pass]!) rows.push(y);
  }
  return rows;
}

function clearRect(canvas: Uint8ClampedArray, screenWidth: number, left: number, top: number, width: number, height: number): void {
  for (let y = top; y < top + height; y += 1) {
    const start = (y * screenWidth + left) * 4;
    canvas.fill(0, start, start + width * 4);
  }
}

/** 解码 GIF；非法格式抛 "gif-invalid" / "gif-lzw" / "gif-data" / "gif-truncated"，过大抛 "gif-toolarge"。 */
export function decodeGif(bytes: Uint8Array): GifDecoded {
  if (bytes.length < 13) throw new Error("gif-invalid");
  const versionRaw = String.fromCharCode(...bytes.subarray(0, 6));
  if (versionRaw !== "GIF87a" && versionRaw !== "GIF89a") throw new Error("gif-invalid");
  const width = bytes[6]! | (bytes[7]! << 8);
  const height = bytes[8]! | (bytes[9]! << 8);
  if (width <= 0 || height <= 0 || width * height > MAX_SCREEN_PIXELS) throw new Error("gif-invalid");
  const packed = bytes[10]!;
  const globalTable: Uint8Array | null =
    packed & 0x80 ? bytes.subarray(13, 13 + 3 * (1 << ((packed & 0x07) + 1))) : null;
  let pos = packed & 0x80 ? 13 + 3 * (1 << ((packed & 0x07) + 1)) : 13;
  if (pos > bytes.length) throw new Error("gif-truncated");

  const screen = new Uint8ClampedArray(width * height * 4);
  const frames: GifFrame[] = [];
  let loopCount = 0;
  let durationMs = 0;
  let pendingDisposal = 0;
  let pendingRect: { left: number; top: number; width: number; height: number } | null = null;
  let pendingRestore: Uint8ClampedArray | null = null;
  let gceDelay = 0;
  let gceDisposal = 0;
  let gceTransparent = -1;

  while (pos < bytes.length) {
    const block = bytes[pos]!;
    if (block === 0x3b) break; // trailer
    if (block === 0x21) {
      if (pos + 1 >= bytes.length) throw new Error("gif-truncated");
      const label = bytes[pos + 1]!;
      if (label === 0xf9) {
        const { data, next } = readSubBlocks(bytes, pos + 2);
        if (data.length >= 4) {
          const flags = data[0]!;
          gceDisposal = (flags >> 2) & 0x07;
          gceTransparent = flags & 0x01 ? data[3]! : -1;
          gceDelay = (data[1]! | (data[2]! << 8)) * 10;
        }
        pos = next;
      } else if (label === 0xff) {
        const { data, next } = readSubBlocks(bytes, pos + 2);
        const app = String.fromCharCode(...data.subarray(0, 11));
        if ((app === "NETSCAPE2.0" || app === "ANIMEXTS1.0") && data.length >= 14 && data[11] === 1) {
          loopCount = data[12]! | (data[13]! << 8);
        }
        pos = next;
      } else {
        pos = readSubBlocks(bytes, pos + 2).next;
      }
      continue;
    }
    if (block !== 0x2c) throw new Error("gif-invalid");
    if (pos + 10 > bytes.length) throw new Error("gif-truncated");
    const left = bytes[pos + 1]! | (bytes[pos + 2]! << 8);
    const top = bytes[pos + 3]! | (bytes[pos + 4]! << 8);
    const frameWidth = bytes[pos + 5]! | (bytes[pos + 6]! << 8);
    const frameHeight = bytes[pos + 7]! | (bytes[pos + 8]! << 8);
    const imageFlags = bytes[pos + 9]!;
    pos += 10;
    let colorTable = globalTable;
    if (imageFlags & 0x80) {
      const size = 3 * (1 << ((imageFlags & 0x07) + 1));
      colorTable = bytes.subarray(pos, pos + size);
      pos += size;
    }
    const interlaced = Boolean(imageFlags & 0x40);
    if (!colorTable || frameWidth <= 0 || frameHeight <= 0 || left + frameWidth > width || top + frameHeight > height) {
      throw new Error("gif-invalid");
    }
    if (pos >= bytes.length) throw new Error("gif-truncated");
    const minCodeSize = bytes[pos]!;
    pos += 1;
    const sub = readSubBlocks(bytes, pos);
    pos = sub.next;
    const indices = lzwDecode(minCodeSize, sub.data, frameWidth * frameHeight);

    if (frames.length >= MAX_FRAMES || (frames.length + 1) * width * height > MAX_TOTAL_PIXELS) {
      throw new Error("gif-toolarge");
    }

    // 应用上一帧的处置方式
    if (pendingRestore) {
      screen.set(pendingRestore);
      pendingRestore = null;
    }
    if (pendingRect) {
      clearRect(screen, width, pendingRect.left, pendingRect.top, pendingRect.width, pendingRect.height);
      pendingRect = null;
    }
    const restorePoint = gceDisposal === 3 ? screen.slice() : null;

    // 绘制当前帧
    const rows = rowOrder(frameHeight, interlaced);
    const paletteEntries = Math.floor(colorTable.length / 3);
    for (let fy = 0; fy < frameHeight; fy += 1) {
      const sy = top + rows[fy]!;
      for (let fx = 0; fx < frameWidth; fx += 1) {
        const index = indices[fy * frameWidth + fx]!;
        if (index === gceTransparent) continue;
        const color = index < paletteEntries ? index : 0;
        const dst = (sy * width + left + fx) * 4;
        screen[dst] = colorTable[color * 3]!;
        screen[dst + 1] = colorTable[color * 3 + 1]!;
        screen[dst + 2] = colorTable[color * 3 + 2]!;
        screen[dst + 3] = 255;
      }
    }

    frames.push({
      index: frames.length,
      left,
      top,
      width: frameWidth,
      height: frameHeight,
      delayMs: gceDelay,
      disposal: gceDisposal,
      transparentIndex: gceTransparent,
      interlaced,
      rgba: screen.slice(),
    });
    durationMs += gceDelay;

    pendingDisposal = gceDisposal;
    if (pendingDisposal === 2) pendingRect = { left, top, width: frameWidth, height: frameHeight };
    else if (pendingDisposal === 3) pendingRestore = restorePoint;
    gceDelay = 0;
    gceDisposal = 0;
    gceTransparent = -1;
  }

  if (frames.length === 0) throw new Error("gif-invalid");
  return { width, height, version: versionRaw, loopCount, frames, durationMs };
}
