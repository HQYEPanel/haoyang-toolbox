<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { parseFlowEdges, solveMaxFlow, type FlowResult } from "@haoyang/science-tools";

const { t } = useI18n();

const nodeCountInput = ref("4");
const sourceInput = ref("0");
const sinkInput = ref("3");
const edgesInput = ref("0 1 10; 0 2 10; 1 2 2; 1 3 4; 2 3 8");

interface NfPreset {
  key: "textbook" | "transport" | "bottleneck" | "diamond";
  nodes: string;
  source: string;
  sink: string;
  edges: string;
}

const PRESETS: NfPreset[] = [
  { key: "textbook", nodes: "4", source: "0", sink: "3", edges: "0 1 10; 0 2 10; 1 2 2; 1 3 4; 2 3 8" },
  {
    key: "transport",
    nodes: "6",
    source: "0",
    sink: "5",
    edges: "0 1 16; 0 2 13; 1 2 10; 2 1 4; 1 3 12; 3 2 9; 2 4 14; 4 3 7; 3 5 20; 4 5 4",
  },
  {
    key: "bottleneck",
    nodes: "5",
    source: "0",
    sink: "4",
    edges: "0 1 100; 1 2 5; 2 4 100; 0 3 20; 3 4 20; 1 3 50; 2 3 10",
  },
  { key: "diamond", nodes: "4", source: "0", sink: "3", edges: "0 1 10; 0 2 10; 1 3 10; 2 3 10; 1 2 5" },
];

function applyPreset(preset: NfPreset): void {
  nodeCountInput.value = preset.nodes;
  sourceInput.value = preset.source;
  sinkInput.value = preset.sink;
  edgesInput.value = preset.edges;
}

const activePreset = computed(() => {
  const m = PRESETS.find(
    (p) =>
      p.nodes === nodeCountInput.value.trim() &&
      p.source === sourceInput.value.trim() &&
      p.sink === sinkInput.value.trim() &&
      p.edges === edgesInput.value.trim(),
  );
  return m?.key ?? "";
});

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

function fmtFlow(value: number): string {
  return Number.isInteger(value) ? String(value) : fmt(value, 2);
}

interface NfView {
  error: string;
  result: FlowResult | null;
}

const view = computed<NfView>(() => {
  const nodes = readNumber(nodeCountInput.value);
  const source = readNumber(sourceInput.value);
  const sink = readNumber(sinkInput.value);
  if (nodes === null || source === null || sink === null) {
    return { error: t("tools.networkflow-lab.invalid"), result: null };
  }
  try {
    const edges = parseFlowEdges(edgesInput.value);
    return { error: "", result: solveMaxFlow({ nodeCount: nodes, source, sink, edges }) };
  } catch {
    return { error: t("tools.networkflow-lab.invalid"), result: null };
  }
});

const CH = { W: 560, H: 350, left: 40, right: 40, top: 30, bottom: 28 };
const R = 18;

interface Pt {
  x: number;
  y: number;
}

const netPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = CH.W - CH.left - CH.right;
  const plotH = CH.H - CH.top - CH.bottom;
  const n = r.nodeCount;
  const maxLevel = Math.max(0, ...r.levels);
  const groups: number[][] = Array.from({ length: maxLevel + 1 }, () => []);
  for (let i = 0; i < n; i += 1) groups[r.levels[i]!]!.push(i);
  const xLevel = (lv: number): number => (maxLevel === 0 ? CH.left + plotW / 2 : CH.left + (lv / maxLevel) * plotW);
  const pos: Pt[] = new Array(n).fill({ x: 0, y: 0 });
  groups.forEach((group, lv) => {
    const count = group.length;
    group.forEach((id, k) => {
      const y = count === 1 ? CH.top + plotH / 2 : CH.top + (plotH * k) / (count - 1);
      pos[id] = { x: xLevel(lv), y };
    });
  });
  const nodes = Array.from({ length: n }, (_, id) => ({
    id,
    x: pos[id]!.x,
    y: pos[id]!.y,
    isSource: id === r.source,
    isSink: id === r.sink,
    label: id === r.source ? "s" : id === r.sink ? "t" : String(id),
  }));

  const pairExists = new Set<string>();
  for (const e of r.edges) pairExists.add(`${e.from}>${e.to}`);

  const edges = r.edges.map((e) => {
    const a = pos[e.from]!;
    const b = pos[e.to]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const hasReverse = pairExists.has(`${e.to}>${e.from}`);
    let sx: number;
    let sy: number;
    let ex: number;
    let ey: number;
    let path: string;
    let lx: number;
    let ly: number;
    if (hasReverse) {
      const ctrl = { x: (a.x + b.x) / 2 - uy * 28 * (e.from < e.to ? 1 : -1), y: (a.y + b.y) / 2 + ux * 28 * (e.from < e.to ? 1 : -1) };
      const u1x = ctrl.x - a.x;
      const u1y = ctrl.y - a.y;
      const u1l = Math.hypot(u1x, u1y) || 1;
      const u2x = ctrl.x - b.x;
      const u2y = ctrl.y - b.y;
      const u2l = Math.hypot(u2x, u2y) || 1;
      sx = a.x + (u1x / u1l) * R;
      sy = a.y + (u1y / u1l) * R;
      ex = b.x + (u2x / u2l) * R;
      ey = b.y + (u2y / u2l) * R;
      path = `M${sx.toFixed(1)},${sy.toFixed(1)} Q${ctrl.x.toFixed(1)},${ctrl.y.toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)}`;
      lx = 0.25 * a.x + 0.5 * ctrl.x + 0.25 * b.x;
      ly = 0.25 * a.y + 0.5 * ctrl.y + 0.25 * b.y;
    } else {
      sx = a.x + ux * R;
      sy = a.y + uy * R;
      ex = b.x - ux * (R + 4);
      ey = b.y - uy * (R + 4);
      path = `M${sx.toFixed(1)},${sy.toFixed(1)} L${ex.toFixed(1)},${ey.toFixed(1)}`;
      lx = (sx + ex) / 2;
      ly = (sy + ey) / 2;
    }
    return {
      index: e.index,
      path,
      lx,
      ly,
      flowLabel: `${fmtFlow(e.flow)}/${fmtFlow(e.capacity)}`,
      inCut: e.inCut,
      flowing: e.flow > 0,
      marker: e.inCut ? "url(#nf-arrow-cut)" : "url(#nf-arrow-flow)",
    };
  });

  return { nodes, edges, width: CH.W, height: CH.H };
});

