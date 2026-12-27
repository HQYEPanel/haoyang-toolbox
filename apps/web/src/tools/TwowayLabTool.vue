<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solveTwoWay, type TwoWayResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface TwPreset {
  key: "interaction" | "additive" | "similar" | "single";
  text: string;
}

const PRESETS: TwPreset[] = [
  { key: "interaction", text: "10 11 9 ; 14 15 13\n12 13 11 ; 22 23 21" },
  { key: "additive", text: "10 11 9 ; 20 21 19\n16 17 15 ; 26 27 25" },
  { key: "similar", text: "50 52 49 ; 51 50 53\n52 50 51 ; 50 52 51" },
  { key: "single", text: "10 ; 15 ; 12\n18 ; 21 ; 25" },
];

const dataText = ref(PRESETS[0]!.text);
const alphaInput = ref("0.05");

function applyPreset(p: TwPreset): void {
  dataText.value = p.text;
  alphaInput.value = "0.05";
}

const activePreset = computed(() => PRESETS.find((p) => p.text === dataText.value)?.key ?? "");

function fmt(value: number | null, digits = 3): string {
  if (value === null || !Number.isFinite(value)) return "—";
  if (value !== 0 && Math.abs(value) < 0.0005) {
    return value.toExponential(2);
  }
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

function parseGrid(text: string): number[][][] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) throw new Error("input");
  const grid = lines.map((line) =>
    line.split(/[;；|]/).map((cell) =>
      cell
        .trim()
        .split(/[\s,，]+/)
        .filter((x) => x.length > 0)
        .map((x) => Number(x)),
    ),
  );
  for (const row of grid) {
    for (const cell of row) {
      if (cell.length === 0 || cell.some((v) => !Number.isFinite(v))) throw new Error("input");
    }
  }
  return grid;
}

const view = computed<{ result: TwoWayResult | null; error: string }>(() => {
  const alpha = Number(alphaInput.value.trim());
  if (!Number.isFinite(alpha)) return { result: null, error: t("tools.twoway-lab.invalid") };
  try {
    const grid = parseGrid(dataText.value);
    return { result: solveTwoWay({ grid, alpha }), error: "" };
  } catch {
    return { result: null, error: t("tools.twoway-lab.invalid") };
  }
});

const LINE_COLORS = ["#2563eb", "#dc2626", "#059669", "#7c3aed"];

const PLOT = { W: 520, H: 280, left: 50, right: 26, top: 18, bottom: 36 };

const plot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = PLOT.W - PLOT.left - PLOT.right;
  const plotH = PLOT.H - PLOT.top - PLOT.bottom;
  let yMin = Infinity;
  let yMax = -Infinity;
  for (const row of r.cellMeans) {
    for (const v of row) {
      yMin = Math.min(yMin, v);
      yMax = Math.max(yMax, v);
    }
  }
  const pad = Math.max((yMax - yMin) * 0.15, 0.5);
  yMin -= pad;
  yMax += pad;
  const xOf = (i: number): number =>
    PLOT.left + (r.a === 1 ? 0.5 : i / (r.a - 1)) * plotW;
  const yOf = (v: number): number => PLOT.top + ((yMax - v) / (yMax - yMin)) * plotH;
  const lines = r.interaction.map((series, j) => ({
    bLevel: j,
    color: LINE_COLORS[j % LINE_COLORS.length]!,
    d: series.values
      .map((pt, i) => `${i === 0 ? "M" : "L"}${xOf(pt.aLevel).toFixed(2)},${yOf(pt.mean).toFixed(2)}`)
      .join(" "),
    points: series.values.map((pt) => ({ x: xOf(pt.aLevel), y: yOf(pt.mean), mean: pt.mean })),
  }));
  const yTicks: { v: number; y: number }[] = [];
  const rawStep = (yMax - yMin) / 4;
  const pow = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((c) => c >= rawStep) ?? 10 * pow;
  for (let v = Math.ceil(yMin / step) * step; v <= yMax + 1e-9; v += step) {
    yTicks.push({ v, y: yOf(v) });
  }
  return {
    lines,
    grandY: yOf(r.grandMean),
    xTicks: Array.from({ length: r.a }, (_, i) => ({ i, x: xOf(i) })),
    yTicks,
    plotW,
    plotH,
  };
});

