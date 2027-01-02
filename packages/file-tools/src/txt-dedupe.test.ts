import { describe, expect, it } from "vitest";
import {
  analyzeTxtFiles,
  chooseKeeper,
  decodeTxtBytes,
  dedupeRowsToCsv,
  kbToBytes,
  normalizeTxtForCompare,
  txtTitleOf,
  TXT_DEDUPE_MAX_BYTES,
  TXT_DEDUPE_QUARANTINE_DIR,
  type TxtDedupeInput,
  type TxtFileInfo,
} from "./txt-dedupe";

const enc = new TextEncoder();

function utf8(text: string): Uint8Array {
  return enc.encode(text);
}
function utf8Bom(text: string): Uint8Array {
  const body = enc.encode(text);
  const out = new Uint8Array(body.length + 3);
  out.set([0xef, 0xbb, 0xbf]);
  out.set(body, 3);
  return out;
}
function utf16le(text: string): Uint8Array {
  const out = new Uint8Array(2 + text.length * 2);
  out[0] = 0xff;
  out[1] = 0xfe;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    out[2 + i * 2] = code & 0xff;
    out[3 + i * 2] = code >> 8;
  }
  return out;
}
function pad(text: string, bytes: number): Uint8Array {
  const base = utf8(text);
  const out = new Uint8Array(Math.max(base.length, bytes));
  out.set(base);
  for (let i = base.length; i < out.length; i += 1) out[i] = 0x20;
  return out;
}

describe("decodeTxtBytes / normalize / title", () => {
  it("解码 UTF-8（含 BOM）、UTF-16LE BOM 与 GB18030 回退", () => {
    expect(decodeTxtBytes(utf8("你好"))).toBe("你好");
    expect(decodeTxtBytes(utf8Bom("你好"))).toBe("你好");
    expect(decodeTxtBytes(utf16le("标题\r\n正文"))).toBe("标题\r\n正文");
    // GBK 编码的「中文」：D6 D0 CE C4
    expect(decodeTxtBytes(Uint8Array.of(0xd6, 0xd0, 0xce, 0xc4))).toBe("中文");
  });

  it("换行归一化与标题提取", () => {
    expect(normalizeTxtForCompare("a\r\nb\rc")).toBe("a\nb\nc");
    expect(txtTitleOf("\n\n  第一行标题  \n正文")).toBe("第一行标题");
    expect(txtTitleOf("   \n")).toBe("");
    expect(txtTitleOf("字".repeat(250))).toHaveLength(200);
  });
});

describe("chooseKeeper", () => {
  const mk = (path: string, mtime: number): TxtFileInfo => ({ path, size: 1, mtime, title: "", chars: 1, status: "normal" });
  const list = [mk("b.txt", 100), mk("a.txt", 200), mk("cc.txt", 200), mk("d.txt", 100)];

  it("默认保留修改时间最新，时间相同保留路径更短再按字典序", () => {
    expect(chooseKeeper(list, "newest").path).toBe("a.txt");
    expect(chooseKeeper(list, "oldest").path).toBe("b.txt");
    expect(chooseKeeper(list, "shortest").path).toBe("a.txt");
    expect(chooseKeeper([mk("long-name.txt", 1), mk("z.txt", 1)], "newest").path).toBe("z.txt");
    expect(chooseKeeper([mk("b.txt", 1), mk("a.txt", 1)], "shortest").path).toBe("a.txt");
  });
});

