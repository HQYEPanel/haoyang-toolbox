<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  FILTER_MODES,
  FILTER_ORDERS,
  FILTER_TYPES,
  analyzeFilter,
  type FilterAnalysis,
  type FilterMode,
  type FilterOrder,
  type FilterType,
} from "@haoyang/science-tools";

const { t } = useI18n();

const type = ref<FilterType>("butterworth");
const mode = ref<FilterMode>("lowpass");
const order = ref<FilterOrder>(4);
const fcInput = ref("1000");
const rippleInput = ref("1");

interface FilterPreset {
  key: "butterworth4" | "chebyshev1" | "bessel2";
  type: FilterType;
  order: FilterOrder;
  ripple: string;
  fc: string;
}

const PRESETS: FilterPreset[] = [
  { key: "butterworth4", type: "butterworth", order: 4, ripple: "1", fc: "1000" },
  { key: "chebyshev1", type: "chebyshev1", order: 4, ripple: "1", fc: "1000" },
  { key: "bessel2", type: "bessel", order: 2, ripple: "1", fc: "1000" },
];

function applyPreset(preset: FilterPreset): void {
  type.value = preset.type;
  order.value = preset.order;
  rippleInput.value = preset.ripple;
  fcInput.value = preset.fc;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.type === type.value &&
      p.order === order.value &&
      p.ripple === rippleInput.value.trim() &&
      p.fc === fcInput.value.trim(),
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

function fmtFreq(v: number): string {
  if (!Number.isFinite(v)) return "—";
  if (v >= 1e6) return `${fmt(v / 1e6, 3)} MHz`;
  if (v >= 1000) return `${fmt(v / 1000, 3)} kHz`;
  return `${fmt(v, 2)} Hz`;
}

const view = computed<{ error: string; analysis: FilterAnalysis | null }>(() => {
  const fc = readNumber(fcInput.value);
  const ripple = readNumber(rippleInput.value);
  if (fc === null || ripple === null) {
    return { error: t("tools.filter-lab.invalid"), analysis: null };
  }
  try {
    const analysis = analyzeFilter({ type: type.value, mode: mode.value, order: order.value, cutoffHz: fc, rippleDb: ripple });
    return { error: "", analysis };
  } catch {
    return { error: t("tools.filter-lab.invalid"), analysis: null };
  }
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

const MAG = { W: 540, H: 224, left: 52, right: 16, top: 14, bottom: 42 };
const PHS = { W: 540, H: 200, left: 52, right: 16, top: 14, bottom: 42 };
const PZ = { W: 260, H: 232, left: 28, right: 14, top: 14, bottom: 28 };

const magPlot = computed(() => {
  const a = view.value.analysis;
  if (!a) return null;
  const pts = a.points;
  const logMin = Math.log10(pts[0]!.freqHz);
  const logMax = Math.log10(pts[pts.length - 1]!.freqHz);
  const plotW = MAG.W - MAG.left - MAG.right;
  const plotH = MAG.H - MAG.top - MAG.bottom;
  const xOf = (f: number): number => MAG.left + ((Math.log10(f) - logMin) / (logMax - logMin)) * plotW;
  const minMag = Math.min(...pts.map((p) => p.magDb));
  const yMin = Math.max(-100, Math.floor((minMag - 10) / 20) * 20);
  const yMax = 20;
  const yOf = (db: number): number => {
    const clamped = Math.max(yMin, Math.min(yMax, db));
    return MAG.top + ((yMax - clamped) / (yMax - yMin)) * plotH;
  };
  const path = pts
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.freqHz).toFixed(2)},${yOf(p.magDb).toFixed(2)}`)
    .join("");
  const yTicks: number[] = [];
  for (let v = 0; v >= yMin; v -= 20) yTicks.push(v);
  const xTicks = [-2, -1, 0, 1, 2].map((exp) => ({ exp, x: xOf(a.input.cutoffHz * Math.pow(10, exp)), label: exp === 0 ? "fc" : `${Math.pow(10, exp)}fc` }));
  return {
    path,
    xOf,
    yOf,
    yTicks: yTicks.map((value) => ({ value, y: yOf(value) })),
    xTicks,
    cutoffX: xOf(a.cutoff3dbHz),
    fcX: xOf(a.input.cutoffHz),
    plotW,
    plotH,
    minMag: Math.min(minMag, yMin),
  };
});

const phasePlot = computed(() => {
  const a = view.value.analysis;
  if (!a) return null;
  const pts = a.points;
  const logMin = Math.log10(pts[0]!.freqHz);
  const logMax = Math.log10(pts[pts.length - 1]!.freqHz);
  const plotW = PHS.W - PHS.left - PHS.right;
  const plotH = PHS.H - PHS.top - PHS.bottom;
  const xOf = (f: number): number => PHS.left + ((Math.log10(f) - logMin) / (logMax - logMin)) * plotW;
  const values = pts.map((p) => p.phaseDeg);
  let minP = Math.min(...values);
  let maxP = Math.max(...values);
  const pad = Math.max(12, (maxP - minP) * 0.1);
  minP -= pad;
  maxP += pad;
  const yOf = (deg: number): number => PHS.top + ((maxP - deg) / (maxP - minP)) * plotH;
  const path = pts
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.freqHz).toFixed(2)},${yOf(p.phaseDeg).toFixed(2)}`)
    .join("");
  const xTicks = [-2, -1, 0, 1, 2].map((exp) => ({ exp, x: xOf(a.input.cutoffHz * Math.pow(10, exp)), label: exp === 0 ? "fc" : `${Math.pow(10, exp)}fc` }));
  let step = 90;
  while ((maxP - minP) / step > 6) step *= 2;
  const phaseTickValues: number[] = [];
  for (let value = Math.ceil(minP / step) * step; value <= maxP + 1e-9; value += step) phaseTickValues.push(value);
  if (phaseTickValues.length === 0) phaseTickValues.push(minP, maxP);
  return {
    path,
    xOf,
    yOf,
    yTicks: phaseTickValues.map((value) => ({ value, y: yOf(value) })),
    xTicks,
    cutoffX: xOf(a.cutoff3dbHz),
    plotW,
    plotH,
  };
});

