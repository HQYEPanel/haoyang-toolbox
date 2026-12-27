<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  solveChi2,
  type Chi2Input,
  type Chi2Mode,
  type Chi2Result,
} from "@haoyang/science-tools";

const { t } = useI18n();

interface ChiPreset {
  key: "good" | "weighted" | "table2" | "table3";
  mode: Chi2Mode;
  obs: string;
  weights: string;
  table: string;
  alpha: string;
}

const PRESETS: ChiPreset[] = [
  { key: "good", mode: "goodness", obs: "10, 20, 30, 40", weights: "", table: "", alpha: "0.05" },
  { key: "weighted", mode: "goodness", obs: "18, 22, 35, 25", weights: "1, 1, 4, 1", table: "", alpha: "0.05" },
  { key: "table2", mode: "independence", obs: "", weights: "", table: "20, 30\n30, 20", alpha: "0.05" },
  { key: "table3", mode: "independence", obs: "", weights: "", table: "30, 10, 20\n15, 25, 10\n5, 15, 45", alpha: "0.01" },
];

const ALPHAS = ["0.01", "0.05", "0.10", "0.20"];

const mode = ref<Chi2Mode>(PRESETS[0]!.mode);
const obsText = ref(PRESETS[0]!.obs);
const weightsText = ref(PRESETS[0]!.weights);
const tableText = ref(PRESETS[0]!.table);
const alphaInput = ref(PRESETS[0]!.alpha);

function applyPreset(p: ChiPreset): void {
  mode.value = p.mode;
  obsText.value = p.obs;
  weightsText.value = p.weights;
  tableText.value = p.table;
  alphaInput.value = p.alpha;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.mode === mode.value &&
      p.obs === obsText.value.trim() &&
      p.weights === weightsText.value.trim() &&
      p.table === tableText.value.trim() &&
      Number(p.alpha) === Number(alphaInput.value.trim()),
  );
  return match?.key ?? "";
});

function parseNumbers(text: string): number[] | null {
  const cleaned = text.replace(/[，,、;；\s]+/g, " ").trim();
  if (!cleaned) return [];
  const out: number[] = [];
  for (const part of cleaned.split(" ")) {
    const v = Number(part);
    if (!Number.isFinite(v)) return null;
    out.push(v);
  }
  return out;
}

function parseTable(text: string): number[][] | null {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (lines.length === 0) return [];
  const rows: number[][] = [];
  for (const line of lines) {
    const nums = parseNumbers(line);
    if (nums === null) return null;
    rows.push(nums);
  }
  return rows;
}

function fmt(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

function fmtP(p: number): string {
  if (!Number.isFinite(p)) return "—";
  if (p < 0.0001) return "<0.0001";
  return p.toFixed(4);
}

function niceTicks(max: number, count = 4): number[] {
  if (!(max > 0)) return [0];
  const rawStep = max / count;
  const pow = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const candidates = [1, 2, 2.5, 5, 10].map((m) => m * pow);
  const step = candidates.find((c) => c >= rawStep) ?? candidates[candidates.length - 1]!;
  const out: number[] = [];
  for (let v = 0; v <= max + step * 1e-6; v += step) out.push(Number(v.toPrecision(10)));
  return out;
}

const view = computed<{ result: Chi2Result | null; error: string }>(() => {
  const alpha = Number(alphaInput.value.trim());
  if (!Number.isFinite(alpha)) return { result: null, error: t("tools.chi2-lab.invalid") };
  try {
    if (mode.value === "goodness") {
      const observed = parseNumbers(obsText.value);
      if (observed === null) return { result: null, error: t("tools.chi2-lab.invalid") };
      const weights = weightsText.value.trim() ? parseNumbers(weightsText.value) : undefined;
      if (weights === null) return { result: null, error: t("tools.chi2-lab.invalid") };
      const input: Chi2Input = { mode: "goodness", observed, expectedWeights: weights, alpha };
      return { result: solveChi2(input), error: "" };
    }
    const table = parseTable(tableText.value);
    if (table === null) return { result: null, error: t("tools.chi2-lab.invalid") };
    return { result: solveChi2({ mode: "independence", table, alpha }), error: "" };
  } catch {
    return { result: null, error: t("tools.chi2-lab.invalid") };
  }
});

const CHART = { W: 540, H: 270, left: 46, right: 16, top: 22, bottom: 44 };

const bars = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const n = r.cells.length;
  const plotW = CHART.W - CHART.left - CHART.right;
  const plotH = CHART.H - CHART.top - CHART.bottom;
  let maxV = 1;
  for (const c of r.cells) maxV = Math.max(maxV, c.observed, c.expected);
  maxV *= 1.15;
  const groupW = plotW / n;
  const barW = Math.min(26, Math.max(4, groupW * 0.3));
  const yOf = (v: number): number => CHART.top + (1 - v / maxV) * plotH;
  const items = r.cells.map((c, i) => {
    const center = CHART.left + groupW * (i + 0.5);
    const yObs = yOf(c.observed);
    const yExp = yOf(c.expected);
    return {
      i,
      xObs: center - barW - 1.5,
      yObs,
      hObs: Math.max(0, CHART.top + plotH - yObs),
      xExp: center + 1.5,
      yExp,
      hExp: Math.max(0, CHART.top + plotH - yExp),
      cx: center,
      label: r.mode === "goodness" ? String(i + 1) : `${c.row + 1},${c.col + 1}`,
    };
  });
  const ticks = niceTicks(maxV, 4).map((v) => ({ v, y: yOf(v) }));
  return { items, ticks, barW, plotW, plotH, maxV };
});

