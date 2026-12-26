/**
 * 关键路径法（CPM）项目网络计划实验室（纯函数，单代号网络 AON）：
 * - 活动以字母/数字编号，给定持续时间与紧前活动集合，持续时间可为 0（里程碑）；
 * - 拓扑排序（Kahn 算法，同层按输入顺序保持稳定）；若存在环则抛出 "cycle"；
 * - 正推：ES = max(EF of predecessors)（无紧前为 0），EF = ES + d；
 * - 逆推：LF = min(LS of successors)（无紧后为项目总工期），LS = LF − d；
 * - 总时差 TF = LS − ES，自由时差 FF = min(ES of successors) − EF（无紧后为总工期 − EF）；
 * - 总时差为 0 的活动为关键活动；关键边连接两项关键活动且前者的 EF 等于后者的 ES；
 * - 层级 level 为从起点出发的最长活动数（起点为 0），用于网络图分列布局；
 * - 同时给出可编辑的三套预设项目（软件开发、房屋建设、活动策划）。
 */

export interface CpmActivityInput {
  id: string;
  duration: number;
  predecessors: string[];
}

export interface CpmActivityResult {
  id: string;
  duration: number;
  predecessors: string[];
  successors: string[];
  level: number;
  earliestStart: number;
  earliestFinish: number;
  latestStart: number;
  latestFinish: number;
  totalFloat: number;
  freeFloat: number;
  critical: boolean;
}

export interface CpmResult {
  order: string[];
  activities: CpmActivityResult[];
  projectDuration: number;
  criticalActivities: string[];
  /** 沿关键边从起点走到终点得到的一条关键路径 */
  criticalPath: string[];
  criticalEdges: { from: string; to: string }[];
}

export const CPM_PRESET_KEYS = ["software", "construction", "event"] as const;
export type CpmPresetKey = (typeof CPM_PRESET_KEYS)[number];

function acts(list: [string, number, string[]][]): CpmActivityInput[] {
  return list.map(([id, duration, predecessors]) => ({ id, duration, predecessors }));
}

export const CPM_PRESETS: Record<CpmPresetKey, CpmActivityInput[]> = {
  software: acts([
    ["A", 5, []],
    ["B", 8, ["A"]],
    ["C", 12, ["B"]],
    ["D", 14, ["B"]],
    ["E", 6, ["B"]],
    ["F", 7, ["C", "D", "E"]],
    ["G", 5, ["C", "D", "E"]],
    ["H", 3, ["F", "G"]],
  ]),
  construction: acts([
    ["A", 3, []],
    ["B", 10, ["A"]],
    ["C", 20, ["B"]],
    ["D", 8, ["B"]],
    ["E", 6, ["C"]],
    ["F", 15, ["C"]],
    ["G", 9, ["D", "E"]],
    ["H", 4, ["F", "G"]],
  ]),
  event: acts([
    ["A", 5, []],
    ["B", 3, ["A"]],
    ["C", 6, ["A"]],
    ["D", 8, ["A"]],
    ["E", 10, ["B", "D"]],
    ["F", 4, ["C", "D"]],
    ["G", 2, ["E", "F"]],
  ]),
};

/** 规范化活动编号：去空格并转大写，须以字母开头、仅含大写字母与数字、最长 6 位。 */
function normalizeId(raw: string): string {
  if (typeof raw !== "string") throw new Error("input");
  const id = raw.trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9]{0,5}$/.test(id)) throw new Error("input");
  return id;
}

/** 解析紧前活动列表文本（支持逗号、空格、顿号、分号分隔），自动去重并转大写，空串返回空数组。 */
export function parseDependencies(text: string): string[] {
  if (typeof text !== "string") throw new Error("input");
  const trimmed = text.trim();
  if (!trimmed) return [];
  const parts = trimmed.split(/[\s,，、;；]+/).filter((part) => part.length > 0);
  const out: string[] = [];
  for (const part of parts) {
    const id = normalizeId(part);
    if (!out.includes(id)) out.push(id);
  }
  return out;
}

function validateActivities(activities: CpmActivityInput[]): CpmActivityInput[] {
  if (!Array.isArray(activities) || activities.length < 1 || activities.length > 20) throw new Error("input");
  const seen = new Set<string>();
  const normalized: CpmActivityInput[] = [];
  for (const item of activities) {
    if (!item || typeof item !== "object") throw new Error("input");
    const id = normalizeId(item.id);
    if (seen.has(id)) throw new Error("input");
    seen.add(id);
    if (!Number.isFinite(item.duration) || item.duration < 0 || item.duration > 10000) throw new Error("input");
    if (!Array.isArray(item.predecessors)) throw new Error("input");
    const preds: string[] = [];
    for (const raw of item.predecessors) {
      const predId = normalizeId(raw);
      if (predId === id) throw new Error("input");
      if (!preds.includes(predId)) preds.push(predId);
    }
    normalized.push({ id, duration: item.duration, predecessors: preds });
  }
  for (const item of normalized) {
    for (const pred of item.predecessors) {
      if (!seen.has(pred)) throw new Error("input");
    }
  }
  return normalized;
}