const sourceSideText = computed(() => {
  const r = view.value.result;
  return r ? `{${r.minCut.sourceSide.join(", ")}}` : "—";
});

const sinkSideText = computed(() => {
  const r = view.value.result;
  return r ? `{${r.minCut.sinkSide.join(", ")}}` : "—";
});

const cutText = computed(() => {
  const r = view.value.result;
  if (!r) return "—";
  return r.minCut.edges.length > 0 ? r.minCut.edges.map((e) => `${e.from}→${e.to}`).join(", ") : "—";
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.networkflow-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`nf-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.networkflow-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.networkflow-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="nf-nodes">{{ t("tools.networkflow-lab.fields.nodeCount") }}</label>
          <input id="nf-nodes" v-model="nodeCountInput" class="hy-input nf-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="nf-source">{{ t("tools.networkflow-lab.fields.source") }}</label>
          <input id="nf-source" v-model="sourceInput" class="hy-input nf-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="nf-sink">{{ t("tools.networkflow-lab.fields.sink") }}</label>
          <input id="nf-sink" v-model="sinkInput" class="hy-input nf-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
        </div>
      </div>
      <div class="hy-field hy-field--plain nf-edges-field">
        <label for="nf-edges">{{ t("tools.networkflow-lab.fields.edges") }}</label>
        <textarea
          id="nf-edges"
          v-model="edgesInput"
          class="hy-input nf-mono nf-textarea"
          rows="3"
          spellcheck="false"
          autocomplete="off"
        />
      </div>

      <p v-if="view.error" id="nf-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && netPlot">
        <div class="nf-layout">
          <div class="nf-main">
            <div class="nf-chart-head">
              <span class="nf-sub">{{ t("tools.networkflow-lab.labels.chart") }}</span>
              <span class="nf-legend">
                <span><i class="nf-swatch nf-swatch--cut" />{{ t("tools.networkflow-lab.labels.cutEdge") }}</span>
                <span><i class="nf-swatch nf-swatch--flow" />{{ t("tools.networkflow-lab.labels.flowEdge") }}</span>
                <span><i class="nf-swatch nf-swatch--idle" />{{ t("tools.networkflow-lab.labels.idleEdge") }}</span>
              </span>
            </div>
            <svg id="nf-svg" class="nf-svg" :viewBox="`0 0 ${CH.W} ${CH.H}`" role="img" :aria-label="t('tools.networkflow-lab.labels.chart')">
              <defs>
                <marker id="nf-arrow-flow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M0,0 L10,5 L0,10 z" fill="#2563eb" />
                </marker>
                <marker id="nf-arrow-cut" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M0,0 L10,5 L0,10 z" fill="#dc2626" />
                </marker>
              </defs>
              <template v-for="e in netPlot.edges" :key="`e${e.index}`">
                <path
                  :d="e.path"
                  class="nf-edge"
                  :class="e.inCut ? 'nf-edge--cut' : e.flowing ? 'nf-edge--flow' : 'nf-edge--idle'"
                  fill="none"
                  :marker-end="e.marker"
                />
                <text :id="`nf-flow-${e.index}`" :x="e.lx" :y="e.ly - 5" class="nf-elabel" :class="{ 'nf-elabel--cut': e.inCut }" text-anchor="middle">{{ e.flowLabel }}</text>
              </template>
              <g v-for="node in netPlot.nodes" :key="`n${node.id}`" class="nf-node">
                <circle
                  :cx="node.x"
                  :cy="node.y"
                  :r="R"
                  class="nf-node-circle"
                  :class="node.isSource ? 'nf-node-circle--source' : node.isSink ? 'nf-node-circle--sink' : ''"
                />
                <text :x="node.x" :y="node.y + 4.5" class="nf-node-label" text-anchor="middle">{{ node.label }}</text>
              </g>
            </svg>
            <p class="hy-note">{{ t("tools.networkflow-lab.notes.chart") }}</p>
          </div>

          <div class="nf-side">
            <h3 class="nf-sub">{{ t("tools.networkflow-lab.labels.readouts") }}</h3>
            <dl class="hy-kv nf-kv">
              <dt>{{ t("tools.networkflow-lab.labels.maxFlow") }}</dt>
              <dd><span id="nf-maxflow" class="hy-code">{{ fmtFlow(view.result.maxFlow) }}</span></dd>
              <dt>{{ t("tools.networkflow-lab.labels.minCutCap") }}</dt>
              <dd><span id="nf-mincut" class="hy-code">{{ fmtFlow(view.result.minCut.capacity) }}</span></dd>
              <dt>{{ t("tools.networkflow-lab.labels.cutEdges") }}</dt>
              <dd><span id="nf-cut" class="hy-code">{{ cutText }}</span></dd>
              <dt>{{ t("tools.networkflow-lab.labels.sourceSide") }}</dt>
              <dd><span id="nf-src" class="hy-code">{{ sourceSideText }}</span></dd>
              <dt>{{ t("tools.networkflow-lab.labels.sinkSide") }}</dt>
              <dd><span id="nf-sink-side" class="hy-code">{{ sinkSideText }}</span></dd>
              <dt>{{ t("tools.networkflow-lab.labels.augmentations") }}</dt>
              <dd><span id="nf-aug" class="hy-code">{{ view.result.augmentations }}</span></dd>
            </dl>
            <h3 class="nf-sub">{{ t("tools.networkflow-lab.labels.cutList") }}</h3>
            <ul class="nf-cut-list">
              <li v-for="(e, i) in view.result.minCut.edges" :id="`nf-cut-${i}`" :key="i">
                <span class="hy-code">{{ e.from }} → {{ e.to }}</span>
                <span class="nf-cut-cap">{{ t("tools.networkflow-lab.labels.cap", { c: fmtFlow(e.capacity) }) }}</span>
              </li>
            </ul>
            <p class="hy-note">{{ t("tools.networkflow-lab.notes.cut") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.nf-mono {
  font-family: var(--hy-mono);
}
.nf-edges-field {
  margin-top: 10px;
  max-width: 560px;
}
.nf-textarea {
  resize: vertical;
  min-height: 66px;
  line-height: 1.55;
  font-size: 12.5px;
  font-family: var(--hy-mono);
}
.nf-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
  margin-top: 12px;
}
.nf-main {
  flex: 1 1 470px;
  min-width: 280px;
}
.nf-side {
  flex: 0 0 250px;
  min-width: 220px;
}
.nf-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 6px 0 5px;
}
.nf-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.nf-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.nf-edge {
  stroke-width: 1.8;
}
.nf-edge--cut {
  stroke: #dc2626;
  stroke-width: 2.4;
}
.nf-edge--flow {
  stroke: #2563eb;
  stroke-width: 2;
}
.nf-edge--idle {
  stroke: #94a3b8;
}
.nf-elabel {
  font-size: 10.5px;
  fill: #334155;
  font-family: var(--hy-mono);
  paint-order: stroke;
  stroke: var(--hy-surface-2);
  stroke-width: 3px;
}
.nf-elabel--cut {
  fill: #b91c1c;
  font-weight: 600;
}
.nf-elabel-sr {
  display: none;
}
.nf-node-circle {
  fill: #ffffff;
  stroke: #2563eb;
  stroke-width: 2;
}
.nf-node-circle--source {
  stroke: #059669;
  fill: rgba(5, 150, 105, 0.12);
}
.nf-node-circle--sink {
  stroke: #dc2626;
  fill: rgba(220, 38, 38, 0.1);
}
.nf-node-label {
  font-size: 13px;
  font-weight: 700;
  fill: var(--hy-text, #1e293b);
  font-family: var(--hy-mono);
}
.nf-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
}
.nf-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.nf-swatch {
  width: 14px;
  height: 4px;
  border-radius: 2px;
  display: inline-block;
}
.nf-swatch--cut {
  background: #dc2626;
}
.nf-swatch--flow {
  background: #2563eb;
}
.nf-swatch--idle {
  background: #94a3b8;
}
.nf-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.nf-kv dt,
.nf-kv dd {
  white-space: nowrap;
}
.nf-cut-list {
  list-style: none;
  margin: 0 0 8px;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12.5px;
}
.nf-cut-list li {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  padding: 3px 8px;
  border: 1px solid var(--hy-border);
  border-radius: 6px;
  background: var(--hy-surface-2);
}
.nf-cut-cap {
  color: var(--hy-muted);
  white-space: nowrap;
}
@media (max-width: 560px) {
  .nf-layout {
    flex-direction: column;
  }
  .nf-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
