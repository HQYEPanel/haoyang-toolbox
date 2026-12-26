<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  LIQ_THOLOGY_KEYS,
  WELL_LAYERS,
  buildCrossplotLines,
  buildWellLog,
  type LithologyKey,
  type LogCurveKey,
  type WellLogResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

const startInput = ref("2000");
const stopInput = ref("2100");
const stepInput = ref("0.5");

function readNumber(text: string): number | null {
  const value = text.trim();
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

const view = computed<{ error: string; log: WellLogResult | null }>(() => {
  const start = readNumber(startInput.value);
  const stop = readNumber(stopInput.value);
  const step = readNumber(stepInput.value);
  if (start === null || stop === null || step === null) {
    return { error: t("tools.well-log.invalid"), log: null };
  }
  try {
    return { error: "", log: buildWellLog(start, stop, step) };
  } catch {
    return { error: t("tools.well-log.invalid"), log: null };
  }
});

const TRACK_KEYS: readonly LogCurveKey[] = ["gr", "rhob", "nphi", "rt"];
const TRACK_COLORS: Record<LogCurveKey, string> = {
  gr: "#059669",
  rhob: "#2563eb",
  nphi: "#d97706",
  rt: "#dc2626",
};
const TRACK_RANGE: Record<LogCurveKey, [number, number]> = {
  gr: [0, 150],
  rhob: [2.0, 3.0],
  nphi: [0, 0.45],
  rt: [0, 3],
};
const LAYER_COLORS: Record<LithologyKey, string> = {
  sandstone: "#f59e0b",
  shale: "#64748b",
  limestone: "#2563eb",
  dolomite: "#10b981",
  "gas-sand": "#ef4444",
};

function fmt(value: number, digits = 2): string {
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

// 曲线道布局
const TRACK_W = 620;
const TRACK_H = 430;
const TPAD = { left: 44, right: 8, top: 34, bottom: 6 };
const trackAreaW = TRACK_W - TPAD.left - TPAD.right;
const trackAreaH = TRACK_H - TPAD.top - TPAD.bottom;
const trackGap = 10;
const singleTrackW = (trackAreaW - trackGap * (TRACK_KEYS.length - 1)) / TRACK_KEYS.length;

function trackX(index: number): number {
  return TPAD.left + index * (singleTrackW + trackGap);
}
function depthY(depth: number, start: number, stop: number): number {
  return TPAD.top + ((depth - start) / (stop - start)) * trackAreaH;
}

const tracks = computed(() => {
  const log = view.value.log;
  if (!log) return [];
  const { rows, start, stop } = log;
  return TRACK_KEYS.map((key, index) => {
    const [lo, hi] = TRACK_RANGE[key];
    const x0 = trackX(index);
    const width = singleTrackW;
    const path = rows
      .map((row) => {
        const raw = key === "rt" ? Math.log10(Math.max(1e-9, row.rt)) : row[key];
        const ratio = Math.min(1, Math.max(0, (raw - lo) / (hi - lo)));
        const x = x0 + ratio * width;
        const y = depthY(row.depth, start, stop).toFixed(2);
        return `${x.toFixed(2)},${y}`;
      })
      .join(" ");
    return { key, index, x0, width, path, lo, hi, color: TRACK_COLORS[key], rows };
  });
});

const layerBands = computed(() => {
  const log = view.value.log;
  if (!log) return [];
  return WELL_LAYERS.map((layer) => {
    const top = depthY(Math.max(layer.top, log.start), log.start, log.stop);
    const bottom = depthY(Math.min(layer.bottom, log.stop), log.start, log.stop);
    return {
      key: layer.key,
      y: top,
      height: Math.max(0, bottom - top),
      color: LAYER_COLORS[layer.key],
    };
  }).filter((band) => band.height > 0);
});

const depthTicks = computed(() => {
  const log = view.value.log;
  if (!log) return [];
  const span = log.stop - log.start;
  const stepRaw = span / 5;
  const magnitude = Math.pow(10, Math.floor(Math.log10(Math.max(1e-9, stepRaw))));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= stepRaw) ?? stepRaw;
  const ticks: number[] = [];
  const first = Math.ceil(log.start / step) * step;
  for (let value = first; value <= log.stop + 1e-9; value += step) ticks.push(Number(value.toFixed(6)));
  return ticks.map((value) => ({ value, y: depthY(value, log.start, log.stop) }));
});

// 交会图
const CROSS_W = 340;
const CROSS_H = 310;
const CPAD = { left: 46, right: 14, top: 14, bottom: 36 };
const crossW = CROSS_W - CPAD.left - CPAD.right;
const crossH = CROSS_H - CPAD.top - CPAD.bottom;
const CROSS_RANGE = { rhob: [2.0, 3.0] as [number, number], nphi: [0, 0.45] as [number, number] };
function crossX(rhob: number): number {
  return CPAD.left + ((rhob - CROSS_RANGE.rhob[0]) / (CROSS_RANGE.rhob[1] - CROSS_RANGE.rhob[0])) * crossW;
}
function crossY(nphi: number): number {
  return CPAD.top + (1 - (nphi - CROSS_RANGE.nphi[0]) / (CROSS_RANGE.nphi[1] - CROSS_RANGE.nphi[0])) * crossH;
}

const mineralLines = buildCrossplotLines(10).map((line) => ({
  key: line.key,
  color: line.key === "sandstone" ? "#f59e0b" : line.key === "limestone" ? "#2563eb" : "#10b981",
  path: line.points.map((p, i) => `${i === 0 ? "M" : "L"}${crossX(p.rhob).toFixed(2)},${crossY(p.nphi).toFixed(2)}`).join(""),
}));

const crossPoints = computed(() => {
  const log = view.value.log;
  if (!log) return [];
  return log.rows.map((row) => ({
    x: crossX(row.rhob),
    y: crossY(row.nphi),
    color: LAYER_COLORS[row.layer],
  }));
});

const statsRows = computed(() => {
  const log = view.value.log;
  if (!log) return [];
  return TRACK_KEYS.map((key) => ({
    key,
    label: t(`tools.well-log.tracks.${key}`),
    color: TRACK_COLORS[key],
    min: fmt(log.stats[key].min, key === "rhob" || key === "nphi" ? 3 : 2),
    max: fmt(log.stats[key].max, key === "rhob" || key === "nphi" ? 3 : 2),
    mean: fmt(log.stats[key].mean, key === "rhob" || key === "nphi" ? 3 : 2),
  }));
});

const layerRows = computed(() => {
  const log = view.value.log;
  if (!log) return [];
  return LIQ_THOLOGY_KEYS.map((key) => ({
    key,
    label: t(`tools.well-log.layers.${key}`),
    color: LAYER_COLORS[key],
    count: log.counts[key],
  }));
});

const crossTicks = { rhob: [2.0, 2.25, 2.5, 2.75, 3.0], nphi: [0, 0.15, 0.3, 0.45] };
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.well-log.name") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.well-log.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="wl-start">{{ t("tools.well-log.fields.start") }}</label>
          <input id="wl-start" v-model="startInput" class="hy-input wl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="wl-stop">{{ t("tools.well-log.fields.stop") }}</label>
          <input id="wl-stop" v-model="stopInput" class="hy-input wl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="wl-step">{{ t("tools.well-log.fields.step") }}</label>
          <input id="wl-step" v-model="stepInput" class="hy-input wl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="wl-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.log">
        <div class="wl-layout">
          <div class="wl-track-wrap">
            <h3 class="wl-sub">{{ t("tools.well-log.labels.track") }}</h3>
            <svg id="wl-svg" class="wl-svg" :viewBox="`0 0 ${TRACK_W} ${TRACK_H}`" role="img" :aria-label="t('tools.well-log.labels.track')">
              <rect
                v-for="band in layerBands"
                :key="band.key"
                :x="TPAD.left"
                :y="band.y"
                :width="trackAreaW"
                :height="band.height"
                :fill="band.color"
                opacity="0.07"
              />
              <g v-for="track in tracks" :key="track.key">
                <rect :x="track.x0" :y="TPAD.top" :width="track.width" :height="trackAreaH" class="wl-box" />
                <text :x="track.x0 + 6" y="14" class="wl-track-title" :fill="track.color">{{ track.key.toUpperCase() }}</text>
                <text :x="track.x0 + 2" :y="TPAD.top + 10" class="wl-scale">{{ track.lo }}</text>
                <text :x="track.x0 + track.width - 2" :y="TPAD.top + 10" class="wl-scale" text-anchor="end">{{ track.hi }}</text>
                <polyline :points="track.path" fill="none" :stroke="track.color" stroke-width="1.1" />
              </g>
              <line
                v-for="(tick, i) in depthTicks"
                :key="`t${i}`"
                :x1="TPAD.left - 4"
                :y1="tick.y"
                :x2="TPAD.left + trackAreaW"
                :y2="tick.y"
                class="wl-deptline"
              />
              <text v-for="(tick, i) in depthTicks" :key="`l${i}`" :x="TPAD.left - 7" :y="tick.y + 3" class="wl-depth" text-anchor="end">{{ tick.value }}</text>
              <line v-for="track in tracks" :key="`base-${track.key}`" :x1="track.x0" :y1="TPAD.top" :x2="track.x0" :y2="TPAD.top + trackAreaH" class="wl-frame" />
            </svg>
          </div>

          <div class="wl-side">
            <h3 class="wl-sub">{{ t("tools.well-log.labels.cross") }}</h3>
            <svg id="wl-cross" class="wl-cross" :viewBox="`0 0 ${CROSS_W} ${CROSS_H}`" role="img" :aria-label="t('tools.well-log.labels.cross')">
              <rect :x="CPAD.left" :y="CPAD.top" :width="crossW" :height="crossH" class="wl-box" />
              <line
                v-for="v in crossTicks.rhob"
                :key="`cx${v}`"
                :x1="crossX(v)"
                :y1="CPAD.top"
                :x2="crossX(v)"
                :y2="CPAD.top + crossH"
                class="wl-grid"
              />
              <line
                v-for="v in crossTicks.nphi"
                :key="`cy${v}`"
                :x1="CPAD.left"
                :y1="crossY(v)"
                :x2="CPAD.left + crossW"
                :y2="crossY(v)"
                class="wl-grid"
              />
              <path v-for="line in mineralLines" :key="line.key" :d="line.path" fill="none" :stroke="line.color" stroke-width="1.5" stroke-dasharray="5 3" />
              <circle v-for="(p, index) in crossPoints" :key="index" :cx="p.x" :cy="p.y" r="2.2" :fill="p.color" opacity="0.85" />
              <text v-for="v in crossTicks.rhob" :key="`tx${v}`" :x="crossX(v)" :y="CROSS_H - 18" class="wl-depth" text-anchor="middle">{{ v }}</text>
              <text v-for="v in crossTicks.nphi" :key="`ty${v}`" :x="CPAD.left - 6" :y="crossY(v) + 3" class="wl-depth" text-anchor="end">{{ v }}</text>
              <text :x="CPAD.left + crossW / 2" :y="CROSS_H - 4" class="wl-ax" text-anchor="middle">{{ t("tools.well-log.labels.rhobAxis") }}</text>
              <text :x="10" :y="CPAD.top + crossH / 2" class="wl-ax" text-anchor="middle" :transform="`rotate(-90 10 ${CPAD.top + crossH / 2})`">
                {{ t("tools.well-log.labels.nphiAxis") }}
              </text>
            </svg>
            <p class="hy-note">{{ t("tools.well-log.note") }}</p>
          </div>
        </div>

        <div class="wl-tables">
          <div>
            <h3 class="wl-sub">{{ t("tools.well-log.labels.stats") }}</h3>
            <table class="hy-table wl-table">
              <thead>
                <tr>
                  <th>{{ t("tools.well-log.cols.curve") }}</th>
                  <th>{{ t("tools.well-log.cols.min") }}</th>
                  <th>{{ t("tools.well-log.cols.max") }}</th>
                  <th>{{ t("tools.well-log.cols.mean") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in statsRows" :key="row.key">
                  <td><span class="wl-dot" :style="{ background: row.color }" />{{ row.label }}</td>
                  <td class="hy-code wl-stat" :data-curve="row.key" data-col="min">{{ row.min }}</td>
                  <td class="hy-code wl-stat" :data-curve="row.key" data-col="max">{{ row.max }}</td>
                  <td class="hy-code wl-stat" :data-curve="row.key" data-col="mean">{{ row.mean }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div>
            <h3 class="wl-sub">{{ t("tools.well-log.outputs.layerCounts") }} · <span id="wl-rows" class="hy-code">{{ view.log.rows.length }}</span></h3>
            <ul class="wl-layers">
              <li v-for="row in layerRows" :key="row.key" :data-layer="row.key">
                <span class="wl-dot" :style="{ background: row.color }" />
                <span>{{ row.label }}</span>
                <span class="hy-code wl-layer-count">{{ row.count }}</span>
              </li>
            </ul>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.wl-mono {
  font-family: var(--hy-mono);
}
.wl-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.wl-track-wrap {
  flex: 1 1 480px;
  min-width: 320px;
}
.wl-side {
  flex: 0 1 360px;
  min-width: 280px;
}
.wl-sub {
  margin: 0 0 6px;
  font-size: 14px;
  font-weight: 600;
}
.wl-svg,
.wl-cross {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.wl-svg {
  max-width: 660px;
}
.wl-cross {
  max-width: 360px;
}
.wl-box {
  fill: none;
  stroke: var(--hy-border);
  stroke-width: 1;
}
.wl-frame {
  stroke: var(--hy-border);
  stroke-width: 0.8;
}
.wl-grid {
  stroke: var(--hy-border);
  stroke-width: 0.6;
  opacity: 0.7;
}
.wl-deptline {
  stroke: var(--hy-border);
  stroke-width: 0.6;
  opacity: 0.6;
}
.wl-track-title {
  font-size: 12px;
  font-weight: 700;
  font-family: var(--hy-mono);
}
.wl-scale {
  font-size: 8.5px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.wl-depth {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.wl-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.wl-tables {
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
  margin-top: 14px;
}
.wl-table {
  font-size: 12.5px;
}
.wl-stat {
  white-space: nowrap;
}
.wl-dot {
  display: inline-block;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  margin-right: 6px;
  vertical-align: 0;
}
.wl-layers {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 6px;
  font-size: 13px;
}
.wl-layers li {
  display: flex;
  align-items: center;
  gap: 6px;
}
.wl-layer-count {
  margin-left: auto;
  min-width: 2.2em;
  text-align: right;
}
</style>