const cellLabel = (row: number, col: number): string =>
  view.value.result?.mode === "goodness" ? `${col + 1}` : `${row + 1},${col + 1}`;
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.chi2-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`chi-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.chi2-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.chi2-lab.hint") }}</p>

      <div class="chi-mode-row">
        <button
          id="chi-mode-goodness"
          type="button"
          class="hy-chip hy-chip--btn"
          :class="{ 'hy-chip--active': mode === 'goodness' }"
          @click="mode = 'goodness'"
        >
          {{ t("tools.chi2-lab.modes.goodness") }}
        </button>
        <button
          id="chi-mode-independence"
          type="button"
          class="hy-chip hy-chip--btn"
          :class="{ 'hy-chip--active': mode === 'independence' }"
          @click="mode = 'independence'"
        >
          {{ t("tools.chi2-lab.modes.independence") }}
        </button>
        <span class="chi-mode-spacer" />
        <label class="chi-alpha-label" for="chi-alpha">{{ t("tools.chi2-lab.fields.alpha") }}</label>
        <select id="chi-alpha" v-model="alphaInput" class="hy-input chi-alpha">
          <option v-for="a in ALPHAS" :key="a" :value="a">{{ a }}</option>
        </select>
      </div>

      <div v-if="mode === 'goodness'" class="chi-inputs">
        <div class="hy-field hy-field--plain">
          <label for="chi-obs">{{ t("tools.chi2-lab.fields.observed") }}</label>
          <textarea id="chi-obs" v-model="obsText" class="hy-textarea" rows="2" spellcheck="false" :placeholder="t('tools.chi2-lab.placeholders.observed')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="chi-weights">{{ t("tools.chi2-lab.fields.weights") }}</label>
          <textarea id="chi-weights" v-model="weightsText" class="hy-textarea" rows="2" spellcheck="false" :placeholder="t('tools.chi2-lab.placeholders.weights')" />
        </div>
      </div>
      <div v-else class="chi-inputs">
        <div class="hy-field hy-field--plain">
          <label for="chi-table">{{ t("tools.chi2-lab.fields.table") }}</label>
          <textarea id="chi-table" v-model="tableText" class="hy-textarea" rows="4" spellcheck="false" :placeholder="t('tools.chi2-lab.placeholders.table')" />
        </div>
      </div>

      <p v-if="view.error" id="chi-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && bars">
        <div class="chi-layout">
          <div class="chi-main">
            <div class="chi-chart-head">
              <span class="chi-sub">{{ t("tools.chi2-lab.labels.chartBars") }}</span>
              <span class="chi-legend">
                <span><i class="chi-box chi-box--obs" />{{ t("tools.chi2-lab.labels.legendObs") }}</span>
                <span><i class="chi-box chi-box--exp" />{{ t("tools.chi2-lab.labels.legendExp") }}</span>
              </span>
            </div>
            <svg id="chi-svg-bars" class="chi-svg" :viewBox="`0 0 ${CHART.W} ${CHART.H}`" role="img" :aria-label="t('tools.chi2-lab.labels.chartBars')">
              <line v-for="(tick, i) in bars.ticks" :key="`y${i}`" :x1="CHART.left" :y1="tick.y" :x2="CHART.W - CHART.right" :y2="tick.y" class="chi-grid" />
              <template v-for="item in bars.items" :key="`g${item.i}`">
                <rect :x="item.xObs" :y="item.yObs" :width="bars.barW" :height="item.hObs" rx="2" class="chi-bar-obs" />
                <rect :x="item.xExp" :y="item.yExp" :width="bars.barW" :height="item.hExp" rx="2" class="chi-bar-exp" />
                <text :x="item.cx" :y="CHART.H - 22" class="chi-tick" text-anchor="middle">{{ item.label }}</text>
              </template>
              <text v-for="(tick, i) in bars.ticks" :key="`yl${i}`" :x="CHART.left - 8" :y="tick.y + 4" class="chi-tick" text-anchor="end">{{ fmt(tick.v, tick.v < 10 ? 1 : 0) }}</text>
              <text :x="CHART.left + bars.plotW / 2" :y="CHART.H - 5" class="chi-ax" text-anchor="middle">{{ t("tools.chi2-lab.labels.axisCell") }}</text>
              <text :x="14" :y="CHART.top + bars.plotH / 2" class="chi-ax" text-anchor="middle" :transform="`rotate(-90 14 ${CHART.top + bars.plotH / 2})`">{{ t("tools.chi2-lab.labels.axisFreq") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.chi2-lab.notes.chart") }}</p>

            <h3 class="chi-sub">{{ t("tools.chi2-lab.labels.cellsTitle") }}</h3>
            <div class="chi-table-wrap">
              <table class="chi-table">
                <thead>
                  <tr>
                    <th>{{ t("tools.chi2-lab.labels.colCell") }}</th>
                    <th>{{ t("tools.chi2-lab.labels.colObs") }}</th>
                    <th>{{ t("tools.chi2-lab.labels.colExp") }}</th>
                    <th>{{ t("tools.chi2-lab.labels.colContr") }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="cell in view.result.cells" :key="`${cell.row}-${cell.col}`">
                    <td>{{ cellLabel(cell.row, cell.col) }}</td>
                    <td><span :id="`chi-obs-${cell.row * view.result.cols + cell.col}`">{{ fmt(cell.observed, 2) }}</span></td>
                    <td><span :id="`chi-exp-${cell.row * view.result.cols + cell.col}`">{{ fmt(cell.expected, 2) }}</span></td>
                    <td><span :id="`chi-con-${cell.row * view.result.cols + cell.col}`">{{ fmt(cell.contribution, 3) }}</span></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p class="hy-note">{{ t("tools.chi2-lab.notes.readout") }}</p>
          </div>

          <div class="chi-side">
            <h3 class="chi-sub">{{ t("tools.chi2-lab.labels.groupStats") }}</h3>
            <dl class="hy-kv chi-kv">
              <dt>{{ t("tools.chi2-lab.labels.chi2") }}</dt>
              <dd><span id="chi-stat" class="hy-code">{{ fmt(view.result.chi2, 4) }}</span></dd>
              <dt>{{ t("tools.chi2-lab.labels.df") }}</dt>
              <dd><span id="chi-df" class="hy-code">{{ view.result.df }}</span></dd>
              <dt>{{ t("tools.chi2-lab.labels.pValue") }}</dt>
              <dd><span id="chi-p" class="hy-code">{{ fmtP(view.result.pValue) }}</span></dd>
              <dt>{{ t("tools.chi2-lab.labels.critical") }}</dt>
              <dd><span id="chi-crit" class="hy-code">{{ fmt(view.result.critical, 4) }}</span></dd>
              <dt>{{ t("tools.chi2-lab.labels.decision") }}</dt>
              <dd>
                <span id="chi-decision" class="hy-code" :class="view.result.reject ? 'chi-dec--reject' : 'chi-dec--retain'">
                  {{ t(view.result.reject ? "tools.chi2-lab.labels.reject" : "tools.chi2-lab.labels.retain") }}
                </span>
              </dd>
            </dl>
            <h3 class="chi-sub">{{ t("tools.chi2-lab.labels.groupMore") }}</h3>
            <dl class="hy-kv chi-kv">
              <dt>{{ t("tools.chi2-lab.labels.total") }}</dt>
              <dd><span id="chi-total" class="hy-code">{{ fmt(view.result.total, 2) }}</span></dd>
              <dt>{{ t("tools.chi2-lab.labels.minExpected") }}</dt>
              <dd><span id="chi-minexp" class="hy-code">{{ fmt(view.result.minExpected, 2) }}</span></dd>
              <dt v-if="view.result.cramersV !== null">{{ t("tools.chi2-lab.labels.cramersV") }}</dt>
              <dd v-if="view.result.cramersV !== null"><span id="chi-v" class="hy-code">{{ fmt(view.result.cramersV, 4) }}</span></dd>
              <template v-if="view.result.yatesChi2 !== null">
                <dt>{{ t("tools.chi2-lab.labels.yatesChi2") }}</dt>
                <dd><span id="chi-yates" class="hy-code">{{ fmt(view.result.yatesChi2, 4) }}</span></dd>
                <dt>{{ t("tools.chi2-lab.labels.yatesP") }}</dt>
                <dd><span id="chi-yates-p" class="hy-code">{{ fmtP(view.result.yatesP ?? 1) }}</span></dd>
              </template>
            </dl>
            <p v-if="view.result.smallExpected" id="chi-small-warn" class="hy-note chi-warn">{{ t("tools.chi2-lab.notes.smallExpected") }}</p>
            <p class="hy-note">{{ t("tools.chi2-lab.notes.basic") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.chi-mono {
  font-family: var(--hy-mono);
}
.chi-mode-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 4px 0 10px;
}
.chi-mode-spacer {
  flex: 1 1 auto;
}
.chi-alpha-label {
  font-size: 12.5px;
  color: var(--hy-muted);
}
.chi-alpha {
  width: 92px;
  font-family: var(--hy-mono);
}
.chi-inputs {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 10px 14px;
}
.chi-inputs textarea {
  width: 100%;
  min-height: 78px;
  resize: vertical;
}
.chi-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.chi-main {
  flex: 1 1 440px;
  min-width: 270px;
}
.chi-side {
  flex: 0 0 236px;
  min-width: 208px;
}
.chi-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.chi-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 10px 0 4px;
}
.chi-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.chi-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.chi-bar-obs {
  fill: #2563eb;
}
.chi-bar-exp {
  fill: #f59e0b;
}
.chi-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.chi-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.chi-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.chi-box {
  display: inline-block;
  width: 10px;
  height: 10px;
  margin-right: 4px;
  vertical-align: middle;
  border-radius: 2px;
}
.chi-box--obs {
  background: #2563eb;
}
.chi-box--exp {
  background: #f59e0b;
}
.chi-table-wrap {
  overflow-x: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
}
.chi-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
  font-family: var(--hy-mono);
}
.chi-table th,
.chi-table td {
  padding: 5px 8px;
  text-align: right;
  border-bottom: 1px solid var(--hy-border);
  white-space: nowrap;
}
.chi-table th:first-child,
.chi-table td:first-child {
  text-align: left;
}
.chi-table th {
  color: var(--hy-muted);
  font-weight: 600;
  background: var(--hy-surface-2);
}
.chi-table tr:last-child td {
  border-bottom: 0;
}
.chi-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.chi-kv dt {
  font-size: 12.5px;
}
.chi-kv dd {
  font-size: 13px;
}
.chi-kv dt,
.chi-kv dd {
  white-space: nowrap;
}
.chi-dec--reject {
  color: #b91c1c;
}
.chi-dec--retain {
  color: #047857;
}
.chi-warn {
  color: #b45309;
}
</style>
