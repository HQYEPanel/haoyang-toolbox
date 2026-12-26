/**
 * 测井曲线与密度–中子交会图教学演示（纯函数，合成数据）：
 * - 内置 2000–2100 m 的 5 个岩性层段（砂岩、泥岩、石灰岩、白云岩、气层砂岩），
 *   每层给定 GR、RHOB、NPHI、RT 基线值并叠加随深度变化的确定性正弦扰动；
 * - GR 单位 API，RHOB 单位 g/cm³，NPHI 为小数孔隙度（v/v），RT 单位 Ω·m；
 * - 交会图为示意性的石灰岩刻度矿物线（砂岩/石灰岩/白云岩），仅供教学对照。
 */

export type LithologyKey = "sandstone" | "shale" | "limestone" | "dolomite" | "gas-sand";

export type LogCurveKey = "gr" | "rhob" | "nphi" | "rt";

export interface WellLayer {
  key: LithologyKey;
  top: number;
  bottom: number;
  gr: number;
  rhob: number;
  nphi: number;
  rt: number;
}

export interface WellLogRow {
  depth: number;
  gr: number;
  rhob: number;
  nphi: number;
  rt: number;
  layer: LithologyKey;
}

export interface CurveStats {
  min: number;
  max: number;
  mean: number;
}

export interface WellLogResult {
  start: number;
  stop: number;
  step: number;
  rows: WellLogRow[];
  /** 各曲线 min / max / mean */
  stats: Record<LogCurveKey, CurveStats>;
  /** 各岩性采样点数 */
  counts: Record<LithologyKey, number>;
}

export const WELL_DEPTH_MIN = 2000;
export const WELL_DEPTH_MAX = 2100;
export const WELL_MAX_SAMPLES = 5000;
export const LIQ_THOLOGY_KEYS: readonly LithologyKey[] = ["sandstone", "shale", "limestone", "dolomite", "gas-sand"];

/** 合成剖面层段（深度 m，曲线参数为层段基线）。 */
export const WELL_LAYERS: readonly WellLayer[] = [
  { key: "sandstone", top: 2000, bottom: 2030, gr: 26, rhob: 2.35, nphi: 0.16, rt: 32 },
  { key: "shale", top: 2030, bottom: 2055, gr: 108, rhob: 2.54, nphi: 0.34, rt: 4.5 },
  { key: "limestone", top: 2055, bottom: 2080, gr: 14, rhob: 2.71, nphi: 0.02, rt: 180 },
  { key: "dolomite", top: 2080, bottom: 2096, gr: 9, rhob: 2.87, nphi: 0.07, rt: 260 },
  { key: "gas-sand", top: 2096, bottom: 2100, gr: 22, rhob: 2.12, nphi: 0.09, rt: 45 },
];

/** 交会图矿物线：每条给出密度骨架值、中子偏移，孔隙度 0 → 0.45 采样。 */
export interface CrossplotMineral {
  key: "sandstone" | "limestone" | "dolomite";
  matrixDensity: number;
  neutronOffset: number;
}

export const CROSSPLOT_MINERALS: readonly CrossplotMineral[] = [
  { key: "sandstone", matrixDensity: 2.65, neutronOffset: -0.02 },
  { key: "limestone", matrixDensity: 2.71, neutronOffset: 0 },
  { key: "dolomite", matrixDensity: 2.87, neutronOffset: 0.03 },
];

export const CROSSPLOT_FLUID_DENSITY = 1.0;
export const CROSSPLOT_MAX_PHI = 0.45;

export interface CrossplotLine {
  key: "sandstone" | "limestone" | "dolomite";
  points: { rhob: number; nphi: number }[];
}

/** 生成 3 条示意矿物线（孔隙度 0–0.45，分 10 段）。 */
export function buildCrossplotLines(steps = 10): CrossplotLine[] {
  const count = Math.max(2, Math.min(50, Math.floor(steps)));
  return CROSSPLOT_MINERALS.map((mineral) => ({
    key: mineral.key,
    points: Array.from({ length: count + 1 }, (_, i) => {
      const phi = (CROSSPLOT_MAX_PHI * i) / count;
      return {
        rhob: mineral.matrixDensity - (mineral.matrixDensity - CROSSPLOT_FLUID_DENSITY) * phi,
        nphi: mineral.neutronOffset + phi,
      };
    }),
  }));
}

function layerAt(depth: number): WellLayer | null {
  for (const layer of WELL_LAYERS) {
    if (depth >= layer.top && depth < layer.bottom) return layer;
  }
  const last = WELL_LAYERS[WELL_LAYERS.length - 1]!;
  if (depth === last.bottom) return last;
  return null;
}

/** 按深度生成单条合成测井数据（确定性，同深度同结果）。 */
export function sampleWellLog(depth: number): WellLogRow | null {
  const layer = layerAt(depth);
  if (!layer) return null;
  const n1 = Math.sin(depth * 1.7);
  const n2 = Math.sin(depth * 0.9 + 1.1);
  const n3 = Math.sin(depth * 2.3 + 0.4);
  return {
    depth,
    gr: layer.gr + 2 * n1,
    rhob: layer.rhob + 0.008 * n2,
    nphi: layer.nphi + 0.004 * n3,
    rt: layer.rt * Math.exp(0.04 * n1),
    layer: layer.key,
  };
}

/**
 * 生成 [start, stop] 区间的测井曲线表（步长 step，含两端）。
 * 限制：2000 ≤ start < stop ≤ 2100，step ∈ [0.1, 10]，采样点 ≤ 5000；越界抛 "input"。
 */
export function buildWellLog(start = 2000, stop = 2100, step = 0.5): WellLogResult {
  const values = [start, stop, step];
  if (values.some((value) => !Number.isFinite(value))) throw new Error("input");
  if (start < WELL_DEPTH_MIN || stop > WELL_DEPTH_MAX || !(stop > start)) throw new Error("input");
  if (step < 0.1 || step > 10) throw new Error("input");
  const span = stop - start;
  const count = Math.floor(span / step + 1e-9) + 1;
  if (count > WELL_MAX_SAMPLES) throw new Error("input");
  const rows: WellLogRow[] = [];
  for (let i = 0; i < count; i += 1) {
    const depth = Math.round((start + i * step) * 1e6) / 1e6;
    if (depth > stop + 1e-6) break;
    const row = sampleWellLog(depth);
    if (row) rows.push(row);
  }
  if (rows.length === 0) throw new Error("input");
  const keys: LogCurveKey[] = ["gr", "rhob", "nphi", "rt"];
  const stats = {} as Record<LogCurveKey, CurveStats>;
  for (const key of keys) {
    let min = Infinity;
    let max = -Infinity;
    let sum = 0;
    for (const row of rows) {
      const value = row[key];
      min = Math.min(min, value);
      max = Math.max(max, value);
      sum += value;
    }
    stats[key] = { min, max, mean: sum / rows.length };
  }
  const counts = {
    sandstone: 0,
    shale: 0,
    limestone: 0,
    dolomite: 0,
    "gas-sand": 0,
  } as Record<LithologyKey, number>;
  for (const row of rows) counts[row.layer] += 1;
  return { start, stop, step, rows, stats, counts };
}

export function formatDepth(depth: number): string {
  return depth.toFixed(1);
}
