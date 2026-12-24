/**
 * 桌面快捷方式（Windows .url）生成（纯函数）。
 * 输出标准 INI 文本：[InternetShortcut] + URL + 可选 IconFile / IconIndex。
 */

export interface ShortcutInput {
  url: string;
  /** 仅用于生成下载文件名，不写入文件 */
  name?: string;
  /** 可选图标地址（http(s) 或本地路径） */
  icon?: string;
}

/** 规范化快捷方式目标地址：缺少协议时补 https://，只允许 http / https / ftp。 */
export function normalizeShortcutUrl(raw: string): string {
  const value = raw.trim();
  if (!value) throw new Error("empty");
  if (/[\u0000-\u001f\u007f]/.test(value)) throw new Error("invalid");
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    throw new Error("invalid");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:" && url.protocol !== "ftp:") {
    throw new Error("protocol");
  }
  if (!url.hostname) throw new Error("invalid");
  return url.toString();
}

/** 生成 .url 文件内容（CRLF 换行）。 */
export function buildUrlShortcut(input: ShortcutInput): string {
  const url = normalizeShortcutUrl(input.url);
  const lines = ["[InternetShortcut]", `URL=${url}`];
  const icon = (input.icon ?? "").replace(/[\r\n]+/g, " ").trim();
  if (icon) {
    if (/[\u0000-\u001f\u007f]/.test(icon)) throw new Error("invalid");
    lines.push(`IconFile=${icon}`, "IconIndex=0");
  }
  return `${lines.join("\r\n")}\r\n`;
}

/** 生成安全的 .url 文件名（去除 Windows 非法字符，默认 shortcut.url）。 */
export function shortcutFileName(name?: string): string {
  const base = (name ?? "")
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "")
    .replace(/[. ]+$/g, "")
    .trim()
    .slice(0, 80);
  return `${base || "shortcut"}.url`;
}
