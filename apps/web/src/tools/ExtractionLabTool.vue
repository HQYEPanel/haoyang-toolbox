<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  EXTRACTION_MODES,
  solveExtraction,
  type ExtractionInput,
  type ExtractionMode,
  type ExtractionResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

interface ExPreset {
  key: "standard" | "low-solvent" | "high-stages" | "crosscurrent";
  mode: ExtractionMode;
  xf: string;
  ys: string;
  k: string;
  ratio: string;
  f: string;
  n: string;
}

const PRESETS: ExPreset[] = [
  { key: "standard", mode: "countercurrent", xf: "0.05", ys: "0", k: "2", ratio: "1", f: "100", n: "3" },
  { key: "low-solvent", mode: "countercurrent", xf: "0.05", ys: "0", k: "2", ratio: "0.5", f: "100", n: "3" },
  { key: "high-stages", mode: "countercurrent", xf: "0.05", ys: "0", k: "1.5", ratio: "0.8", f: "100", n: "5" },
  { key: "crosscurrent", mode: "crosscurrent", xf: "0.05", ys: "0", k: "2", ratio: "1.5", f: "100", n: "3" },
];

const mode = ref<ExtractionMode>(PRESETS[0]!.mode);
const xfInput = ref(PRESETS[0]!.xf);
const ysInput = ref(PRESETS[0]!.ys);
const kInput = ref(PRESETS[0]!.k);
const ratioInput = ref(PRESETS[0]!.ratio);
const fInput = ref(PRESETS[0]!.f);
const nInput = ref(PRESETS[0]!.n);

function applyPreset(p: ExPreset): void {
  mode.value = p.mode;
  xfInput.value = p.xf;
  ysInput.value = p.ys;
  kInput.value = p.k;
  ratioInput.value = p.ratio;
  fInput.value = p.f;
  nInput.value = p.n;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.mode === mode.value &&
      p.xf === xfInput.value.trim() &&
      p.ys === ysInput.value.trim() &&
      p.k === kInput.value.trim() &&
      p.ratio === ratioInput.value.trim() &&
      p.f === fInput.value.trim() &&
      p.n === nInput.value.trim(),
  );
  return match?.key ?? "";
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

const view = computed<{ result: ExtractionResult | null; error: string }>(() => {
  const nums = [
    readNumber(xfInput.value),
    readNumber(ysInput.value),
    readNumber(kInput.value),
    readNumber(ratioInput.value),
    readNumber(fInput.value),
    readNumber(nInput.value),
  ];
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.extraction-lab.invalid") };
  try {
    const [feedConc, solventConc, distributionK, solventRatio, feedFlowKmolH, stages] = nums as number[];
    const input: ExtractionInput = {
      mode: mode.value,
      feedConc: feedConc!,
      solventConc: solventConc!,
      distributionK: distributionK!,
      solventRatio: solventRatio!,
      feedFlowKmolH: feedFlowKmolH!,
      stages: stages!,
    };
    return { result: solveExtraction(input), error: "" };
  } catch {
    return { result: null, error: t("tools.extraction-lab.invalid") };
  }
});

const PLOT = { W: 540, H: 310, left: 58, right: 20, top: 18, bottom: 42 };

const mtPlot = computed(() => {
  const r = view.value.result;
  if (!r || r.input.mode !== "countercurrent" || !r.opLine) return null;
  const plotW = PLOT.W - PLOT.left - PLOT.right;
  const plotH = PLOT.H - PLOT.top - PLOT.bottom;
  const K = r.input.distributionK;
  const xMax = r.input.feedConc * 1.12;
  const yMax = Math.max(K * r.input.feedConc, r.yOut, 0.001) * 1.1;
  const xOf = (x: number): number => PLOT.left + (x / xMax) * plotW;
  const yOf = (y: number): number => PLOT.top + (1 - y / yMax) * plotH;
  const eqXEnd = Math.min(xMax, yMax / K);
  const eqPath = `M${xOf(0).toFixed(2)},${yOf(0).toFixed(2)}L${xOf(eqXEnd).toFixed(2)},${yOf(K * eqXEnd).toFixed(2)}`;
  const opPath = `M${xOf(r.opLine.x1).toFixed(2)},${yOf(r.opLine.y1).toFixed(2)}L${xOf(r.opLine.x2).toFixed(2)},${yOf(r.opLine.y2).toFixed(2)}`;
  const stairPts = r.mccabePath
    .map((p) => `${xOf(p.x).toFixed(2)},${yOf(p.y).toFixed(2)}`)
    .join(" ");
  return {
    eqPath,
    opPath,
    stairPts,
    dots: r.stagePoints.map((p) => ({ stage: p.stage, x: xOf(p.x), y: yOf(p.y) })),
    xTicks: niceTicks(0, xMax, 4).map((v) => ({ v, x: xOf(v) })),
    yTicks: niceTicks(0, yMax, 4).map((v) => ({ v, y: yOf(v) })),
    plotW,
    plotH,
  };
});

