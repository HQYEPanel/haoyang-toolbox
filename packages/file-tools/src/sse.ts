/**
 * Server-Sent Events（text/event-stream）解析（纯函数 / 增量解析器）。
 * 遵循 WHATWG HTML 规范的字段处理：event / data / id / retry、注释行（: 开头）、多行 data 以换行拼接、空行派发事件。
 */

export interface SseEvent {
  event: string;
  data: string;
  id: string;
  /** 该事件块内出现的 retry（毫秒），未指定为 null */
  retry: number | null;
  /** 同一事件块内出现的注释（去掉开头的冒号与一个空格） */
  comments: string[];
}

export interface SsePending {
  event: string;
  data: string[];
  id: string;
  retry: number | null;
  comments: string[];
  /** 尚未遇到换行符的残余行（末尾可能不完整） */
  partialLine: string;
}

export interface SseParser {
  /** 送入一段文本（可跨 chunk 截断），返回本次新派发的事件 */
  push(chunk: string): SseEvent[];
  /** 输入结束：丢弃未以空行结束的缓冲（规范行为） */
  flush(): void;
  /** 查看尚未派发的当前事件块 */
  pending(): SsePending | null;
  /** 已见到的全部注释行 */
  comments(): string[];
}

export function createSseParser(): SseParser {
  let buffer = "";
  let lastEventId = "";
  let eventType = "";
  let dataLines: string[] = [];
  let retry: number | null = null;
  let blockComments: string[] = [];
  const allComments: string[] = [];

  const resetBlock = (): void => {
    eventType = "";
    dataLines = [];
    retry = null;
    blockComments = [];
  };

  const processLine = (line: string, out: SseEvent[]): void => {
    if (line === "") {
      if (dataLines.length > 0) {
        out.push({
          event: eventType || "message",
          data: dataLines.join("\n"),
          id: lastEventId,
          retry,
          comments: blockComments,
        });
      }
      resetBlock();
      return;
    }
    if (line.startsWith(":")) {
      const comment = line.slice(1).replace(/^ /, "");
      allComments.push(comment);
      blockComments.push(comment);
      return;
    }
    const colon = line.indexOf(":");
    const field = colon < 0 ? line : line.slice(0, colon);
    let value = colon < 0 ? "" : line.slice(colon + 1);
    if (value.startsWith(" ")) value = value.slice(1);
    if (field === "event") {
      eventType = value;
    } else if (field === "data") {
      dataLines.push(value);
    } else if (field === "id") {
      if (!value.includes("\0")) lastEventId = value;
    } else if (field === "retry") {
      if (/^\d+$/.test(value)) retry = Number(value);
    }
    // 其他字段按规范忽略
  };

  const push = (chunk: string): SseEvent[] => {
    const out: SseEvent[] = [];
    buffer += chunk;
    let start = 0;
    for (let i = 0; i < buffer.length; i += 1) {
      const ch = buffer[i];
      if (ch === "\n") {
        processLine(buffer.slice(start, i), out);
        start = i + 1;
      } else if (ch === "\r") {
        if (i === buffer.length - 1) break; // 可能下一块以 \n 开头，等下一块再判断
        processLine(buffer.slice(start, i), out);
        if (buffer[i + 1] === "\n") i += 1;
        start = i + 1;
      }
    }
    buffer = buffer.slice(start);
    return out;
  };

  const flush = (): void => {
    buffer = "";
    resetBlock();
  };

  const pending = (): SsePending | null => {
    if (dataLines.length === 0 && !eventType && buffer === "") return null;
    return {
      event: eventType || "message",
      data: [...dataLines],
      id: lastEventId,
      retry,
      comments: [...blockComments],
      partialLine: buffer.replace(/\r$/, ""),
    };
  };

  return { push, flush, pending, comments: () => [...allComments] };
}

export interface SseParseResult {
  events: SseEvent[];
  comments: string[];
  /** 末尾是否有未以空行结束的残留内容（规范要求丢弃，不派发） */
  incomplete: boolean;
  pending: SsePending | null;
}

/** 一次性解析完整的 SSE 文本（用于粘贴解析与测试）。 */
export function parseSseStream(text: string): SseParseResult {
  const parser = createSseParser();
  const events = parser.push(text);
  const pending = parser.pending();
  const incomplete = pending !== null;
  parser.flush();
  return { events, comments: parser.comments(), incomplete, pending };
}

/** 把一条事件格式化为标准 SSE 文本块（末尾带空行）；用于示例与测试。 */
export function formatSseEvent(ev: {
  event?: string;
  data: string;
  id?: string;
  retry?: number | null;
  comments?: string[];
}): string {
  const lines: string[] = [];
  for (const comment of ev.comments ?? []) lines.push(`: ${comment}`);
  if (ev.event && ev.event !== "message") lines.push(`event: ${ev.event}`);
  if (ev.id) lines.push(`id: ${ev.id}`);
  if (ev.retry !== undefined && ev.retry !== null) lines.push(`retry: ${ev.retry}`);
  for (const part of ev.data.split("\n")) lines.push(`data: ${part}`);
  return `${lines.join("\n")}\n\n`;
}
