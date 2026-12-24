/** PDF 纯函数库：合并、拆页、旋转、页码、文字水印、加密、图片 / 文字转 PDF。基于 @cantoo/pdf-lib（MIT）。 */
import { PDFDocument, StandardFonts, degrees, rgb, toDegrees } from "@cantoo/pdf-lib";

export type PdfInput = ArrayBuffer | Uint8Array;

export const A4_WIDTH = 595.28;
export const A4_HEIGHT = 841.89;

function toBytes(buffer: PdfInput): Uint8Array {
  return buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
}

/** 合并多份 PDF；没有页面时抛错 "empty"，加密文件由 pdf-lib 抛错。 */
export async function mergePdfs(buffers: PdfInput[]): Promise<Uint8Array> {
  const out = await PDFDocument.create();
  for (const buffer of buffers) {
    const src = await PDFDocument.load(toBytes(buffer));
    const pages = await out.copyPages(src, src.getPageIndices());
    for (const page of pages) out.addPage(page);
  }
  if (out.getPageCount() < 1) throw new Error("empty");
  return out.save();
}

export async function pdfPageCount(buffer: PdfInput): Promise<number> {
  const src = await PDFDocument.load(toBytes(buffer));
  return src.getPageCount();
}

/** 按 1 起始的闭区间 [from, to] 拆出页面；范围无效抛错 "range"。 */
export async function splitPdf(buffer: PdfInput, from: number, to: number): Promise<Uint8Array> {
  const src = await PDFDocument.load(toBytes(buffer));
  const count = src.getPageCount();
  const start = Math.max(1, Math.round(from));
  const end = Math.min(count, Math.round(to));
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) throw new Error("range");
  const out = await PDFDocument.create();
  const indices = Array.from({ length: end - start + 1 }, (_, i) => start - 1 + i);
  const pages = await out.copyPages(src, indices);
  for (const page of pages) out.addPage(page);
  return out.save();
}

export interface ImageItem {
  bytes: Uint8Array;
  kind: "jpg" | "png";
}

/** 每张图片一页 A4，按比例居中缩放（留 36pt 边距）。 */
export async function imagesToPdf(items: ImageItem[]): Promise<Uint8Array> {
  if (!items.length) throw new Error("empty");
  const doc = await PDFDocument.create();
  const margin = 36;
  for (const item of items) {
    const image = item.kind === "jpg" ? await doc.embedJpg(item.bytes) : await doc.embedPng(item.bytes);
    const page = doc.addPage([A4_WIDTH, A4_HEIGHT]);
    const maxW = A4_WIDTH - margin * 2;
    const maxH = A4_HEIGHT - margin * 2;
    const scale = Math.min(maxW / image.width, maxH / image.height);
    const width = image.width * scale;
    const height = image.height * scale;
    page.drawImage(image, {
      x: (A4_WIDTH - width) / 2,
      y: (A4_HEIGHT - height) / 2,
      width,
      height,
    });
  }
  return doc.save();
}

/** 生成示例 PDF（每页含标题与一行说明），供各工具“用示例试试”。 */
export async function makeSamplePdf(label: string, extra = "", pages = 1): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const count = Math.max(1, Math.min(6, Math.round(pages)));
  for (let i = 0; i < count; i += 1) {
    const page = doc.addPage([A4_WIDTH, A4_HEIGHT]);
    page.drawText(label, { x: 72, y: 750, size: 28, font, color: rgb(0.09, 0.73, 0.67) });
    page.drawText(extra || `Haoyang Toolbox sample page ${i + 1}`, {
      x: 72,
      y: 708,
      size: 14,
      font,
      color: rgb(0.19, 0.2, 0.2),
    });
  }
  return doc.save();
}

export const PAGE_NUM_CAP = 40;

export type PageNumPos = "bottom" | "bottomRight" | "top";

/** 给每页加页码；超过 40 页抛错 "pages"，起始页非法抛错 "invalid"。 */
export async function stampPageNumbers(
  buffer: PdfInput,
  opts: { position: PageNumPos; withTotal: boolean; start: number },
): Promise<Uint8Array> {
  const src = await PDFDocument.load(toBytes(buffer));
  const pages = src.getPages();
  if (pages.length > PAGE_NUM_CAP) throw new Error("pages");
  const start = Number.isFinite(opts.start) ? Math.round(opts.start) : 1;
  if (start < 1 || start > 9999) throw new Error("invalid");
  const font = await src.embedFont(StandardFonts.Helvetica);
  const size = 11;
  pages.forEach((page, index) => {
    const n = start + index;
    const label = opts.withTotal ? `${n} / ${start + pages.length - 1}` : String(n);
    const { width, height } = page.getSize();
    const textW = font.widthOfTextAtSize(label, size);
    let x = (width - textW) / 2;
    let y = 28;
    if (opts.position === "bottomRight") {
      x = width - textW - 36;
    } else if (opts.position === "top") {
      y = height - 36;
    }
    page.drawText(label, { x, y, size, font, color: rgb(0.35, 0.36, 0.36) });
  });
  return src.save();
}

