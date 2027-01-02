import { describe, expect, it } from "vitest";
import {
  CHINESE_COLORS,
  CHINESE_COLOR_FAMILIES,
  CHINESE_COLOR_GROUPS,
  findChineseColor,
  searchChineseColors,
} from "./chinese-colors";

describe("chinese-colors 数据", () => {
  it("包含 9 个色系与 161 个传统色，数据格式合法", () => {
    expect(CHINESE_COLOR_FAMILIES).toEqual(["红", "黄", "绿", "蓝", "苍", "水", "灰白", "黑", "金银"]);
    expect(CHINESE_COLORS).toHaveLength(161);
    expect(CHINESE_COLOR_GROUPS).toHaveLength(9);
    const sum = CHINESE_COLOR_GROUPS.reduce((acc, g) => acc + g.count, 0);
    expect(sum).toBe(161);
    for (const color of CHINESE_COLORS) {
      expect(color.hex).toMatch(/^#[0-9a-f]{6}$/);
      expect(color.name.length).toBeGreaterThan(0);
      expect(CHINESE_COLOR_FAMILIES).toContain(color.family);
    }
    const names = new Set(CHINESE_COLORS.map((c) => `${c.family}/${c.name}`));
    expect(names.size).toBe(161);
  });

  it("按名称、HEX 与色系检索", () => {
    expect(searchChineseColors("")).toHaveLength(161);
    expect(searchChineseColors("", "红")).toHaveLength(28);
    expect(searchChineseColors("胭脂").map((c) => c.hex)).toEqual(["#9d2933"]);
    expect(searchChineseColors("#9d2933").map((c) => c.name)).toEqual(["胭脂"]);
    expect(searchChineseColors("9D2933").map((c) => c.name)).toEqual(["胭脂"]);
    expect(searchChineseColors("蓝", "蓝").every((c) => c.family === "蓝")).toBe(true);
    expect(searchChineseColors("zzz")).toEqual([]);
  });

  it("findChineseColor 精确查找", () => {
    expect(findChineseColor("月白")).toMatchObject({ hex: "#d6ecf0", family: "灰白", name: "月白" });
    expect(findChineseColor("不存在")).toBeNull();
  });
});
