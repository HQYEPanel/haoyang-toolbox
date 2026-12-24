/** 维基百科「历史上的今天」feed 的纯转换逻辑（组件负责联网取数，这里只做裁剪、清洗与抽稀）。 */

export interface OnThisDayEvent {
  year: number;
  text: string;
  title: string;
  url: string;
}

interface WikiPage {
  titles?: { normalized?: string };
  content_urls?: { desktop?: { page?: string } };
}

interface WikiEvent {
  year?: number;
  text?: string;
  pages?: WikiPage[];
}

/** 去 HTML 标签与命名/数字实体，压缩空白。 */
export function plainEventText(text: string): string {
  return text
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&#x([0-9a-fA-F]+);/g, (match, hex: string) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    })
    .replace(/&#(\d+);/g, (match, dec: string) => {
      const code = Number(dec);
      return Number.isFinite(code) && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    })
    .replace(/\s+/g, " ")
    .trim();
}

/** 从条目中均匀抽稀到 count 条（不足原样返回，保持原顺序）。 */
export function pickEvenItems<T>(items: T[], count: number): T[] {
  if (count <= 0) return [];
  if (items.length <= count) return items.slice();
  if (count === 1) return [items[0]!];
  const indexes = new Set<number>();
  for (let i = 0; i < count; i += 1) {
    indexes.add(Math.round((i * (items.length - 1)) / (count - 1)));
  }
  return [...indexes].sort((a, b) => a - b).map((index) => items[index]!);
}

/** 把维基 feed 的 events 转成按年份升序的事件列表；过滤缺少年份 / 文本的条目，正文最多 280 字。 */
export function parseOnThisDayFeed(payload: unknown): OnThisDayEvent[] {
  const events =
    payload && typeof payload === "object" && Array.isArray((payload as { events?: unknown[] }).events)
      ? ((payload as { events: WikiEvent[] }).events)
      : [];
  const rows: OnThisDayEvent[] = [];
  for (const item of events) {
    if (!item || typeof item !== "object") continue;
    const text = plainEventText(typeof item.text === "string" ? item.text : "");
    if (!text || !Number.isFinite(item.year)) continue;
    const page = (Array.isArray(item.pages) ? item.pages : []).find(
      (entry) => entry?.titles?.normalized && entry?.content_urls?.desktop?.page,
    );
    rows.push({
      year: item.year as number,
      text: text.slice(0, 280),
      title: page?.titles?.normalized ?? "",
      url: page?.content_urls?.desktop?.page ?? "",
    });
  }
  return rows.sort((a, b) => a.year - b.year);
}
