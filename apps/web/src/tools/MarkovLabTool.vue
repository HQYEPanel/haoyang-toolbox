<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solveMarkov, type MarkovResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface Cell {
  value: string;
}

type PresetKey = "weather" | "machine" | "cycle" | "absorbing" | "walk4";

interface MkPreset {
  matrix: string[][];
  initial: string[];
  steps: string;
}

const PRESET_KEYS: PresetKey[] = ["weather", "machine", "cycle", "absorbing", "walk4"];

const PRESETS: Record<PresetKey, MkPreset> = {
  weather: {
    matrix: [
      ["0.9", "0.1"],
      ["0.2", "0.8"],
    ],
    initial: ["1", "0"],
    steps: "30",
  },
  machine: {
    matrix: [
      ["0.9", "0.08", "0.02"],
      ["0.1", "0.7", "0.2"],
      ["0.2", "0.2", "0.6"],
    ],
    initial: ["0", "0", "1"],
    steps: "30",
  },
  cycle: {
    matrix: [
      ["0", "1"],
      ["1", "0"],
    ],
    initial: ["1", "0"],
    steps: "10",
  },
  absorbing: {
    matrix: [
      ["1", "0", "0"],
      ["0", "1", "0"],
      ["0.4", "0.6", "0"],
    ],
    initial: ["0", "0", "1"],
    steps: "10",
  },
  walk4: {
    matrix: [
      ["0.5", "0.5", "0", "0"],
      ["0.2", "0.6", "0.2", "0"],
      ["0", "0.2", "0.6", "0.2"],
      ["0", "0", "0.5", "0.5"],
    ],
    initial: ["1", "0", "0", "0"],
    steps: "40",
  },
};

const matrixCells = ref<Cell[][]>([]);
const initialCells = ref<Cell[]>([]);
const stepsInput = ref("30");

function applyPreset(key: PresetKey): void {
  const preset = PRESETS[key];
  matrixCells.value = preset.matrix.map((row) => row.map((v) => ({ value: v })));
  initialCells.value = preset.initial.map((v) => ({ value: v }));
  stepsInput.value = preset.steps;
}

applyPreset("weather");

const activePreset = computed(() => {
  for (const key of PRESET_KEYS) {
    const preset = PRESETS[key];
    if (preset.steps !== stepsInput.value.trim()) continue;
    if (preset.initial.length !== initialCells.value.length) continue;
    if (preset.matrix.length !== matrixCells.value.length) continue;
    const initOk = preset.initial.every((v, i) => v === initialCells.value[i]?.value.trim());
    const matOk = preset.matrix.every((row, i) => row.every((v, j) => v === matrixCells.value[i]?.[j]?.value.trim()));
    if (initOk && matOk) return key;
  }
  return "";
});

