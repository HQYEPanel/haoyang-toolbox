/**
 * SRT / WebVTT / ASS 字幕互转的纯函数实现（不依赖第三方库）：
 * 解析为统一的 cue 列表（起止毫秒 + 文本），再按目标格式输出；支持整体时间轴偏移。
 */

export type SubtitleFormat = "srt" | "vtt" | "ass";

export interface SubtitleCue {
  /** 起始时间（毫秒） */
  start: number;
  /** 结束时间（毫秒） */
  end: number;
  /** 字幕文本（多行用 \n 分隔） */
  text: string;
}

export interface SubtitleParseResult {
  cues: SubtitleCue[];
  /** 无法解析而被跳过的块数 */
  warnings: number;
}

export interface SubtitleStats {
  count: number;
  first: number;
  last: number;
  duration: number;
  chars: number;
}

export type SubtitleError = "" | "empty" | "unknown" | "noCues" | "offset";

export interface SubtitleConvertOptions {
  from?: SubtitleFormat | "auto";
  to: SubtitleFormat;
  /** 时间轴偏移（毫秒，正数延后、负数提前） */
  offsetMs?: number;
}

export interface SubtitleConvertResult {
  ok: boolean;
  error: SubtitleError;
  /** 自动识别出的格式（无法识别为 null） */
  detected: SubtitleFormat | null;
  /** 实际用于解析的格式 */
  source: SubtitleFormat | null;
  cues: SubtitleCue[];
  warnings: number;
  output: string;
  stats: SubtitleStats;
}

function normalizeLines(input: string): string[] {
  return input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n");
}

/**
 * 解码字幕文件字节：识别 UTF-16 LE / BE 的 BOM，优先严格 UTF-8，
 * 失败时按 GB18030 解码（兼容中文站点常见的 GBK / GB2312 字幕），最后退回宽松 UTF-8。
 */
export function decodeSubtitleBytes(bytes: Uint8Array): string {
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder("utf-16le").decode(bytes.subarray(2));
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder("utf-16be").decode(bytes.subarray(2));
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    try {
      return new TextDecoder("gb18030").decode(bytes);
    } catch {
      return new TextDecoder("utf-8").decode(bytes);
    }
  }
}

const CLOCK_RE = /^(?:(\d+):)?(\d{1,2}):(\d{1,2})(?:[.,](\d{1,3}))?$/;

/** 解析 `HH:MM:SS,mmm` / `HH:MM:SS.mmm` / `MM:SS.mmm` 为毫秒；非法返回 null */
export function clockToMs(clock: string): number | null {
  const m = CLOCK_RE.exec(clock.trim());
  if (!m) return null;
  const hours = m[1] === undefined ? null : Number(m[1]);
  const minutes = Number(m[2]);
  const seconds = Number(m[3]);
  if (minutes > 59 || seconds > 59) return null;
  const fraction = m[4] === undefined ? 0 : Math.round(Number(`0.${m[4]}`) * 1000);
  const totalSeconds = hours === null ? minutes * 60 + seconds : (hours * 60 + minutes) * 60 + seconds;
  return totalSeconds * 1000 + fraction;
}

function parseTimingLine(line: string): { start: number; end: number } | null {
  const arrow = line.indexOf("-->");
  if (arrow < 0) return null;
  const left = line.slice(0, arrow).trim();
  const right = (line.slice(arrow + 3).trim().split(/\s+/)[0] ?? "").replace(/,/g, ".");
  const start = clockToMs(left);
  const end = clockToMs(right);
  if (start === null || end === null) return null;
  return { start, end: Math.max(start, end) };
}

