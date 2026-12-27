<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  solveTransport,
  type TransportInput,
  type TransportResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

interface TpPreset {
  key: "standard" | "unbalanced" | "degenerate" | "factory";
  supply: string;
  demand: string;
  cost: string;
}

const PRESETS: TpPreset[] = [
  { key: "standard", supply: "20, 30, 25", demand: "15, 25, 20, 15", cost: "4 8 8 6\n5 7 6 4\n6 4 5 8" },
  { key: "unbalanced", supply: "30, 40, 20", demand: "25, 35, 15", cost: "5 6 4\n3 5 7\n6 4 5" },
  { key: "degenerate", supply: "20, 20, 20", demand: "15, 15, 15, 15", cost: "3 5 7 6\n5 4 6 8\n6 7 4 5" },
  { key: "factory", supply: "40, 25, 15", demand: "20, 20, 20, 20", cost: "3 5 7 5\n6 4 3 5\n5 6 4 8" },
];

const supplyInput = ref(PRESETS[0]!.supply);
const demandInput = ref(PRESETS[0]!.demand);
const costInput = ref(PRESETS[0]!.cost);

function norm(text: string): string {
  return text.replace(/\r\n/g, "\n").trim();
}

function applyPreset(p: TpPreset): void {
  supplyInput.value = p.supply;
  demandInput.value = p.demand;
  costInput.value = p.cost;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      norm(p.supply) === norm(supplyInput.value) &&
      norm(p.demand) === norm(demandInput.value) &&
      norm(p.cost) === norm(costInput.value),
  );
  return match?.key ?? "";
});

function parseList(text: string): number[] | null {
  const parts = text.replace(/[，,、;；\n]+/g, " ").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return null;
  const out = parts.map((p) => Number(p));
  return out.every((v) => Number.isFinite(v)) ? out : null;
}

function parseCost(text: string): number[][] | null {
  const lines = text.replace(/\r\n/g, "\n").split("\n").map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return null;
  const rows: number[][] = [];
  for (const line of lines) {
    const parts = line.replace(/[，,、;；]+/g, " ").trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return null;
    const row = parts.map((p) => Number(p));
    if (row.some((v) => !Number.isFinite(v))) return null;
    rows.push(row);
  }
  return rows;
}

