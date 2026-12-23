/** 常见文件扩展名 ↔ MIME 类型（本地静态表，用于按扩展名或类型名查找）。 */

export interface MimeRow {
  ext: string;
  type: string;
}

export const MIME_ROWS: MimeRow[] = [
  { ext: ".aac", type: "audio/aac" },
  { ext: ".avi", type: "video/x-msvideo" },
  { ext: ".bin", type: "application/octet-stream" },
  { ext: ".bmp", type: "image/bmp" },
  { ext: ".css", type: "text/css" },
  { ext: ".csv", type: "text/csv" },
  { ext: ".doc", type: "application/msword" },
  { ext: ".docx", type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  { ext: ".epub", type: "application/epub+zip" },
  { ext: ".gif", type: "image/gif" },
  { ext: ".gz", type: "application/gzip" },
  { ext: ".htm", type: "text/html" },
  { ext: ".html", type: "text/html" },
  { ext: ".ico", type: "image/vnd.microsoft.icon" },
  { ext: ".ics", type: "text/calendar" },
  { ext: ".jpeg", type: "image/jpeg" },
  { ext: ".jpg", type: "image/jpeg" },
  { ext: ".js", type: "text/javascript" },
  { ext: ".json", type: "application/json" },
  { ext: ".md", type: "text/markdown" },
  { ext: ".mid", type: "audio/midi" },
  { ext: ".mp3", type: "audio/mpeg" },
  { ext: ".mp4", type: "video/mp4" },
  { ext: ".mpeg", type: "video/mpeg" },
  { ext: ".odt", type: "application/vnd.oasis.opendocument.text" },
  { ext: ".ogg", type: "audio/ogg" },
  { ext: ".otf", type: "font/otf" },
  { ext: ".pdf", type: "application/pdf" },
  { ext: ".png", type: "image/png" },
  { ext: ".ppt", type: "application/vnd.ms-powerpoint" },
  { ext: ".pptx", type: "application/vnd.openxmlformats-officedocument.presentationml.presentation" },
  { ext: ".rar", type: "application/vnd.rar" },
  { ext: ".rtf", type: "application/rtf" },
  { ext: ".svg", type: "image/svg+xml" },
  { ext: ".tar", type: "application/x-tar" },
  { ext: ".tif", type: "image/tiff" },
  { ext: ".ttf", type: "font/ttf" },
  { ext: ".txt", type: "text/plain" },
  { ext: ".wav", type: "audio/wav" },
  { ext: ".webm", type: "video/webm" },
  { ext: ".webp", type: "image/webp" },
  { ext: ".woff", type: "font/woff" },
  { ext: ".woff2", type: "font/woff2" },
  { ext: ".xls", type: "application/vnd.ms-excel" },
  { ext: ".xlsx", type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
  { ext: ".xml", type: "application/xml" },
  { ext: ".zip", type: "application/zip" },
  { ext: ".7z", type: "application/x-7z-compressed" },
  { ext: ".wasm", type: "application/wasm" },
  { ext: ".yml", type: "application/yaml" },
  { ext: ".yaml", type: "application/yaml" },
  { ext: ".ts", type: "text/typescript" },
  { ext: ".tsx", type: "text/tsx" },
  { ext: ".apk", type: "application/vnd.android.package-archive" },
];

/** 按扩展名（png / .png）或 MIME 类型（image/png、image）查找；空查询返回前 12 条，最多 24 条。 */
export function lookupMime(query: string): MimeRow[] {
  const q = query.trim().toLowerCase();
  if (!q) return MIME_ROWS.slice(0, 12);
  const bare = q.replace(/^\*/, "");
  const needle = q.startsWith(".") ? q : q.includes("/") ? q : `.${bare}`;
  return MIME_ROWS.filter((row) => row.ext.includes(needle.replace(/^\*/, "")) || row.type.includes(q)).slice(0, 24);
}
