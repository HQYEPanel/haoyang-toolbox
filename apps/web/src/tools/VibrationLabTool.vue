<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  dampedNaturalFrequency,
  forcedResponse,
  qualityFactor,
  resonantPeak,
  steadyStateSeries,
  sweepResponse,
  type ForcedResult,
  type ResonantPeak,
  type ResponsePoint,
  type TimeSeriesResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

const tab = ref<"freq" | "time">("freq");
const fnInput = ref("3");
const zetaInput = ref("0.05");
const ratioInput = ref("1");
const massInput = ref("10");
const forceInput = ref("50");

function readNumber(text: string): number | null {
  const value = text.trim();
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function fmt(value: number, digits = 4): string {
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

interface VibView {
  error: string;
  result: ForcedResult | null;
  peak: ResonantPeak | null;
  fd: number | null;
  q: number;
  bandwidth: number;
  stiffness: number;
  sweep: ResponsePoint[];
  series: TimeSeriesResult | null;
}

const view = computed<VibView>(() => {
  const fn = readNumber(fnInput.value);
  const zeta = readNumber(zetaInput.value);
  const ratio = readNumber(ratioInput.value);
  const mass = readNumber(massInput.value);
  const force = readNumber(forceInput.value);
  const empty: VibView = {
    error: t("tools.vibration-lab.invalid"),
    result: null,
    peak: null,
    fd: null,
    q: 0,
    bandwidth: 0,
    stiffness: 0,
    sweep: [],
    series: null,
  };
  if ([fn, zeta, ratio, mass, force].some((value) => value === null)) return empty;
  try {
    const input = {
      fn: fn as number,
      zeta: zeta as number,
      ratio: ratio as number,
      mass: mass as number,
      force: force as number,
    };
    const result = forcedResponse(input);
    const peak = resonantPeak(input.zeta);
    const fd = dampedNaturalFrequency(input.fn, input.zeta);
    const qf = qualityFactor(input.fn, input.zeta);
    const sweep = sweepResponse(input.fn, input.zeta, input.mass, input.force, 181, 3);
    const series = steadyStateSeries(input, 3, 40);
    return {
      error: "",
      result,
      peak,
      fd,
      q: qf.q,
      bandwidth: qf.bandwidthHz,
      stiffness: input.mass * result.omegaN * result.omegaN,
      sweep,
      series,
    };
  } catch {
    return empty;
  }
});

// 幅频曲线
const MAG = { W: 560, H: 270, left: 50, right: 14, top: 16, bottom: 34 };
const magPlotW = MAG.W - MAG.left - MAG.right;
const magPlotH = MAG.H - MAG.top - MAG.bottom;
const magMaxRatio = 3;

function magX(r: number): number {
  return MAG.left + (r / magMaxRatio) * magPlotW;
}

const magMax = computed(() => {
  const v = view.value;
  let maxValue = v.peak?.magnification ?? 1;
  for (const point of v.sweep) maxValue = Math.max(maxValue, point.magnification);
  return Math.max(2, maxValue * 1.12);
});

function magY(m: number): number {
  return MAG.top + (1 - m / magMax.value) * magPlotH;
}

const magPath = computed(() =>
  view.value.sweep
    .map((point, index) => `${index === 0 ? "M" : "L"}${magX(point.ratio).toFixed(2)},${magY(point.magnification).toFixed(2)}`)
    .join("")
);

const magCurrent = computed(() => {
  const result = view.value.result;
  if (!result) return null;
  return { x: magX(Math.min(magMaxRatio, Math.max(0, Number(ratioInput.value) || 0))), y: magY(result.magnification) };
});

const magPeakLine = computed(() => {
  const peak = view.value.peak;
  if (!peak) return null;
  return { x: magX(peak.ratio), y: magY(peak.magnification) };
});

const magTicks = computed(() => {
  const ticks: { value: number; y: number }[] = [];
  const steps = 4;
  for (let i = 0; i <= steps; i += 1) {
    const value = (magMax.value * i) / steps;
    ticks.push({ value, y: magY(value) });
  }
  return ticks;
});

// 相频曲线
const PHASE = { W: 560, H: 170, left: 50, right: 14, top: 10, bottom: 28 };
const phasePlotW = PHASE.W - PHASE.left - PHASE.right;
const phasePlotH = PHASE.H - PHASE.top - PHASE.bottom;
function phaseX(r: number): number {
  return PHASE.left + (r / magMaxRatio) * phasePlotW;
}
function phaseY(deg: number): number {
  return PHASE.top + (1 - deg / 180) * phasePlotH;
}
const phasePath = computed(() =>
  view.value.sweep.map((point, index) => `${index === 0 ? "M" : "L"}${phaseX(point.ratio).toFixed(2)},${phaseY(point.phaseDeg).toFixed(2)}`).join("")
);
const phaseCurrent = computed(() => {
  const result = view.value.result;
  if (!result) return null;
  return { x: phaseX(Math.min(magMaxRatio, Math.max(0, Number(ratioInput.value) || 0))), y: phaseY(result.phaseDeg) };
});

// 时程曲线
const TIME = { W: 560, H: 240, left: 56, right: 14, top: 14, bottom: 32 };
const timePlotW = TIME.W - TIME.left - TIME.right;
const timePlotH = TIME.H - TIME.top - TIME.bottom;
const timeBounds = computed(() => {
  const series = view.value.series;
  if (!series || series.points.length === 0) return { tMax: 1, amp: 1 };
  const tMax = series.points[series.points.length - 1]!.t;
  return { tMax: Math.max(1e-9, tMax), amp: Math.max(1e-12, series.amplitude * 1.18) };
});
function timeX(t: number): number {
  return TIME.left + (t / timeBounds.value.tMax) * timePlotW;
}
function timeY(x: number): number {
  const { amp } = timeBounds.value;
  return TIME.top + (1 - (x + amp) / (2 * amp)) * timePlotH;
}
const timePath = computed(() => {
  const series = view.value.series;
  if (!series) return "";
  return series.points.map((point, index) => `${index === 0 ? "M" : "L"}${timeX(point.t).toFixed(2)},${timeY(point.x).toFixed(2)}`).join("");
});
const timeZeroY = computed(() => timeY(0));
const timeTicks = computed(() => {
  const { tMax } = timeBounds.value;
  const list: { t: number; x: number; label: string }[] = [];
  for (let i = 0; i <= 3; i += 1) {
    const t = (tMax * i) / 3;
    list.push({ t, x: timeX(t), label: fmt(t, 3) });
  }
  return list;
});

const ratioClamped = computed(() => {
  const value = readNumber(ratioInput.value);
  if (value === null) return 0;
  return Math.min(magMaxRatio, Math.max(0, value));
});

const peakText = computed(() => {
  const peak = view.value.peak;
  if (!peak) return t("tools.vibration-lab.labels.noPeak");
  return `${fmt(peak.ratio)} · ${fmt(peak.magnification)}`;
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.vibration-lab.name") }}</h2>
        <div class="hy-chips">
          <button id="vib-tab-freq" type="button" class="hy-chip hy-chip--btn" :class="{ 'hy-chip--active': tab === 'freq' }" @click="tab = 'freq'">
            {{ t("tools.vibration-lab.tabs.freq") }}
          </button>
          <button id="vib-tab-time" type="button" class="hy-chip hy-chip--btn" :class="{ 'hy-chip--active': tab === 'time' }" @click="tab = 'time'">
            {{ t("tools.vibration-lab.tabs.time") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.vibration-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="vib-fn">{{ t("tools.vibration-lab.fields.fn") }}</label>
          <input id="vib-fn" v-model="fnInput" class="hy-input vb-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="vib-zeta">{{ t("tools.vibration-lab.fields.zeta") }}</label>
          <input id="vib-zeta" v-model="zetaInput" class="hy-input vb-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="vib-ratio">{{ t("tools.vibration-lab.fields.ratio") }}</label>
          <input id="vib-ratio" v-model="ratioInput" class="hy-input vb-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="vib-mass">{{ t("tools.vibration-lab.fields.mass") }}</label>
          <input id="vib-mass" v-model="massInput" class="hy-input vb-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="vib-force">{{ t("tools.vibration-lab.fields.force") }}</label>
          <input id="vib-force" v-model="forceInput" class="hy-input vb-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="vib-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result">
        <div class="vb-layout">
          <div class="vb-charts">
            <template v-if="tab === 'freq'">
              <div class="vb-chart-head">
                <span class="vb-sub">{{ t("tools.vibration-lab.labels.magChart") }}</span>
                <span class="hy-note">{{ t("tools.vibration-lab.labels.current") }}: r = {{ fmt(ratioClamped, 2) }}, M = {{ fmt(view.result.magnification) }}</span>
              </div>
              <svg id="vib-svg-mag" class="vb-svg" :viewBox="`0 0 ${MAG.W} ${MAG.H}`" role="img" :aria-label="t('tools.vibration-lab.labels.magChart')">
                <line v-for="(tick, i) in magTicks" :key="`my${i}`" :x1="MAG.left" :y1="tick.y" :x2="MAG.W - MAG.right" :y2="tick.y" class="vb-grid" />
                <line :x1="MAG.left" :y1="MAG.top + magPlotH" :x2="MAG.W - MAG.right" :y2="MAG.top + magPlotH" class="vb-axis" />
                <line :x1="MAG.left" :y1="MAG.top" :x2="MAG.left" :y2="MAG.top + magPlotH" class="vb-axis" />
                <line
                  v-if="magPeakLine"
                  :x1="magPeakLine.x"
                  :y1="MAG.top"
                  :x2="magPeakLine.x"
                  :y2="MAG.top + magPlotH"
                  class="vb-peakline"
                />
                <line :x1="magX(1)" :y1="MAG.top" :x2="magX(1)" :y2="MAG.top + magPlotH" class="vb-resline" />
                <path :d="magPath" class="vb-curve" fill="none" />
                <circle v-if="magCurrent" :cx="magCurrent.x" :cy="magCurrent.y" r="5" class="vb-dot" />
                <text v-for="(tick, i) in magTicks" :key="`ml${i}`" :x="MAG.left - 8" :y="tick.y + 4" class="vb-tick" text-anchor="end">{{ fmt(tick.value, 1) }}</text>
                <text v-for="r in [0, 0.5, 1, 1.5, 2, 2.5, 3]" :key="`mx${r}`" :x="magX(r)" :y="MAG.H - 16" class="vb-tick" text-anchor="middle">{{ r }}</text>
                <text :x="MAG.left + magPlotW / 2" :y="MAG.H - 3" class="vb-ax" text-anchor="middle">{{ t("tools.vibration-lab.labels.axisRatio") }}</text>
                <text :x="14" :y="MAG.top + magPlotH / 2" class="vb-ax" text-anchor="middle" :transform="`rotate(-90 14 ${MAG.top + magPlotH / 2})`">
                  {{ t("tools.vibration-lab.labels.axisMag") }}
                </text>
              </svg>
              <p class="hy-note">{{ t("tools.vibration-lab.notes.mag") }}</p>

              <div class="vb-chart-head">
                <span class="vb-sub">{{ t("tools.vibration-lab.labels.phaseChart") }}</span>
              </div>
              <svg id="vib-svg-phase" class="vb-svg vb-svg--short" :viewBox="`0 0 ${PHASE.W} ${PHASE.H}`" role="img" :aria-label="t('tools.vibration-lab.labels.phaseChart')">
                <line :x1="PHASE.left" :y1="phaseY(0)" :x2="PHASE.W - PHASE.right" :y2="phaseY(0)" class="vb-axis" />
                <line :x1="PHASE.left" :y1="phaseY(90)" :x2="PHASE.W - PHASE.right" :y2="phaseY(90)" class="vb-grid" />
                <line :x1="PHASE.left" :y1="phaseY(180)" :x2="PHASE.W - PHASE.right" :y2="phaseY(180)" class="vb-axis" />
                <line :x1="PHASE.left" :y1="PHASE.top" :x2="PHASE.left" :y2="PHASE.top + phasePlotH" class="vb-axis" />
                <path :d="phasePath" class="vb-curve vb-curve--phase" fill="none" />
                <circle v-if="phaseCurrent" :cx="phaseCurrent.x" :cy="phaseCurrent.y" r="5" class="vb-dot" />
                <text v-for="deg in [0, 90, 180]" :key="`py${deg}`" :x="PHASE.left - 8" :y="phaseY(deg) + 4" class="vb-tick" text-anchor="end">{{ deg }}</text>
                <text v-for="r in [0, 1, 2, 3]" :key="`px${r}`" :x="phaseX(r)" :y="PHASE.H - 14" class="vb-tick" text-anchor="middle">{{ r }}</text>
                <text :x="PHASE.left + phasePlotW / 2" :y="PHASE.H - 2" class="vb-ax" text-anchor="middle">{{ t("tools.vibration-lab.labels.axisRatio") }}</text>
                <text :x="14" :y="PHASE.top + phasePlotH / 2" class="vb-ax" text-anchor="middle" :transform="`rotate(-90 14 ${PHASE.top + phasePlotH / 2})`">
                  {{ t("tools.vibration-lab.labels.axisPhase") }}
                </text>
              </svg>
              <p class="hy-note">{{ t("tools.vibration-lab.notes.phase") }}</p>
            </template>

            <template v-else>
              <div class="vb-chart-head">
                <span class="vb-sub">{{ t("tools.vibration-lab.labels.timeChart") }}</span>
                <span class="hy-note">X = {{ fmt(view.result.amplitude * 1000, 2) }} mm</span>
              </div>
              <svg id="vib-svg-time" class="vb-svg" :viewBox="`0 0 ${TIME.W} ${TIME.H}`" role="img" :aria-label="t('tools.vibration-lab.labels.timeChart')">
                <line :x1="TIME.left" :y1="timeZeroY" :x2="TIME.W - TIME.right" :y2="timeZeroY" class="vb-grid" />
                <line :x1="TIME.left" :y1="TIME.top" :x2="TIME.left" :y2="TIME.top + timePlotH" class="vb-axis" />
                <line :x1="TIME.left" :y1="TIME.top + timePlotH" :x2="TIME.W - TIME.right" :y2="TIME.top + timePlotH" class="vb-axis" />
                <path :d="timePath" class="vb-curve vb-curve--time" fill="none" />
                <text v-for="(tick, i) in timeTicks" :key="`tt${i}`" :x="tick.x" :y="TIME.H - 14" class="vb-tick" text-anchor="middle">{{ tick.label }}</text>
                <text :x="TIME.left - 8" :y="timeZeroY + 4" class="vb-tick" text-anchor="end">0</text>
                <text :x="TIME.left - 8" :y="timeY(timeBounds.amp) + 10" class="vb-tick" text-anchor="end">{{ fmt(timeBounds.amp * 1000, 1) }}</text>
                <text :x="TIME.left - 8" :y="timeY(-timeBounds.amp) - 4" class="vb-tick" text-anchor="end">-{{ fmt(timeBounds.amp * 1000, 1) }}</text>
                <text :x="TIME.left + timePlotW / 2" :y="TIME.H - 2" class="vb-ax" text-anchor="middle">{{ t("tools.vibration-lab.labels.axisTime") }}</text>
                <text :x="14" :y="TIME.top + timePlotH / 2" class="vb-ax" text-anchor="middle" :transform="`rotate(-90 14 ${TIME.top + timePlotH / 2})`">
                  {{ t("tools.vibration-lab.labels.axisX") }}
                </text>
              </svg>
              <p class="hy-note">{{ t("tools.vibration-lab.notes.time") }}</p>
            </template>
          </div>

          <dl class="hy-kv vb-kv">
            <dt>{{ t("tools.vibration-lab.outputs.mag") }}</dt>
            <dd><span id="vib-M" class="hy-code">{{ fmt(view.result.magnification) }}</span></dd>
            <dt>{{ t("tools.vibration-lab.outputs.phase") }}</dt>
            <dd><span id="vib-phase" class="hy-code">{{ fmt(view.result.phaseDeg, 2) }}</span></dd>
            <dt>{{ t("tools.vibration-lab.outputs.tr") }}</dt>
            <dd><span id="vib-tr" class="hy-code">{{ fmt(view.result.transmissibility) }}</span></dd>
            <dt>{{ t("tools.vibration-lab.outputs.omega") }}</dt>
            <dd><span id="vib-omega" class="hy-code">{{ fmt(view.result.omega, 3) }}</span></dd>
            <dt>{{ t("tools.vibration-lab.outputs.amplitude") }}</dt>
            <dd><span id="vib-amp" class="hy-code">{{ fmt(view.result.amplitude * 1000, 3) }}</span></dd>
            <dt>{{ t("tools.vibration-lab.outputs.staticDef") }}</dt>
            <dd><span id="vib-static" class="hy-code">{{ fmt(view.result.staticDeflection * 1000, 3) }}</span></dd>
            <dt>{{ t("tools.vibration-lab.outputs.stiffness") }}</dt>
            <dd><span id="vib-k" class="hy-code">{{ fmt(view.stiffness, 2) }}</span></dd>
            <dt>{{ t("tools.vibration-lab.outputs.damping") }}</dt>
            <dd><span id="vib-damp" class="hy-code">{{ fmt(view.result.damping, 3) }}</span></dd>
            <dt>{{ t("tools.vibration-lab.outputs.fd") }}</dt>
            <dd><span id="vib-fd" class="hy-code">{{ view.fd === null ? "—" : fmt(view.fd, 4) }}</span></dd>
            <dt>{{ t("tools.vibration-lab.outputs.q") }}</dt>
            <dd><span id="vib-Q" class="hy-code">{{ fmt(view.q, 3) }}</span></dd>
            <dt>{{ t("tools.vibration-lab.outputs.bandwidth") }}</dt>
            <dd><span id="vib-bandwidth" class="hy-code">{{ fmt(view.bandwidth, 3) }}</span></dd>
            <dt>{{ t("tools.vibration-lab.outputs.peak") }}</dt>
            <dd><span id="vib-peak" class="hy-code">{{ peakText }}</span></dd>
          </dl>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.vb-mono {
  font-family: var(--hy-mono);
}
.vb-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
  margin-top: 6px;
}
.vb-charts {
  flex: 1 1 460px;
  min-width: 300px;
}
.vb-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 4px 0 5px;
}
.vb-sub {
  font-size: 14px;
  font-weight: 600;
}
.vb-svg {
  width: 100%;
  max-width: 600px;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.vb-svg--short {
  max-width: 600px;
}
.vb-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.vb-axis {
  stroke: var(--hy-muted);
  stroke-width: 1.1;
}
.vb-curve {
  stroke: var(--hy-accent);
  stroke-width: 2;
  stroke-linejoin: round;
}
.vb-curve--phase {
  stroke: #7c3aed;
}
.vb-curve--time {
  stroke: #059669;
}
.vb-peakline {
  stroke: #d97706;
  stroke-width: 1;
  stroke-dasharray: 4 4;
}
.vb-resline {
  stroke: var(--hy-border);
  stroke-width: 1;
  stroke-dasharray: 2 5;
}
.vb-dot {
  fill: #dc2626;
  stroke: var(--hy-surface);
  stroke-width: 1.2;
}
.vb-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.vb-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.vb-kv {
  flex: 0 1 250px;
  min-width: 220px;
  margin: 0;
}
</style>