const pzPlot = computed(() => {
  const a = view.value.analysis;
  if (!a) return null;
  const all = [...a.poles, ...a.zeros];
  const maxAbs = Math.max(1, ...all.map((p) => Math.max(Math.abs(p.re), Math.abs(p.im))));
  const rMax = maxAbs * 1.25;
  const plotW = PZ.W - PZ.left - PZ.right;
  const plotH = PZ.H - PZ.top - PZ.bottom;
  const reMin = -rMax;
  const reMax = rMax * 0.35;
  const imMax = rMax;
  const xOf = (re: number): number => PZ.left + ((re - reMin) / (reMax - reMin)) * plotW;
  const yOf = (im: number): number => PZ.top + ((imMax - im) / (2 * imMax)) * plotH;
  const tickValues = niceTicks(-Math.floor(imMax * 0.8), Math.floor(imMax * 0.8), 2).filter((v) => Math.abs(v) > 1e-9);
  const ticks = tickValues.map((v) => ({ value: v, y: yOf(v), x: xOf(v) }));
  return {
    xOf,
    yOf,
    axisX: xOf(0),
    axisY: yOf(0),
    ticks,
    poles: a.poles.map((p, i) => ({ key: i, x: xOf(p.re), y: yOf(p.im) })),
    zeros: a.zeros.map((z, i) => ({ key: i, x: xOf(z.re), y: yOf(z.im) })),
  };
});