/** 识别字幕格式：WEBVTT 头 → vtt；[Script Info]/Dialogue → ass；逗号时间轴或序号块 → srt */
export function detectSubtitleFormat(input: string): SubtitleFormat | null {
  const head = input.replace(/^\uFEFF/, "").trimStart();
  if (head === "") return null;
  if (/^WEBVTT(\s|$)/i.test(head)) return "vtt";
  if (/^\[Script Info\]/im.test(head) || /^\[Events\]/im.test(head) || /^Dialogue\s*:/im.test(head)) return "ass";
  if (/-->\s*\d{1,3}:\d{1,2}:\d{1,2},\d{1,3}/.test(head) || /-->\s*\d{1,2}:\d{1,2},\d{1,3}/.test(head)) return "srt";
  if (/^\s*\d+\s*$/m.test(head) && /-->/.test(head)) return "srt";
  if (/-->/.test(head)) return "vtt";
  return null;
}

/** 解析 SRT（容忍缺少序号或混用点号的小数分隔符） */
export function parseSrt(input: string): SubtitleParseResult {
  const lines = normalizeLines(input);
  const cues: SubtitleCue[] = [];
  let warnings = 0;
  let i = 0;
  while (i < lines.length) {
    while (i < lines.length && lines[i].trim() === "") i += 1;
    if (i >= lines.length) break;

    let timingIdx = -1;
    if (lines[i].includes("-->")) timingIdx = i;
    else if (/^\d+$/.test(lines[i].trim()) && i + 1 < lines.length && lines[i + 1].includes("-->")) timingIdx = i + 1;

    if (timingIdx < 0) {
      warnings += 1;
      while (i < lines.length && lines[i].trim() !== "") i += 1;
      continue;
    }

    const timing = parseTimingLine(lines[timingIdx]);
    i = timingIdx + 1;
    const textLines: string[] = [];
    while (i < lines.length && lines[i].trim() !== "") {
      textLines.push(lines[i]);
      i += 1;
    }
    if (!timing) {
      warnings += 1;
      continue;
    }
    cues.push({ start: timing.start, end: timing.end, text: textLines.join("\n").trim() });
  }
  return { cues, warnings };
}

function stripVttTags(text: string): string {
  return text
    .replace(/<\/?(?:v|lang)(?:\.[^>\s]*)*(?:\s[^>]*)?>/gi, "")
    .replace(/<\/?c(?:\.[^>\s]*)*(?:\s[^>]*)?>/gi, "");
}

/** 解析 WebVTT（忽略 NOTE / STYLE / REGION 块与 cue 设置，去掉 <v>、<c> 等 VTT 专有标签） */
export function parseVtt(input: string): SubtitleParseResult {
  const lines = normalizeLines(input);
  const cues: SubtitleCue[] = [];
  let warnings = 0;
  let i = 0;
  while (i < lines.length && lines[i].trim() === "") i += 1;
  if (i < lines.length && /^WEBVTT/i.test(lines[i].trim())) {
    i += 1;
    // 跳过头部元数据直到空行或时间行；缺少空行时也不会把首条字幕当成头部吞掉
    while (i < lines.length && lines[i].trim() !== "" && !lines[i].includes("-->")) i += 1;
  }
  while (i < lines.length) {
    while (i < lines.length && lines[i].trim() === "") i += 1;
    if (i >= lines.length) break;
    const block: string[] = [];
    while (i < lines.length && lines[i].trim() !== "") {
      block.push(lines[i]);
      i += 1;
    }
    const head = block[0].trim();
    if (/^NOTE(\s|$)/.test(head) || /^(STYLE|REGION)(\s|$)/.test(head)) continue;
    const timingIdx = block.findIndex((line) => line.includes("-->"));
    if (timingIdx < 0) {
      warnings += 1;
      continue;
    }
    const timing = parseTimingLine(block[timingIdx]);
    if (!timing) {
      warnings += 1;
      continue;
    }
    const text = block
      .slice(timingIdx + 1)
      .map(stripVttTags)
      .join("\n")
      .trim();
    cues.push({ start: timing.start, end: timing.end, text });
  }
  return { cues, warnings };
}

