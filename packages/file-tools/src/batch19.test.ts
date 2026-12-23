import { describe, expect, it } from "vitest";
import {
  RENAME_DEFAULTS,
  applyRenameFind,
  clockToMs,
  convertSubtitle,
  crc32,
  decodeSubtitleBytes,
  detectSubtitleFormat,
  formatAss,
  formatAssTime,
  formatSrt,
  formatSrtTime,
  formatVtt,
  formatVttTime,
  parseAss,
  parseSrt,
  parseVtt,
  planRename,
  renameOne,
  sanitizeFileName,
  shiftCues,
  splitFileName,
  subtitleStats,
  zipStore,
  type RenameOptions,
  type SubtitleCue,
} from "./index";

const opts = (patch: Partial<RenameOptions> = {}): RenameOptions => ({ ...RENAME_DEFAULTS, ...patch });

const SRT_SAMPLE = `1
00:00:01,000 --> 00:00:04,000
第一行
第二行

2
00:00:05,500 --> 00:00:07,000
Hello
`;

const VTT_SAMPLE = `WEBVTT

NOTE 这是注释
不属于字幕

STYLE
::cue { color: white }

cue-id
00:00:01.000 --> 00:00:04.000 align:start position:0%
<v Roger>Hello <c.yellow>world</c></v>

00:05.500 --> 00:07.000
Second
`;

const ASS_SAMPLE = `[Script Info]
ScriptType: v4.00+

[V4+ Styles]
Format: Name, Fontname
Style: Default,Arial

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:01.00,0:00:04.50,Default,,0,0,0,,{\\an8}第一行\\N第二行, 带逗号
Dialogue: 0,0:00:05.00,0:00:06.00,Default,,0,0,0,,Simple
Comment: 0,0:00:07.00,0:00:08.00,Default,,0,0,0,,ignored
`;

describe("zipStore / crc32", () => {
  it("crc32 matches the standard check value", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
    expect(crc32(new Uint8Array(0))).toBe(0);
  });

  it("writes a readable store-only zip with local headers, central directory and EOCD", () => {
    const encoder = new TextEncoder();
    const a = encoder.encode("hello");
    const b = new Uint8Array([0, 1, 2, 255]);
    const zip = zipStore(
      [
        { name: "a.txt", data: a },
        { name: "dir/图片.bin", data: b },
      ],
      new Date(2026, 11, 24, 10, 30, 0)
    );
    const view = new DataView(zip.buffer);
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    expect(view.getUint16(6, true)).toBe(0x0800);
    expect(view.getUint16(8, true)).toBe(0);
    expect(view.getUint32(14, true)).toBe(crc32(a));
    expect(view.getUint32(18, true)).toBe(a.length);
    expect(view.getUint16(26, true)).toBe(5);
    expect(new TextDecoder().decode(zip.slice(30, 35))).toBe("a.txt");
    expect(Array.from(zip.slice(35, 40))).toEqual(Array.from(a));

    // EOCD at the tail
    const eocd = zip.length - 22;
    expect(view.getUint32(eocd, true)).toBe(0x06054b50);
    expect(view.getUint16(eocd + 8, true)).toBe(2);
    expect(view.getUint16(eocd + 10, true)).toBe(2);
    const cdSize = view.getUint32(eocd + 12, true);
    const cdOffset = view.getUint32(eocd + 16, true);
    expect(cdOffset + cdSize).toBe(eocd);
    expect(view.getUint32(cdOffset, true)).toBe(0x02014b50);

    // first central entry: name + local offset
    expect(view.getUint32(cdOffset + 16, true)).toBe(crc32(a));
    expect(view.getUint32(cdOffset + 42, true)).toBe(0);
    expect(new TextDecoder().decode(zip.slice(cdOffset + 46, cdOffset + 51))).toBe("a.txt");

    // second central entry points at the second local header
    const second = cdOffset + 46 + 5;
    expect(view.getUint32(second, true)).toBe(0x02014b50);
    const secondOffset = view.getUint32(second + 42, true);
    expect(secondOffset).toBe(30 + 5 + a.length);
    expect(view.getUint32(secondOffset, true)).toBe(0x04034b50);
    expect(view.getUint16(secondOffset + 26, true)).toBe(encoder.encode("dir/图片.bin").length);
    expect(view.getUint32(second + 24, true)).toBe(b.length);
  });

  it("writes an empty archive and rejects too many entries", () => {
    const empty = zipStore([]);
    expect(empty.length).toBe(22);
    expect(new DataView(empty.buffer).getUint32(0, true)).toBe(0x06054b50);
    expect(() => zipStore(Array.from({ length: 65536 }, (_, i) => ({ name: `${i}.txt`, data: new Uint8Array(0) })))).toThrow();
    expect(() => zipStore([{ name: "", data: new Uint8Array(0) }])).toThrow();
    expect(() => zipStore([{ name: "/", data: new Uint8Array(0) }])).toThrow();
  });
});

