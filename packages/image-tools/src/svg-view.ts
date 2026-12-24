/** SVG 预览辅助（纯函数）：解析 SVG 根元素上的 width / height / viewBox，并计算栅格化 PNG 的输出尺寸。 */

export interface SvgSize {
  width: number;
  height: number;
  hasViewBox: boolean;
  usedViewBox: boolean;
}

export interface SvgExportSize {
  width: number;
  height: number;
}

const MAX_EXPORT = 8192;

function attrMap(openTag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([A-Za-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(openTag))) {
    attrs[match[1]!.toLowerCase()] = match[2] ?? match[3] ?? "";
  }
  return attrs;
}

function parseLength(value: string | undefined): number | null {
  if (!value) return null;
  const match = /^\s*(\d+(?:\.\d+)?|\.\d+)\s*(px)?\s*$/i.exec(value);
  if (!match) return null;
  const n = Number(match[1]);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function parseViewBox(value: string | undefined): [number, number, number, number] | null {
  if (!value) return null;
  const parts = value
    .trim()
    .split(/[\s,]+/)
    .map((item) => Number(item));
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) return null;
  if (parts[2]! <= 0 || parts[3]! <= 0) return null;
  return [parts[0]!, parts[1]!, parts[2]!, parts[3]!];
}

/** 解析 SVG 根元素的固有尺寸；找不到 <svg> 抛 "nosvg"。 */
export function parseSvgSize(svg: string): SvgSize {
  const cleaned = svg.replace(/<!--[\s\S]*?-->/g, "");
  const match = /<svg\b([^>]*)>/i.exec(cleaned);
  if (!match) throw new Error("nosvg");
  const attrs = attrMap(match[1] ?? "");
  const attrW = parseLength(attrs.width);
  const attrH = parseLength(attrs.height);
  const vb = parseViewBox(attrs.viewbox);
  const vbW = vb ? vb[2] : null;
  const vbH = vb ? vb[3] : null;

  let width: number;
  let height: number;
  let usedViewBox = false;
  if (attrW && attrH) {
    width = attrW;
    height = attrH;
  } else if (attrW && vbW && vbH) {
    width = attrW;
    height = (attrW * vbH) / vbW;
    usedViewBox = true;
  } else if (attrH && vbW && vbH) {
    height = attrH;
    width = (attrH * vbW) / vbH;
    usedViewBox = true;
  } else if (vbW && vbH) {
    width = vbW;
    height = vbH;
    usedViewBox = true;
  } else {
    // SVG 规范的默认尺寸（无 width / height / viewBox 时）
    width = attrW ?? 300;
    height = attrH ?? 150;
  }
  return {
    width: Math.max(1, Math.round(width)),
    height: Math.max(1, Math.round(height)),
    hasViewBox: Boolean(vb),
    usedViewBox,
  };
}

/** 计算导出 PNG 的像素尺寸；结果超过 8192 或倍率非法时抛 "scale" / "toolarge"。 */
export function svgExportSize(size: { width: number; height: number }, scale: number): SvgExportSize {
  if (!Number.isFinite(scale) || scale <= 0 || scale > 16) throw new Error("scale");
  const width = Math.round(size.width * scale);
  const height = Math.round(size.height * scale);
  if (width < 1 || height < 1 || width > MAX_EXPORT || height > MAX_EXPORT) throw new Error("toolarge");
  return { width, height };
}
