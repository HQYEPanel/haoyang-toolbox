<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  CPM_PRESETS,
  CPM_PRESET_KEYS,
  parseDependencies,
  solveCpm,
  type CpmPresetKey,
  type CpmResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

interface CpmRow {
  id: string;
  duration: string;
  preds: string;
}

const activePresetName = ref<CpmPresetKey | "">("software");
const rows = ref<CpmRow[]>([]);

function applyPreset(key: CpmPresetKey): void {
  activePresetName.value = key;
  rows.value = CPM_PRESETS[key].map((a) => ({
    id: a.id,
    duration: String(a.duration),
    preds: a.predecessors.join(", "),
  }));
}

applyPreset("software");

function clearPresetIfEdited(): void {
  activePresetName.value = "";
}

function readNumber(text: string): number | null {
  const value = text.trim();
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function fmt(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

const view = computed<{ error: string; result: CpmResult | null }>(() => {
  try {
    const activities = rows.value.map((row) => {
      const duration = readNumber(row.duration);
      if (duration === null) throw new Error("input");
      return { id: row.id, duration, predecessors: parseDependencies(row.preds) };
    });
    return { error: "", result: solveCpm(activities) };
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    return { error: message === "cycle" ? t("tools.cpm-lab.cycle") : t("tools.cpm-lab.invalid"), result: null };
  }
});

const NET = { nodeW: 88, nodeH: 58, gapX: 32, gapY: 14, pad: 18 };

const network = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const levels = new Map<number, CpmResult["activities"]>();
  let maxLevel = 0;
  for (const a of r.activities) {
    const list = levels.get(a.level) ?? [];
    list.push(a);
    levels.set(a.level, list);
    maxLevel = Math.max(maxLevel, a.level);
  }
  const maxRows = Math.max(...[...levels.values()].map((l) => l.length));
  const colCount = maxLevel + 1;
  const width = NET.pad * 2 + colCount * NET.nodeW + (colCount - 1) * NET.gapX;
  const height = NET.pad * 2 + maxRows * NET.nodeH + (maxRows - 1) * NET.gapY;
  const pos = new Map<string, { x: number; y: number; cx: number; cy: number }>();
  const nodes: {
    id: string;
    x: number;
    y: number;
    critical: boolean;
    duration: number;
    es: number;
    ef: number;
    tf: number;
  }[] = [];
  for (let lvl = 0; lvl <= maxLevel; lvl += 1) {
    const list = levels.get(lvl) ?? [];
    const totalH = list.length * NET.nodeH + (list.length - 1) * NET.gapY;
    const yStart = (height - totalH) / 2;
    list.forEach((a, index) => {
      const x = NET.pad + lvl * (NET.nodeW + NET.gapX);
      const y = yStart + index * (NET.nodeH + NET.gapY);
      pos.set(a.id, { x, y, cx: x + NET.nodeW / 2, cy: y + NET.nodeH / 2 });
      nodes.push({
        id: a.id,
        x,
        y,
        critical: a.critical,
        duration: a.duration,
        es: a.earliestStart,
        ef: a.earliestFinish,
        tf: a.totalFloat,
      });
    });
  }
  const criticalEdgeKeys = new Set(r.criticalEdges.map((e) => `${e.from}>${e.to}`));
  const edges: { key: string; path: string; critical: boolean }[] = [];
  for (const a of r.activities) {
    const to = pos.get(a.id)!;
    for (const pred of a.predecessors) {
      const from = pos.get(pred)!;
      const x1 = from.x + NET.nodeW;
      const y1 = from.cy;
      const x2 = to.x;
      const y2 = to.cy;
      const dx = Math.max(16, (x2 - x1) * 0.45);
      edges.push({
        key: `${pred}>${a.id}`,
        path: `M${x1.toFixed(1)},${y1.toFixed(1)} C${(x1 + dx).toFixed(1)},${y1.toFixed(1)} ${(x2 - dx).toFixed(1)},${y2.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`,
        critical: criticalEdgeKeys.has(`${pred}>${a.id}`),
      });
    }
  }
  return { width, height, nodes, edges, nodeW: NET.nodeW, nodeH: NET.nodeH };
});

