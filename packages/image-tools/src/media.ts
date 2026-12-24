/** 媒体类纯函数：Wi-Fi 二维码载荷、二维码矩阵、证件照裁切、马赛克、切图与拼接布局。 */
import { encode } from "uqr";

export type WifiAuth = "WPA" | "WEP" | "nopass";

/** 生成手机可识别的 Wi-Fi 二维码载荷（WIFI:T:...;S:...;P:...;;）。 */
export function wifiQrPayload(ssid: string, password: string, auth: WifiAuth, hidden: boolean): string {
  const name = ssid.trim();
  if (!name) throw new Error("ssid");
  if (auth !== "WPA" && auth !== "WEP" && auth !== "nopass") throw new Error("auth");
  if (auth !== "nopass" && !password) throw new Error("password");
  const escape = (value: string): string => value.replace(/([\\;,:"])/g, "\\$1");
  const parts = [`T:${auth}`, `S:${escape(name)}`];
  if (auth !== "nopass") parts.push(`P:${escape(password)}`);
  if (hidden) parts.push("H:true");
  return `WIFI:${parts.join(";")};;`;
}

export type QrEcc = "L" | "M" | "Q" | "H";

export interface QrMatrix {
  /** 行优先的布尔矩阵（含静区） */
  data: boolean[][];
  /** 含静区的边长（模块数） */
  size: number;
  /** 内容超出二维码容量时由 uqr 抛错 */
  ecc: QrEcc;
}

/** 把文本编码为二维码矩阵；内容过长时抛错。 */
export function qrMatrix(value: string, ecc: QrEcc = "M"): QrMatrix {
  if (!value) throw new Error("empty");
  const result = encode(value, { ecc, border: 4 });
  return { data: result.data, size: result.size, ecc };
}

export const ID_PHOTO_SIZES = [
  { id: "inch1", mm: [25, 35] },
  { id: "inch1s", mm: [22, 32] },
  { id: "inch1l", mm: [33, 48] },
  { id: "inch2", mm: [35, 49] },
  { id: "visa", mm: [35, 45] },
  { id: "square", mm: [51, 51] },
] as const;

export type IdPhotoId = (typeof ID_PHOTO_SIZES)[number]["id"];

/** 毫米尺寸 + DPI → 打印像素；超出 10–80 mm 或 150–600 DPI 抛错。 */
export function idPhotoPixels(mmW: number, mmH: number, dpi: number): { pxW: number; pxH: number } {
  if (!Number.isFinite(mmW) || !Number.isFinite(mmH) || mmW < 10 || mmW > 80 || mmH < 10 || mmH > 80) {
    throw new Error("size");
  }
  if (!Number.isFinite(dpi) || dpi < 150 || dpi > 600) throw new Error("dpi");
  return {
    pxW: Math.round((mmW / 25.4) * dpi),
    pxH: Math.round((mmH / 25.4) * dpi),
  };
}

export interface CropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

/** 按目标宽高比居中裁切；offset 为 -1..1，仅沿多余方向平移取景。 */
export function coverCropRect(srcW: number, srcH: number, dstW: number, dstH: number, offset = 0): CropRect {
  if (![srcW, srcH, dstW, dstH].every((v) => Number.isFinite(v) && v > 0)) throw new Error("size");
  const shift = Math.min(1, Math.max(-1, offset));
  const srcRatio = srcW / srcH;
  const dstRatio = dstW / dstH;
  if (srcRatio > dstRatio) {
    const sw = srcH * dstRatio;
    const slack = srcW - sw;
    return { sx: slack / 2 + shift * (slack / 2), sy: 0, sw, sh: srcH };
  }
  const sh = srcW / dstRatio;
  const slack = srcH - sh;
  return { sx: 0, sy: slack / 2 + shift * (slack / 2), sw: srcW, sh };
}

export interface MosaicInput {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/** 对像素缓冲的矩形区域做马赛克（块内取平均色）；原地修改并返回块边长。 */
export function mosaicImageData(image: MosaicInput, x: number, y: number, w: number, h: number, block: number): number {
  const rawBlock = Math.round(block);
  const bw = Number.isFinite(rawBlock) ? Math.max(4, Math.min(80, rawBlock)) : 4;
  const x0 = Math.max(0, Math.floor(Math.min(x, x + w)));
  const y0 = Math.max(0, Math.floor(Math.min(y, y + h)));
  const x1 = Math.min(image.width, Math.ceil(Math.max(x, x + w)));
  const y1 = Math.min(image.height, Math.ceil(Math.max(y, y + h)));
  if (x1 - x0 < 2 || y1 - y0 < 2) return bw;
  const px = image.data;
  for (let by = y0; by < y1; by += bw) {
    for (let bx = x0; bx < x1; bx += bw) {
      const rw = Math.min(bw, x1 - bx);
      const rh = Math.min(bw, y1 - by);
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let n = 0;
      for (let yy = by; yy < by + rh; yy += 1) {
        for (let xx = bx; xx < bx + rw; xx += 1) {
          const i = (yy * image.width + xx) * 4;
          r += px[i];
          g += px[i + 1];
          b += px[i + 2];
          a += px[i + 3];
          n += 1;
        }
      }
      if (!n) continue;
      r /= n;
      g /= n;
      b /= n;
      a /= n;
      for (let yy = by; yy < by + rh; yy += 1) {
        for (let xx = bx; xx < bx + rw; xx += 1) {
          const i = (yy * image.width + xx) * 4;
          px[i] = r;
          px[i + 1] = g;
          px[i + 2] = b;
          px[i + 3] = a;
        }
      }
    }
  }
  return bw;
}

/** 把宽高按 cols×rows 等分为网格矩形（九宫格 = 3×3）。 */
export function gridRects(width: number, height: number, cols: number, rows: number): CropRect[] {
  const rects: CropRect[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const sx = Math.round((col * width) / cols);
      const sy = Math.round((row * height) / rows);
      const sw = Math.round(((col + 1) * width) / cols) - sx;
      const sh = Math.round(((row + 1) * height) / rows) - sy;
      rects.push({ sx, sy, sw: Math.max(1, sw), sh: Math.max(1, sh) });
    }
  }
  return rects;
}

/** 把宽高按 count 等分为横向（左右）或纵向（上下）的矩形。 */
export function splitRects(width: number, height: number, count: number, dir: "v" | "h"): CropRect[] {
  if (!Number.isInteger(count) || count < 2 || count > 8) throw new Error("count");
  const rects: CropRect[] = [];
  for (let i = 0; i < count; i += 1) {
    if (dir === "v") {
      const sy = Math.round((i * height) / count);
      const sh = Math.round(((i + 1) * height) / count) - sy;
      rects.push({ sx: 0, sy, sw: width, sh: Math.max(1, sh) });
    } else {
      const sx = Math.round((i * width) / count);
      const sw = Math.round(((i + 1) * width) / count) - sx;
      rects.push({ sx, sy: 0, sw: Math.max(1, sw), sh: height });
    }
  }
  return rects;
}

export interface JoinRect extends CropRect {
  dx: number;
  dy: number;
  dw: number;
  dh: number;
}

export interface JoinLayout {
  width: number;
  height: number;
  rects: JoinRect[];
}

/** 计算多张图横向/纵向拼接的画布尺寸与每张图的绘制位置（按最长边等比缩放对齐）。 */
export function joinLayout(sizes: { width: number; height: number }[], dir: "h" | "v"): JoinLayout {
  if (sizes.length === 0) return { width: 0, height: 0, rects: [] };
  const safe = sizes.map((s) => ({
    width: Math.max(1, Math.round(s.width)),
    height: Math.max(1, Math.round(s.height)),
  }));
  if (dir === "h") {
    const height = Math.max(...safe.map((s) => s.height));
    const widths = safe.map((s) => Math.round((s.width * height) / s.height));
    const width = widths.reduce((a, b) => a + b, 0);
    let x = 0;
    const rects = safe.map((s, i) => {
      const rect = { sx: 0, sy: 0, sw: s.width, sh: s.height, dx: x, dy: 0, dw: widths[i], dh: height };
      x += widths[i];
      return rect;
    });
    return { width, height, rects };
  }
  const width = Math.max(...safe.map((s) => s.width));
  const heights = safe.map((s) => Math.round((s.height * width) / s.width));
  const height = heights.reduce((a, b) => a + b, 0);
  let y = 0;
  const rects = safe.map((s, i) => {
    const rect = { sx: 0, sy: 0, sw: s.width, sh: s.height, dx: 0, dy: y, dw: width, dh: heights[i] };
    y += heights[i];
    return rect;
  });
  return { width, height, rects };
}
