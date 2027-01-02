/**
 * GIF 动图编码（纯本地）：多帧 RGBA 像素 → 全局调色板（中位切分量化）→ LZW 压缩 → GIF89a 字节流。
 * 不依赖第三方库，与同目录 gif.ts 的解码器配套（支持 NETSCAPE 循环扩展与逐帧延迟）。
 */

export interface GifEncodeFrame {
  /** 整幅画布的 RGBA 像素（width × height × 4） */
  rgba: Uint8ClampedArray;
  /** 该帧延迟（毫秒，默认取 options.delayMs 或 200） */
  delayMs?: number;
}

export interface GifEncodeOptions {
  width: number;
  height: number;
  /** 默认每帧延迟（毫秒，默认 200） */
  delayMs?: number;
  /** 循环次数：0 表示无限循环（默认 0） */
  loop?: number;
  /** 全局调色板颜色数上限 2–256（默认 256） */
  maxColors?: number;
}

export const GIF_MAX_FRAMES = 120;
/** 单帧最大像素（防止一次生成过大的动图） */
export const GIF_MAX_FRAME_PIXELS = 1_000_000;
/** 总像素上限（帧数 × 宽 × 高） */
export const GIF_MAX_TOTAL_PIXELS = 30_000_000;

interface RGB {
  r: number;
  g: number;
  b: number;
}

function clampByte(n: number): number {
  return Math.min(255, Math.max(0, Math.round(n)));
}

function packRgb(r: number, g: number, b: number): number {
  return (r << 16) | (g << 8) | b;
}

/** 中位切分量化：从样本像素中选出至多 maxColors 种代表色（样本为 0xrrggbb 整数）。 */
function medianCut(samples: number[], maxColors: number): RGB[] {
  if (samples.length === 0) return [{ r: 0, g: 0, b: 0 }];
  let boxes: number[][] = [samples];
  const channel = (packed: number, ch: number): number =>
    ch === 0 ? (packed >> 16) & 255 : ch === 1 ? (packed >> 8) & 255 : packed & 255;

  while (boxes.length < maxColors) {
    let bestIdx = -1;
    let bestRange = 0;
    let bestChannel = 0;
    for (let i = 0; i < boxes.length; i += 1) {
      const box = boxes[i]!;
      if (box.length < 2) continue;
      let rMin = 255;
      let rMax = 0;
      let gMin = 255;
      let gMax = 0;
      let bMin = 255;
      let bMax = 0;
      for (const packed of box) {
        const r = (packed >> 16) & 255;
        const g = (packed >> 8) & 255;
        const b = packed & 255;
        if (r < rMin) rMin = r;
        if (r > rMax) rMax = r;
        if (g < gMin) gMin = g;
        if (g > gMax) gMax = g;
        if (b < bMin) bMin = b;
        if (b > bMax) bMax = b;
      }
      const ranges = [rMax - rMin, gMax - gMin, bMax - bMin];
      let ch = 0;
      if (ranges[1]! > ranges[ch]!) ch = 1;
      if (ranges[2]! > ranges[ch]!) ch = 2;
      const range = ranges[ch]!;
      if (range > bestRange) {
        bestRange = range;
        bestIdx = i;
        bestChannel = ch;
      }
    }
    if (bestIdx < 0 || bestRange === 0) break;
    const box = boxes[bestIdx]!;
    box.sort((x, y) => channel(x, bestChannel) - channel(y, bestChannel) || x - y);
    const mid = box.length >> 1;
    const left = box.slice(0, mid);
    const right = box.slice(mid);
    boxes.splice(bestIdx, 1, left, right);
  }

  return boxes.map((box) => {
    let r = 0;
    let g = 0;
    let b = 0;
    for (const packed of box) {
      r += (packed >> 16) & 255;
      g += (packed >> 8) & 255;
      b += packed & 255;
    }
    const n = box.length || 1;
    return { r: clampByte(r / n), g: clampByte(g / n), b: clampByte(b / n) };
  });
}

