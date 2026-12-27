<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  FIR_FILTER_TYPES,
  FIR_WINDOWS,
  solveFir,
  type FirFilterType,
  type FirInput,
  type FirResult,
  type FirWindow,
} from "@haoyang/science-tools";

const { t } = useI18n();

const windowKind = ref<FirWindow>("hamming");
const filterType = ref<FirFilterType>("lowpass");
const tapsInput = ref("33");
const cutoffInput = ref("0.2");
const cutoff2Input = ref("0.35");

interface FiPreset {
  key: "lp-hamming" | "lp-blackman" | "hp-hann" | "bp-hamming";
  window: FirWindow;
  type: FirFilterType;
  taps: string;
  cutoff: string;
  cutoff2: string;
}

const PRESETS: FiPreset[] = [
  { key: "lp-hamming", window: "hamming", type: "lowpass", taps: "33", cutoff: "0.2", cutoff2: "0.35" },
  { key: "lp-blackman", window: "blackman", type: "lowpass", taps: "51", cutoff: "0.15", cutoff2: "0.35" },
  { key: "hp-hann", window: "hann", type: "highpass", taps: "41", cutoff: "0.25", cutoff2: "0.35" },
  { key: "bp-hamming", window: "hamming", type: "bandpass", taps: "65", cutoff: "0.15", cutoff2: "0.35" },
];