const readouts = computed(() => {
  const a = view.value.analysis;
  if (!a) return null;
  return {
    dc: fmt(a.dcGainDb, 3),
    f3db: fmtFreq(a.cutoff3dbHz),
    stop: `${fmt(a.stopbandAttenuationDb, 2)} dB`,
    stopAt: fmtFreq(a.stopbandFreqHz),
    phase: `${fmt(a.phaseAtCutoffDeg, 2)}°`,
    gdCut: `${fmt(a.groupDelayAtCutoffMs, 4)} ms`,
    gdLow: `${fmt(a.groupDelayAtDcMs, 4)} ms`,
    ripple: `${fmt(a.passbandRippleDb, 2)} dB`,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.filter-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`filter-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.filter-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.filter-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="filter-type">{{ t("tools.filter-lab.fields.type") }}</label>
          <select id="filter-type" v-model="type" class="hy-input ft-mono">
            <option v-for="item in FILTER_TYPES" :key="item" :value="item">{{ t(`tools.filter-lab.types.${item}`) }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="filter-mode">{{ t("tools.filter-lab.fields.mode") }}</label>
          <select id="filter-mode" v-model="mode" class="hy-input ft-mono">
            <option v-for="item in FILTER_MODES" :key="item" :value="item">{{ t(`tools.filter-lab.modes.${item}`) }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="filter-order">{{ t("tools.filter-lab.fields.order") }}</label>
          <select id="filter-order" v-model.number="order" class="hy-input ft-mono">
            <option v-for="n in FILTER_ORDERS" :key="n" :value="n">{{ n }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="filter-fc">{{ t("tools.filter-lab.fields.cutoff") }}</label>
          <input id="filter-fc" v-model="fcInput" class="hy-input ft-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="filter-ripple">{{ t("tools.filter-lab.fields.ripple") }}</label>
          <input
            id="filter-ripple"
            v-model="rippleInput"
            class="hy-input ft-mono"
            type="text"
            inputmode="decimal"
            autocomplete="off"
            spellcheck="false"
            :disabled="type !== 'chebyshev1'"
          />
        </div>
      </div>

      <p v-if="view.error" id="filter-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.analysis && magPlot && phasePlot && pzPlot && readouts">
        <div class="ft-layout">
          <div class="ft-main">
            <div class="ft-chart-head">
              <span class="ft-sub">{{ t("tools.filter-lab.labels.magChart") }}</span>
              <span class="hy-note">{{ t("tools.filter-lab.labels.magNote") }}</span>
            </div>
            <svg id="filter-svg-mag" class="ft-svg" :viewBox="`0 0 ${MAG.W} ${MAG.H}`" role="img" :aria-label="t('tools.filter-lab.labels.magChart')">
              <line v-for="(tick, i) in magPlot.yTicks" :key="`my${i}`" :x1="MAG.left" :y1="tick.y" :x2="MAG.W - MAG.right" :y2="tick.y" class="ft-grid" />
              <line v-for="(tick, i) in magPlot.xTicks" :key="`mx${i}`" :x1="tick.x" :y1="MAG.top" :x2="tick.x" :y2="MAG.H - MAG.bottom" class="ft-grid" />
              <line :x1="magPlot.cutoffX" :y1="MAG.top" :x2="magPlot.cutoffX" :y2="MAG.H - MAG.bottom" class="ft-marker" />
              <path :d="magPlot.path" class="ft-curve" fill="none" />
              <text v-for="(tick, i) in magPlot.yTicks" :key="`myl${i}`" :x="MAG.left - 8" :y="tick.y + 4" class="ft-tick" text-anchor="end">{{ tick.value }}</text>
              <text v-for="(tick, i) in magPlot.xTicks" :key="`mxl${i}`" :x="tick.x" :y="MAG.H - 18" class="ft-tick" text-anchor="middle">{{ tick.label }}</text>
              <text :x="MAG.left + magPlot.plotW / 2" :y="MAG.H - 4" class="ft-ax" text-anchor="middle">{{ t("tools.filter-lab.labels.axisFreq") }}</text>
              <text :x="14" :y="MAG.top + magPlot.plotH / 2" class="ft-ax" text-anchor="middle" :transform="`rotate(-90 14 ${MAG.top + magPlot.plotH / 2})`">{{ t("tools.filter-lab.labels.axisMag") }}</text>
            </svg>

            <div class="ft-chart-head">
              <span class="ft-sub">{{ t("tools.filter-lab.labels.phaseChart") }}</span>
            </div>
            <svg id="filter-svg-phase" class="ft-svg" :viewBox="`0 0 ${PHS.W} ${PHS.H}`" role="img" :aria-label="t('tools.filter-lab.labels.phaseChart')">
              <line v-for="(tick, i) in phasePlot.yTicks" :key="`py${i}`" :x1="PHS.left" :y1="tick.y" :x2="PHS.W - PHS.right" :y2="tick.y" class="ft-grid" />
              <line v-for="(tick, i) in phasePlot.xTicks" :key="`px${i}`" :x1="tick.x" :y1="PHS.top" :x2="tick.x" :y2="PHS.H - PHS.bottom" class="ft-grid" />
              <line :x1="phasePlot.cutoffX" :y1="PHS.top" :x2="phasePlot.cutoffX" :y2="PHS.H - PHS.bottom" class="ft-marker" />
              <path :d="phasePlot.path" class="ft-curve ft-curve--phase" fill="none" />
              <text v-for="(tick, i) in phasePlot.yTicks" :key="`pyl${i}`" :x="PHS.left - 8" :y="tick.y + 4" class="ft-tick" text-anchor="end">{{ fmt(tick.value, 0) }}</text>
              <text v-for="(tick, i) in phasePlot.xTicks" :key="`pxl${i}`" :x="tick.x" :y="PHS.H - 18" class="ft-tick" text-anchor="middle">{{ tick.label }}</text>
              <text :x="PHS.left + phasePlot.plotW / 2" :y="PHS.H - 4" class="ft-ax" text-anchor="middle">{{ t("tools.filter-lab.labels.axisFreq") }}</text>
              <text :x="14" :y="PHS.top + phasePlot.plotH / 2" class="ft-ax" text-anchor="middle" :transform="`rotate(-90 14 ${PHS.top + phasePlot.plotH / 2})`">{{ t("tools.filter-lab.labels.axisPhase") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.filter-lab.notes.proto") }}</p>
          </div>

          <div class="ft-side">
            <div class="ft-card">
              <h3 class="ft-sub">{{ t("tools.filter-lab.labels.pzMap") }}</h3>
              <svg id="filter-pz" class="ft-pz" :viewBox="`0 0 ${PZ.W} ${PZ.H}`" role="img" :aria-label="t('tools.filter-lab.labels.pzMap')">
                <line :x1="PZ.left" :y1="pzPlot.axisY" :x2="PZ.W - PZ.right" :y2="pzPlot.axisY" class="ft-pz-axis" />
                <line :x1="pzPlot.axisX" :y1="PZ.top" :x2="pzPlot.axisX" :y2="PZ.H - PZ.bottom" class="ft-pz-axis" />
                <line :x1="PZ.left" :y1="pzPlot.axisY" :x2="PZ.W - PZ.right" :y2="pzPlot.axisY" class="ft-pz-grid" />
                <line :x1="pzPlot.axisX" :y1="PZ.top" :x2="pzPlot.axisX" :y2="PZ.H - PZ.bottom" class="ft-pz-imag" />
                <template v-for="tick in pzPlot.ticks" :key="`pzt${tick.value}`">
                  <line :x1="tick.x" :y1="pzPlot.axisY - 3" :x2="tick.x" :y2="pzPlot.axisY + 3" class="ft-pz-axis" />
                  <line :x1="pzPlot.axisX - 3" :y1="tick.y" :x2="pzPlot.axisX + 3" :y2="tick.y" class="ft-pz-axis" />
                  <text :x="tick.x" :y="PZ.H - 8" class="ft-pz-tick" text-anchor="middle">{{ fmt(tick.value, 1) }}</text>
                  <text :x="PZ.left - 4" :y="tick.y + 3" class="ft-pz-tick" text-anchor="end">{{ fmt(tick.value, 1) }}</text>
                </template>
                <line v-for="p in pzPlot.poles" :key="`po${p.key}`" :x1="p.x - 5" :y1="p.y - 5" :x2="p.x + 5" :y2="p.y + 5" class="ft-pole" />
                <line v-for="p in pzPlot.poles" :key="`po2${p.key}`" :x1="p.x - 5" :y1="p.y + 5" :x2="p.x + 5" :y2="p.y - 5" class="ft-pole" />
                <circle v-for="z in pzPlot.zeros" :key="`ze${z.key}`" :cx="z.x" :cy="z.y" r="4" class="ft-zero" />
                <text :x="PZ.W - PZ.right" :y="PZ.top + 8" class="ft-pz-tick" text-anchor="end">{{ t("tools.filter-lab.labels.axisReal") }}</text>
                <text :x="pzPlot.axisX + 4" :y="PZ.top + 8" class="ft-pz-tick">{{ t("tools.filter-lab.labels.axisImag") }}</text>
              </svg>
              <p class="hy-note">{{ t("tools.filter-lab.notes.pz") }}</p>
            </div>

            <div class="ft-card">
              <h3 class="ft-sub">{{ t("tools.filter-lab.labels.readouts") }}</h3>
              <dl class="hy-kv ft-kv">
                <dt>{{ t("tools.filter-lab.labels.dcGain") }}</dt>
                <dd><span id="filter-dc" class="hy-code">{{ readouts.dc }} dB</span></dd>
                <dt>{{ t("tools.filter-lab.labels.cutoff3db") }}</dt>
                <dd><span id="filter-f3db" class="hy-code">{{ readouts.f3db }}</span></dd>
                <dt>{{ t("tools.filter-lab.labels.stopbandAtten") }}</dt>
                <dd><span id="filter-stop" class="hy-code">{{ readouts.stop }} · {{ readouts.stopAt }}</span></dd>
                <dt>{{ t("tools.filter-lab.labels.phaseAtCutoff") }}</dt>
                <dd><span id="filter-phase" class="hy-code">{{ readouts.phase }}</span></dd>
                <dt>{{ t("tools.filter-lab.labels.groupDelayAtCutoff") }}</dt>
                <dd><span id="filter-gd" class="hy-code">{{ readouts.gdCut }}</span></dd>
                <dt>{{ t("tools.filter-lab.labels.groupDelayLow") }}</dt>
                <dd><span id="filter-gd0" class="hy-code">{{ readouts.gdLow }}</span></dd>
                <dt>{{ t("tools.filter-lab.labels.ripple") }}</dt>
                <dd><span id="filter-ripple-out" class="hy-code">{{ readouts.ripple }}</span></dd>
                <dt>{{ t("tools.filter-lab.labels.poles") }}</dt>
                <dd><span id="filter-pole-count" class="hy-code">{{ view.analysis.poles.length }}</span></dd>
                <dt>{{ t("tools.filter-lab.labels.zeros") }}</dt>
                <dd><span id="filter-zero-count" class="hy-code">{{ view.analysis.zeros.length }}</span></dd>
              </dl>
            </div>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.ft-mono {
  font-family: var(--hy-mono);
}
.ft-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.ft-main {
  flex: 1 1 460px;
  min-width: 280px;
}
.ft-side {
  flex: 0 0 285px;
  min-width: 250px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.ft-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 4px 0 5px;
}
.ft-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.ft-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.ft-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.ft-marker {
  stroke: #d97706;
  stroke-width: 1.1;
  stroke-dasharray: 4 3;
}
.ft-curve {
  stroke: var(--hy-accent);
  stroke-width: 2;
  stroke-linejoin: round;
}
.ft-curve--phase {
  stroke: #7c3aed;
}
.ft-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.ft-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.ft-card {
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  padding: 10px 12px;
  min-width: 0;
}
.ft-pz {
  width: 100%;
  height: auto;
  display: block;
}
.ft-pz-axis {
  stroke: var(--hy-muted);
  stroke-width: 1;
}
.ft-pz-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.ft-pz-imag {
  stroke: #2563eb;
  stroke-width: 1;
  stroke-dasharray: 4 3;
}
.ft-pole {
  stroke: #dc2626;
  stroke-width: 2.2;
  stroke-linecap: round;
}
.ft-zero {
  fill: var(--hy-surface);
  stroke: #2563eb;
  stroke-width: 1.8;
}
.ft-pz-tick {
  font-size: 9px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.ft-kv {
  min-width: 0;
  margin: 0;
}
.ft-kv dt,
.ft-kv dd {
  white-space: nowrap;
}
@media (max-width: 560px) {
  .ft-layout {
    flex-direction: column;
  }
  .ft-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