function fmt(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

const view = computed<{ result: TransportResult | null; error: string }>(() => {
  const supply = parseList(supplyInput.value);
  const demand = parseList(demandInput.value);
  const cost = parseCost(costInput.value);
  if (!supply || !demand || !cost) return { result: null, error: t("tools.transport-lab.invalid") };
  try {
    const input: TransportInput = { supply, demand, cost };
    return { result: solveTransport(input), error: "" };
  } catch {
    return { result: null, error: t("tools.transport-lab.invalid") };
  }
});

const FLOW = { W: 540, H: 286 };

const flowPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const m = r.supplyAug.length;
  const n = r.demandAug.length;
  const leftX = 88;
  const rightX = 452;
  const topY = 44;
  const bottomY = FLOW.H - 50;
  const spread = (count: number, idx: number): number =>
    count <= 1 ? (topY + bottomY) / 2 : topY + (idx * (bottomY - topY)) / (count - 1);
  const rows = r.supplyAug.map((value, i) => ({
    i,
    x: leftX,
    y: spread(m, i),
    value,
    dummy: i >= r.origRows,
    label: i < r.origRows ? t("tools.transport-lab.labels.sourceShort", { n: i + 1 }) : t("tools.transport-lab.labels.dummyShort"),
  }));
  const cols = r.demandAug.map((value, j) => ({
    j,
    x: rightX,
    y: spread(n, j),
    value,
    dummy: j >= r.origCols,
    label: j < r.origCols ? t("tools.transport-lab.labels.sinkShort", { n: j + 1 }) : t("tools.transport-lab.labels.dummyShort"),
  }));
  const maxAmt = Math.max(...r.allocations.map((a) => a.amount), 1);
  const flows = r.allocations.map((a, idx) => {
    const from = rows[a.from]!;
    const to = cols[a.to]!;
    const x1 = from.x + 18;
    const y1 = from.y;
    const x2 = to.x - 18;
    const y2 = to.y;
    const frac = idx % 2 === 0 ? 0.3 : 0.7;
    return {
      key: `${a.from}-${a.to}`,
      id: `tp-flow-${a.from}-${a.to}`,
      labelId: `tp-flow-label-${a.from}-${a.to}`,
      x1,
      y1,
      x2,
      y2,
      mx: x1 + (x2 - x1) * frac,
      my: y1 + (y2 - y1) * frac,
      width: 1.6 + (a.amount / maxAmt) * 5,
      amount: a.amount,
      dummy: a.dummy,
    };
  });
  return { rows, cols, flows };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.transport-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`tp-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.transport-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.transport-lab.hint") }}</p>

      <div class="tp-inputs">
        <div class="hy-field hy-field--plain">
          <label for="tp-supply">{{ t("tools.transport-lab.fields.supply") }}</label>
          <textarea id="tp-supply" v-model="supplyInput" class="hy-input tp-mono" rows="2" spellcheck="false"></textarea>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tp-demand">{{ t("tools.transport-lab.fields.demand") }}</label>
          <textarea id="tp-demand" v-model="demandInput" class="hy-input tp-mono" rows="2" spellcheck="false"></textarea>
        </div>
        <div class="hy-field hy-field--plain tp-cost-field">
          <label for="tp-cost">{{ t("tools.transport-lab.fields.cost") }}</label>
          <textarea id="tp-cost" v-model="costInput" class="hy-input tp-mono" rows="3" spellcheck="false"></textarea>
        </div>
      </div>

      <p v-if="view.error" id="tp-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && flowPlot">
        <div class="tp-layout">
          <div class="tp-main">
            <div class="tp-chart-head">
              <span class="tp-sub">{{ t("tools.transport-lab.labels.chartFlow") }}</span>
              <span class="tp-legend">
                <span><i class="tp-swatch tp-swatch--flow" />{{ t("tools.transport-lab.labels.flowLine") }}</span>
                <span><i class="tp-swatch tp-swatch--dummy" />{{ t("tools.transport-lab.labels.dummyFlow") }}</span>
              </span>
            </div>
            <svg id="tp-svg" class="tp-svg" :viewBox="`0 0 ${FLOW.W} ${FLOW.H}`" role="img" :aria-label="t('tools.transport-lab.labels.chartFlow')">
              <line
                v-for="f in flowPlot.flows"
                :id="f.id"
                :key="f.key"
                :x1="f.x1"
                :y1="f.y1"
                :x2="f.x2"
                :y2="f.y2"
                :stroke-width="f.width"
                class="tp-flow"
                :class="{ 'tp-flow--dummy': f.dummy }"
              />
              <template v-for="f in flowPlot.flows" :key="`lbl${f.key}`">
                <text :id="f.labelId" :x="f.mx" :y="f.my - 6" class="tp-flow-label" text-anchor="middle">{{ fmt(f.amount, 1) }}</text>
              </template>
              <g v-for="node in flowPlot.rows" :key="`r${node.i}`">
                <circle :id="`tp-node-s-${node.i}`" :cx="node.x" :cy="node.y" r="17" class="tp-node" :class="{ 'tp-node--dummy': node.dummy }" />
                <text :x="node.x" :y="node.y + 4" class="tp-node-text" text-anchor="middle">{{ node.label }}</text>
                <text :x="node.x" :y="node.y + 33" class="tp-node-sub" text-anchor="middle">{{ fmt(node.value, 1) }}</text>
              </g>
              <g v-for="node in flowPlot.cols" :key="`c${node.j}`">
                <circle :id="`tp-node-d-${node.j}`" :cx="node.x" :cy="node.y" r="17" class="tp-node tp-node--sink" :class="{ 'tp-node--dummy': node.dummy }" />
                <text :x="node.x" :y="node.y + 4" class="tp-node-text" text-anchor="middle">{{ node.label }}</text>
                <text :x="node.x" :y="node.y + 33" class="tp-node-sub" text-anchor="middle">{{ fmt(node.value, 1) }}</text>
              </g>
            </svg>
            <p class="hy-note">{{ t("tools.transport-lab.notes.flow") }}</p>

            <div class="tp-table-wrap">
              <div class="tp-chart-head">
                <span class="tp-sub">{{ t("tools.transport-lab.labels.chartTable") }}</span>
              </div>
              <table id="tp-table" class="tp-table">
                <thead>
                  <tr>
                    <th>{{ t("tools.transport-lab.labels.sourceHeader") }}</th>
                    <th v-for="j in view.result.demandAug.length" :key="j">
                      {{ j - 1 < view.result.origCols ? t("tools.transport-lab.labels.sinkLabel", { n: j }) : t("tools.transport-lab.labels.dummySink") }}
                    </th>
                    <th>{{ t("tools.transport-lab.labels.supplyHeader") }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(row, i) in view.result.matrix" :key="i" :class="{ 'tp-row--dummy': i >= view.result.origRows }">
                    <th>{{ i < view.result.origRows ? t("tools.transport-lab.labels.sourceLabel", { n: i + 1 }) : t("tools.transport-lab.labels.dummySource") }}</th>
                    <td
                      v-for="(amt, j) in row"
                      :key="j"
                      class="tp-cell"
                      :class="{ 'tp-cell--basic': view.result.basic[i]?.[j], 'tp-cell--dummy': i >= view.result.origRows || j >= view.result.origCols }"
                    >
                      <span :id="`tp-alloc-${i}-${j}`" class="tp-amt">{{ fmt(amt, 1) }}</span>
                      <span class="tp-unit">/ {{ fmt(view.result.costAug[i]?.[j] ?? 0, 1) }}</span>
                    </td>
                    <td class="tp-total">{{ fmt(view.result.supplyAug[i] ?? 0, 1) }}</td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr>
                    <th>{{ t("tools.transport-lab.labels.demandHeader") }}</th>
                    <td v-for="(dem, j) in view.result.demandAug" :key="j" class="tp-total">{{ fmt(dem, 1) }}</td>
                    <td class="tp-total">{{ fmt(view.result.totalSupply, 1) }}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <p class="hy-note">{{ t("tools.transport-lab.notes.table") }}</p>
          </div>

          <div class="tp-side">
            <p class="tp-status" :class="view.result.optimal ? 'tp-status--ok' : 'tp-status--bad'">
              <span id="tp-status">{{ view.result.optimal ? t("tools.transport-lab.labels.statusOptimal") : t("tools.transport-lab.labels.statusUnoptimal") }}</span>
            </p>
            <p id="tp-balance" class="tp-balance">{{ view.result.balanced ? t("tools.transport-lab.labels.balancedNote") : view.result.dummyCol ? t("tools.transport-lab.labels.dummyColNote") : t("tools.transport-lab.labels.dummyRowNote") }}</p>
            <h3 class="tp-sub">{{ t("tools.transport-lab.labels.resultGroup") }}</h3>
            <dl class="hy-kv tp-kv">
              <dt>{{ t("tools.transport-lab.labels.totalCost") }}</dt>
              <dd><span id="tp-total" class="hy-code">{{ fmt(view.result.totalCost, 2) }}</span></dd>
              <dt>{{ t("tools.transport-lab.labels.vogelCost") }}</dt>
              <dd><span id="tp-vogel" class="hy-code">{{ fmt(view.result.vogelCost, 2) }}</span></dd>
              <dt>{{ t("tools.transport-lab.labels.iterations") }}</dt>
              <dd><span id="tp-iter" class="hy-code">{{ view.result.iterations }}</span></dd>
              <dt>{{ t("tools.transport-lab.labels.basicCount") }}</dt>
              <dd><span id="tp-basic" class="hy-code">{{ view.result.basicCount }}</span></dd>
              <dt>{{ t("tools.transport-lab.labels.supplyTotal") }}</dt>
              <dd><span id="tp-stotal" class="hy-code">{{ fmt(view.result.totalSupply, 1) }}</span></dd>
              <dt>{{ t("tools.transport-lab.labels.demandTotal") }}</dt>
              <dd><span id="tp-dtotal" class="hy-code">{{ fmt(view.result.totalDemand, 1) }}</span></dd>
            </dl>
            <h3 class="tp-sub">{{ t("tools.transport-lab.labels.dualGroup") }}</h3>
            <dl class="hy-kv tp-kv">
              <dt>{{ t("tools.transport-lab.labels.dualU") }}</dt>
              <dd class="tp-wrap"><span id="tp-dual-u" class="hy-code">{{ view.result.dualU.map((v) => fmt(v, 2)).join(" / ") }}</span></dd>
              <dt>{{ t("tools.transport-lab.labels.dualV") }}</dt>
              <dd class="tp-wrap"><span id="tp-dual-v" class="hy-code">{{ view.result.dualV.map((v) => fmt(v, 2)).join(" / ") }}</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.transport-lab.notes.method") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.tp-mono {
  font-family: var(--hy-mono);
}
.tp-inputs {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 16px;
}
.tp-inputs .hy-field {
  flex: 1 1 150px;
}
.tp-inputs .tp-cost-field {
  flex: 1 1 100%;
}
.tp-cost-field textarea {
  min-height: 74px;
}
.tp-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.tp-main {
  flex: 1 1 470px;
  min-width: 290px;
}
.tp-side {
  flex: 0 0 232px;
  min-width: 206px;
}
.tp-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.tp-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.tp-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.tp-flow {
  stroke: #2563eb;
  stroke-linecap: round;
  opacity: 0.8;
}
.tp-flow--dummy {
  stroke: #9ca3af;
  stroke-dasharray: 6 4;
}
.tp-flow-label {
  font-size: 10px;
  fill: #1d4ed8;
  font-family: var(--hy-mono);
  paint-order: stroke;
  stroke: var(--hy-surface-2);
  stroke-width: 3px;
  stroke-linejoin: round;
}
.tp-node {
  fill: #dbeafe;
  stroke: #2563eb;
  stroke-width: 1.6;
}
.tp-node--sink {
  fill: #fef3c7;
  stroke: #d97706;
}
.tp-node--dummy {
  fill: #f3f4f6;
  stroke: #9ca3af;
  stroke-dasharray: 4 3;
}
.tp-node-text {
  font-size: 10.5px;
  fill: #1e3a8a;
  font-weight: 600;
}
.tp-node-sub {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.tp-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.tp-swatch {
  display: inline-block;
  width: 12px;
  height: 3px;
  margin-right: 4px;
  vertical-align: middle;
  border-radius: 2px;
}
.tp-swatch--flow {
  background: #2563eb;
}
.tp-swatch--dummy {
  background: #9ca3af;
}
.tp-table-wrap {
  margin-top: 10px;
  overflow-x: auto;
}
.tp-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
}
.tp-table th,
.tp-table td {
  border: 1px solid var(--hy-border);
  padding: 4px 6px;
  text-align: center;
  white-space: nowrap;
}
.tp-table thead th {
  background: var(--hy-surface-2);
  font-weight: 600;
}
.tp-table tbody th,
.tp-table tfoot th {
  text-align: left;
  font-weight: 600;
  background: var(--hy-surface-2);
}
.tp-cell {
  font-family: var(--hy-mono);
}
.tp-cell--basic {
  background: rgba(37, 99, 235, 0.07);
}
.tp-cell--dummy {
  color: var(--hy-muted);
}
.tp-amt {
  display: inline-block;
  min-width: 34px;
  font-weight: 600;
}
.tp-unit {
  display: inline-block;
  min-width: 22px;
  margin-left: 4px;
  font-size: 11px;
  color: var(--hy-muted);
}
.tp-total {
  font-family: var(--hy-mono);
}
.tp-status {
  display: inline-block;
  margin: 4px 0 6px;
  padding: 6px 12px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 600;
}
.tp-status--ok {
  background: rgba(22, 163, 74, 0.14);
  color: #15803d;
}
.tp-status--bad {
  background: rgba(220, 38, 38, 0.14);
  color: #b91c1c;
}
.tp-balance {
  margin: 0 0 8px;
  font-size: 12.5px;
  color: var(--hy-muted);
}
.tp-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.tp-kv dt {
  font-size: 12.5px;
}
.tp-kv dd {
  font-size: 13px;
}
.tp-kv dt,
.tp-kv dd {
  white-space: nowrap;
}
.tp-kv dd.tp-wrap {
  white-space: normal;
}
</style>
