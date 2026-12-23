/** 证件照换底色：按四角采样估计背景色，把相近颜色像素替换为目标色（纯数据函数，便于测试）。 */

export type Rgb = [number, number, number];

/** 解析 `#rgb` / `#rrggbb`，非法返回 null。 */
export function parseHexRgb(hex: string): Rgb | null {
  const raw = hex.trim();
  const m6 = raw.match(/^#([0-9a-fA-F]{2})([0-9a-fA-F]{2})([0-9a-fA-F]{2})$/);
  if (m6) return [parseInt(m6[1] ?? "0", 16), parseInt(m6[2] ?? "0", 16), parseInt(m6[3] ?? "0", 16)];
  const m3 = raw.match(/^#([0-9a-fA-F])([0-9a-fA-F])([0-9a-fA-F])$/);
  if (m3) return [parseInt((m3[1] ?? "0").repeat(2), 16), parseInt((m3[2] ?? "0").repeat(2), 16), parseInt((m3[3] ?? "0").repeat(2), 16)];
  return null;
}

/** 两色曼哈顿距离（各通道差绝对值之和，0–765）。 */
export function colorDistance(a: Rgb, b: Rgb): number {
  return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
}

/**
 * 原地替换背景：取四角像素均值作背景色，距离 < threshold 的像素改成 hex。
 * 返回被替换的像素数；尺寸非法或颜色非法抛 "invalid"。
 */
export function replaceBackground(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  hex: string,
  threshold = 90,
): number {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new Error("invalid");
  if (data.length < width * height * 4) throw new Error("invalid");
  const target = parseHexRgb(hex);
  if (!target) throw new Error("invalid");
  const sample = (x: number, y: number): Rgb => {
    const i = (y * width + x) * 4;
    return [data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0];
  };
  const corners = [sample(0, 0), sample(width - 1, 0), sample(0, height - 1), sample(width - 1, height - 1)];
  const bg: Rgb = [
    Math.round(corners.reduce((sum, c) => sum + c[0], 0) / 4),
    Math.round(corners.reduce((sum, c) => sum + c[1], 0) / 4),
    Math.round(corners.reduce((sum, c) => sum + c[2], 0) / 4),
  ];
  let replaced = 0;
  for (let i = 0; i < width * height * 4; i += 4) {
    const pixel: Rgb = [data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0];
    if (colorDistance(pixel, bg) < threshold) {
      data[i] = target[0];
      data[i + 1] = target[1];
      data[i + 2] = target[2];
      replaced += 1;
    }
  }
  return replaced;
}