function concl(key: "A" | "B" | "AB"): string {
  const r = view.value.result;
  if (!r) return "—";
  if (key === "A") return t(r.rejectA ? "tools.twoway-lab.labels.sig" : "tools.twoway-lab.labels.notSig");
  if (key === "B") return t(r.rejectB ? "tools.twoway-lab.labels.sig" : "tools.twoway-lab.labels.notSig");
  if (r.rejectAB === null) return t("tools.twoway-lab.labels.notTested");
  return t(r.rejectAB ? "tools.twoway-lab.labels.sig" : "tools.twoway-lab.labels.notSig");
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.twoway-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`tw-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.twoway-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.twoway-lab.hint") }}</p>

      <div class="tw-inputs">
        <div class="hy-field hy-field--plain tw-data-field">
          <label for="tw-data">{{ t("tools.twoway-lab.fields.data") }}</label>
          <textarea id="tw-data" v-model="dataText" class="hy-textarea tw-mono" rows="3" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tw-alpha">{{ t("tools.twoway-lab.fields.alpha") }}</label>
          <select id="tw-alpha" v-model="alphaInput" class="hy-input tw-mono">
            <option value="0.01">0.01</option>
            <option value="0.05">0.05</option>
            <option value="0.10">0.10</option>
          </select>
        </div>
      </div>

      <p v-if="view.error" id="tw-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && plot">
        <div class="tw-layout">
          <div class="tw-main">
            <div class="tw-chart-head">
              <span class="tw-sub">{{ t("tools.twoway-lab.labels.chartInteraction") }}</span>
              <span class="tw-legend">
                <span v-for="j in view.result.b" :key="j">
                  <i class="tw-swatch" :style="{ background: LINE_COLORS[(j - 1) % LINE_COLORS.length] }" />B{{ j }}
                </span>
              </span>
            </div>
            <svg id="tw-svg-interaction" class="tw-svg" :viewBox="`0 0 ${PLOT.W} ${PLOT.H}`" role="img" :aria-label="t('tools.twoway-lab.labels.chartInteraction')">
              <line v-for="(tick, i) in plot.yTicks" :key="`ty${i}`" :x1="PLOT.left" :y1="tick.y" :x2="PLOT.W - PLOT.right" :y2="tick.y" class="tw-grid" />
              <line :x1="PLOT.left" :y1="plot.grandY" :x2="PLOT.W - PLOT.right" :y2="plot.grandY" class="tw-grand" />
              <path v-for="line in plot.lines" :key="line.bLevel" :d="line.d" class="tw-line" :stroke="line.color" fill="none" />
              <template v-for="(line, li) in plot.lines" :key="`tg${li}`">
                <circle v-for="(pt, pi) in line.points" :key="`pt${li}-${pi}`" :cx="pt.x" :cy="pt.y" r="3.4" :fill="line.color" />
              </template>
              <text v-for="tick in plot.xTicks" :key="`tx${tick.i}`" :x="tick.x" :y="PLOT.H - 16" class="tw-tick" text-anchor="middle">A{{ tick.i + 1 }}</text>
              <text v-for="(tick, i) in plot.yTicks" :key="`tyl${i}`" :x="PLOT.left - 7" :y="tick.y + 3" class="tw-tick" text-anchor="end">{{ fmt(tick.v, 1) }}</text>
              <text :x="PLOT.left + plot.plotW / 2" :y="PLOT.H - 3" class="tw-ax" text-anchor="middle">{{ t("tools.twoway-lab.labels.axisLevelA") }}</text>
              <text :x="12" :y="PLOT.top + plot.plotH / 2" class="tw-ax" text-anchor="middle" :transform="`rotate(-90 12 ${PLOT.top + plot.plotH / 2})`">{{ t("tools.twoway-lab.labels.axisMean") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.twoway-lab.notes.interaction") }}</p>

            <h3 class="tw-sub">{{ t("tools.twoway-lab.labels.tableTitle") }}</h3>
            <div class="tw-table-wrap">
              <table class="tw-table">
                <thead>
                  <tr>
                    <th>{{ t("tools.twoway-lab.labels.colSource") }}</th>
                    <th>SS</th>
                    <th>df</th>
                    <th>MS</th>
                    <th>F</th>
                    <th>p</th>
                    <th>η²</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="s in view.result.sources" :key="s.key">
                    <td>{{ t(`tools.twoway-lab.labels.src${s.key === "error" ? "Error" : s.key}`) }}</td>
                    <td><span :id="`tw-${s.key}-ss`">{{ fmt(s.ss, 3) }}</span></td>
                    <td><span :id="`tw-${s.key}-df`">{{ s.df }}</span></td>
                    <td><span :id="`tw-${s.key}-ms`">{{ fmt(s.ms, 3) }}</span></td>
                    <td><span :id="`tw-${s.key}-f`">{{ fmt(s.f, 3) }}</span></td>
                    <td><span :id="`tw-${s.key}-p`">{{ fmt(s.p, 4) }}</span></td>
                    <td><span :id="`tw-${s.key}-eta`">{{ fmt(s.eta2, 3) }}</span></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p class="hy-note">{{ t("tools.twoway-lab.notes.readout") }}</p>
          </div>

          <div class="tw-side">
            <h3 class="tw-sub">{{ t("tools.twoway-lab.labels.groupDesign") }}</h3>
            <dl class="hy-kv tw-kv">
              <dt>{{ t("tools.twoway-lab.labels.levelsA") }}</dt>
              <dd><span id="tw-a" class="hy-code">{{ view.result.a }}</span></dd>
              <dt>{{ t("tools.twoway-lab.labels.levelsB") }}</dt>
              <dd><span id="tw-b" class="hy-code">{{ view.result.b }}</span></dd>
              <dt>{{ t("tools.twoway-lab.labels.reps") }}</dt>
              <dd><span id="tw-r" class="hy-code">{{ view.result.r }}</span></dd>
              <dt>{{ t("tools.twoway-lab.labels.totalN") }}</dt>
              <dd><span id="tw-n" class="hy-code">{{ view.result.totalN }}</span></dd>
              <dt>{{ t("tools.twoway-lab.labels.grandMean") }}</dt>
              <dd><span id="tw-gm" class="hy-code">{{ fmt(view.result.grandMean, 3) }}</span></dd>
            </dl>

            <h3 class="tw-sub">{{ t("tools.twoway-lab.labels.groupConclusion") }}</h3>
            <dl class="hy-kv tw-kv">
              <dt>{{ t("tools.twoway-lab.labels.srcA") }}</dt>
              <dd>
                <span id="tw-concl-a" class="hy-code" :class="view.result.rejectA ? 'tw-sig' : 'tw-ns'">{{ concl("A") }}</span>
              </dd>
              <dt>{{ t("tools.twoway-lab.labels.srcB") }}</dt>
              <dd>
                <span id="tw-concl-b" class="hy-code" :class="view.result.rejectB ? 'tw-sig' : 'tw-ns'">{{ concl("B") }}</span>
              </dd>
              <dt>{{ t("tools.twoway-lab.labels.srcAB") }}</dt>
              <dd>
                <span id="tw-concl-ab" class="hy-code" :class="view.result.rejectAB === true ? 'tw-sig' : 'tw-ns'">{{ concl("AB") }}</span>
              </dd>
            </dl>

            <h3 class="tw-sub">{{ t("tools.twoway-lab.labels.cellMeans") }}</h3>
            <div class="tw-table-wrap">
              <table class="tw-table tw-table--small">
                <thead>
                  <tr>
                    <th>{{ t("tools.twoway-lab.labels.colCell") }}</th>
                    <th v-for="j in view.result.b" :key="j">B{{ j }}</th>
                    <th>{{ t("tools.twoway-lab.labels.colMean") }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(row, i) in view.result.cellMeans" :key="i">
                    <td>A{{ i + 1 }}</td>
                    <td v-for="(m, j) in row" :key="j">{{ fmt(m, 2) }}</td>
                    <td><span :id="`tw-amean-${i + 1}`">{{ fmt(view.result.aMeans[i]!, 2) }}</span></td>
                  </tr>
                  <tr>
                    <td>{{ t("tools.twoway-lab.labels.colMean") }}</td>
                    <td v-for="(m, j) in view.result.bMeans" :key="j">{{ fmt(m, 2) }}</td>
                    <td>{{ fmt(view.result.grandMean, 2) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p class="hy-note">{{ t("tools.twoway-lab.notes.design") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.tw-mono {
  font-family: var(--hy-mono);
}
.tw-inputs {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: flex-start;
}
.tw-data-field {
  flex: 1 1 360px;
  min-width: 240px;
}
.tw-data-field textarea {
  width: 100%;
  min-height: 74px;
  resize: vertical;
}
.tw-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
  margin-top: 10px;
}
.tw-main {
  flex: 1 1 420px;
  min-width: 270px;
}
.tw-side {
  flex: 0 0 252px;
  min-width: 220px;
}
.tw-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 4px 0 5px;
}
.tw-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 10px 0 4px;
}
.tw-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.tw-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.tw-grand {
  stroke: #78716c;
  stroke-width: 1.1;
  stroke-dasharray: 5 4;
}
.tw-line {
  stroke-width: 2;
  stroke-linejoin: round;
}
.tw-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.tw-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.tw-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.tw-swatch {
  display: inline-block;
  width: 14px;
  height: 3px;
  border-radius: 2px;
  margin-right: 4px;
  vertical-align: middle;
}
.tw-table-wrap {
  overflow-x: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
}
.tw-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
}
.tw-table th,
.tw-table td {
  padding: 5px 8px;
  text-align: right;
  border-bottom: 1px solid var(--hy-border);
  white-space: nowrap;
}
.tw-table th:first-child,
.tw-table td:first-child {
  text-align: left;
}
.tw-table th {
  color: var(--hy-muted);
  font-weight: 600;
  background: var(--hy-surface-2);
}
.tw-table tbody td:nth-child(n + 2) {
  font-family: var(--hy-mono);
}
.tw-table tr:last-child td {
  border-bottom: 0;
}
.tw-table--small {
  font-size: 12px;
}
.tw-table--small th,
.tw-table--small td {
  padding: 4px 6px;
}
.tw-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.tw-kv dt {
  font-size: 12.5px;
}
.tw-kv dd {
  font-size: 13px;
}
.tw-kv dt,
.tw-kv dd {
  white-space: nowrap;
}
.tw-sig {
  color: #b91c1c;
  font-weight: 600;
}
.tw-ns {
  color: #047857;
}
</style>