function splitAssFields(body: string, count: number): string[] {
  const out: string[] = [];
  let rest = body;
  while (out.length < count - 1) {
    const comma = rest.indexOf(",");
    if (comma < 0) break;
    out.push(rest.slice(0, comma));
    rest = rest.slice(comma + 1);
  }
  out.push(rest);
  return out;
}

function cleanAssText(raw: string): string {
  return raw
    .replace(/\{[^}]*\}/g, "")
    .replace(/\\N/g, "\n")
    .replace(/\\n/g, "\n")
    .replace(/\\h/g, " ");
}

/** 解析 ASS / SSA 的 [Events] 段（按 Format 行定位 Start / End / Text 列） */
export function parseAss(input: string): SubtitleParseResult {
  const lines = normalizeLines(input);
  const cues: SubtitleCue[] = [];
  let warnings = 0;
  let inEvents = false;
  let fieldCount = 10;
  let startIdx = 1;
  let endIdx = 2;
  let textIdx = 9;

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^\[.*\]$/.test(trimmed)) {
      inEvents = /^\[events\]$/i.test(trimmed);
      continue;
    }
    if (!inEvents) continue;
    if (/^format\s*:/i.test(trimmed)) {
      const names = trimmed
        .slice(trimmed.indexOf(":") + 1)
        .split(",")
        .map((name) => name.trim().toLowerCase());
      fieldCount = names.length;
      const si = names.indexOf("start");
      const ei = names.indexOf("end");
      const ti = names.indexOf("text");
      if (si >= 0) startIdx = si;
      if (ei >= 0) endIdx = ei;
      if (ti >= 0) textIdx = ti;
      continue;
    }
    if (!/^dialogue\s*:/i.test(trimmed)) continue;
    const body = line.slice(line.indexOf(":") + 1).trimStart();
    const parts = splitAssFields(body, fieldCount);
    const start = clockToMs(parts[startIdx] ?? "");
    const end = clockToMs(parts[endIdx] ?? "");
    const rawText = parts[Math.min(textIdx, parts.length - 1)] ?? "";
    if (start === null || end === null) {
      warnings += 1;
      continue;
    }
    cues.push({ start, end: Math.max(start, end), text: cleanAssText(rawText).trim() });
  }
  return { cues, warnings };
}

export function parseSubtitle(input: string, format: SubtitleFormat): SubtitleParseResult {
  if (format === "vtt") return parseVtt(input);
  if (format === "ass") return parseAss(input);
  return parseSrt(input);
}

function pad(value: number, width: number): string {
  return String(value).padStart(width, "0");
}

/** 输出 SRT 时间戳 `HH:MM:SS,mmm` */
export function formatSrtTime(ms: number): string {
  const total = Math.max(0, Math.round(ms));
  const hours = Math.floor(total / 3600000);
  const minutes = Math.floor((total % 3600000) / 60000);
  const seconds = Math.floor((total % 60000) / 1000);
  return `${pad(hours, 2)}:${pad(minutes, 2)}:${pad(seconds, 2)},${pad(total % 1000, 3)}`;
}

/** 输出 WebVTT 时间戳 `HH:MM:SS.mmm` */
export function formatVttTime(ms: number): string {
  return formatSrtTime(ms).replace(",", ".");
}

/** 输出 ASS 时间戳 `H:MM:SS.cc`（厘秒） */
export function formatAssTime(ms: number): string {
  const total = Math.round(Math.max(0, ms) / 10) * 10;
  const hours = Math.floor(total / 3600000);
  const minutes = Math.floor((total % 3600000) / 60000);
  const seconds = Math.floor((total % 60000) / 1000);
  const centis = Math.floor((total % 1000) / 10);
  return `${hours}:${pad(minutes, 2)}:${pad(seconds, 2)}.${pad(centis, 2)}`;
}

