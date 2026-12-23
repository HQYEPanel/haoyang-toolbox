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