function readNumber(text: string): number | null {
  const value = text.trim();
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function fmt(value: number, digits = 4): string {
  if (!Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

interface MkView {
  error: string;
  result: MarkovResult | null;
}

const view = computed<MkView>(() => {
  try {
    const matrix = matrixCells.value.map((row) =>
      row.map((cell) => {
        const v = readNumber(cell.value);
        if (v === null) throw new Error("input");
        return v;
      }),
    );
    const initial = initialCells.value.map((cell) => {
      const v = readNumber(cell.value);
      if (v === null) throw new Error("input");
      return v;
    });
    const steps = readNumber(stepsInput.value);
    if (steps === null) throw new Error("input");
    return { error: "", result: solveMarkov({ matrix, initial, steps }) };
  } catch {
    return { error: t("tools.markov-lab.invalid"), result: null };
  }
});

const COLORS = ["#2563eb", "#dc2626", "#059669", "#d97706", "#7c3aed"];

function stateName(i: number): string {
  return t("tools.markov-lab.labels.state", { n: i + 1 });
}

const HIST = { W: 560, H: 280, left: 50, right: 16, top: 16, bottom: 42 };

const histPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const n = r.states;
  const total = r.steps;
  const plotW = HIST.W - HIST.left - HIST.right;
  const plotH = HIST.H - HIST.top - HIST.bottom;
  const xOf = (step: number): number => HIST.left + (step / total) * plotW;
  const yOf = (prob: number): number => HIST.top + (1 - Math.min(1, Math.max(0, prob))) * plotH;
  const series = Array.from({ length: n }, (_, s) => ({
    index: s,
    color: COLORS[s % COLORS.length]!,
    path: r.history
      .map((pt, i) => `${i === 0 ? "M" : "L"}${xOf(pt.step).toFixed(2)},${yOf(pt.distribution[s]!).toFixed(2)}`)
      .join(""),
    stationary: r.stationary ? { y: yOf(r.stationary[s]!), color: COLORS[s % COLORS.length]! } : null,
  }));
  const stepTick = Math.max(1, Math.ceil(total / 6));
  const stepTicks: number[] = [];
  for (let s = 0; s <= total; s += stepTick) stepTicks.push(s);
  if (stepTicks[stepTicks.length - 1] !== total) stepTicks.push(total);
  return {
    series,
    hasStationary: r.stationary !== null,
    xTicks: stepTicks.map((step) => ({ step, x: xOf(step) })),
    yTicks: [0, 0.25, 0.5, 0.75, 1].map((value) => ({ value, y: yOf(value) })),
    plotW,
    plotH,
  };
});

const barPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const n = r.states;
  const rowH = 40;
  const top = 12;
  const width = 560;
  const trackX = 68;
  const trackW = 320;
  const height = top * 2 + n * rowH;
  const rows = Array.from({ length: n }, (_, s) => {
    const prob = Math.min(1, Math.max(0, r.final[s]!));
    return {
      index: s,
      y: top + s * rowH,
      width: trackW * prob,
      pct: prob * 100,
      color: COLORS[s % COLORS.length]!,
    };
  });
  return { width, height, trackX, trackW, rowH, rows };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.markov-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="key in PRESET_KEYS"
            :id="`mk-preset-${key}`"
            :key="key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === key }"
            @click="applyPreset(key)"
          >
            {{ t(`tools.markov-lab.presets.${key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.markov-lab.hint") }}</p>

      <p v-if="view.error" id="mk-error" class="hy-error" role="alert">{{ view.error }}</p>

      <div class="mk-layout">
        <div class="mk-main">
          <template v-if="view.result && histPlot && barPlot">
            <div class="mk-card">
              <div class="mk-chart-head">
                <span class="mk-sub">{{ t("tools.markov-lab.labels.historyChart") }}</span>
                <span class="mk-legend">
                  <span v-for="s in histPlot.series" :key="s.index">
                    <i class="mk-swatch" :style="{ background: s.color }" />{{ stateName(s.index) }}
                  </span>
                  <span v-if="histPlot.hasStationary"><i class="mk-swatch mk-swatch--dash" />{{ t("tools.markov-lab.labels.stationaryLine") }}</span>
                </span>
              </div>
              <svg id="mk-svg-history" class="mk-svg" :viewBox="`0 0 ${HIST.W} ${HIST.H}`" role="img" :aria-label="t('tools.markov-lab.labels.historyChart')">
                <line v-for="(tick, i) in histPlot.yTicks" :key="`hy${i}`" :x1="HIST.left" :y1="tick.y" :x2="HIST.W - HIST.right" :y2="tick.y" class="mk-grid" />
                <line v-for="(tick, i) in histPlot.xTicks" :key="`hx${i}`" :x1="tick.x" :y1="HIST.top" :x2="tick.x" :y2="HIST.H - HIST.bottom" class="mk-grid" />
                <template v-for="s in histPlot.series" :key="`st${s.index}`">
                  <line
                    v-if="s.stationary"
                    :x1="HIST.left"
                    :y1="s.stationary.y"
                    :x2="HIST.W - HIST.right"
                    :y2="s.stationary.y"
                    class="mk-stationary-line"
                    :stroke="s.stationary.color"
                  />
                  <path :d="s.path" class="mk-curve" fill="none" :stroke="s.color" />
                </template>
                <text v-for="(tick, i) in histPlot.yTicks" :key="`hyl${i}`" :x="HIST.left - 7" :y="tick.y + 4" class="mk-tick" text-anchor="end">{{ tick.value }}</text>
                <text v-for="(tick, i) in histPlot.xTicks" :key="`hxl${i}`" :x="tick.x" :y="HIST.H - 20" class="mk-tick" text-anchor="middle">{{ tick.step }}</text>
                <text :x="HIST.left + histPlot.plotW / 2" :y="HIST.H - 5" class="mk-ax" text-anchor="middle">{{ t("tools.markov-lab.labels.axisStep") }}</text>
                <text :x="13" :y="HIST.top + histPlot.plotH / 2" class="mk-ax" text-anchor="middle" :transform="`rotate(-90 13 ${HIST.top + histPlot.plotH / 2})`">{{ t("tools.markov-lab.labels.axisProb") }}</text>
              </svg>
              <p class="hy-note">{{ t("tools.markov-lab.notes.history") }}</p>
            </div>

            <div class="mk-card">
              <div class="mk-chart-head">
                <span class="mk-sub">{{ t("tools.markov-lab.labels.barsChart") }}</span>
              </div>
              <svg id="mk-svg-bars" class="mk-svg mk-svg--bars" :viewBox="`0 0 ${barPlot.width} ${barPlot.height}`" role="img" :aria-label="t('tools.markov-lab.labels.barsChart')">
                <template v-for="row in barPlot.rows" :key="row.index">
                  <text :x="8" :y="row.y + 21" class="mk-bar-label">{{ stateName(row.index) }}</text>
                  <rect :x="barPlot.trackX" :y="row.y + 7" :width="barPlot.trackW" height="18" rx="4" class="mk-bar-track" />
                  <rect
                    :id="`mk-bar-${row.index}`"
                    :x="barPlot.trackX"
                    :y="row.y + 7"
                    :width="row.width"
                    height="18"
                    rx="4"
                    class="mk-bar"
                    :fill="row.color"
                  />
                  <text :x="barPlot.trackX + barPlot.trackW + 12" :y="row.y + 21" class="mk-bar-pct">{{ fmt(row.pct, 2) }}%</text>
                </template>
              </svg>
            </div>
          </template>
          <div v-else class="mk-card">
            <p class="hy-note">{{ t("tools.markov-lab.labels.fixHint") }}</p>
          </div>
        </div>

        <div class="mk-side">
          <div class="mk-card">
            <h3 class="mk-sub">{{ t("tools.markov-lab.labels.editor") }}</h3>
            <div class="mk-table-wrap">
              <table id="mk-matrix" class="mk-matrix">
                <thead>
                  <tr>
                    <th>{{ t("tools.markov-lab.labels.fromTo") }}</th>
                    <th v-for="(_, j) in matrixCells[0] ?? []" :key="j" class="mk-col-head">{{ stateName(j) }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(row, i) in matrixCells" :key="i">
                    <th class="mk-row-head">{{ stateName(i) }}</th>
                    <td v-for="(cell, j) in row" :key="j">
                      <input
                        :id="`mk-p-${i}-${j}`"
                        v-model="cell.value"
                        class="hy-input mk-cell mk-mono"
                        type="text"
                        inputmode="decimal"
                        autocomplete="off"
                        spellcheck="false"
                        :aria-label="`${t('tools.markov-lab.labels.probability')} ${stateName(i)} → ${stateName(j)}`"
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div class="mk-init-row">
              <span class="mk-row-head">{{ t("tools.markov-lab.labels.initial") }}</span>
              <div class="mk-init-cells">
                <input
                  v-for="(cell, i) in initialCells"
                  :id="`mk-init-${i}`"
                  :key="i"
                  v-model="cell.value"
                  class="hy-input mk-cell mk-mono"
                  type="text"
                  inputmode="decimal"
                  autocomplete="off"
                  spellcheck="false"
                  :aria-label="`${t('tools.markov-lab.labels.initial')} ${stateName(i)}`"
                />
              </div>
            </div>
            <div class="hy-field hy-field--plain mk-steps-field">
              <label for="mk-steps">{{ t("tools.markov-lab.fields.steps") }}</label>
              <input id="mk-steps" v-model="stepsInput" class="hy-input mk-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
            </div>
            <p class="hy-note">{{ t("tools.markov-lab.notes.editor") }}</p>
          </div>

          <div v-if="view.result" class="mk-card">
            <h3 class="mk-sub">{{ t("tools.markov-lab.labels.summary") }}</h3>
            <p id="mk-uniq" class="mk-badge" :class="view.result.uniqueStationary ? 'mk-badge--ok' : 'mk-badge--warn'">
              {{ view.result.uniqueStationary ? t("tools.markov-lab.labels.uniqueYes") : t("tools.markov-lab.labels.uniqueNo") }}
            </p>
            <dl class="hy-kv mk-kv">
              <dt>{{ t("tools.markov-lab.labels.irreducible") }}</dt>
              <dd><span id="mk-irr" class="hy-code">{{ view.result.irreducible ? t("tools.markov-lab.labels.irrYes") : t("tools.markov-lab.labels.irrNo") }}</span></dd>
              <dt>{{ t("tools.markov-lab.labels.period") }}</dt>
              <dd>
                <span id="mk-period" class="hy-code">
                  {{ view.result.period === null ? "—" : view.result.periodic ? t("tools.markov-lab.labels.periodicAt", { n: view.result.period }) : t("tools.markov-lab.labels.aperiodic") }}
                </span>
              </dd>
              <dt>{{ t("tools.markov-lab.labels.converged") }}</dt>
              <dd>
                <span id="mk-conv" class="hy-code">
                  {{ view.result.convergedAt !== null ? t("tools.markov-lab.labels.convergedAt", { n: view.result.convergedAt }) : t("tools.markov-lab.labels.notConverged") }}
                </span>
              </dd>
            </dl>
            <table class="mk-state-table">
              <thead>
                <tr>
                  <th>{{ t("tools.markov-lab.labels.stateCol") }}</th>
                  <th>{{ t("tools.markov-lab.labels.finalCol") }}</th>
                  <th>{{ t("tools.markov-lab.labels.stationaryCol") }}</th>
                  <th>{{ t("tools.markov-lab.labels.returnCol") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(_, i) in view.result.final" :key="i">
                  <td>{{ stateName(i) }}</td>
                  <td><span :id="`mk-final-${i}`" class="hy-code">{{ fmt(view.result.final[i]!, 4) }}</span></td>
                  <td><span :id="`mk-pi-${i}`" class="hy-code">{{ view.result.stationary ? fmt(view.result.stationary[i]!, 4) : "—" }}</span></td>
                  <td><span :id="`mk-return-${i}`" class="hy-code">{{ view.result.returnTimes ? fmt(view.result.returnTimes[i]!, 3) : "—" }}</span></td>
                </tr>
              </tbody>
            </table>
            <p class="hy-note">{{ t("tools.markov-lab.notes.summary") }}</p>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.mk-mono {
  font-family: var(--hy-mono);
}
.mk-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.mk-main {
  flex: 1 1 480px;
  min-width: 280px;
}
.mk-side {
  flex: 0 0 300px;
  min-width: 260px;
}
.mk-card {
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  padding: 10px 12px;
  margin-bottom: 12px;
  background: var(--hy-surface-2);
}
.mk-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 5px;
}
.mk-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 6px;
}
.mk-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface);
  display: block;
}
.mk-svg--bars {
  border: none;
  background: transparent;
}
.mk-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.mk-curve {
  stroke-width: 2.1;
  stroke-linejoin: round;
}
.mk-stationary-line {
  stroke-width: 1;
  stroke-dasharray: 5 4;
  opacity: 0.6;
}
.mk-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.mk-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.mk-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
}
.mk-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.mk-swatch {
  width: 14px;
  height: 4px;
  border-radius: 2px;
  display: inline-block;
}
.mk-swatch--dash {
  background: repeating-linear-gradient(90deg, #94a3b8 0 4px, transparent 4px 7px);
}
.mk-bar-label {
  font-size: 11px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.mk-bar-track {
  fill: var(--hy-border);
  opacity: 0.45;
}
.mk-bar-pct {
  font-size: 11px;
  fill: var(--hy-text, inherit);
  font-family: var(--hy-mono);
}
.mk-table-wrap {
  overflow-x: auto;
}
.mk-matrix {
  border-collapse: separate;
  border-spacing: 4px;
  margin: 0 auto 6px;
}
.mk-matrix th {
  font-size: 11px;
  color: var(--hy-muted);
  font-weight: 600;
}
.mk-col-head,
.mk-row-head {
  font-family: var(--hy-mono);
  white-space: nowrap;
  text-align: right;
  font-size: 11.5px;
}
.mk-cell {
  width: 52px;
  min-width: 44px;
  padding: 4px 3px;
  text-align: center;
  font-size: 12px;
}
.mk-init-row {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 4px 0 8px;
}
.mk-init-cells {
  display: flex;
  gap: 4px;
}
.mk-steps-field {
  max-width: 180px;
}
.mk-badge {
  display: inline-block;
  font-size: 12.5px;
  padding: 4px 10px;
  border-radius: 8px;
  margin: 0 0 8px;
  border: 1px solid var(--hy-border);
}
.mk-badge--ok {
  color: #047857;
  border-color: #059669;
  background: rgba(5, 150, 105, 0.08);
}
.mk-badge--warn {
  color: #b45309;
  border-color: #d97706;
  background: rgba(217, 119, 6, 0.08);
}
.mk-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.mk-state-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
  margin-bottom: 6px;
}
.mk-state-table th,
.mk-state-table td {
  border-bottom: 1px solid var(--hy-border);
  padding: 4px 3px;
  text-align: right;
  white-space: nowrap;
}
.mk-state-table th:first-child,
.mk-state-table td:first-child {
  text-align: left;
  font-family: var(--hy-mono);
}
.mk-state-table th {
  color: var(--hy-muted);
  font-weight: 600;
  font-size: 11px;
}
@media (max-width: 640px) {
  .mk-layout {
    flex-direction: column;
  }
  .mk-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