describe("analyzeTxtFiles", () => {
  const body = "春天的故事\n这是正文。\n";
  const baseTime = 1_700_000_000_000;

  function sampleInputs(): TxtDedupeInput[] {
    return [
      { path: "子目录/甲.txt", bytes: utf8Bom(body.replace(/\n/g, "\r\n")), mtime: baseTime + 10_000 },
      { path: "乙.txt", bytes: utf8(body), mtime: baseTime },
      { path: "丙.txt", bytes: utf8("春天的故事\n这是另一篇正文。\n"), mtime: baseTime },
      { path: "丁.txt", bytes: utf8("春天的故事\n\n这是正文。\n"), mtime: baseTime },
      { path: "空.txt", bytes: utf8("   \n\n"), mtime: baseTime },
      { path: "戊.txt", bytes: utf8("春天的故事\n这是正文。   \n\n"), mtime: baseTime },
      { path: "己.txt", bytes: utf16le("完全不同的一篇\n没有重复。\n"), mtime: baseTime },
      { path: "not-txt.md", bytes: utf8(body), mtime: baseTime },
    ];
  }

  it("识别正文完全相同组、仅标题相同组、空文件与不同换行编码", () => {
    const r = analyzeTxtFiles(sampleInputs(), { minKb: 0, maxKb: 999 });
    expect(r.ok).toBe(true);
    expect(r.stats.txtCount).toBe(7);
    expect(r.stats.nestedCount).toBe(1);
    expect(r.stats.normalCount).toBe(6);
    expect(r.emptyFiles.map((f) => f.path)).toEqual(["空.txt"]);
    expect(r.exactGroups).toHaveLength(1);
    const g = r.exactGroups[0]!;
    expect(g.files.map((f) => f.path)).toEqual(["子目录/甲.txt", "乙.txt"]);
    expect(g.keeper).toBe("子目录/甲.txt");
    expect(g.extras.map((f) => f.path)).toEqual(["乙.txt"]);
    expect(g.title).toBe("春天的故事");
    expect(g.chars).toBe(body.length);
    expect(r.titleGroups).toHaveLength(1);
    expect(r.titleGroups[0]!.title).toBe("春天的故事");
    expect(r.titleGroups[0]!.files.map((f) => f.path)).toEqual(["丁.txt", "丙.txt", "子目录/甲.txt", "戊.txt", "乙.txt"].sort((a, b) => (a.toLowerCase() < b.toLowerCase() ? -1 : 1)));
    expect(r.stats.candidateCount).toBe(1);
    expect(r.candidates.map((f) => f.path)).toEqual(["乙.txt"]);
  });

  it("不递归时忽略子目录文件，且跳过隔离目录", () => {
    const inputs = sampleInputs();
    const topOnly = analyzeTxtFiles(inputs, { recursive: false, minKb: 0, maxKb: 999 });
    expect(topOnly.stats.txtCount).toBe(6);
    expect(topOnly.stats.nestedCount).toBe(0);
    expect(topOnly.exactGroups).toHaveLength(0);

    inputs.push({ path: `${TXT_DEDUPE_QUARANTINE_DIR}/不该扫到.txt`, bytes: utf8(body), mtime: baseTime + 20_000 });
    const withQ = analyzeTxtFiles(inputs, { recursive: true, minKb: 0, maxKb: 999 });
    expect(withQ.files.some((f) => f.path.includes(TXT_DEDUPE_QUARANTINE_DIR))).toBe(false);
    expect(withQ.stats.txtCount).toBe(7);
  });

  it("大小范围：小于 min 或大于 max 的范围外，等于边界保留；默认先剔除再找重复", () => {
    const same = "same-article\n" + "x".repeat(4000 - "same-article\n".length);
    const inputs: TxtDedupeInput[] = [
      { path: "小.txt", bytes: pad("a", 100), mtime: baseTime },
      { path: "正好3KB.txt", bytes: pad("b", 3072), mtime: baseTime },
      { path: "正好14KB.txt", bytes: pad("c", 14336), mtime: baseTime },
      { path: "大.txt", bytes: pad("d", 14337), mtime: baseTime },
      { path: "重复旧.txt", bytes: utf8(same), mtime: baseTime },
      { path: "子/重复新.txt", bytes: utf8(same), mtime: baseTime + 3600 },
    ];
    const r = analyzeTxtFiles(inputs, { minKb: 3, maxKb: 14 });
    expect(r.ok).toBe(true);
    expect(kbToBytes(3)).toBe(3072);
    expect(r.sizeOut.map((f) => f.path)).toEqual(["大.txt", "小.txt"]);
    expect(r.exactGroups).toHaveLength(1);
    expect(r.exactGroups[0]!.keeper).toBe("子/重复新.txt");
    expect(r.exactGroups[0]!.extras.map((f) => f.path)).toEqual(["重复旧.txt"]);
    expect(r.candidates.map((f) => f.path)).toEqual(["大.txt", "小.txt", "重复旧.txt"]);
    expect(r.stats.sizeOutCount).toBe(2);
    expect(r.stats.duplicateCount).toBe(1);
    expect(r.stats.candidateCount).toBe(3);
    expect(r.stats.keptCount).toBe(3);

    const notExcluded = analyzeTxtFiles(inputs, { minKb: 3, maxKb: 14, excludeOutOfRange: false });
    expect(notExcluded.sizeOut).toHaveLength(2);
    expect(notExcluded.candidates.map((f) => f.path)).toEqual(["重复旧.txt"]);
  });

  it("超出 32 MB 的文件直接跳过读取并计入 skippedLarge；不可读文件也单独统计", () => {
    const inputs: TxtDedupeInput[] = [
      { path: "巨大.txt", bytes: new Uint8Array(0), size: TXT_DEDUPE_MAX_BYTES + 1, mtime: baseTime },
      { path: "正常.txt", bytes: utf8(body), mtime: baseTime },
    ];
    const r = analyzeTxtFiles(inputs, { minKb: 0, maxKb: 100000 });
    expect(r.skippedLarge.map((f) => f.path)).toEqual(["巨大.txt"]);
    expect(r.stats.skippedLargeCount).toBe(1);
    expect(r.files.find((f) => f.path === "巨大.txt")).toMatchObject({ status: "large", size: TXT_DEDUPE_MAX_BYTES + 1 });
  });

  it("策略 oldest / shortest 改变保留项并更新候选", () => {
    const inputs: TxtDedupeInput[] = [
      { path: "新.txt", bytes: utf8(body), mtime: baseTime + 5000 },
      { path: "旧.txt", bytes: utf8(body), mtime: baseTime },
      { path: "长名字.txt", bytes: utf8(body), mtime: baseTime + 5000 },
    ];
    const newest = analyzeTxtFiles(inputs, { minKb: 0, maxKb: 999, strategy: "newest" });
    expect(newest.exactGroups[0]!.keeper).toBe("新.txt");
    const oldest = analyzeTxtFiles(inputs, { minKb: 0, maxKb: 999, strategy: "oldest" });
    expect(oldest.exactGroups[0]!.keeper).toBe("旧.txt");
    const shortest = analyzeTxtFiles(inputs, { minKb: 0, maxKb: 999, strategy: "shortest" });
    expect(shortest.exactGroups[0]!.keeper).toBe("新.txt");
  });

  it("大小范围非法返回 error=range；空输入返回零统计", () => {
    for (const [minKb, maxKb] of [[-1, 10], [10, 10], [15, 3], [Number.NaN, 5]]) {
      expect(analyzeTxtFiles([{ path: "a.txt", bytes: utf8("x"), mtime: 0 }], { minKb, maxKb })).toMatchObject({ ok: false, error: "range" });
    }
    const empty = analyzeTxtFiles([]);
    expect(empty.ok).toBe(true);
    expect(empty.stats.txtCount).toBe(0);
    expect(empty.exactGroups).toEqual([]);
  });

  it("CSV 生成会转义引号、逗号与换行", () => {
    const csv = dedupeRowsToCsv([
      ["类型", "路径"],
      ["重复", 'a,"b"\nc'],
      ["范围外", "普通,x"],
    ]);
    expect(csv).toBe('类型,路径\n重复,"a,""b""\nc"\n范围外,"普通,x"');
  });
});
