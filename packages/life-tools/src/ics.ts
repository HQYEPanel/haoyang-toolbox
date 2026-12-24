/** ICS 日历事件与本地日期时间解析（纯函数，不联网）。 */

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** Date → `YYYY-MM-DDTHH:mm`（本地墙上时间，供 datetime-local 输入框使用）。 */
export function formatDateTimeLocal(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** `YYYY-MM-DDTHH:mm[:ss]` → 本地 Date；格式或日期非法返回 null。 */
export function parseDateTimeLocal(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(String(value).trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6] ?? 0);
  if (hour > 23 || minute > 59 || second > 59) return null;
  const date = new Date(year, month - 1, day, hour, minute, second, 0);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day ||
    date.getHours() !== hour ||
    date.getMinutes() !== minute
  ) {
    return null;
  }
  return date;
}

function icsStamp(date: Date): string {
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

function escapeIcs(value: string): string {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

export interface IcsFields {
  title: string;
  start: Date;
  end: Date;
  location: string;
  note: string;
}

/** 生成单事件 VEVENT 的 .ics 文本（UTC 时间戳）。标题为空抛 "empty"，结束早于开始抛 "order"。 */
export function buildIcs(fields: IcsFields): string {
  const title = fields.title.trim();
  if (!title) throw new Error("empty");
  if (Number.isNaN(+fields.start) || Number.isNaN(+fields.end)) throw new Error("empty");
  if (+fields.end < +fields.start) throw new Error("order");
  const stamp = icsStamp(fields.start);
  const sum = [...title].reduce((acc, ch) => (acc + (ch.codePointAt(0) ?? 0)) % 100000, 0);
  const uid = `haoyang-toolbox-${stamp}-${sum}@haoyang-toolbox`;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Haoyang Toolbox//Calendar//ZH",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${icsStamp(fields.start)}`,
    `DTEND:${icsStamp(fields.end)}`,
    `SUMMARY:${escapeIcs(title)}`,
    fields.location.trim() ? `LOCATION:${escapeIcs(fields.location.trim())}` : "",
    fields.note.trim() ? `DESCRIPTION:${escapeIcs(fields.note.trim())}` : "",
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .filter(Boolean)
    .join("\r\n");
}