function niceTicks(min: number, max: number, count = 4): number[] {
  const span = max - min;
  if (!(span > 0)) return [min];
  const rawStep = span / count;
  const pow = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const candidates = [1, 2, 2.5, 5, 10].map((m) => m * pow);
  const step = candidates.find((c) => c >= rawStep) ?? candidates[candidates.length - 1]!;
  const start = Math.ceil(min / step - 1e-9) * step;
  const out: number[] = [];
  for (let v = start; v <= max + step * 1e-6; v += step) out.push(Number(v.toPrecision(10)));
  return out;
}

const gantt = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const n = r.activities.length;
  const W = 580;
  const left = 52;
  const right = 16;
  const top = 22;
  const bottom = 40;
  const rowH = 24;
  const H = top + n * rowH + bottom;
  const total = Math.max(r.projectDuration, 1e-6);
  const plotW = W - left - right;
  const plotH = H - top - bottom;
  const xOf = (time: number): number => left + (time / total) * plotW;
  const bars = r.activities.map((a, i) => {
    const y = top + i * rowH;
    const xStart = xOf(a.earliestStart);
    const xEnd = xOf(a.earliestFinish);
    const xFloat = xOf(a.earliestFinish + a.totalFloat);
    return {
      id: a.id,
      y,
      rowY: y + rowH / 2,
      xStart,
      width: Math.max(2.5, xEnd - xStart),
      floatWidth: Math.max(0, xFloat - xEnd),
      critical: a.critical,
      duration: a.duration,
    };
  });
  const ticks = niceTicks(0, r.projectDuration > 0 ? r.projectDuration : 1, 5).map((value) => ({ value, x: xOf(value) }));
  return { W, H, left, right, top, bottom, rowH, plotW, plotH, bars, ticks, totalX: xOf(total) };
});

