import { describe, expect, it } from "vitest";
import {
  mergeTitleFromFileName,
  mergeTxtArticles,
  sanitizeMergePrefix,
  todayMonthDay,
  TXT_MERGE_DEFAULT_BATCH,
} from "./txt-group-merge";

const sources = [
  { name: "冬天的故事.txt", content: "冬天来了。\n第二段。" },
  { name: "秋天的故事.txt", content: "秋天到了。\n" },
  { name: "春天的故事.txt", content: "春天来了。" },
  { name: "夏天的故事.txt", content: "夏天很热。" },
  { name: "dir/小满.txt", content: "小满未满。" },
];

describe("mergeTxtArticles", () => {
  it("按文件名排序并按 2 篇一组生成 0102-1..3.txt", () => {
    const r = mergeTxtArticles(sources, { batchSize: 2, prefix: "0102" });
    expect(r.ok).toBe(true);
    expect(r.totalFiles).toBe(5);
    expect(r.groups).toHaveLength(3);
    expect(r.groups.map((g) => g.fileName)).toEqual(["0102-1.txt", "0102-2.txt", "0102-3.txt"]);
    expect(r.groups.map((g) => g.count)).toEqual([2, 2, 1]);
    expect(r.groups[0]!.titles).toEqual(["冬天的故事", "夏天的故事"]);
    expect(r.groups[0]!.text).toBe("冬天的故事******冬天来了。\n第二段。\n夏天的故事******夏天很热。\n");
    expect(r.groups[1]!.titles).toEqual(["小满", "春天的故事"]);
    expect(r.groups[1]!.text).toBe("小满******小满未满。\n春天的故事******春天来了。\n");
    expect(r.groups[2]!.titles).toEqual(["秋天的故事"]);
    expect(r.groups[2]!.text).toBe("秋天的故事******秋天到了。\n\n");
    expect(r.totalChars).toBe(r.groups.reduce((sum, g) => sum + g.chars, 0));
    expect(r.groups[0]!.chars).toBe(r.groups[0]!.text.length);
  });

  it("默认每批 500 篇，单组时输出 前缀-1.txt", () => {
    const list = Array.from({ length: 501 }, (_, i) => ({ name: `a${String(i).padStart(3, "0")}.txt`, content: `${i}` }));
    const r = mergeTxtArticles(list, { prefix: "P" });
    expect(r.ok).toBe(true);
    expect(TXT_MERGE_DEFAULT_BATCH).toBe(500);
    expect(r.groups).toHaveLength(2);
    expect(r.groups[0]!.count).toBe(500);
    expect(r.groups[1]!.count).toBe(1);
    expect(r.groups[0]!.fileName).toBe("P-1.txt");
    expect(r.groups[1]!.fileName).toBe("P-2.txt");
    expect(r.groups[1]!.text).toBe("a500******500\n");
  });

  it("支持自定义分隔符与不修改正文（换行 / 空格原样保留）", () => {
    const r = mergeTxtArticles([{ name: "a.txt", content: "  第一行 \r\n第二行" }], {
      batchSize: 1,
      separator: "---",
      prefix: "X",
    });
    expect(r.ok).toBe(true);
    expect(r.groups[0]!.text).toBe("a---  第一行 \r\n第二行\n");
  });

  it("空列表、分组篇数与分隔符校验", () => {
    expect(mergeTxtArticles([])).toMatchObject({ ok: false, error: "empty" });
    for (const batchSize of [0, -1, 1.5, 5001]) {
      expect(mergeTxtArticles(sources, { batchSize })).toMatchObject({ ok: false, error: "batch" });
    }
    expect(mergeTxtArticles(sources, { separator: "" })).toMatchObject({ ok: false, error: "separator" });
    expect(mergeTxtArticles(sources, { separator: "a\nb" })).toMatchObject({ ok: false, error: "separator" });
    expect(mergeTxtArticles(sources, { separator: "x".repeat(33) })).toMatchObject({ ok: false, error: "separator" });
  });
});

describe("辅助函数", () => {
  it("mergeTitleFromFileName 去掉路径与最后一个扩展名", () => {
    expect(mergeTitleFromFileName("dir/标题.v2.txt")).toBe("标题.v2");
    expect(mergeTitleFromFileName("无扩展名")).toBe("无扩展名");
    expect(mergeTitleFromFileName(".hidden")).toBe(".hidden");
    expect(mergeTitleFromFileName("a\\b\\c.TXT")).toBe("c");
  });

  it("todayMonthDay 与 sanitizeMergePrefix", () => {
    expect(todayMonthDay(new Date(2027, 0, 2))).toBe("0102");
    expect(todayMonthDay(new Date(2027, 10, 15))).toBe("1115");
    expect(sanitizeMergePrefix("  0102  ")).toBe("0102");
    expect(sanitizeMergePrefix("a/b:c?")).toBe("a_b_c_");
    expect(sanitizeMergePrefix("  ", new Date(2027, 0, 2))).toBe("0102");
    expect(sanitizeMergePrefix("...", new Date(2027, 0, 2))).toBe("0102");
  });

  it("输出文件名带默认日期前缀", () => {
    const r = mergeTxtArticles([{ name: "a.txt", content: "x" }], { batchSize: 1 });
    expect(r.groups[0]!.fileName.endsWith("-1.txt")).toBe(true);
    expect(r.groups[0]!.fileName).toMatch(/^\d{4}-1\.txt$/);
  });
});