/**
 * 生成全局调色板（≤ maxColors 色，按中位切分取平均色）。
 * 仅用于测试/调试或外部复用；encodeGif 内部使用同一逻辑。
 */
export function buildGifPalette(frames: Uint8ClampedArray[], maxColors = 256): RGB[] {
  const limit = Math.min(256, Math.max(2, Math.round(maxColors)));
  let totalPixels = 0;
  for (const frame of frames) totalPixels += Math.floor(frame.length / 4);
  const stride = Math.max(1, Math.floor(totalPixels / 10000));
  const samples: number[] = [];
  let seen = 0;
  for (const frame of frames) {
    const count = Math.floor(frame.length / 4);
    for (let p = 0; p < count; p += 1) {
      if (seen % stride === 0) {
        const o = p * 4;
        samples.push(packRgb(frame[o] ?? 0, frame[o + 1] ?? 0, frame[o + 2] ?? 0));
      }
      seen += 1;
    }
  }
  return medianCut(samples, limit);
}

/** GIF 变长码 LZW 编码（LSB 优先），返回未分块的压缩字节流。 */
export function lzwEncode(minCodeSize: number, indices: Uint8Array): Uint8Array {
  const clearCode = 1 << minCodeSize;
  const endCode = clearCode + 1;
  const out: number[] = [];
  let bitBuf = 0;
  let bitCount = 0;
  let codeSize = minCodeSize + 1;

  const writeBits = (code: number, size: number): void => {
    bitBuf |= code << bitCount;
    bitCount += size;
    while (bitCount >= 8) {
      out.push(bitBuf & 0xff);
      bitBuf >>>= 8;
      bitCount -= 8;
    }
  };

  let table = new Map<number, number>();
  let nextCode = endCode + 1;
  writeBits(clearCode, codeSize);
  if (indices.length === 0) {
    writeBits(endCode, codeSize);
    if (bitCount > 0) out.push(bitBuf & 0xff);
    return Uint8Array.from(out);
  }
  let prefix = indices[0]!;
  for (let i = 1; i < indices.length; i += 1) {
    const k = indices[i]!;
    const key = (prefix << 8) | k;
    const found = table.get(key);
    if (found !== undefined) {
      prefix = found;
      continue;
    }
    writeBits(prefix, codeSize);
    if (nextCode < 4096) {
      table.set(key, nextCode);
      nextCode += 1;
      if (nextCode > 1 << codeSize && codeSize < 12) codeSize += 1;
    } else {
      writeBits(clearCode, codeSize);
      table = new Map<number, number>();
      codeSize = minCodeSize + 1;
      nextCode = endCode + 1;
    }
    prefix = k;
  }
  writeBits(prefix, codeSize);
  writeBits(endCode, codeSize);
  if (bitCount > 0) out.push(bitBuf & 0xff);
  return Uint8Array.from(out);
}

function pushUint16(out: number[], value: number): void {
  out.push(value & 0xff, (value >> 8) & 0xff);
}

function pushSubBlocks(out: number[], data: Uint8Array): void {
  for (let offset = 0; offset < data.length; offset += 255) {
    const chunk = data.subarray(offset, Math.min(offset + 255, data.length));
    out.push(chunk.length);
    for (const byte of chunk) out.push(byte);
  }
  out.push(0);
}

/**
 * 把多帧 RGBA 画面编码为 GIF89a 字节流。
 * 所有帧需与 width × height 匹配；非法输入抛 "gif-no-frames" / "gif-size" / "gif-input" / "gif-too-large"。
 */
