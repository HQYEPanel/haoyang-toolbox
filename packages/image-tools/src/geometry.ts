/** 图片压缩 / 转换的上限（字节） */
export const IMAGE_LIMITS = {
  compress: 20 * 1024 * 1024,
  convert: 8 * 1024 * 1024,
} as const;

/** 等比缩放到最长边不超过 maxEdge（不放大），非法尺寸回退为 1×1。 */
export function calcScaledSize(
  width: number,
  height: number,
  maxEdge: number
): { width: number; height: number } {
  const w = Number.isFinite(width) && width > 0 ? width : 1;
  const h = Number.isFinite(height) && height > 0 ? height : 1;
  const edge = Number.isFinite(maxEdge) && maxEdge > 0 ? maxEdge : Math.max(w, h);
  const scale = Math.min(1, edge / Math.max(w, h, 1));
  return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) };
}

export type ConvertFormat = "image/jpeg" | "image/png" | "image/webp";

/** 输出 MIME 对应的文件扩展名（不含点）。 */
export function formatToExtension(format: ConvertFormat): string {
  if (format === "image/png") return "png";
  if (format === "image/webp") return "webp";
  return "jpg";
}

export interface ImageAspect {
  width: number;
  height: number;
  /** 百万像素 */
  mp: number;
  /** 化简后的宽高比，例如 1920×1080 → "16:9" */
  ratio: string;
}

/** 计算图片宽高、化简比例与百万像素；非法尺寸回退为 1×1。 */
export function imageAspect(width: number, height: number): ImageAspect {
  const w = Number.isFinite(width) && width > 0 ? Math.max(1, Math.round(width)) : 1;
  const h = Number.isFinite(height) && height > 0 ? Math.max(1, Math.round(height)) : 1;
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const g = gcd(w, h);
  return { width: w, height: h, mp: (w * h) / 1_000_000, ratio: `${w / g}:${h / g}` };
}

/* ---------- 画面宽高比 ---------- */

export const ASPECT_PRESETS = [
  { id: "16-9", w: 16, h: 9 },
  { id: "4-3", w: 4, h: 3 },
  { id: "1-1", w: 1, h: 1 },
  { id: "9-16", w: 9, h: 16 },
  { id: "21-9", w: 21, h: 9 },
] as const;

export interface AspectInfo {
  /** 最简整数比，如 1920×1080 → "16:9" */
  ratio: string;
  /** 宽 ÷ 高 */
  decimal: number;
}

/** 像素宽高 → 最简比与小数；宽高必须大于 0，否则抛 "invalid"。 */
export function aspectFromSize(width: number, height: number): AspectInfo {
  if (!Number.isFinite(width) || !Number.isFinite(height) || !(width > 0) || !(height > 0)) throw new Error("invalid");
  const w = Math.round(width);
  const h = Math.round(height);
  if (w < 1 || h < 1) throw new Error("invalid");
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const g = gcd(w, h);
  return { ratio: `${w / g}:${h / g}`, decimal: w / h };
}

/** 已知宽度按 rw:rh 比值求高度（四舍五入）；非法输入抛 "invalid"。 */
export function sizeFromAspect(width: number, rw: number, rh: number): number {
  if (!Number.isFinite(width) || !Number.isFinite(rw) || !Number.isFinite(rh) || !(width > 0) || !(rw > 0) || !(rh > 0)) {
    throw new Error("invalid");
  }
  return Math.round((width * rh) / rw);
}