const criticalPathText = computed(() => {
  const r = view.value.result;
  if (!r) return "—";
  return r.criticalPath.join(" → ");
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.cpm-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="key in CPM_PRESET_KEYS"
            :id="`cpm-preset-${key}`"
            :key="key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePresetName === key }"
            @click="applyPreset(key)"
          >
            {{ t(`tools.cpm-lab.presets.${key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.cpm-lab.hint") }}</p>

      <p v-if="view.error" id="cpm-error" class="hy-error" role="alert">{{ view.error }}</p>

      <div class="cp-layout">
        <div class="cp-main">
          <template v-if="view.result && network && gantt">
            <div class="cp-card">
              <h3 class="cp-sub">{{ t("tools.cpm-lab.labels.network") }}</h3>
              <svg
                id="cpm-svg-network"
                class="cp-svg cp-svg--network"
                :viewBox="`0 0 ${network.width} ${network.height}`"
                role="img"
                :aria-label="t('tools.cpm-lab.labels.network')"
              >
                <defs>
                  <marker id="cpm-arrow" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
                    <path d="M0,0 L10,5 L0,10 z" class="cp-arrowhead" />
                  </marker>
                  <marker id="cpm-arrow-crit" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
                    <path d="M0,0 L10,5 L0,10 z" class="cp-arrowhead cp-arrowhead--crit" />
                  </marker>
                </defs>
                <path
                  v-for="e in network.edges"
                  :key="e.key"
                  :d="e.path"
                  :class="e.critical ? 'cp-edge cp-edge--critical' : 'cp-edge'"
                  :marker-end="e.critical ? 'url(#cpm-arrow-crit)' : 'url(#cpm-arrow)'"
                  fill="none"
                />
                <g v-for="n in network.nodes" :key="n.id" :data-activity="n.id">
                  <rect
                    :x="n.x"
                    :y="n.y"
                    :width="network.nodeW"
                    :height="network.nodeH"
                    rx="6"
                    :class="n.critical ? 'cp-node cp-node--critical' : 'cp-node'"
                  />
                  <text :x="n.x + 9" :y="n.y + 16" class="cp-node-id">{{ n.id }}</text>
                  <text :x="n.x + network.nodeW - 8" :y="n.y + 16" class="cp-node-dur" text-anchor="end">d={{ fmt(n.duration, 0) }}</text>
                  <text :x="n.x + 9" :y="n.y + 32" class="cp-node-meta">ES {{ fmt(n.es, 0) }}</text>
                  <text :x="n.x + network.nodeW - 8" :y="n.y + 32" class="cp-node-meta" text-anchor="end">EF {{ fmt(n.ef, 0) }}</text>
                  <text :x="n.x + 9" :y="n.y + 47" class="cp-node-meta">TF {{ fmt(n.tf, 0) }}</text>
                </g>
              </svg>
              <ul class="cp-legend">
                <li><i class="cp-swatch cp-swatch--critical" />{{ t("tools.cpm-lab.labels.legendCritical") }}</li>
                <li><i class="cp-swatch cp-swatch--normal" />{{ t("tools.cpm-lab.labels.legendNormal") }}</li>
                <li><i class="cp-swatch cp-swatch--edge" />{{ t("tools.cpm-lab.labels.legendEdge") }}</li>
              </ul>
              <p class="hy-note">{{ t("tools.cpm-lab.notes.network") }}</p>
            </div>

            <div class="cp-card">
              <h3 class="cp-sub">{{ t("tools.cpm-lab.labels.gantt") }}</h3>
              <svg id="cpm-svg-gantt" class="cp-svg" :viewBox="`0 0 ${gantt.W} ${gantt.H}`" role="img" :aria-label="t('tools.cpm-lab.labels.gantt')">
                <line v-for="(tick, i) in gantt.ticks" :key="`gx${i}`" :x1="tick.x" :y1="gantt.top" :x2="tick.x" :y2="gantt.H - gantt.bottom" class="cp-grid" />
                <template v-for="bar in gantt.bars" :key="bar.id">
                  <line :x1="gantt.left" :y1="bar.rowY" :x2="gantt.W - gantt.right" :y2="bar.rowY" class="cp-rowline" />
                  <text :x="gantt.left - 8" :y="bar.rowY + 3.5" class="cp-gantt-label" text-anchor="end">{{ bar.id }}</text>
                  <rect v-if="bar.floatWidth > 0" :x="bar.xStart + bar.width" :y="bar.rowY - 6" :width="bar.floatWidth" height="12" rx="2" class="cp-float" />
                  <rect
                    :x="bar.xStart"
                    :y="bar.rowY - 6"
                    :width="bar.width"
                    height="12"
                    rx="2"
                    :class="bar.critical ? 'cp-bar cp-bar--critical' : 'cp-bar'"
                  />
                </template>
                <text v-for="(tick, i) in gantt.ticks" :key="`gxl${i}`" :x="tick.x" :y="gantt.H - 20" class="cp-tick" text-anchor="middle">{{ fmt(tick.value, 1) }}</text>
                <text :x="gantt.left + gantt.plotW / 2" :y="gantt.H - 5" class="cp-ax" text-anchor="middle">{{ t("tools.cpm-lab.labels.axisTime") }}</text>
              </svg>
              <p class="hy-note">{{ t("tools.cpm-lab.notes.gantt") }}</p>
            </div>
          </template>
          <div v-else class="cp-card">
            <p class="hy-note">{{ t("tools.cpm-lab.labels.fixHint") }}</p>
          </div>
        </div>

        <div class="cp-side">
          <div v-if="view.result" class="cp-card">
            <h3 class="cp-sub">{{ t("tools.cpm-lab.labels.summary") }}</h3>
              <dl class="hy-kv cp-kv">
                <dt>{{ t("tools.cpm-lab.labels.duration") }}</dt>
                <dd><span id="cpm-duration" class="hy-code">{{ fmt(view.result.projectDuration, 2) }}</span></dd>
                <dt>{{ t("tools.cpm-lab.labels.criticalPath") }}</dt>
                <dd><span id="cpm-critical-path" class="hy-code cp-path">{{ criticalPathText }}</span></dd>
                <dt>{{ t("tools.cpm-lab.labels.criticalCount") }}</dt>
                <dd><span id="cpm-critical-count" class="hy-code">{{ view.result.criticalActivities.length }} / {{ view.result.activities.length }}</span></dd>
              </dl>
            </div>

            <div class="cp-card">
              <h3 class="cp-sub">{{ t("tools.cpm-lab.labels.editor") }}</h3>
              <table class="cp-editor">
                <thead>
                  <tr>
                    <th>{{ t("tools.cpm-lab.labels.activity") }}</th>
                    <th>{{ t("tools.cpm-lab.labels.durationCol") }}</th>
                    <th>{{ t("tools.cpm-lab.labels.predecessors") }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in rows" :key="row.id">
                    <td class="cp-id">{{ row.id }}</td>
                    <td>
                      <input
                        :id="`cpm-dur-${row.id}`"
                        v-model="row.duration"
                        class="hy-input cp-input cp-mono"
                        type="text"
                        inputmode="decimal"
                        autocomplete="off"
                        spellcheck="false"
                        :aria-label="`${row.id} duration`"
                        @input="clearPresetIfEdited"
                      />
                    </td>
                    <td>
                      <input
                        :id="`cpm-pred-${row.id}`"
                        v-model="row.preds"
                        class="hy-input cp-input cp-mono"
                        type="text"
                        autocomplete="off"
                        spellcheck="false"
                        :placeholder="t('tools.cpm-lab.labels.none')"
                        :aria-label="`${row.id} predecessors`"
                        @input="clearPresetIfEdited"
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
              <p class="hy-note">{{ t("tools.cpm-lab.notes.editor") }}</p>
            </div>
        </div>
      </div>

      <div v-if="view.result" class="cp-table-wrap">
          <table id="cpm-result-table" class="cp-table">
            <thead>
              <tr>
                <th>{{ t("tools.cpm-lab.labels.activity") }}</th>
                <th>{{ t("tools.cpm-lab.labels.durationCol") }}</th>
                <th>{{ t("tools.cpm-lab.labels.predecessors") }}</th>
                <th>ES</th>
                <th>EF</th>
                <th>LS</th>
                <th>LF</th>
                <th>TF</th>
                <th>FF</th>
                <th>{{ t("tools.cpm-lab.labels.criticalCol") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="a in view.result.activities" :key="a.id" :class="{ 'cp-row--critical': a.critical }">
                <td class="cp-mono cp-id">{{ a.id }}</td>
                <td>{{ fmt(a.duration, 2) }}</td>
                <td class="cp-mono">{{ a.predecessors.length ? a.predecessors.join(", ") : "—" }}</td>
                <td>{{ fmt(a.earliestStart, 2) }}</td>
                <td>{{ fmt(a.earliestFinish, 2) }}</td>
                <td>{{ fmt(a.latestStart, 2) }}</td>
                <td>{{ fmt(a.latestFinish, 2) }}</td>
                <td>{{ fmt(a.totalFloat, 2) }}</td>
                <td>{{ fmt(a.freeFloat, 2) }}</td>
                <td>{{ a.critical ? t("tools.cpm-lab.labels.yes") : t("tools.cpm-lab.labels.no") }}</td>
              </tr>
            </tbody>
          </table>
      </div>
    </section>
  </div>
</template>

<style scoped>
.cp-mono {
  font-family: var(--hy-mono);
}
.cp-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: flex-start;
}
.cp-main {
  flex: 1 1 480px;
  min-width: 300px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.cp-side {
  flex: 0 0 284px;
  min-width: 260px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.cp-card {
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  padding: 10px 12px;
  min-width: 0;
}
.cp-sub {
  font-size: 13.5px;
  font-weight: 600;
  margin: 0 0 6px;
}
.cp-svg {
  width: 100%;
  height: auto;
  display: block;
  border: 1px solid var(--hy-border);
  border-radius: 8px;
  background: var(--hy-surface);
}
.cp-svg--network {
  max-width: 100%;
}
.cp-edge {
  stroke: #94a3b8;
  stroke-width: 1.5;
}
.cp-edge--critical {
  stroke: #dc2626;
  stroke-width: 2.4;
}
.cp-arrowhead {
  fill: #94a3b8;
}
.cp-arrowhead--crit {
  fill: #dc2626;
}
.cp-node {
  fill: #dbeafe;
  stroke: #2563eb;
  stroke-width: 1.6;
}
.cp-node--critical {
  fill: #fee2e2;
  stroke: #dc2626;
  stroke-width: 2;
}
.cp-node-id {
  font-size: 12px;
  font-weight: 700;
  fill: var(--hy-text);
  font-family: var(--hy-mono);
}
.cp-node-dur {
  font-size: 9px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.cp-node-meta {
  font-size: 8.2px;
  fill: var(--hy-text);
  font-family: var(--hy-mono);
}
.cp-legend {
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  padding: 0;
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--hy-muted);
}
.cp-legend li {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.cp-swatch {
  width: 12px;
  height: 12px;
  border-radius: 3px;
  display: inline-block;
}
.cp-swatch--critical {
  background: #fee2e2;
  border: 1.5px solid #dc2626;
}
.cp-swatch--normal {
  background: #dbeafe;
  border: 1.5px solid #2563eb;
}
.cp-swatch--edge {
  width: 16px;
  height: 0;
  border-top: 2px solid #dc2626;
  border-radius: 0;
}
.cp-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.cp-rowline {
  stroke: var(--hy-border);
  stroke-width: 0.6;
  stroke-dasharray: 2 3;
}
.cp-gantt-label {
  font-size: 10.5px;
  font-weight: 700;
  fill: var(--hy-text);
  font-family: var(--hy-mono);
}
.cp-bar {
  fill: #93c5fd;
  stroke: #2563eb;
  stroke-width: 0.8;
}
.cp-bar--critical {
  fill: #fca5a5;
  stroke: #dc2626;
}
.cp-float {
  fill: rgba(217, 119, 6, 0.22);
  stroke: #d97706;
  stroke-width: 0.7;
  stroke-dasharray: 3 2;
}
.cp-tick {
  font-size: 9.5px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.cp-ax {
  font-size: 10px;
  fill: var(--hy-muted);
}
.cp-kv {
  min-width: 0;
  margin: 0;
}
.cp-kv dd {
  white-space: normal;
}
.cp-path {
  word-break: keep-all;
  line-height: 1.5;
}
.cp-editor {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.cp-editor th {
  text-align: left;
  color: var(--hy-muted);
  font-weight: 600;
  padding: 2px 4px 4px;
  font-size: 11.5px;
}
.cp-editor td {
  padding: 2px 3px;
}
.cp-id {
  font-family: var(--hy-mono);
  font-weight: 700;
  width: 26px;
}
.cp-input {
  height: 28px;
  padding: 2px 6px;
  font-size: 12px;
  width: 100%;
  min-width: 0;
}
.cp-editor td:nth-child(2) {
  width: 54px;
}
.cp-table-wrap {
  margin-top: 14px;
  overflow: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
}
.cp-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
  text-align: center;
}
.cp-table th,
.cp-table td {
  padding: 5px 8px;
  border-bottom: 1px solid var(--hy-border);
  white-space: nowrap;
}
.cp-table th {
  background: var(--hy-surface-2);
  color: var(--hy-muted);
  font-weight: 600;
  position: sticky;
  top: 0;
}
.cp-row--critical {
  background: rgba(220, 38, 38, 0.07);
}
@media (max-width: 620px) {
  .cp-layout {
    flex-direction: column;
  }
  .cp-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
