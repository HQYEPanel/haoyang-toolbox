import { describe, expect, it } from "vitest";
import {
  MAX_FAVORITES,
  MAX_RECENTS,
  USAGE_STORAGE_KEY,
  createUsageStore,
  emptyUsage,
  parseUsage,
  rankFrequentTools,
  serializeUsage,
  type UsageStorage,
} from "./usage";

class MemoryStorage implements UsageStorage {
  data = new Map<string, string>();
  failWrites = false;
  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    if (this.failWrites) throw new Error("QuotaExceededError");
    this.data.set(key, value);
  }
}

describe("usage store", () => {
  it("空存储初始为空，访问记录去重置顶并累计次数", () => {
    const storage = new MemoryStorage();
    let tick = 100;
    const store = createUsageStore(storage, () => (tick += 1));

    expect(store.state).toEqual(emptyUsage());
    store.recordVisit("json-format");
    store.recordVisit("text-dedupe");
    store.recordVisit("json-format");

    expect(store.state.recents.map((r) => r.id)).toEqual(["json-format", "text-dedupe"]);
    expect(store.state.recents[0]!.at).toBe(103);
    expect(store.state.counts).toEqual({ "json-format": 2, "text-dedupe": 1 });
  });

  it("最近使用上限 8 条，超出后挤出最旧记录", () => {
    const store = createUsageStore(new MemoryStorage());
    for (let i = 0; i < 10; i += 1) store.recordVisit(`tool-${i}`);
    expect(store.state.recents).toHaveLength(MAX_RECENTS);
    expect(store.state.recents[0]!.id).toBe("tool-9");
    expect(store.state.recents.map((r) => r.id)).not.toContain("tool-0");
    expect(store.state.recents.map((r) => r.id)).not.toContain("tool-1");
  });

  it("持久化后重新创建可读回收藏、最近使用与次数", () => {
    const storage = new MemoryStorage();
    const store = createUsageStore(storage);
    store.recordVisit("codec");
    store.recordVisit("timestamp");
    store.toggleFavorite("codec");
    store.toggleFavorite("calc");

    const restored = createUsageStore(storage);
    expect(restored.state.favorites).toEqual(["calc", "codec"]);
    expect(restored.state.recents.map((r) => r.id)).toEqual(["timestamp", "codec"]);
    expect(restored.state.counts).toEqual({ codec: 1, timestamp: 1 });
    expect(storage.getItem(USAGE_STORAGE_KEY)).toContain("codec");
  });

  it("切换收藏：添加置顶、再次切换移除、removeFavorite 幂等", () => {
    const store = createUsageStore(new MemoryStorage());
    expect(store.isFavorite("calc")).toBe(false);
    expect(store.toggleFavorite("calc")).toBe(true);
    expect(store.toggleFavorite("codec")).toBe(true);
    expect(store.state.favorites).toEqual(["codec", "calc"]);

    expect(store.toggleFavorite("calc")).toBe(false);
    expect(store.state.favorites).toEqual(["codec"]);
    expect(store.isFavorite("calc")).toBe(false);

    store.removeFavorite("not-exist");
    expect(store.state.favorites).toEqual(["codec"]);
    expect(store.toggleFavorite("")).toBe(false);
  });

  it("收藏数量不超过上限", () => {
    const store = createUsageStore(new MemoryStorage());
    for (let i = 0; i < MAX_FAVORITES + 5; i += 1) store.toggleFavorite(`f-${i}`);
    expect(store.state.favorites).toHaveLength(MAX_FAVORITES);
    expect(store.state.favorites[0]).toBe(`f-${MAX_FAVORITES + 4}`);
  });

  it("清空最近使用不影响收藏与次数", () => {
    const store = createUsageStore(new MemoryStorage());
    store.recordVisit("json-format");
    store.toggleFavorite("json-format");
    store.clearRecents();
    expect(store.state.recents).toEqual([]);
    expect(store.state.favorites).toEqual(["json-format"]);
    expect(store.state.counts).toEqual({ "json-format": 1 });
  });

  it("存储写入失败时不抛错，内存状态继续生效", () => {
    const storage = new MemoryStorage();
    storage.failWrites = true;
    const store = createUsageStore(storage);
    expect(() => store.recordVisit("json-format")).not.toThrow();
    expect(store.state.counts["json-format"]).toBe(1);
    expect(storage.getItem(USAGE_STORAGE_KEY)).toBeNull();
  });

  it("无存储（SSR/隐私模式）时退化为纯内存", () => {
    const store = createUsageStore(null);
    store.recordVisit("calc");
    store.toggleFavorite("calc");
    expect(store.state.counts.calc).toBe(1);
    expect(store.state.favorites).toEqual(["calc"]);
  });
});

describe("parseUsage", () => {
  it("空串、非法 JSON 与非对象输入都返回空状态", () => {
    expect(parseUsage(null)).toEqual(emptyUsage());
    expect(parseUsage("")).toEqual(emptyUsage());
    expect(parseUsage("{not json")).toEqual(emptyUsage());
    expect(parseUsage("123")).toEqual(emptyUsage());
    expect(parseUsage("[]")).toEqual(emptyUsage());
  });

  it("过滤字段类型错误、重复项并截断超长列表", () => {
    const raw = {
      favorites: ["a", "a", 3, "", "b"],
      recents: [
        { id: "x", at: 5 },
        { id: "x", at: 9 },
        { id: "y", at: "bad" },
        null,
        { id: "" },
      ],
      counts: { a: 2, b: -1, c: 0, d: "3", e: 1.9 },
    };
    const parsed = parseUsage(JSON.stringify(raw));
    expect(parsed.favorites).toEqual(["a", "b"]);
    expect(parsed.recents).toEqual([
      { id: "x", at: 5 },
      { id: "y", at: 0 },
    ]);
    expect(parsed.counts).toEqual({ a: 2, e: 1 });
  });

  it("序列化后再解析保持稳定", () => {
    const state = {
      favorites: ["calc"],
      recents: [{ id: "calc", at: 123 }],
      counts: { calc: 4 },
    };
    expect(parseUsage(serializeUsage(state))).toEqual(state);
  });
});

describe("rankFrequentTools", () => {
  const state = {
    favorites: [],
    recents: [
      { id: "c", at: 5 },
      { id: "b", at: 4 },
      { id: "d", at: 3 },
      { id: "a", at: 2 },
    ],
    counts: { a: 1, b: 3, c: 2, d: 3 },
  };

  it("默认至少使用 2 次，按次数降序、同次数按最近顺序", () => {
    expect(rankFrequentTools(state)).toEqual([
      { id: "b", count: 3 },
      { id: "d", count: 3 },
      { id: "c", count: 2 },
    ]);
  });

  it("支持有效 id 过滤、限制条数与自定义最低次数", () => {
    const valid = new Set(["a", "b", "c"]);
    expect(rankFrequentTools(state, valid, 1, 1)).toEqual([{ id: "b", count: 3 }]);
    expect(rankFrequentTools(state, valid, 8, 1)).toEqual([
      { id: "b", count: 3 },
      { id: "c", count: 2 },
      { id: "a", count: 1 },
    ]);
    expect(rankFrequentTools(state, new Set(), 8, 1)).toEqual([]);
  });
});
