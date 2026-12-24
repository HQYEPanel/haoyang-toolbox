/**
 * gzip 压缩检测（纯函数）：解析 HTTP 响应头文本，判断是否启用内容压缩（gzip / br / deflate / zstd）。
 * 浏览器无法读取跨域响应的 Content-Encoding，网页端主要面向「粘贴响应头」检测，URL 探测作为尽力而为的辅助。
 */

export interface HeaderLine {
  name: string;
  value: string;
}

export interface HeaderAnalysis {
  compressed: boolean;
  /** 实际压缩编码列表（已去除 identity） */
  encodings: string[];
  contentEncoding: string;
  contentType: string;
  contentLength: number | null;
  transferEncoding: string;
  vary: string;
  varyAcceptEncoding: boolean;
  status: string;
  server: string;
  date: string;
  headers: HeaderLine[];
}

const COMPRESSORS = new Set(["gzip", "x-gzip", "br", "deflate", "zstd", "compress"]);

/** 解析 HTTP 响应头块为名称 / 值列表；支持续行（以空白开头的折行），忽略状态行与空行。 */
export function parseHeaderBlock(raw: string): HeaderLine[] {
  const lines = raw.replace(/\r\n?/g, "\n").split("\n");
  const out: HeaderLine[] = [];
  let last: HeaderLine | null = null;
  for (const line of lines) {
    if (!line.trim()) {
      last = null;
      continue;
    }
    if (/^HTTP\/\d(?:\.\d)?\s+\d{3}/i.test(line.trim())) {
      last = null;
      continue;
    }
    if (/^[ \t]/.test(line) && last) {
      last.value = `${last.value} ${line.trim()}`.trim();
      continue;
    }
    const colon = line.indexOf(":");
    if (colon <= 0) continue;
    const name = line.slice(0, colon).trim();
    const value = line.slice(colon + 1).trim();
    if (!name || /\s/.test(name)) continue;
    last = { name, value };
    out.push(last);
  }
  return out;
}

/** 分析响应头块：是否压缩、压缩算法、正文长度、Vary 等。 */
export function analyzeResponseHeaders(raw: string): HeaderAnalysis {
  const headers = parseHeaderBlock(raw);
  const get = (name: string): string => {
    const lower = name.toLowerCase();
    let value = "";
    for (const item of headers) {
      if (item.name.toLowerCase() === lower) value = item.value;
    }
    return value;
  };

  const contentEncoding = get("content-encoding");
  const encodings = contentEncoding
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter((item, index, list) => item && item !== "identity" && list.indexOf(item) === index);
  const contentLengthText = get("content-length").trim();
  const contentLengthValue = /^\d+$/.test(contentLengthText) ? Number(contentLengthText) : Number.NaN;
  const contentLength = Number.isSafeInteger(contentLengthValue) ? contentLengthValue : null;
  const vary = get("vary");
  const statusMatch = /^HTTP\/\S+\s+(\d{3}(?:\s+.*)?)$/im.exec(raw.replace(/\r\n?/g, "\n"));

  return {
    compressed: encodings.some((item) => COMPRESSORS.has(item)),
    encodings,
    contentEncoding,
    contentType: get("content-type"),
    contentLength,
    transferEncoding: get("transfer-encoding"),
    vary,
    varyAcceptEncoding: vary
      .toLowerCase()
      .split(",")
      .map((item) => item.trim())
      .includes("accept-encoding"),
    status: statusMatch ? statusMatch[1]!.trim() : "",
    server: get("server"),
    date: get("date"),
    headers,
  };
}