describe("rename-plan", () => {
  it("splits names and sanitizes illegal characters", () => {
    expect(splitFileName("a.tar.gz")).toEqual({ base: "a.tar", ext: "gz" });
    expect(splitFileName("README")).toEqual({ base: "README", ext: "" });
    expect(splitFileName(".gitignore")).toEqual({ base: ".gitignore", ext: "" });
    expect(splitFileName("dir/sub/photo.JPG")).toEqual({ base: "photo", ext: "JPG" });
    expect(sanitizeFileName('a<b>:c?"d|e*.txt')).toBe("a_b__c__d_e_.txt");
    expect(sanitizeFileName("name. ")).toBe("name");
    expect(sanitizeFileName("   ")).toBe("_");
  });

  it("applies find / replace in literal, ignore-case and regex modes", () => {
    expect(applyRenameFind("hello world", { find: "o", replace: "0", useRegex: false, ignoreCase: false })).toBe("hell0 w0rld");
    expect(applyRenameFind("Abc abc", { find: "a", replace: "x", useRegex: false, ignoreCase: true })).toBe("xbc xbc");
    expect(applyRenameFind("a.b.c", { find: ".", replace: "-", useRegex: false, ignoreCase: false })).toBe("a-b-c");
    expect(applyRenameFind("abc", { find: "a", replace: "$1", useRegex: false, ignoreCase: false })).toBe("$1bc");
    expect(applyRenameFind("IMG_001", { find: "(\\d+)", replace: "#$1", useRegex: true, ignoreCase: false })).toBe("IMG_#001");
    expect(applyRenameFind("keep", { find: "", replace: "x", useRegex: false, ignoreCase: false })).toBe("keep");
  });

  it("builds a single name from template variables", () => {
    expect(renameOne("photo.jpg", 0, opts({ template: "{name}-{n}", pad: 3 }))).toBe("photo-001.jpg");
    expect(renameOne("photo.jpg", 2, opts({ template: "{name}-{n}", start: 10, step: 5, pad: 2 }))).toBe("photo-20.jpg");
    expect(renameOne("photo.jpg", 0, opts({ template: "{name}-{n}", start: 1000, pad: 2 }))).toBe("photo-1000.jpg");
    expect(renameOne("photo.jpg", 0, opts({ template: "prefix-{name}" }))).toBe("prefix-photo.jpg");
    expect(renameOne("photo.jpg", 0, opts({ template: "{name}", caseMode: "upper" }))).toBe("PHOTO.jpg");
    expect(renameOne("Photo.JPG", 0, opts({ template: "{name}", caseMode: "lower" }))).toBe("photo.JPG");
    expect(renameOne("photo.jpg", 0, opts({ template: "{n}.{ext}", pad: 3 }))).toBe("001.jpg");
    expect(renameOne("photo.jpg", 0, opts({ template: "{name}-{n}", keepExt: false }))).toBe("photo-1");
    expect(renameOne("notes.txt", 0, opts({ template: "", find: "notes", replace: "memo" }))).toBe("memo.txt");
    expect(renameOne("a.txt", 0, opts({ template: "{n}", find: "a", replace: "b", start: 7 }))).toBe("7.txt");
  });

  it("plans a batch with numbering, conflicts, case-insensitive dedupe and errors", () => {
    const basic = planRename(["a.jpg", "b.jpg"], opts({ template: "p-{n}" }));
    expect(basic.error).toBe("");
    expect(basic.rows.map((r) => r.next)).toEqual(["p-1.jpg", "p-2.jpg"]);
    expect(basic.changedCount).toBe(2);
    expect(basic.rows[0]).toMatchObject({ index: 0, original: "a.jpg", changed: true, conflict: false });

    const dup = planRename(["x.jpg", "y.jpg"], opts({ template: "same" }));
    expect(dup.rows.map((r) => r.next)).toEqual(["same.jpg", "same-2.jpg"]);
    expect(dup.rows[1].conflict).toBe(true);

    const ci = planRename(["x.txt", "X.txt"], opts({ caseMode: "lower" }));
    expect(ci.rows.map((r) => r.next)).toEqual(["x.txt", "x-2.txt"]);
    expect(ci.rows[0].changed).toBe(false);
    expect(ci.rows[1].changed).toBe(true);
    expect(ci.rows[1].conflict).toBe(true);
    expect(ci.changedCount).toBe(1);

    const illegal = planRename(['a<b>.txt'], opts({}));
    expect(illegal.rows[0].next).toBe("a_b_.txt");

    expect(planRename([], opts({})).rows).toEqual([]);
    expect(planRename(["a.txt"], opts({ useRegex: true, find: "(" })).error).toBe("regex");
    expect(planRename(["a.txt"], opts({ pad: 11 })).error).toBe("number");
    expect(planRename(["a.txt"], opts({ step: Number.NaN })).error).toBe("number");
    expect(planRename(["a.txt"], opts({ template: "{ext}" })).error).toBe("template");
  });

  it("rejects non-integer numbering inputs", () => {
    expect(planRename(["a.txt"], opts({ start: 0.5 })).error).toBe("number");
    expect(planRename(["a.txt"], opts({ step: 1.2 })).error).toBe("number");
    expect(planRename(["a.txt"], opts({ pad: 1.5 })).error).toBe("number");
  });
});