const cascadePlot = computed(() => {
  const r = view.value.result;
  if (!r || r.input.mode !== "crosscurrent") return null;
  const plotW = PLOT.W - PLOT.left - PLOT.right;
  const plotH = PLOT.H - PLOT.top - PLOT.bottom;
  const N = r.input.stages;
  const yMax = Math.max(...r.cascadeX, ...r.cascadeY, 0.001) * 1.1;
  const xOf = (s: number): number => PLOT.left + (s / N) * plotW;
  const yOf = (y: number): number => PLOT.top + (1 - y / yMax) * plotH;
  const xPath = r.cascadeX
    .map((v, i) => `${i === 0 ? "M" : "L"}${xOf(i).toFixed(2)},${yOf(v).toFixed(2)}`)
    .join("");
  const yPath = r.cascadeY
    .map((v, i) => `${i === 0 ? "M" : "L"}${xOf(i + 1).toFixed(2)},${yOf(v).toFixed(2)}`)
    .join("");
  const xDots = r.cascadeX.map((v, i) => ({ stage: i, x: xOf(i), y: yOf(v) }));
  const yDots = r.cascadeY.map((v, i) => ({ stage: i + 1, x: xOf(i + 1), y: yOf(v) }));
  return {
    xPath,
    yPath,
    xDots,
    yDots,
    xTicks: Array.from({ length: N + 1 }, (_, i) => ({ i, x: xOf(i) })),
    yTicks: niceTicks(0, yMax, 4).map((v) => ({ v, y: yOf(v) })),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.extraction-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`ex-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.extraction-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.extraction-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain ex-select-field">
          <label for="ex-mode">{{ t("tools.extraction-lab.fields.mode") }}</label>
          <select id="ex-mode" v-model="mode" class="hy-input ex-mono">
            <option v-for="m in EXTRACTION_MODES" :key="m" :value="m">{{ t(`tools.extraction-lab.modes.${m}`) }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ex-xf">{{ t("tools.extraction-lab.fields.feedConc") }}</label>
          <input id="ex-xf" v-model="xfInput" class="hy-input ex-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ex-ys">{{ t("tools.extraction-lab.fields.solventConc") }}</label>
          <input id="ex-ys" v-model="ysInput" class="hy-input ex-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ex-k">{{ t("tools.extraction-lab.fields.distributionK") }}</label>
          <input id="ex-k" v-model="kInput" class="hy-input ex-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ex-ratio">{{ t("tools.extraction-lab.fields.solventRatio") }}</label>
          <input id="ex-ratio" v-model="ratioInput" class="hy-input ex-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ex-f">{{ t("tools.extraction-lab.fields.feedFlowKmolH") }}</label>
          <input id="ex-f" v-model="fInput" class="hy-input ex-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ex-n">{{ t("tools.extraction-lab.fields.stages") }}</label>
          <input id="ex-n" v-model="nInput" class="hy-input ex-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="ex-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result">
        <div class="ex-layout">
          <div class="ex-main">
            <template v-if="view.result.input.mode === 'countercurrent' && mtPlot">
              <div class="ex-chart-head">
                <span class="ex-sub">{{ t("tools.extraction-lab.labels.chartMt") }}</span>
                <span class="ex-legend">
                  <span><i class="ex-swatch ex-swatch--eq" />{{ t("tools.extraction-lab.labels.eqLine") }}</span>
                  <span><i class="ex-swatch ex-swatch--op" />{{ t("tools.extraction-lab.labels.opLine") }}</span>
                  <span><i class="ex-swatch ex-swatch--stair" />{{ t("tools.extraction-lab.labels.staircase") }}</span>
                </span>
              </div>
              <svg id="ex-svg-mt" class="ex-svg" :viewBox="`0 0 ${PLOT.W} ${PLOT.H}`" role="img" :aria-label="t('tools.extraction-lab.labels.chartMt')">
                <line v-for="(tick, i) in mtPlot.yTicks" :key="`my${i}`" :x1="PLOT.left" :y1="tick.y" :x2="PLOT.W - PLOT.right" :y2="tick.y" class="ex-grid" />
                <line v-for="(tick, i) in mtPlot.xTicks" :key="`mx${i}`" :x1="tick.x" :y1="PLOT.top" :x2="tick.x" :y2="PLOT.H - PLOT.bottom" class="ex-grid" />
                <path id="ex-mt-eq" :d="mtPlot.eqPath" class="ex-curve ex-curve--eq" fill="none" />
                <path id="ex-mt-op" :d="mtPlot.opPath" class="ex-curve ex-curve--op" fill="none" />
                <polyline id="ex-mt-path" :points="mtPlot.stairPts" class="ex-stair" fill="none" />
                <circle v-for="d in mtPlot.dots" :id="`ex-dot-${d.stage}`" :key="`ed${d.stage}`" :cx="d.x" :cy="d.y" r="4.2" class="ex-dot" />
                <text v-for="(tick, i) in mtPlot.yTicks" :key="`myl${i}`" :x="PLOT.left - 8" :y="tick.y + 4" class="ex-tick" text-anchor="end">{{ fmt(tick.v, 3) }}</text>
                <text v-for="(tick, i) in mtPlot.xTicks" :key="`mxl${i}`" :x="tick.x" :y="PLOT.H - 20" class="ex-tick" text-anchor="middle">{{ fmt(tick.v, 3) }}</text>
                <text :x="PLOT.left + mtPlot.plotW / 2" :y="PLOT.H - 5" class="ex-ax" text-anchor="middle">{{ t("tools.extraction-lab.labels.axisX") }}</text>
                <text :x="14" :y="PLOT.top + mtPlot.plotH / 2" class="ex-ax" text-anchor="middle" :transform="`rotate(-90 14 ${PLOT.top + mtPlot.plotH / 2})`">{{ t("tools.extraction-lab.labels.axisY") }}</text>
              </svg>
              <p class="hy-note">{{ t("tools.extraction-lab.notes.mt") }}</p>
            </template>

            <template v-else-if="cascadePlot">
              <div class="ex-chart-head">
                <span class="ex-sub">{{ t("tools.extraction-lab.labels.chartCascade") }}</span>
                <span class="ex-legend">
                  <span><i class="ex-swatch ex-swatch--eq" />{{ t("tools.extraction-lab.labels.xCurve") }}</span>
                  <span><i class="ex-swatch ex-swatch--op" />{{ t("tools.extraction-lab.labels.yCurve") }}</span>
                </span>
              </div>
              <svg id="ex-svg-cascade" class="ex-svg" :viewBox="`0 0 ${PLOT.W} ${PLOT.H}`" role="img" :aria-label="t('tools.extraction-lab.labels.chartCascade')">
                <line v-for="(tick, i) in cascadePlot.yTicks" :key="`cy${i}`" :x1="PLOT.left" :y1="tick.y" :x2="PLOT.W - PLOT.right" :y2="tick.y" class="ex-grid" />
                <line v-for="(tick, i) in cascadePlot.xTicks" :key="`cx${i}`" :x1="tick.x" :y1="PLOT.top" :x2="tick.x" :y2="PLOT.H - PLOT.bottom" class="ex-grid" />
                <path id="ex-cascade-x" :d="cascadePlot.xPath" class="ex-curve ex-curve--eq" fill="none" />
                <path id="ex-cascade-y" :d="cascadePlot.yPath" class="ex-curve ex-curve--op" fill="none" />
                <circle v-for="d in cascadePlot.xDots" :key="`cxd${d.stage}`" :cx="d.x" :cy="d.y" r="3.8" class="ex-dot ex-dot--x" />
                <circle v-for="d in cascadePlot.yDots" :key="`cyd${d.stage}`" :cx="d.x" :cy="d.y" r="3.8" class="ex-dot ex-dot--y" />
                <text v-for="(tick, i) in cascadePlot.yTicks" :key="`cyl${i}`" :x="PLOT.left - 8" :y="tick.y + 4" class="ex-tick" text-anchor="end">{{ fmt(tick.v, 3) }}</text>
                <text v-for="(tick, i) in cascadePlot.xTicks" :key="`cxl${i}`" :x="tick.x" :y="PLOT.H - 20" class="ex-tick" text-anchor="middle">{{ tick.i }}</text>
                <text :x="PLOT.left + cascadePlot.plotW / 2" :y="PLOT.H - 5" class="ex-ax" text-anchor="middle">{{ t("tools.extraction-lab.labels.axisStage") }}</text>
                <text :x="14" :y="PLOT.top + cascadePlot.plotH / 2" class="ex-ax" text-anchor="middle" :transform="`rotate(-90 14 ${PLOT.top + cascadePlot.plotH / 2})`">{{ t("tools.extraction-lab.labels.axisY") }}</text>
              </svg>
              <p class="hy-note">{{ t("tools.extraction-lab.notes.cascade") }}</p>
            </template>

            <div class="ex-table-wrap">
              <h3 class="ex-sub">{{ t("tools.extraction-lab.labels.stageTable") }}</h3>
              <table id="ex-table" class="ex-table">
                <thead>
                  <tr>
                    <th>{{ t("tools.extraction-lab.labels.stageCol") }}</th>
                    <th>{{ t("tools.extraction-lab.labels.xCol") }}</th>
                    <th>{{ t("tools.extraction-lab.labels.yCol") }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="p in view.result.stagePoints" :key="p.stage">
                    <td>{{ p.stage }}</td>
                    <td>{{ fmt(p.x, 5) }}</td>
                    <td>{{ fmt(p.y, 5) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div class="ex-side">
            <h3 class="ex-sub">{{ t("tools.extraction-lab.labels.groupBalance") }}</h3>
            <dl class="hy-kv ex-kv">
              <dt>{{ t("tools.extraction-lab.labels.xOut") }}</dt>
              <dd><span id="ex-xout" class="hy-code">{{ fmt(view.result.xOut, 6) }}</span></dd>
              <dt>{{ t("tools.extraction-lab.labels.yOut") }}</dt>
              <dd><span id="ex-yout" class="hy-code">{{ fmt(view.result.yOut, 6) }}</span></dd>
              <dt>{{ t("tools.extraction-lab.labels.xStar") }}</dt>
              <dd><span id="ex-xstar" class="hy-code">{{ fmt(view.result.xStar, 6) }}</span></dd>
              <dt>{{ t("tools.extraction-lab.labels.totalFactor") }}</dt>
              <dd><span id="ex-tf" class="hy-code">{{ fmt(view.result.totalFactor, 4) }}</span></dd>
              <dt>{{ t("tools.extraction-lab.labels.stageFactor") }}</dt>
              <dd><span id="ex-sf" class="hy-code">{{ fmt(view.result.stageFactor, 4) }}</span></dd>
              <dt>{{ t("tools.extraction-lab.labels.recovery") }}</dt>
              <dd><span id="ex-rec" class="hy-code">{{ fmt(view.result.recoveryPct, 3) }}%</span></dd>
              <dt>{{ t("tools.extraction-lab.labels.removal") }}</dt>
              <dd><span id="ex-rem" class="hy-code">{{ fmt(view.result.removalPct, 3) }}%</span></dd>
              <dt>{{ t("tools.extraction-lab.labels.extracted") }}</dt>
              <dd><span id="ex-ext" class="hy-code">{{ fmt(view.result.extractedKmolH, 3) }} kmol/h</span></dd>
              <dt>{{ t("tools.extraction-lab.labels.solventFlow") }}</dt>
              <dd><span id="ex-solv" class="hy-code">{{ fmt(view.result.solventFlowKmolH, 1) }} kmol/h</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.extraction-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.ex-mono {
  font-family: var(--hy-mono);
}
.ex-select-field {
  flex: 0 0 176px;
}
.ex-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.ex-main {
  flex: 1 1 460px;
  min-width: 280px;
}
.ex-side {
  flex: 0 0 252px;
  min-width: 220px;
}
.ex-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.ex-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.ex-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.ex-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.ex-curve {
  stroke-width: 2.2;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.ex-curve--eq {
  stroke: #d97706;
}
.ex-curve--op {
  stroke: #2563eb;
}
.ex-stair {
  stroke: #0f766e;
  stroke-width: 2;
  stroke-linejoin: round;
}
.ex-dot {
  fill: #dc2626;
  stroke: var(--hy-surface);
  stroke-width: 1.3;
}
.ex-dot--x {
  fill: #d97706;
}
.ex-dot--y {
  fill: #2563eb;
}
.ex-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.ex-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.ex-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.ex-swatch {
  display: inline-block;
  width: 12px;
  height: 3px;
  margin-right: 4px;
  vertical-align: middle;
  border-radius: 2px;
}
.ex-swatch--eq {
  background: #d97706;
}
.ex-swatch--op {
  background: #2563eb;
}
.ex-swatch--stair {
  background: #0f766e;
}
.ex-table-wrap {
  margin-top: 12px;
}
.ex-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
  font-family: var(--hy-mono);
}
.ex-table th,
.ex-table td {
  text-align: left;
  padding: 4px 10px 4px 0;
  border-bottom: 1px solid var(--hy-border);
  white-space: nowrap;
}
.ex-table th {
  font-family: inherit;
  color: var(--hy-muted);
  font-weight: 600;
}
.ex-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.ex-kv dt {
  font-size: 12.5px;
}
.ex-kv dd {
  font-size: 13px;
}
.ex-kv dt,
.ex-kv dd {
  white-space: nowrap;
}
</style>
