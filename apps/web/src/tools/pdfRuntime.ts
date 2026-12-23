/** PDF 工具的浏览器运行时：pdf.js 渲染 / 文本抽取、Canvas 生成水印与文字页、Blob 辅助。 */
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { itemsToText, wrapLines, PAGE_NUM_CAP, type PdfTextItem } from "@haoyang/pdf-tools";
import { canvasToBlob, loadImageFile } from "./imageRuntime";

export function pdfFileBlob(bytes: Uint8Array): Blob {
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  return new Blob([copy], { type: "application/pdf" });
}

export function isPdfError(error: unknown, token: string): boolean {
  return error instanceof Error && `${error.name} ${error.message}`.toLowerCase().includes(token);
}

async function loadPdfjs() {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  return pdfjs;
}

function toCopy(data: ArrayBuffer | Uint8Array): Uint8Array {
  const source = data instanceof Uint8Array ? data : new Uint8Array(data);
  const copy = new Uint8Array(source.byteLength);
  copy.set(source);
  return copy;
}

/** 把图片统一转成 PDF 可嵌入的 JPG / PNG 字节（其他格式先经 Canvas 转 JPG）。 */
export async function blobToPdfImage(file: Blob): Promise<{ bytes: Uint8Array; kind: "jpg" | "png" }> {
  if (file.type === "image/jpeg") return { bytes: new Uint8Array(await file.arrayBuffer()), kind: "jpg" };
  if (file.type === "image/png") return { bytes: new Uint8Array(await file.arrayBuffer()), kind: "png" };
  const image = await loadImageFile(file as File);
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth || image.width;
  canvas.height = image.naturalHeight || image.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0);
  const blob = await canvasToBlob(canvas, "image/jpeg", 0.92);
  return { bytes: new Uint8Array(await blob.arrayBuffer()), kind: "jpg" };
}

/** 把 PDF 的第 pageNumber 页渲染为 PNG；超过 40 页抛错 "pages"。 */
export async function renderPdfPage(
  data: ArrayBuffer | Uint8Array,
  pageNumber: number,
): Promise<{ blob: Blob; pages: number }> {
  const pdfjs = await loadPdfjs();
  const task = pdfjs.getDocument({ data: toCopy(data) });
  try {
    const pdf = await task.promise;
    if (pdf.numPages > PAGE_NUM_CAP) throw new Error("pages");
    const page = await pdf.getPage(pageNumber);
    const base = page.getViewport({ scale: 1 });
    const scale = Math.min(2, 3600 / Math.max(base.width, base.height, 1));
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    const blob = await canvasToBlob(canvas, "image/png");
    return { blob, pages: pdf.numPages };
  } finally {
    await task.destroy();
  }
}

/** 抽取 PDF 全部页的文字；超过 40 页抛错 "pages"。 */
export async function extractPdfText(data: ArrayBuffer | Uint8Array): Promise<{ text: string; pages: number }> {
  const pdfjs = await loadPdfjs();
  const task = pdfjs.getDocument({ data: toCopy(data) });
  try {
    const pdf = await task.promise;
    if (pdf.numPages > PAGE_NUM_CAP) throw new Error("pages");
    const parts: string[] = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const text = itemsToText(content.items as PdfTextItem[]);
      if (text) parts.push(text);
    }
    return { text: parts.join("\n\n"), pages: pdf.numPages };
  } finally {
    await task.destroy();
  }
}

/** 把文字画成 1200×1200 的斜向透明 PNG，用于 PDF 水印。 */
export async function stampTextPng(text: string, color: string): Promise<Uint8Array> {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 1200;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.translate(600, 600);
  ctx.rotate((-32 * Math.PI) / 180);
  ctx.fillStyle = color;
  ctx.font = "bold 92px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText((text.trim() || " ").slice(0, 24), 0, 0, 1100);
  const blob = await canvasToBlob(canvas, "image/png");
  return new Uint8Array(await blob.arrayBuffer());
}

/** 把纯文本按 A4 分页画成 PNG 数组（每页 1191×1684），超过 40 页抛错 "pages"。 */
export async function textToPngPages(text: string): Promise<Uint8Array[]> {
  const pageW = 1191;
  const pageH = 1684;
  const margin = 96;
  const fontSize = 32;
  const lineHeight = 48;
  const canvas = document.createElement("canvas");
  const probe = canvas.getContext("2d");
  if (!probe) throw new Error("canvas");
  probe.font = `${fontSize}px sans-serif`;
  const lines = wrapLines((value) => probe.measureText(value).width, text, pageW - margin * 2);
  const perPage = Math.max(1, Math.floor((pageH - margin * 2) / lineHeight));
  if (Math.ceil(Math.max(lines.length, 1) / perPage) > PAGE_NUM_CAP) throw new Error("pages");
  const pages: Uint8Array[] = [];
  for (let start = 0; start < Math.max(lines.length, 1); start += perPage) {
    canvas.width = pageW;
    canvas.height = pageH;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, pageW, pageH);
    ctx.fillStyle = "#303133";
    ctx.font = `${fontSize}px sans-serif`;
    ctx.textBaseline = "top";
    lines.slice(start, start + perPage).forEach((line, index) => {
      ctx.fillText(line, margin, margin + index * lineHeight);
    });
    const blob = await canvasToBlob(canvas, "image/png");
    pages.push(new Uint8Array(await blob.arrayBuffer()));
  }
  return pages;
}
