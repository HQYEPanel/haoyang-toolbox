/** SVG 占位图：按尺寸与配色生成自包含的 `<svg>` 文本。 */

function escapeXml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function safeColor(value: string, fallback: string): string {
  const raw = value.trim();
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(raw) ? raw : fallback;
}

/** 宽高夹取 16–2000（非法值按 320×180），文字默认「宽×高」，最多 40 字；颜色非法时回落默认色。 */
export function svgPlaceholder(width: number, height: number, bg: string, fg: string, label: string): string {
  const w = Math.min(2000, Math.max(16, Math.round(width) || 320));
  const h = Math.min(2000, Math.max(16, Math.round(height) || 180));
  const fill = safeColor(bg, "#e8eee9");
  const color = safeColor(fg, "#5b6560");
  const text = (label.trim() || `${w}×${h}`).slice(0, 40);
  const size = Math.max(12, Math.round(Math.min(w, h) / 8));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <rect width="100%" height="100%" fill="${fill}"/>
  <text x="50%" y="50%" fill="${color}" font-family="sans-serif" font-size="${size}" text-anchor="middle" dominant-baseline="middle">${escapeXml(text)}</text>
</svg>`;
}
