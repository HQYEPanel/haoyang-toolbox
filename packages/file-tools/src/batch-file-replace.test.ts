import { describe, expect, it } from "vitest";
import {
  normalizeNewSuffix,
  parseArrowRules,
  parseExtensionFilter,
  planBatchReplace,
} from "./batch-file-replace";

describe("parseArrowRules", () => {
  it("解析多行 => 规则，忽略空行、# 注释与两端空白，允许新内容为空", () => {
    expect(parseArrowRules("旧站 => 新站\n\n# 注释\n  多余空格  =>  替换  \n删除我 =>\n")).toEqual({
      rules: [
        { from: "旧站", to: "新站" },
        { from: "多余空格", to: "替换" },
        { from: "删除我", to: "" },
      ],
      errorLine: null,
    });
  });

  it("缺少 => 或原内容为空时报告行号", () => {
    expect(parseArrowRules("a => b\nbad line\nc => d")).toEqual({ rules: [], errorLine: 2 });
    expect(parseArrowRules(" => x")).toEqual({ rules: [], errorLine: 1 });
    expect(parseArrowRules("a=>b=>c")).toEqual({ rules: [{ from: "a", to: "b=>c" }], errorLine: null });
  });
});

describe("parseExtensionFilter / normalizeNewSuffix", () => {
  it("后缀过滤：留空或 * 表示全部，逗号分隔并自动补点", () => {
    expect(parseExtensionFilter("")).toEqual({ extensions: [], invalid: false });
    expect(parseExtensionFilter("*")).toEqual({ extensions: [], invalid: false });
    expect(parseExtensionFilter(".txt, html，TXT")).toEqual({ extensions: [".txt", ".html"], invalid: false });
    expect(parseExtensionFilter("txt,html")).toEqual({ extensions: [".txt", ".html"], invalid: false });
    expect(parseExtensionFilter("a/b").invalid).toBe(true);
  });

  it("新后缀留空保持原后缀，否则自动补点并校验", () => {
    expect(normalizeNewSuffix("")).toEqual({ suffix: "", invalid: false });
    expect(normalizeNewSuffix("html")).toEqual({ suffix: ".html", invalid: false });
    expect(normalizeNewSuffix(".html")).toEqual({ suffix: ".html", invalid: false });
    expect(normalizeNewSuffix(".").invalid).toBe(true);
    expect(normalizeNewSuffix("h tml").invalid).toBe(true);
    expect(normalizeNewSuffix("a/b").invalid).toBe(true);
  });
});

describe("planBatchReplace", () => {
  const files = [
    { path: "sub/旧标题-一.txt", text: "旧站欢迎你，旧站很好。旧站" },
    { path: "旧标题-二.txt", text: "没有匹配内容" },
    { path: "忽略.html", text: "旧站" },
    { path: "空.html", text: "旧站" },
  ];

  it("内容替换按规则顺序执行并统计次数，按后缀筛选并跳过未改动文件", () => {
    const result = planBatchReplace(files, {
      filterExt: ".txt",
      replaceRules: parseArrowRules("旧站 => 新站\n新站很好 => 很好").rules,
      renameRules: parseArrowRules("旧标题 => 新标题").rules,
    });
    expect(result.ok).toBe(true);
    expect(result.filteredOut).toBe(2);
    expect(result.rows).toHaveLength(2);
    const first = result.rows[0]!;
    expect(first.path).toBe("sub/旧标题-一.txt");
    expect(first.newPath).toBe("sub/新标题-一.txt");
    expect(first.newText).toBe("新站欢迎你，很好。新站");
    expect(first.replacements).toBe(4);
    expect(first.changedContent).toBe(true);
    expect(first.changedName).toBe(true);
    expect(first.changed).toBe(true);
    const second = result.rows[1]!;
    expect(second.newPath).toBe("新标题-二.txt");
    expect(second.newText).toBe("没有匹配内容");
    expect(second.replacements).toBe(0);
    expect(second.changedContent).toBe(false);
    expect(second.changedName).toBe(true);
    expect(result.changedCount).toBe(2);
    expect(result.totalReplacements).toBe(4);
  });

  it("第二组替换规则作用于第一组的结果", () => {
    const result = planBatchReplace([{ path: "a.txt", text: "ab" }], {
      replaceRules: parseArrowRules("a => b\nb => c").rules,
      renameRules: [],
    });
    expect(result.rows[0]!.newText).toBe("cc");
    expect(result.rows[0]!.replacements).toBe(3);
  });

  it("支持只换后缀、删除内容以及 from === to 时不计次数", () => {
    const result = planBatchReplace([{ path: "dir/a.txt", text: "删除我保留" }], {
      replaceRules: parseArrowRules("删除我 =>\n保留 => 保留").rules,
      renameRules: [],
      newSuffix: "html",
    });
    expect(result.rows[0]!.newText).toBe("保留");
    expect(result.rows[0]!.replacements).toBe(1);
    expect(result.rows[0]!.newPath).toBe("dir/a.html");
    expect(result.rows[0]!.changed).toBe(true);
  });

  it("重名时自动追加 -2 / -3，且不覆盖已有路径", () => {
    const result = planBatchReplace(
      [
        { path: "a.txt", text: "x" },
        { path: "a.md", text: "y" },
        { path: "a.csv", text: "z" },
      ],
      {
        replaceRules: [],
        renameRules: [],
        newSuffix: ".txt",
      }
    );
    expect(result.ok).toBe(true);
    expect(result.rows.map((row) => row.newPath)).toEqual(["a.txt", "a-2.txt", "a-3.txt"]);
    expect(result.rows.every((row) => row.changedName)).toBe(true);
  });

  it("未改动时 changed 为 false，且保持原路径", () => {
    const result = planBatchReplace([{ path: "a.txt", text: "hello" }], {
      replaceRules: parseArrowRules("notfound => x").rules,
      renameRules: [],
    });
    expect(result.rows[0]).toMatchObject({ path: "a.txt", newPath: "a.txt", changed: false, replacements: 0 });
    expect(result.changedCount).toBe(0);
  });

  it("过滤后缀或新后缀非法时返回错误码", () => {
    const base = { replaceRules: [], renameRules: [] };
    expect(planBatchReplace(files, { ...base, filterExt: "a/b" })).toMatchObject({ ok: false, error: "filter" });
    expect(planBatchReplace(files, { ...base, newSuffix: "a b" })).toMatchObject({ ok: false, error: "suffix" });
  });
});
