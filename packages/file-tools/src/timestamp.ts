function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** 时间戳 → 日期；秒（< 1e12）与毫秒自动区分，非法返回 null。 */
export function unixToDate(value: number): Date | null {
  if (!Number.isFinite(value)) return null;
  const ms = Math.abs(value) < 1e12 ? value * 1000 : value;
  const date = new Date(ms);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function dateToUnixSeconds(date: Date): number {
  return Math.floor(date.getTime() / 1000);
}

/** 转为 `<input type="datetime-local" step="1">` 所需的本地时间字符串。 */
export function toLocalInputValue(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
}

/** 解析 datetime-local 字符串（YYYY-MM-DDTHH:mm[:ss]），非法返回 null。 */
export function parseLocalInputValue(value: string): Date | null {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return null;
  const y = Number(match[1]);
  const mo = Number(match[2]);
  const d = Number(match[3]);
  const hh = Number(match[4]);
  const mm = Number(match[5]);
  const ss = Number(match[6] ?? "0");
  const date = new Date(y, mo - 1, d, hh, mm, ss);
  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== y ||
    date.getMonth() !== mo - 1 ||
    date.getDate() !== d ||
    date.getHours() !== hh ||
    date.getMinutes() !== mm ||
    date.getSeconds() !== ss
  ) {
    return null;
  }
  return date;
}
