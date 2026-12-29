/**
 * 门户本地使用记录：收藏、最近使用与使用次数。
 * 数据只保存在本机浏览器 localStorage，不上传服务器；无 localStorage 时退化为仅内存状态。
 */
import { reactive } from "vue";

export interface RecentEntry {
  id: string;
  at: number;
}

export interface UsageState {
  favorites: string[];
  recents: RecentEntry[];
  counts: Record<string, number>;
}

export interface UsageStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const USAGE_STORAGE_KEY = "haoyang-toolbox:usage:v1";
export const MAX_RECENTS = 8;
export const MAX_FAVORITES = 48;
export const MAX_FREQUENT = 8;
/** “常用工具”至少使用 2 次才上榜，避免与“最近使用”完全重复 */
export const MIN_FREQUENT_COUNT = 2;

export function emptyUsage(): UsageState {
  return { favorites: [], recents: [], counts: {} };
}

function normalizeState(raw: unknown): UsageState {
  const state = emptyUsage();
  if (!raw || typeof raw !== "object") return state;
  const obj = raw as Record<string, unknown>;

  if (Array.isArray(obj.favorites)) {
    for (const value of obj.favorites) {
      if (typeof value !== "string" || !value) continue;
      if (state.favorites.includes(value)) continue;
      state.favorites.push(value);
      if (state.favorites.length >= MAX_FAVORITES) break;
    }
  }

  if (Array.isArray(obj.recents)) {
    for (const value of obj.recents) {
      if (!value || typeof value !== "object") continue;
      const id = (value as { id?: unknown }).id;
      const at = (value as { at?: unknown }).at;
      if (typeof id !== "string" || !id) continue;
      if (state.recents.some((entry) => entry.id === id)) continue;
      state.recents.push({
        id,
        at: typeof at === "number" && Number.isFinite(at) ? at : 0,
      });
      if (state.recents.length >= MAX_RECENTS) break;
    }
  }

  if (obj.counts && typeof obj.counts === "object" && !Array.isArray(obj.counts)) {
    for (const [id, value] of Object.entries(obj.counts as Record<string, unknown>)) {
      if (!id) continue;
      if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) continue;
      state.counts[id] = Math.floor(value);
    }
  }

  return state;
}

export function parseUsage(text: string | null): UsageState {
  if (!text) return emptyUsage();
  try {
    return normalizeState(JSON.parse(text));
  } catch {
    return emptyUsage();
  }
}

export function serializeUsage(state: UsageState): string {
  return JSON.stringify(state);
}

export interface FrequentTool {
  id: string;
  count: number;
}

/** 按使用次数降序、同次数按最近使用顺序，过滤不在当前工具目录中的 id */
export function rankFrequentTools(
  state: UsageState,
  validIds?: ReadonlySet<string>,
  limit = MAX_FREQUENT,
  minCount = MIN_FREQUENT_COUNT
): FrequentTool[] {
  const order = new Map(state.recents.map((entry, index) => [entry.id, index]));
  return Object.entries(state.counts)
    .filter(([id, count]) => count >= minCount && (!validIds || validIds.has(id)))
    .map(([id, count]) => ({ id, count }))
    .sort((a, b) => b.count - a.count || (order.get(a.id) ?? 999) - (order.get(b.id) ?? 999))
    .slice(0, limit);
}

function defaultStorage(): UsageStorage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

export function createUsageStore(storage: UsageStorage | null, now: () => number = Date.now) {
  function load(): UsageState {
    if (!storage) return emptyUsage();
    try {
      return parseUsage(storage.getItem(USAGE_STORAGE_KEY));
    } catch {
      return emptyUsage();
    }
  }

  const state = reactive<UsageState>(load());

  function persist(): void {
    if (!storage) return;
    try {
      storage.setItem(USAGE_STORAGE_KEY, serializeUsage(state));
    } catch {
      // 隐私模式或配额已满时忽略写入失败，内存状态仍可使用
    }
  }

  function reload(): void {
    const next = load();
    state.favorites = next.favorites;
    state.recents = next.recents;
    state.counts = next.counts;
  }

  function recordVisit(id: string): void {
    if (!id) return;
    const next = [{ id, at: now() }, ...state.recents.filter((entry) => entry.id !== id)];
    state.recents = next.slice(0, MAX_RECENTS);
    state.counts[id] = (state.counts[id] ?? 0) + 1;
    persist();
  }

  function isFavorite(id: string): boolean {
    return state.favorites.includes(id);
  }

  function toggleFavorite(id: string): boolean {
    if (!id) return false;
    const index = state.favorites.indexOf(id);
    if (index >= 0) {
      state.favorites.splice(index, 1);
    } else {
      state.favorites.unshift(id);
      if (state.favorites.length > MAX_FAVORITES) state.favorites.splice(MAX_FAVORITES);
    }
    persist();
    return state.favorites.includes(id);
  }

  function removeFavorite(id: string): void {
    const index = state.favorites.indexOf(id);
    if (index < 0) return;
    state.favorites.splice(index, 1);
    persist();
  }

  function clearRecents(): void {
    if (state.recents.length === 0) return;
    state.recents = [];
    persist();
  }

  return { state, persist, reload, recordVisit, isFavorite, toggleFavorite, removeFavorite, clearRecents };
}

export type UsageStore = ReturnType<typeof createUsageStore>;

/** 应用级单例：在浏览器环境自动读写 localStorage，测试/SSR 环境退化为内存状态 */
export const usageStore: UsageStore = createUsageStore(defaultStorage());
