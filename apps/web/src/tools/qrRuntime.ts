/** 二维码 / 条形码等媒体工具的浏览器运行时辅助。 */
import { qrMatrix, type QrEcc } from "@haoyang/image-tools";

const TARGET_PX = 560;

/** 把文本渲染成二维码 PNG 的 data URL；内容超出容量时抛错。 */
export function qrPngDataUrl(value: string, ecc: QrEcc = "M"): string {
  const { data, size } = qrMatrix(value, ecc);
  const scale = Math.max(4, Math.floor(TARGET_PX / size));
  const canvas = document.createElement("canvas");
  canvas.width = size * scale;
  canvas.height = size * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#000000";
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (data[y][x]) ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  return canvas.toDataURL("image/png");
}