describe("subtitle parsing", () => {
  it("parses clocks and detects formats", () => {
    expect(clockToMs("00:00:01,500")).toBe(1500);
    expect(clockToMs("1:02:03.25")).toBe(3723250);
    expect(clockToMs("02:03.5")).toBe(123500);
    expect(clockToMs("00:65:00")).toBeNull();
    expect(clockToMs("nope")).toBeNull();
    expect(detectSubtitleFormat(SRT_SAMPLE)).toBe("srt");
    expect(detectSubtitleFormat(VTT_SAMPLE)).toBe("vtt");
    expect(detectSubtitleFormat(ASS_SAMPLE)).toBe("ass");
    expect(detectSubtitleFormat("plain text")).toBeNull();
    expect(detectSubtitleFormat("   ")).toBeNull();
  });

  it("parses SRT with multi-line text and skips junk blocks", () => {
    const srt = parseSrt(`\uFEFF${SRT_SAMPLE.replace(/\n/g, "\r\n")}`);
    expect(srt.warnings).toBe(0);
    expect(srt.cues).toEqual([
      { start: 1000, end: 4000, text: "第一行\n第二行" },
      { start: 5500, end: 7000, text: "Hello" },
    ]);
    const junk = parseSrt("junk block\n\n1\n00:00:01,000 --> 00:00:02,000\nok\n");
    expect(junk.warnings).toBe(1);
    expect(junk.cues).toEqual([{ start: 1000, end: 2000, text: "ok" }]);
    const noIndex = parseSrt("00:00:01,000 --> 00:00:02,000\nfine\n");
    expect(noIndex.cues).toHaveLength(1);
    const reversed = parseSrt("1\n00:00:05,000 --> 00:00:02,000\nr\n");
    expect(reversed.cues[0]).toMatchObject({ start: 5000, end: 5000 });
  });

  it("parses WebVTT ignoring NOTE / STYLE, cue ids and settings, stripping voice tags", () => {
    const vtt = parseVtt(VTT_SAMPLE);
    expect(vtt.warnings).toBe(0);
    expect(vtt.cues).toEqual([
      { start: 1000, end: 4000, text: "Hello world" },
      { start: 5500, end: 7000, text: "Second" },
    ]);
    const bad = parseVtt("WEBVTT\n\n00:00:01.000 --> broken\ntext\n");
    expect(bad.cues).toEqual([]);
    expect(bad.warnings).toBe(1);
    // 缺少空行或带头部元数据时不应吞掉首条字幕
    const tight = parseVtt("WEBVTT\n00:00:01.000 --> 00:00:02.000\nHi\n");
    expect(tight.cues).toEqual([{ start: 1000, end: 2000, text: "Hi" }]);
    expect(tight.warnings).toBe(0);
    const withHeader = parseVtt("WEBVTT - title\nKind: captions\n\n00:00:01.000 --> 00:00:02.000\nHi\n");
    expect(withHeader.cues).toHaveLength(1);
    expect(withHeader.warnings).toBe(0);
  });

  it("parses ASS events by the Format column and cleans override tags", () => {
    const ass = parseAss(ASS_SAMPLE);
    expect(ass.warnings).toBe(0);
    expect(ass.cues).toEqual([
      { start: 1000, end: 4500, text: "第一行\n第二行, 带逗号" },
      { start: 5000, end: 6000, text: "Simple" },
    ]);
    const custom = parseAss("[Events]\nFormat: Start, End, Text\nDialogue: 0:00:02.00,0:00:03.00,hi\n");
    expect(custom.cues).toEqual([{ start: 2000, end: 3000, text: "hi" }]);
    const broken = parseAss("[Events]\nFormat: Start, End, Text\nDialogue: xx,yy,hi\n");
    expect(broken.cues).toEqual([]);
    expect(broken.warnings).toBe(1);
  });
});