/** 求解关键路径、时间参数与总时差 / 自由时差；有环时抛出 "cycle"。 */
export function solveCpm(activities: CpmActivityInput[]): CpmResult {
  const items = validateActivities(activities);
  const n = items.length;
  const index = new Map(items.map((item, i) => [item.id, i]));
  const successors: number[][] = items.map(() => []);
  const indegree = new Array<number>(n).fill(0);
  items.forEach((item, i) => {
    for (const pred of item.predecessors) {
      const p = index.get(pred)!;
      successors[p]!.push(i);
      indegree[i] = indegree[i]! + 1;
    }
  });

  // Kahn 拓扑排序（按输入顺序出队，结果确定）
  const queue: number[] = [];
  for (let i = 0; i < n; i += 1) if (indegree[i] === 0) queue.push(i);
  const orderIdx: number[] = [];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    orderIdx.push(cur);
    for (const nxt of successors[cur]!) {
      indegree[nxt] = indegree[nxt]! - 1;
      if (indegree[nxt] === 0) queue.push(nxt);
    }
  }
  if (orderIdx.length !== n) throw new Error("cycle");

  const ES = new Array<number>(n).fill(0);
  const EF = new Array<number>(n).fill(0);
  const level = new Array<number>(n).fill(0);
  for (const i of orderIdx) {
    let es = 0;
    let lvl = 0;
    for (const pred of items[i]!.predecessors) {
      const p = index.get(pred)!;
      es = Math.max(es, EF[p]!);
      lvl = Math.max(lvl, level[p]! + 1);
    }
    ES[i] = es;
    EF[i] = es + items[i]!.duration;
    level[i] = lvl;
  }
  const projectDuration = Math.max(...EF, 0);

  const LS = new Array<number>(n).fill(0);
  const LF = new Array<number>(n).fill(0);
  for (let k = orderIdx.length - 1; k >= 0; k -= 1) {
    const i = orderIdx[k]!;
    let lf = projectDuration;
    if (successors[i]!.length > 0) {
      lf = Math.min(...successors[i]!.map((s) => LS[s]!));
    }
    LF[i] = lf;
    LS[i] = lf - items[i]!.duration;
  }

  const results: CpmActivityResult[] = items.map((item, i) => {
    const totalFloat = LS[i]! - ES[i]!;
    const freeFloat =
      successors[i]!.length > 0
        ? Math.min(...successors[i]!.map((s) => ES[s]!)) - EF[i]!
        : projectDuration - EF[i]!;
    const cleanTotal = Math.abs(totalFloat) < 1e-9 ? 0 : totalFloat;
    const cleanFree = Math.abs(freeFloat) < 1e-9 ? 0 : freeFloat;
    return {
      id: item.id,
      duration: item.duration,
      predecessors: [...item.predecessors],
      successors: successors[i]!.map((s) => items[s]!.id),
      level: level[i]!,
      earliestStart: ES[i]!,
      earliestFinish: EF[i]!,
      latestStart: LS[i]!,
      latestFinish: LF[i]!,
      totalFloat: cleanTotal,
      freeFloat: cleanFree,
      critical: cleanTotal <= 1e-9,
    };
  });

  const byId = new Map(results.map((r) => [r.id, r]));
  const criticalActivities = results.filter((r) => r.critical).map((r) => r.id);
  const criticalEdges: { from: string; to: string }[] = [];
  for (const activity of results) {
    if (!activity.critical) continue;
    for (const predId of activity.predecessors) {
      const pred = byId.get(predId)!;
      if (pred.critical && Math.abs(pred.earliestFinish - activity.earliestStart) < 1e-9) {
        criticalEdges.push({ from: predId, to: activity.id });
      }
    }
  }
  const hasCriticalIncoming = new Set(criticalEdges.map((e) => e.to));
  const startId = criticalActivities.find((id) => !hasCriticalIncoming.has(id)) ?? criticalActivities[0] ?? "";
  const criticalPath: string[] = [];
  let cursor = startId;
  while (cursor) {
    criticalPath.push(cursor);
    const nextEdge = criticalEdges.find((e) => e.from === cursor && !criticalPath.includes(e.to));
    if (!nextEdge) break;
    cursor = nextEdge.to;
  }

  return {
    order: orderIdx.map((i) => items[i]!.id),
    activities: results,
    projectDuration,
    criticalActivities,
    criticalPath,
    criticalEdges,
  };
}
