/** 按行处理文本：排序、去重、倒序、去空行、打乱与统计。 */

export type LineAction = "sort" | "sortDesc" | "unique" | "reverse" | "trim" | "shuffle";

function shuffle<T>(items: T[]): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

/** 对整段文本按行执行一种变换（shuffle 结果随机）。 */
export function transformLines(input: string, action: LineAction): string {
  const raw = input.split(/\r?\n/);
  if (action === "trim") return raw.map((line) => line.trim()).filter((line) => line.length > 0).join("\n");
  if (action === "reverse") return [...raw].reverse().join("\n");
  if (action === "unique") {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const line of raw) {
      if (seen.has(line)) continue;
      seen.add(line);
      out.push(line);
    }
    return out.join("\n");
  }
  if (action === "shuffle") return shuffle(raw).join("\n");
  const sorted = [...raw].sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }));
  return (action === "sortDesc" ? sorted.reverse() : sorted).join("\n");
}

export interface LineStats {
  lines: number;
  nonempty: number;
  unique: number;
  chars: number;
}

export function lineStats(input: string): LineStats {
  const lines = input ? input.split(/\r?\n/) : [];
  const nonempty = lines.filter((line) => line.trim().length > 0);
  return {
    lines: lines.length,
    nonempty: nonempty.length,
    unique: new Set(lines).size,
    chars: [...input].length,
  };
}