export function formatSrt(cues: SubtitleCue[]): string {
  return cues
    .map((cue, index) => `${index + 1}\n${formatSrtTime(cue.start)} --> ${formatSrtTime(cue.end)}\n${cue.text}\n`)
    .join("\n")
    .trimEnd();
}

export function formatVtt(cues: SubtitleCue[]): string {
  if (cues.length === 0) return "WEBVTT\n";
  const blocks = cues.map((cue) => `${formatVttTime(cue.start)} --> ${formatVttTime(cue.end)}\n${cue.text}`);
  return `WEBVTT\n\n${blocks.join("\n\n")}\n`;
}

const ASS_HEADER = `[Script Info]
ScriptType: v4.00+
WrapStyle: 0
ScaledBorderAndShadow: yes
PlayResX: 1920
PlayResY: 1080

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Microsoft YaHei,64,&H00FFFFFF,&H000000FF,&H00000000,&H80000000,0,0,0,0,100,100,0,0,1,3,1,2,40,40,48,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text`;

export function formatAss(cues: SubtitleCue[]): string {
  if (cues.length === 0) return `${ASS_HEADER}\n`;
  const events = cues.map((cue) => {
    const text = cue.text.replace(/\r?\n/g, "\\N");
    return `Dialogue: 0,${formatAssTime(cue.start)},${formatAssTime(cue.end)},Default,,0,0,0,,${text}`;
  });
  return `${ASS_HEADER}\n${events.join("\n")}\n`;
}

export function formatSubtitle(cues: SubtitleCue[], format: SubtitleFormat): string {
  if (format === "vtt") return formatVtt(cues);
  if (format === "ass") return formatAss(cues);
  return formatSrt(cues);
}

/** 整体平移时间轴：负偏移时起点不小于 0，结束时间不小于起始时间 */
export function shiftCues(cues: SubtitleCue[], offsetMs: number): SubtitleCue[] {
  if (!offsetMs) return cues.map((cue) => ({ ...cue }));
  return cues.map((cue) => {
    const start = Math.max(0, cue.start + offsetMs);
    const end = Math.max(start, cue.end + offsetMs);
    return { start, end, text: cue.text };
  });
}

export function subtitleStats(cues: SubtitleCue[]): SubtitleStats {
  let count = cues.length;
  let first = Number.POSITIVE_INFINITY;
  let last = 0;
  let chars = 0;
  for (const cue of cues) {
    if (cue.start < first) first = cue.start;
    if (cue.end > last) last = cue.end;
    chars += cue.text.replace(/\s/g, "").length;
  }
  if (count === 0) return { count: 0, first: 0, last: 0, duration: 0, chars: 0 };
  return { count, first, last, duration: last - first, chars };
}

/** 一站式转换：识别 / 解析 / 偏移 / 输出，并返回统计与错误码 */
export function convertSubtitle(input: string, options: SubtitleConvertOptions): SubtitleConvertResult {
  const empty: SubtitleConvertResult = {
    ok: false,
    error: "empty",
    detected: null,
    source: null,
    cues: [],
    warnings: 0,
    output: "",
    stats: subtitleStats([]),
  };
  if (input.trim() === "") return empty;

  const detected = detectSubtitleFormat(input);
  const from = options.from ?? "auto";
  const source = from === "auto" ? detected : from;
  if (!source) return { ...empty, error: "unknown", detected };
  const offsetMs = options.offsetMs ?? 0;
  if (!Number.isFinite(offsetMs)) return { ...empty, error: "offset", detected, source };

  const parsed = parseSubtitle(input, source);
  if (parsed.cues.length === 0) {
    return { ...empty, error: "noCues", detected, source, warnings: parsed.warnings };
  }
  const cues = shiftCues(parsed.cues, offsetMs);
  return {
    ok: true,
    error: "",
    detected,
    source,
    cues,
    warnings: parsed.warnings,
    output: formatSubtitle(cues, options.to),
    stats: subtitleStats(cues),
  };
}