function applyPreset(preset: FiPreset): void {
  windowKind.value = preset.window;
  filterType.value = preset.type;
  tapsInput.value = preset.taps;
  cutoffInput.value = preset.cutoff;
  cutoff2Input.value = preset.cutoff2;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.window === windowKind.value &&
      p.type === filterType.value &&
      p.taps === tapsInput.value.trim() &&
      p.cutoff === cutoffInput.value.trim() &&
      (p.type !== "bandpass" || p.cutoff2 === cutoff2Input.value.trim()),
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

interface FiView {
  error: string;
  result: FirResult | null;
}

const view = computed<FiView>(() => {
  const taps = readNumber(tapsInput.value);
  const cutoff = readNumber(cutoffInput.value);
  const cutoff2 = filterType.value === "bandpass" ? readNumber(cutoff2Input.value) : undefined;
  if (taps === null || cutoff === null || (filterType.value === "bandpass" && cutoff2 === null)) {
    return { error: t("tools.fir-lab.invalid"), result: null };
  }
  const input: FirInput = {
    window: windowKind.value,
    filterType: filterType.value,
    taps,
    cutoff,
    cutoff2: cutoff2 === null ? undefined : cutoff2,
  };
  try {
    return { error: "", result: solveFir(input) };
  } catch {
    return { error: t("tools.fir-lab.invalid"), result: null };
  }
});

const MAG = { W: 560, H: 250, left: 58, right: 18, top: 16, bottom: 42, yMin: -100, yMax: 6 };
const IMP = { W: 560, H: 208, left: 58, right: 18, top: 16, bottom: 42 };

const magPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = MAG.W - MAG.left - MAG.right;
  const plotH = MAG.H - MAG.top - MAG.bottom;
  const xOf = (freq: number): number => MAG.left + (freq / 0.5) * plotW;
  const yOf = (db: number): number =>
    MAG.top + (1 - (Math.max(MAG.yMin, Math.min(MAG.yMax, db)) - MAG.yMin) / (MAG.yMax - MAG.yMin)) * plotH;
  const path = r.response
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.freq).toFixed(2)},${yOf(p.magDb).toFixed(2)}`)
    .join("");
  const xTicks = [0, 0.1, 0.2, 0.3, 0.4, 0.5].map((value) => ({ value, x: xOf(value) }));
  const yTicks = [-100, -80, -60, -40, -20, 0].map((value) => ({ value, y: yOf(value) }));
  return {
    path,
    xTicks,
    yTicks,
    cut1X: xOf(r.cutoff),
    cut2X: r.cutoff2 === null ? null : xOf(r.cutoff2),
    plotW,
    plotH,
    zeroDbY: yOf(0),
  };
});

const impPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = IMP.W - IMP.left - IMP.right;
  const plotH = IMP.H - IMP.top - IMP.bottom;
  let lo = 0;
  let hi = 0;
  for (const v of r.impulse) {
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  const span = Math.max(1e-6, hi - lo);
  lo -= span * 0.1;
  hi += span * 0.1;
  const n = r.impulse.length;
  const xOf = (idx: number): number => IMP.left + (n === 1 ? 0.5 : idx / (n - 1)) * plotW;
  const yOf = (v: number): number => IMP.top + (1 - (v - lo) / (hi - lo)) * plotH;
  const zeroY = yOf(0);
  const stems = r.impulse.map((v, i) => ({
    x: xOf(i),
    y: yOf(v),
    zeroY,
    positive: v >= 0,
  }));
  const xTicks = [
    { value: 0, x: xOf(0) },
    { value: (n - 1) / 2, x: xOf((n - 1) / 2) },
    { value: n - 1, x: xOf(n - 1) },
  ];
  const yTicks = niceTicks(lo, hi, 4).map((value) => ({ value, y: yOf(value) }));
  return { stems, xTicks, yTicks, zeroY, plotW, plotH };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.fir-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`fi-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.fir-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.fir-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain fi-select-field">
          <label for="fi-window">{{ t("tools.fir-lab.fields.window") }}</label>
          <select id="fi-window" v-model="windowKind" class="hy-input fi-mono">
            <option v-for="w in FIR_WINDOWS" :key="w" :value="w">{{ t(`tools.fir-lab.windows.${w}`) }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain fi-select-field">
          <label for="fi-type">{{ t("tools.fir-lab.fields.filterType") }}</label>
          <select id="fi-type" v-model="filterType" class="hy-input fi-mono">
            <option v-for="ft in FIR_FILTER_TYPES" :key="ft" :value="ft">{{ t(`tools.fir-lab.types.${ft}`) }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="fi-taps">{{ t("tools.fir-lab.fields.taps") }}</label>
          <input id="fi-taps" v-model="tapsInput" class="hy-input fi-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="fi-cutoff">{{ t("tools.fir-lab.fields.cutoff") }}</label>
          <input id="fi-cutoff" v-model="cutoffInput" class="hy-input fi-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="fi-cutoff2">{{ t("tools.fir-lab.fields.cutoff2") }}</label>
          <input id="fi-cutoff2" v-model="cutoff2Input" class="hy-input fi-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :disabled="filterType !== 'bandpass'" />
        </div>
      </div>

      <p v-if="view.error" id="fi-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && magPlot && impPlot">
        <div class="fi-layout">
          <div class="fi-main">
            <div class="fi-chart-head">
              <span class="fi-sub">{{ t("tools.fir-lab.labels.chartMag") }}</span>
              <span class="fi-legend">
                <span><i class="fi-swatch fi-swatch--mag" />{{ t("tools.fir-lab.labels.magCurve") }}</span>
                <span><i class="fi-swatch fi-swatch--cut" />{{ t("tools.fir-lab.labels.cutLine") }}</span>
              </span>
            </div>
            <svg id="fi-svg-mag" class="fi-svg" :viewBox="`0 0 ${MAG.W} ${MAG.H}`" role="img" :aria-label="t('tools.fir-lab.labels.chartMag')">
              <line v-for="(tick, i) in magPlot.yTicks" :key="`my${i}`" :x1="MAG.left" :y1="tick.y" :x2="MAG.W - MAG.right" :y2="tick.y" class="fi-grid" />
              <line v-for="(tick, i) in magPlot.xTicks" :key="`mx${i}`" :x1="tick.x" :y1="MAG.top" :x2="tick.x" :y2="MAG.H - MAG.bottom" class="fi-grid" />
              <line :x1="magPlot.cut1X" :y1="MAG.top" :x2="magPlot.cut1X" :y2="MAG.H - MAG.bottom" class="fi-cut" />
              <line v-if="magPlot.cut2X !== null" :x1="magPlot.cut2X" :y1="MAG.top" :x2="magPlot.cut2X" :y2="MAG.H - MAG.bottom" class="fi-cut" />
              <path id="fi-mag" :d="magPlot.path" class="fi-curve fi-curve--mag" fill="none" />
              <text v-for="(tick, i) in magPlot.yTicks" :key="`myl${i}`" :x="MAG.left - 7" :y="tick.y + 4" class="fi-tick" text-anchor="end">{{ tick.value }}</text>
              <text v-for="(tick, i) in magPlot.xTicks" :key="`mxl${i}`" :x="tick.x" :y="MAG.H - 20" class="fi-tick" text-anchor="middle">{{ tick.value.toFixed(1) }}</text>
              <text :x="MAG.left + magPlot.plotW / 2" :y="MAG.H - 5" class="fi-ax" text-anchor="middle">{{ t("tools.fir-lab.labels.axisFreq") }}</text>
              <text :x="13" :y="MAG.top + magPlot.plotH / 2" class="fi-ax" text-anchor="middle" :transform="`rotate(-90 13 ${MAG.top + magPlot.plotH / 2})`">{{ t("tools.fir-lab.labels.axisDb") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.fir-lab.notes.mag") }}</p>

            <div class="fi-chart-head">
              <span class="fi-sub">{{ t("tools.fir-lab.labels.chartImpulse") }}</span>
              <span class="fi-legend">
                <span><i class="fi-swatch fi-swatch--imp" />{{ t("tools.fir-lab.labels.impStem") }}</span>
              </span>
            </div>
            <svg id="fi-svg-impulse" class="fi-svg" :viewBox="`0 0 ${IMP.W} ${IMP.H}`" role="img" :aria-label="t('tools.fir-lab.labels.chartImpulse')">
              <line v-for="(tick, i) in impPlot.yTicks" :key="`iy${i}`" :x1="IMP.left" :y1="tick.y" :x2="IMP.W - IMP.right" :y2="tick.y" class="fi-grid" />
              <line :x1="IMP.left" :y1="impPlot.zeroY" :x2="IMP.W - IMP.right" :y2="impPlot.zeroY" class="fi-zero" />
              <line
                v-for="(s, i) in impPlot.stems"
                :key="`s${i}`"
                :x1="s.x"
                :y1="s.zeroY"
                :x2="s.x"
                :y2="s.y"
                class="fi-stem"
                :class="{ 'fi-stem--neg': !s.positive }"
              />
              <text v-for="(tick, i) in impPlot.yTicks" :key="`iyl${i}`" :x="IMP.left - 7" :y="tick.y + 4" class="fi-tick" text-anchor="end">{{ fmt(tick.value, 3) }}</text>
              <text v-for="(tick, i) in impPlot.xTicks" :key="`ixl${i}`" :x="tick.x" :y="IMP.H - 20" class="fi-tick" text-anchor="middle">{{ fmt(tick.value, 0) }}</text>
              <text :x="IMP.left + impPlot.plotW / 2" :y="IMP.H - 5" class="fi-ax" text-anchor="middle">{{ t("tools.fir-lab.labels.axisTaps") }}</text>
              <text :x="13" :y="IMP.top + impPlot.plotH / 2" class="fi-ax" text-anchor="middle" :transform="`rotate(-90 13 ${IMP.top + impPlot.plotH / 2})`">{{ t("tools.fir-lab.labels.axisImpulse") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.fir-lab.notes.impulse") }}</p>
          </div>

          <div class="fi-side">
            <h3 class="fi-sub">{{ t("tools.fir-lab.labels.designGroup") }}</h3>
            <dl class="hy-kv fi-kv">
              <dt>{{ t("tools.fir-lab.labels.tapsOut") }}</dt>
              <dd><span id="fi-taps-out" class="hy-code">{{ view.result.taps }}</span></dd>
              <dt>{{ t("tools.fir-lab.labels.transitionWidth") }}</dt>
              <dd><span id="fi-tw" class="hy-code">{{ fmt(view.result.transitionWidth, 4) }}</span></dd>
              <dt>{{ t("tools.fir-lab.labels.stopbandAttenTheory") }}</dt>
              <dd><span id="fi-atten-theory" class="hy-code">{{ fmt(view.result.stopbandAttenDb, 1) }} dB</span></dd>
              <dt>{{ t("tools.fir-lab.labels.stopbandAttenMeasured") }}</dt>
              <dd><span id="fi-atten-measured" class="hy-code">{{ view.result.measuredAttenDb === null ? "—" : `${fmt(view.result.measuredAttenDb, 1)} dB` }}</span></dd>
              <dt>{{ t("tools.fir-lab.labels.groupDelay") }}</dt>
              <dd><span id="fi-gd" class="hy-code">{{ fmt(view.result.groupDelaySamples, 1) }} samples</span></dd>
            </dl>
            <h3 class="fi-sub">{{ t("tools.fir-lab.labels.responseGroup") }}</h3>
            <dl class="hy-kv fi-kv">
              <dt>{{ t("tools.fir-lab.labels.cutoff3DbLow") }}</dt>
              <dd><span id="fi-cut-low" class="hy-code">{{ view.result.cutoff3DbLow === null ? "—" : fmt(view.result.cutoff3DbLow, 4) }}</span></dd>
              <dt>{{ t("tools.fir-lab.labels.cutoff3DbHigh") }}</dt>
              <dd><span id="fi-cut-high" class="hy-code">{{ view.result.cutoff3DbHigh === null ? "—" : fmt(view.result.cutoff3DbHigh, 4) }}</span></dd>
              <dt>{{ t("tools.fir-lab.labels.passbandGain") }}</dt>
              <dd><span id="fi-passgain" class="hy-code">{{ fmt(view.result.passbandGainDb, 4) }} dB</span></dd>
              <dt>{{ t("tools.fir-lab.labels.passbandRipple") }}</dt>
              <dd><span id="fi-ripple" class="hy-code">{{ fmt(view.result.passbandRippleDb, 4) }} dB</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.fir-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.fi-mono {
  font-family: var(--hy-mono);
}
.fi-select-field {
  flex: 0 0 132px;
  min-width: 116px;
}
.fi-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.fi-main {
  flex: 1 1 470px;
  min-width: 280px;
}
.fi-side {
  flex: 0 0 252px;
  min-width: 220px;
}
.fi-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.fi-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.fi-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.fi-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.fi-zero {
  stroke: #94a3b8;
  stroke-width: 1;
}
.fi-cut {
  stroke: #d97706;
  stroke-width: 1;
  stroke-dasharray: 5 4;
}
.fi-curve {
  stroke-width: 2.2;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.fi-curve--mag {
  stroke: #2563eb;
}
.fi-stem {
  stroke: #0f766e;
  stroke-width: 1.4;
}
.fi-stem--neg {
  stroke: #b45309;
}
.fi-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.fi-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.fi-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
}
.fi-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.fi-swatch {
  width: 14px;
  height: 4px;
  border-radius: 2px;
  display: inline-block;
}
.fi-swatch--mag {
  background: #2563eb;
}
.fi-swatch--imp {
  background: #0f766e;
}
.fi-swatch--cut {
  background: repeating-linear-gradient(90deg, #d97706 0 4px, transparent 4px 7px);
}
.fi-kv {
  min-width: 0;
  margin: 0 0 10px;
}
.fi-kv dt,
.fi-kv dd {
  white-space: nowrap;
}
@media (max-width: 560px) {
  .fi-layout {
    flex-direction: column;
  }
  .fi-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