describe("subtitle formatting and conversion", () => {
  const cues: SubtitleCue[] = [
    { start: 1000, end: 4000, text: "第一行\n第二行" },
    { start: 5500, end: 7000, text: "Hello" },
  ];

  it("formats timestamps per format", () => {
    expect(formatSrtTime(1000)).toBe("00:00:01,000");
    expect(formatSrtTime(3661005)).toBe("01:01:01,005");
    expect(formatVttTime(1500)).toBe("00:00:01.500");
    expect(formatAssTime(4500)).toBe("0:00:04.50");
    expect(formatAssTime(3661990)).toBe("1:01:01.99");
  });

  it("round-trips cues through srt / vtt / ass", () => {
    const srtText = formatSrt(cues);
    expect(srtText).toBe("1\n00:00:01,000 --> 00:00:04,000\n第一行\n第二行\n\n2\n00:00:05,500 --> 00:00:07,000\nHello");
    expect(parseSrt(srtText).cues).toEqual(cues);

    const vttText = formatVtt(cues);
    expect(vttText.startsWith("WEBVTT\n\n")).toBe(true);
    expect(vttText).toContain("00:00:01.000 --> 00:00:04.000\n第一行\n第二行");
    expect(parseVtt(vttText).cues).toEqual(cues);

    const assText = formatAss(cues);
    expect(assText).toContain("[Events]");
    expect(assText).toContain("Dialogue: 0,0:00:01.00,0:00:04.00,Default,,0,0,0,,第一行\\N第二行");
    expect(assText).toContain("Dialogue: 0,0:00:05.50,0:00:07.00,Default,,0,0,0,,Hello");
    expect(parseAss(assText).cues).toEqual(cues);

    expect(formatVtt([])).toBe("WEBVTT\n");
    expect(formatAss([]).startsWith("[Script Info]")).toBe(true);
    expect(formatAss([]).includes("Dialogue:")).toBe(false);
    expect(formatAss([]).endsWith("Effect, Text\n")).toBe(true);
  });

  it("decodes subtitle bytes from UTF-8, GBK and UTF-16 BOM", () => {
    const encoder = new TextEncoder();
    expect(decodeSubtitleBytes(encoder.encode("你好 SRT"))).toBe("你好 SRT");
    expect(decodeSubtitleBytes(new Uint8Array([0xc4, 0xe3, 0xba, 0xc3]))).toBe("你好");
    expect(decodeSubtitleBytes(new Uint8Array([0xff, 0xfe, 0x48, 0x00, 0x69, 0x00]))).toBe("Hi");
    expect(decodeSubtitleBytes(new Uint8Array([0xfe, 0xff, 0x00, 0x48, 0x00, 0x69]))).toBe("Hi");
    expect(decodeSubtitleBytes(new Uint8Array([0xef, 0xbb, 0xbf, 0x41]))).toBe("A");
    expect(decodeSubtitleBytes(new Uint8Array(0))).toBe("");
  });

  it("shifts cues and clamps at zero", () => {
    expect(shiftCues(cues, -2000)).toEqual([
      { start: 0, end: 2000, text: "第一行\n第二行" },
      { start: 3500, end: 5000, text: "Hello" },
    ]);
    expect(shiftCues(cues, 1500)[0]).toMatchObject({ start: 2500, end: 5500 });
    expect(shiftCues(cues, -9999)[1]).toMatchObject({ start: 0, end: 0 });
    expect(shiftCues(cues, 0)).not.toBe(cues);
  });

  it("computes stats", () => {
    expect(subtitleStats(cues)).toEqual({ count: 2, first: 1000, last: 7000, duration: 6000, chars: 11 });
    expect(subtitleStats([])).toEqual({ count: 0, first: 0, last: 0, duration: 0, chars: 0 });
  });

  it("converts between formats with offsets and reports errors", () => {
    const toVtt = convertSubtitle(SRT_SAMPLE, { to: "vtt" });
    expect(toVtt).toMatchObject({ ok: true, error: "", detected: "srt", source: "srt", warnings: 0 });
    expect(toVtt.output.startsWith("WEBVTT")).toBe(true);
    expect(toVtt.output).toContain("00:00:01.000 --> 00:00:04.000\n第一行\n第二行");
    expect(toVtt.stats).toEqual({ count: 2, first: 1000, last: 7000, duration: 6000, chars: 11 });

    const toSrt = convertSubtitle(VTT_SAMPLE, { to: "srt" });
    expect(toSrt.source).toBe("vtt");
    expect(toSrt.output).toContain("1\n00:00:01,000 --> 00:00:04,000\nHello world");
    expect(toSrt.output).toContain("2\n00:00:05,500 --> 00:00:07,000\nSecond");

    const assToSrt = convertSubtitle(ASS_SAMPLE, { to: "srt", offsetMs: 500 });
    expect(assToSrt.source).toBe("ass");
    expect(assToSrt.output).toContain("1\n00:00:01,500 --> 00:00:05,000\n第一行\n第二行, 带逗号");
    expect(assToSrt.stats.first).toBe(1500);

    const shifted = convertSubtitle(SRT_SAMPLE, { to: "srt", offsetMs: -2000 });
    expect(shifted.output.startsWith("1\n00:00:00,000 --> 00:00:02,000")).toBe(true);

    expect(convertSubtitle("   ", { to: "srt" }).error).toBe("empty");
    expect(convertSubtitle("just plain text", { to: "srt" }).error).toBe("unknown");
    expect(convertSubtitle("WEBVTT\n\n00:00:01.000 --> broken\ntext\n", { to: "srt" })).toMatchObject({ ok: false, error: "noCues", warnings: 1 });
    expect(convertSubtitle(SRT_SAMPLE, { to: "srt", offsetMs: Number.NaN }).error).toBe("offset");
    expect(convertSubtitle(SRT_SAMPLE, { to: "ass", from: "srt" }).output).toContain("Dialogue: 0,0:00:01.00,0:00:04.00");
  });
});
