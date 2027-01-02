export interface ImageFileInfo {
  name: string;
  size: number;
  type: string;
}

export const IMAGE_EXTENSIONS = ["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg", "avif", "ico"] as const;

export function isImageFile(file: { type: string; name: string }): boolean {
  if (file.type.startsWith("image/")) return true;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return (IMAGE_EXTENSIONS as readonly string[]).includes(ext);
}

export function formatBytes(bytes: number, fractionDigits = 1): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"] as const;
  let value = bytes;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }
  return `${value.toFixed(index === 0 ? 0 : fractionDigits)} ${units[index]}`;
}

/** 根据 MIME 或扩展名生成可读的图片类型标签 */
export function imageTypeLabel(file: { type: string; name: string }): string {
  if (file.type.startsWith("image/")) return file.type.slice("image/".length).toUpperCase();
  const dot = file.name.lastIndexOf(".");
  const ext = dot > 0 ? file.name.slice(dot + 1) : "";
  return ext ? ext.toUpperCase() : "IMAGE";
}

export {
  aspectFromSize,
  ASPECT_PRESETS,
  calcScaledSize,
  formatToExtension,
  imageAspect,
  IMAGE_LIMITS,
  sizeFromAspect,
  type AspectInfo,
  type ConvertFormat,
  type ImageAspect,
} from "./geometry";
export {
  coverCropRect,
  gridRects,
  ID_PHOTO_SIZES,
  idPhotoPixels,
  joinLayout,
  mosaicImageData,
  qrMatrix,
  splitRects,
  wifiQrPayload,
  type CropRect,
  type IdPhotoId,
  type JoinLayout,
  type JoinRect,
  type MosaicInput,
  type QrEcc,
  type QrMatrix,
  type WifiAuth,
} from "./media";
export { gradientCss, gradientPoints, type GradientPoints } from "./gradient";
export { svgPlaceholder } from "./svg";
export { wrapByMeasure } from "./text-wrap";
export { colorDistance, parseHexRgb, replaceBackground, type Rgb } from "./recolor";
export {
  buildPngTextChunk,
  buildPngWithText,
  parsePng,
  parseTextEntryLines,
  pngCrc32,
  pngDpi,
  PNG_SIGNATURE,
  type PngChunkInfo,
  type PngInfo,
  type PngTextEntry,
} from "./png-meta";
export { decodeGif, lzwDecode, type GifDecoded, type GifFrame } from "./gif";
export {
  AVATAR_COLORS,
  pixelAvatar,
  pixelAvatarSvg,
  rasterizeAvatar,
  type AvatarOptions,
  type AvatarResult,
  type AvatarSvgOptions,
  type AvatarSymmetry,
} from "./pixel-avatar";
export { parseSvgSize, svgExportSize, type SvgExportSize, type SvgSize } from "./svg-view";
export {
  extractPalette,
  pickPixel,
  rgbToHexString,
  type ExtractPaletteOptions,
  type PaletteColor,
  type RgbaPixel,
} from "./image-palette";
export {
  GIF_MAX_FRAMES,
  GIF_MAX_FRAME_PIXELS,
  GIF_MAX_TOTAL_PIXELS,
  buildGifPalette,
  encodeGif,
  lzwEncode,
  type GifEncodeFrame,
  type GifEncodeOptions,
} from "./gif-encode";
