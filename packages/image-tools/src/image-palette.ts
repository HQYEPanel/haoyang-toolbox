/**
 * 图片取色与主色提取（纯函数）：对 RGBA 像素数据做颜色分桶、合并与排序，
 * 得到图片的主色板；同时提供单像素取色。全部在本地计算。
 */

export interface PaletteColor {
  /** #rrggbb 小写 */
  hex: string;
  r: number;
  g: number;
  b: number;
  /** 命中像素数（按采样步长统计） */
  count: number;
  /** 占有效（非透明）像素的比例 0–1 */
  ratio: number;
}

export interface ExtractPaletteOptions {
  /** 最多返回几种主色（1–16，默认 8） */
  maxColors?: number;
  /** 采样步长：每隔 N 个像素取一个（默认 1） */
  step?: number;
  /** 忽略 alpha 低于该值的像素（默认 128） */
  alphaThreshold?: number;
  /** 颜色合并阈值：RGB 欧氏距离小于该值的分桶会合并（默认 36） */
  mergeDistance?: number;
}

export interface RgbaPixel {
  r: number;
  g: number;
  b: number;
  a: number;
}

const MAX_COLORS_LIMIT = 16;
const BUCKET_BITS = 5;

function clampByte(n: number): number {
  return Math.min(255, Math.max(0, Math.round(n)));
}

/** RGB → #rrggbb */
export function rgbToHexString(r: number, g: number, b: number): string {
  return (
    "#" +
    [r, g, b]
      .map((n) => clampByte(n).toString(16).padStart(2, "0"))
      .join("")
  );
}

function clampNumber(value: number | undefined, min: number, max: number, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

interface Bucket {
  key: number;
  r: number;
  g: number;
  b: number;
  count: number;
}

/**
 * 从 RGBA 像素数组提取主色板：
 * 1. 按 5 位/通道（32³）分桶累加颜色与像素数（忽略透明像素）；
 * 2. 按像素数降序排列（并列时按颜色值升序，保证结果确定）；
 * 3. 依次合并 RGB 距离小于 mergeDistance 的桶，超过 maxColors 的其余桶丢弃。
 */
export function extractPalette(
  rgba: Uint8ClampedArray | Uint8Array | number[],
  options: ExtractPaletteOptions = {}
): PaletteColor[] {
  if (!rgba || rgba.length < 4) return [];
  const maxColors = Math.round(clampNumber(options.maxColors, 1, MAX_COLORS_LIMIT, 8));
  const step = Math.round(clampNumber(options.step, 1, 10000, 1));
  const alphaThreshold = clampNumber(options.alphaThreshold, 0, 255, 128);
  const mergeDistance = clampNumber(options.mergeDistance, 0, 120, 36);
  const mergeSq = mergeDistance * mergeDistance;

  const buckets = new Map<number, Bucket>();
  const pixelCount = Math.floor(rgba.length / 4);
  let validCount = 0;
  for (let i = 0; i < pixelCount; i += step) {
    const offset = i * 4;
    const a = rgba[offset + 3] ?? 255;
    if (a < alphaThreshold) continue;
    const r = rgba[offset] ?? 0;
    const g = rgba[offset + 1] ?? 0;
    const b = rgba[offset + 2] ?? 0;
    validCount += 1;
    const key = ((r >> (8 - BUCKET_BITS)) << (BUCKET_BITS * 2)) | ((g >> (8 - BUCKET_BITS)) << BUCKET_BITS) | (b >> (8 - BUCKET_BITS));
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.r += r;
      bucket.g += g;
      bucket.b += b;
      bucket.count += 1;
    } else {
      buckets.set(key, { key, r, g, b, count: 1 });
    }
  }
  if (validCount === 0) return [];

  const sorted = Array.from(buckets.values()).sort((a, b) => b.count - a.count || a.key - b.key);
  const merged: { r: number; g: number; b: number; count: number }[] = [];
  for (const bucket of sorted) {
    const r = bucket.r / bucket.count;
    const g = bucket.g / bucket.count;
    const b = bucket.b / bucket.count;
    let target: { r: number; g: number; b: number; count: number } | null = null;
    let targetDist = Infinity;
    for (const candidate of merged) {
      const cr = candidate.r / candidate.count;
      const cg = candidate.g / candidate.count;
      const cb = candidate.b / candidate.count;
      const dist = (cr - r) ** 2 + (cg - g) ** 2 + (cb - b) ** 2;
      if (dist < mergeSq && dist < targetDist) {
        target = candidate;
        targetDist = dist;
      }
    }
    if (target) {
      target.r += bucket.r;
      target.g += bucket.g;
      target.b += bucket.b;
      target.count += bucket.count;
    } else if (merged.length < maxColors) {
      merged.push({ r: bucket.r, g: bucket.g, b: bucket.b, count: bucket.count });
    }
  }

  return merged
    .map((entry) => {
      const r = clampByte(entry.r / entry.count);
      const g = clampByte(entry.g / entry.count);
      const b = clampByte(entry.b / entry.count);
      return {
        hex: rgbToHexString(r, g, b),
        r,
        g,
        b,
        count: entry.count,
        ratio: entry.count / validCount,
      };
    })
    .sort((a, b) => b.count - a.count || (a.r - b.r) || (a.g - b.g) || (a.b - b.b));
}

/** 读取 (x, y) 处的像素；越界或参数非法返回 null。 */
export function pickPixel(
  rgba: Uint8ClampedArray | Uint8Array | number[],
  width: number,
  height: number,
  x: number,
  y: number
): RgbaPixel | null {
  if (!rgba || width <= 0 || height <= 0) return null;
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= width || y >= height) return null;
  const offset = (y * width + x) * 4;
  if (offset + 3 >= rgba.length) return null;
  return {
    r: rgba[offset] ?? 0,
    g: rgba[offset + 1] ?? 0,
    b: rgba[offset + 2] ?? 0,
    a: rgba[offset + 3] ?? 0,
  };
}