/** 整份 PDF 顺时针旋转 angle 度（90 / 180 / 270）。 */
export async function rotatePdf(buffer: PdfInput, angle: number): Promise<Uint8Array> {
  const src = await PDFDocument.load(toBytes(buffer));
  const add = ((Math.round(angle) % 360) + 360) % 360;
  for (const page of src.getPages()) {
    page.setRotation(degrees((((toDegrees(page.getRotation()) + add) % 360) + 360) % 360));
  }
  return src.save();
}

/** 把一张 PNG（例如 Canvas 画好的斜向文字）以指定透明度盖在每页中央。 */
export async function stampPngOnPdf(buffer: PdfInput, png: Uint8Array, opacity: number): Promise<Uint8Array> {
  const src = await PDFDocument.load(toBytes(buffer));
  const image = await src.embedPng(png);
  const alpha = Math.min(0.85, Math.max(0.08, opacity));
  for (const page of src.getPages()) {
    const { width, height } = page.getSize();
    const size = Math.min(width, height) * 0.72;
    const scale = size / Math.max(image.width, image.height, 1);
    const w = image.width * scale;
    const h = image.height * scale;
    page.drawImage(image, {
      x: (width - w) / 2,
      y: (height - h) / 2,
      width: w,
      height: h,
      opacity: alpha,
    });
  }
  return src.save();
}

/** 把若干张整页 PNG 依次放进 A4 页面（文字转 PDF 用）。 */
export async function pngPagesToA4Pdf(pages: Uint8Array[]): Promise<Uint8Array> {
  if (!pages.length) throw new Error("empty");
  const doc = await PDFDocument.create();
  for (const bytes of pages) {
    const image = await doc.embedPng(bytes);
    const page = doc.addPage([A4_WIDTH, A4_HEIGHT]);
    page.drawImage(image, { x: 0, y: 0, width: A4_WIDTH, height: A4_HEIGHT });
  }
  return doc.save();
}

/** 给 PDF 设置打开密码（用户密码 = 所有者密码）。 */
export async function encryptPdf(buffer: PdfInput, password: string): Promise<Uint8Array> {
  const pass = password.trim();
  if (!pass) throw new Error("password");
  const doc = await PDFDocument.load(toBytes(buffer));
  doc.encrypt({ userPassword: pass, ownerPassword: pass });
  return doc.save();
}

/** 按 Canvas 测量宽度折行：保留原段落换行，逐字符断行。 */
export function wrapLines(measure: (text: string) => number, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const para of text.replace(/\r\n/g, "\n").split("\n")) {
    if (!para) {
      lines.push("");
      continue;
    }
    let line = "";
    for (const ch of [...para]) {
      const next = line + ch;
      if (line && measure(next) > maxWidth) {
        lines.push(line);
        line = ch;
      } else {
        line = next;
      }
    }
    lines.push(line);
  }
  return lines;
}

export interface PdfTextItem {
  str?: string;
  transform?: number[];
  hasEOL?: boolean;
}

/** 把 pdf.js 的文本项按 y 坐标聚成行，再按 x 排序拼接。 */
export function itemsToText(items: PdfTextItem[]): string {
  const lines: { y: number; chunks: { x: number; text: string }[] }[] = [];
  for (const item of items) {
    const text = item.str ?? "";
    const x = item.transform?.[4] ?? 0;
    const y = item.transform?.[5] ?? 0;
    const last = lines[lines.length - 1];
    if (!last || Math.abs(last.y - y) > 2) lines.push({ y, chunks: text ? [{ x, text }] : [] });
    else if (text) last.chunks.push({ x, text });
    if (item.hasEOL) lines.push({ y: y - 12, chunks: [] });
  }
  return lines
    .map((line) =>
      line.chunks
        .sort((a, b) => a.x - b.x)
        .map((chunk) => chunk.text)
        .join(" ")
        .replace(/ +/g, " ")
        .trim(),
    )
    .filter(Boolean)
    .join("\n");
}