export function encodeGif(frames: GifEncodeFrame[], options: GifEncodeOptions): Uint8Array {
  if (!Array.isArray(frames) || frames.length === 0) throw new Error("gif-no-frames");
  const width = Math.round(options.width);
  const height = Math.round(options.height);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1 || width > 65535 || height > 65535) {
    throw new Error("gif-size");
  }
  if (frames.length > GIF_MAX_FRAMES) throw new Error("gif-too-large");
  const pixels = width * height;
  if (pixels > GIF_MAX_FRAME_PIXELS) throw new Error("gif-size");
  if (pixels * frames.length > GIF_MAX_TOTAL_PIXELS) throw new Error("gif-too-large");
  for (const frame of frames) {
    if (!frame || !frame.rgba || frame.rgba.length !== pixels * 4) throw new Error("gif-input");
  }
  const maxColors = Math.min(256, Math.max(2, Math.round(options.maxColors ?? 256)));
  const palette = buildGifPalette(
    frames.map((f) => f.rgba),
    maxColors
  );
  let bits = 1;
  while (1 << bits < palette.length) bits += 1;
  const tableSize = 1 << bits;

  // 最近色查找（带缓存）
  const cache = new Map<number, number>();
  const nearestIndex = (packed: number): number => {
    const cached = cache.get(packed);
    if (cached !== undefined) return cached;
    const r = (packed >> 16) & 255;
    const g = (packed >> 8) & 255;
    const b = packed & 255;
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < palette.length; i += 1) {
      const p = palette[i]!;
      const dr = p.r - r;
      const dg = p.g - g;
      const db = p.b - b;
      const dist = dr * dr + dg * dg + db * db;
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    }
    cache.set(packed, best);
    return best;
  };

  const out: number[] = [];
  // Header
  for (const ch of "GIF89a") out.push(ch.charCodeAt(0));
  // Logical Screen Descriptor
  pushUint16(out, width);
  pushUint16(out, height);
  out.push(0x80 | ((bits - 1) << 4) | (bits - 1));
  out.push(0); // 背景色索引
  out.push(0); // 像素宽高比
  // Global Color Table
  for (let i = 0; i < tableSize; i += 1) {
    const color = palette[i];
    out.push(color ? color.r : 0, color ? color.g : 0, color ? color.b : 0);
  }
  // NETSCAPE 循环扩展（所有多帧动图都写入，loop 0 表示无限循环）
  const loop = Math.max(0, Math.min(65535, Math.round(options.loop ?? 0)));
  out.push(0x21, 0xff, 0x0b);
  for (const ch of "NETSCAPE2.0") out.push(ch.charCodeAt(0));
  out.push(0x03, 0x01);
  pushUint16(out, loop);
  out.push(0x00);

  const defaultDelay = Math.min(65535, Math.max(10, Math.round(options.delayMs ?? 200)));
  const minCodeSize = Math.max(2, bits);
  for (const frame of frames) {
    const delayMs = Math.min(65535, Math.max(10, Math.round(frame.delayMs ?? defaultDelay)));
    const delayCs = Math.min(65535, Math.max(1, Math.round(delayMs / 10)));
    // Graphic Control Extension（disposal = 1，不处置）
    out.push(0x21, 0xf9, 0x04);
    out.push(0x04); // (1 << 2)
    pushUint16(out, delayCs);
    out.push(0x00); // 透明色索引（未启用）
    out.push(0x00);
    // Image Descriptor
    out.push(0x2c);
    pushUint16(out, 0);
    pushUint16(out, 0);
    pushUint16(out, width);
    pushUint16(out, height);
    out.push(0x00);
    // Image Data
    const indices = new Uint8Array(pixels);
    const rgba = frame.rgba;
    for (let p = 0; p < pixels; p += 1) {
      const o = p * 4;
      indices[p] = nearestIndex(packRgb(rgba[o] ?? 0, rgba[o + 1] ?? 0, rgba[o + 2] ?? 0));
    }
    out.push(minCodeSize);
    pushSubBlocks(out, lzwEncode(minCodeSize, indices));
  }
  out.push(0x3b);
  return Uint8Array.from(out);
}
