/** 按宽度折行（中文按字计算，保留原有段落换行）。 */

/** 每行字数会被限制在 8–200 之间；空行保留。 */
export function wrapText(text: string, width: number): string {
  const w = Number.isFinite(width) ? Math.min(200, Math.max(8, Math.round(width))) : 8;
  const lines: string[] = [];
  for (const para of text.split(/\r?\n/)) {
    if (!para) {
      lines.push("");
      continue;
    }
    const chars = [...para];
    for (let i = 0; i < chars.length; i += w) lines.push(chars.slice(i, i + w).join(""));
  }
  return lines.join("\n");
}
