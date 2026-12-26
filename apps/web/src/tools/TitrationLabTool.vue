<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  INDICATOR_DEFS,
  INDICATOR_KEYS,
  indicatorColor,
  titrationCurve,
  titrationPoint,
  type IndicatorKey,
  type TitrationCurveResult,
  type TitrationPoint,
  type TitrationSpec,
} from "@haoyang/science-tools";

const { t } = useI18n();

const kind = ref<TitrationSpec["kind"]>("monoprotic");
const caInput = ref("0.1");
const vaInput = ref("25");
const cbInput = ref("0.1");
const pka1Input = ref("4.76");
const pka2Input = ref("9.5");
const volumeInput = ref("25");
const indicator = ref<IndicatorKey>("phenolphthalein");

const PRESET_KEYS = ["strong", "monoprotic", "diprotic"] as const;

function applyKind(next: TitrationSpec["kind"]): void {
  kind.value = next;
  if (next === "strong") {
    caInput.value = "0.1";
    vaInput.value = "25";
    cbInput.value = "0.1";
    pka1Input.value = "7";
    pka2Input.value = "9.5";
    volumeInput.value = "25";
    indicator.value = "bromothymol-blue";
  } else if (next === "monoprotic") {
    caInput.value = "0.1";
    vaInput.value = "25";
    cbInput.value = "0.1";
    pka1Input.value = "4.76";
    pka2Input.value = "9.5";
    volumeInput.value = "25";
    indicator.value = "phenolphthalein";
  } else {
    caInput.value = "0.1";
    vaInput.value = "25";
    cbInput.value = "0.1";
    pka1Input.value = "2.5";
    pka2Input.value = "6.5";
    volumeInput.value = "50";
    indicator.value = "phenolphthalein";
  }
}

function readNumber(text: string): number | null {
  const value = text.trim();
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function fmt(value: number, digits = 3): string {
  if (!Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

function pct(value: number): string {
  return `${fmt(value * 100, 1)} %`;
}

function onSlider(event: Event): void {
  const input = event.target as HTMLInputElement;
  volumeInput.value = Number(input.value).toFixed(2);
}

interface TitrationView {
  error: string;
  spec: TitrationSpec | null;
  curve: TitrationCurveResult | null;
  volume: number;
  point: TitrationPoint | null;
}

const view = computed<TitrationView>(() => {
  const empty: TitrationView = { error: t("tools.titration-lab.invalid"), spec: null, curve: null, volume: 0, point: null };
  const ca = readNumber(caInput.value);
  const va = readNumber(vaInput.value);
  const cb = readNumber(cbInput.value);
  const pka1 = readNumber(pka1Input.value);
  const pka2 = readNumber(pka2Input.value);
  const volume = readNumber(volumeInput.value);
  if ([ca, va, cb, pka1, pka2, volume].some((v) => v === null)) return empty;
  if ((volume as number) < 0) return empty;
  try {
    const spec: TitrationSpec = {
      kind: kind.value,
      acidConc: ca as number,
      acidVolumeMl: va as number,
      baseConc: cb as number,
      pKa1: pka1 as number,
      pKa2: pka2 as number,
    };
    const curve = titrationCurve(spec);
    const clamped = Math.min(volume as number, curve.maxVolumeMl);
    const point = titrationPoint(spec, clamped);
    return { error: "", spec, curve, volume: clamped, point };
  } catch {
    return empty;
  }
});

const chart = computed(() => {
  const v = view.value;
  if (!v.curve || !v.point || !v.spec) return null;
  const W = 580;
  const H = 306;
  const left = 54;
  const right = 18;
  const top = 20;
  const bottom = 40;
  const plotW = W - left - right;
  const plotH = H - top - bottom;
  const maxV = v.curve.maxVolumeMl;
  const xOf = (vol: number): number => left + (vol / maxV) * plotW;
  const yOf = (pH: number): number => top + ((14 - pH) / 14) * plotH;
  const path = v.curve.points
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.baseVolumeMl).toFixed(2)},${yOf(p.pH).toFixed(2)}`)
    .join("");

  const rgb = (c: [number, number, number]): string => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
  let band: { y: number; height: number; low: string; high: string } | null = null;
  if (indicator.value !== "none") {
    const def = INDICATOR_DEFS[indicator.value];
    const yHigh = yOf(def.highPh);
    const yLow = yOf(def.lowPh);
    band = { y: yHigh, height: yLow - yHigh, low: rgb(def.lowColor), high: rgb(def.highColor) };
  }

  const ticks = [0, 2, 4, 6, 8, 10, 12, 14];
  const xTickValues = [0, 0.25, 0.5, 0.75, 1].map((f) => Number((maxV * f).toFixed(2)));
  const markerX = xOf(v.volume);
  const markerY = yOf(v.point.pH);
  return {
    W,
    H,
    left,
    right,
    top,
    bottom,
    plotW,
    plotH,
    xOf,
    maxV,
    path,
    band,
    yTicks: ticks.map((pH) => ({ pH, y: yOf(pH) })),
    xTicks: xTickValues.map((vol) => ({ vol, x: xOf(vol) })),
    veq1X: xOf(v.curve.veq1),
    veq2X: v.curve.veq2 === null ? null : xOf(v.curve.veq2),
    markerX,
    markerY,
    markerLabelAnchor: markerX > left + plotW * 0.72 ? "end" : "start",
    markerLabelDx: markerX > left + plotW * 0.72 ? -8 : 8,
  };
});

const swatchColor = computed(() => {
  const p = view.value.point;
  if (!p) return "transparent";
  return indicatorColor(indicator.value, p.pH) ?? "transparent";
});

const chartColors = computed(() => {
  const v = view.value;
  if (!v.point) return null;
  return {
    swatch: indicatorColor(indicator.value, v.point.pH) ?? "transparent",
    hasIndicator: indicator.value !== "none",
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.titration-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="key in PRESET_KEYS"
            :id="`tit-preset-${key}`"
            :key="key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': kind === key }"
            @click="applyKind(key)"
          >
            {{ t(`tools.titration-lab.kinds.${key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.titration-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="tit-ca">{{ t("tools.titration-lab.fields.acidConc") }}</label>
          <input id="tit-ca" v-model="caInput" class="hy-input tt-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tit-va">{{ t("tools.titration-lab.fields.acidVolume") }}</label>
          <input id="tit-va" v-model="vaInput" class="hy-input tt-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tit-cb">{{ t("tools.titration-lab.fields.baseConc") }}</label>
          <input id="tit-cb" v-model="cbInput" class="hy-input tt-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div v-if="kind !== 'strong'" class="hy-field hy-field--plain">
          <label for="tit-pka1">{{ t("tools.titration-lab.fields.pKa1") }}</label>
          <input id="tit-pka1" v-model="pka1Input" class="hy-input tt-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div v-if="kind === 'diprotic'" class="hy-field hy-field--plain">
          <label for="tit-pka2">{{ t("tools.titration-lab.fields.pKa2") }}</label>
          <input id="tit-pka2" v-model="pka2Input" class="hy-input tt-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tit-indicator">{{ t("tools.titration-lab.fields.indicator") }}</label>
          <select id="tit-indicator" v-model="indicator" class="hy-input tt-mono">
            <option v-for="key in INDICATOR_KEYS" :key="key" :value="key">{{ t(`tools.titration-lab.indicators.${key}`) }}</option>
          </select>
        </div>
      </div>

      <p v-if="view.error" id="tit-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.curve && view.point && chart && chartColors">
        <div class="tt-slider-row">
          <label for="tit-volume" class="tt-slider-label">{{ t("tools.titration-lab.fields.volume") }}</label>
          <input
            id="tit-volume"
            v-model="volumeInput"
            class="hy-input tt-mono tt-volume"
            type="text"
            inputmode="decimal"
            autocomplete="off"
            spellcheck="false"
          />
          <input
            id="tit-volume-range"
            class="tt-slider"
            type="range"
            min="0"
            :max="chart.maxV"
            step="0.05"
            :value="view.volume"
            :aria-label="t('tools.titration-lab.fields.volume')"
            @input="onSlider"
          />
          <span class="hy-code">V = {{ fmt(view.volume, 2) }} mL</span>
        </div>

        <div class="tt-layout">
          <div class="tt-chart-card">
            <svg id="tit-svg" class="tt-svg" :viewBox="`0 0 ${chart.W} ${chart.H}`" role="img" :aria-label="t('tools.titration-lab.labels.curveChart')">
              <defs>
                <linearGradient
                  v-if="chart.band"
                  id="tit-band"
                  gradientUnits="userSpaceOnUse"
                  x1="0"
                  :y1="chart.band.y"
                  x2="0"
                  :y2="chart.band.y + chart.band.height"
                >
                  <stop offset="0" :stop-color="chart.band.high" stop-opacity="0.55" />
                  <stop offset="1" :stop-color="chart.band.low" stop-opacity="0.55" />
                </linearGradient>
              </defs>
              <rect
                v-if="chart.band"
                :x="chart.left"
                :y="chart.band.y"
                :width="chart.plotW"
                :height="chart.band.height"
                fill="url(#tit-band)"
              />
              <line v-for="tick in chart.yTicks" :key="`ty${tick.pH}`" :x1="chart.left" :y1="tick.y" :x2="chart.W - chart.right" :y2="tick.y" class="tt-grid" />
              <line v-for="tick in chart.xTicks" :key="`tx${tick.vol}`" :x1="tick.x" :y1="chart.top" :x2="tick.x" :y2="chart.H - chart.bottom" class="tt-grid" />
              <line :x1="chart.veq1X" :y1="chart.top" :x2="chart.veq1X" :y2="chart.H - chart.bottom" class="tt-eqline" />
              <line v-if="chart.veq2X !== null" :x1="chart.veq2X" :y1="chart.top" :x2="chart.veq2X" :y2="chart.H - chart.bottom" class="tt-eqline" />
              <line :x1="chart.markerX" :y1="chart.top" :x2="chart.markerX" :y2="chart.H - chart.bottom" class="tt-markerline" />
              <line :x1="chart.left" :y1="chart.markerY" :x2="chart.W - chart.right" :y2="chart.markerY" class="tt-markerline" />
              <path :d="chart.path" class="tt-curve" fill="none" />
              <circle :cx="chart.markerX" :cy="chart.markerY" r="5" class="tt-marker" />
              <text
                :x="chart.markerX + chart.markerLabelDx"
                :y="chart.markerY - 9"
                class="tt-marker-label"
                :text-anchor="chart.markerLabelAnchor"
              >
                pH {{ fmt(view.point.pH, 2) }}
              </text>
              <text :x="chart.veq1X" :y="chart.top - 6" class="tt-eq-label" text-anchor="middle">V₁ = {{ fmt(view.curve.veq1, 2) }}</text>
              <text v-if="chart.veq2X !== null && view.curve.veq2 !== null" :x="chart.veq2X" :y="chart.top - 6" class="tt-eq-label" text-anchor="middle">
                V₂ = {{ fmt(view.curve.veq2, 2) }}
              </text>
              <text v-for="tick in chart.yTicks" :key="`tyl${tick.pH}`" :x="chart.left - 8" :y="tick.y + 4" class="tt-tick" text-anchor="end">{{ tick.pH }}</text>
              <text v-for="tick in chart.xTicks" :key="`txl${tick.vol}`" :x="tick.x" :y="chart.H - 18" class="tt-tick" text-anchor="middle">{{ fmt(tick.vol, 1) }}</text>
              <text :x="chart.left + chart.plotW / 2" :y="chart.H - 4" class="tt-ax" text-anchor="middle">{{ t("tools.titration-lab.labels.axisVolume") }}</text>
              <text :x="14" :y="chart.top + chart.plotH / 2" class="tt-ax" text-anchor="middle" :transform="`rotate(-90 14 ${chart.top + chart.plotH / 2})`">pH</text>
            </svg>
            <p class="hy-note">{{ t("tools.titration-lab.notes.curve") }}</p>
          </div>

          <div class="tt-side">
            <div class="tt-card">
              <div class="tt-swatch-row">
                <span id="tit-swatch" class="tt-swatch" :style="{ background: swatchColor }" />
                <div>
                  <div class="tt-swatch-label">{{ t("tools.titration-lab.labels.indicatorColor") }}</div>
                  <div class="tt-swatch-state">{{ t(`tools.titration-lab.indicatorStates.${indicator === "none" ? "none" : "active"}`) }}</div>
                </div>
              </div>
              <dl class="hy-kv tt-kv">
                <dt>{{ t("tools.titration-lab.labels.currentPh") }}</dt>
                <dd><span id="tit-curph" class="hy-code">{{ fmt(view.point.pH, 3) }}</span></dd>
                <dt>{{ t("tools.titration-lab.labels.currentSlope") }}</dt>
                <dd><span id="tit-curdv" class="hy-code">{{ fmt(view.point.dpHdv, 2) }} /mL</span></dd>
              </dl>
            </div>

            <div class="tt-card">
              <h3 class="tt-sub">{{ t("tools.titration-lab.labels.equivalence") }}</h3>
              <dl class="hy-kv tt-kv">
                <dt>{{ t("tools.titration-lab.labels.veq1") }}</dt>
                <dd><span id="tit-veq1" class="hy-code">{{ fmt(view.curve.veq1, 3) }} mL</span></dd>
                <dt>{{ t("tools.titration-lab.labels.eq1ph") }}</dt>
                <dd><span id="tit-eq1ph" class="hy-code">{{ fmt(view.curve.firstEquivalence.pH, 3) }}</span></dd>
                <dt>{{ t("tools.titration-lab.labels.veq2") }}</dt>
                <dd>
                  <span id="tit-veq2" class="hy-code">
                    {{ view.curve.veq2 === null ? "—" : `${fmt(view.curve.veq2, 3)} mL` }}
                  </span>
                </dd>
                <dt>{{ t("tools.titration-lab.labels.eq2ph") }}</dt>
                <dd>
                  <span id="tit-eq2ph" class="hy-code">
                    {{ view.curve.secondEquivalence === null ? "—" : fmt(view.curve.secondEquivalence.pH, 3) }}
                  </span>
                </dd>
                <dt>{{ t("tools.titration-lab.labels.halfPh") }}</dt>
                <dd><span id="tit-halfph" class="hy-code">{{ fmt(view.curve.halfEquivalence.pH, 3) }}</span></dd>
                <dt>{{ t("tools.titration-lab.labels.maxSlope") }}</dt>
                <dd><span id="tit-maxslope" class="hy-code">{{ fmt(view.curve.maxSlope.dpHdv, 1) }} /mL</span></dd>
              </dl>
            </div>

            <div class="tt-card">
              <h3 class="tt-sub">{{ t("tools.titration-lab.labels.species") }}</h3>
              <dl class="hy-kv tt-kv">
                <template v-if="kind === 'diprotic'">
                  <dt>{{ t("tools.titration-lab.labels.h2a") }}</dt>
                  <dd><span id="tit-sp-h2a" class="hy-code">{{ pct(view.point.fractions.h2a) }}</span></dd>
                </template>
                <template v-if="kind !== 'strong'">
                  <dt>{{ kind === "diprotic" ? t("tools.titration-lab.labels.haMinus") : t("tools.titration-lab.labels.ha") }}</dt>
                  <dd><span id="tit-sp-ha" class="hy-code">{{ pct(view.point.fractions.ha) }}</span></dd>
                </template>
                <dt>{{ kind === "diprotic" ? t("tools.titration-lab.labels.a2Minus") : t("tools.titration-lab.labels.aMinus") }}</dt>
                <dd><span id="tit-sp-a" class="hy-code">{{ pct(view.point.fractions.a) }}</span></dd>
              </dl>
            </div>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.tt-mono {
  font-family: var(--hy-mono);
}
.tt-slider-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin: 4px 0 12px;
}
.tt-slider-label {
  font-size: 13px;
  color: var(--hy-muted);
}
.tt-volume {
  width: 92px;
}
.tt-slider {
  flex: 1 1 220px;
  max-width: 460px;
}
.tt-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.tt-chart-card {
  flex: 1 1 460px;
  min-width: 280px;
}
.tt-side {
  flex: 0 0 272px;
  min-width: 240px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.tt-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.tt-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.tt-eqline {
  stroke: #dc2626;
  stroke-width: 1.1;
  stroke-dasharray: 5 4;
  opacity: 0.65;
}
.tt-markerline {
  stroke: #2563eb;
  stroke-width: 0.9;
  stroke-dasharray: 2 4;
  opacity: 0.7;
}
.tt-curve {
  stroke: var(--hy-accent);
  stroke-width: 2.2;
  stroke-linejoin: round;
}
.tt-marker {
  fill: #dc2626;
  stroke: var(--hy-surface);
  stroke-width: 1.5;
}
.tt-marker-label {
  font-size: 10.5px;
  font-weight: 700;
  fill: #b91c1c;
  font-family: var(--hy-mono);
}
.tt-eq-label {
  font-size: 9.5px;
  fill: #b91c1c;
  font-family: var(--hy-mono);
}
.tt-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.tt-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.tt-card {
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  padding: 10px 12px;
  min-width: 0;
}
.tt-swatch-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
}
.tt-swatch {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  border: 1px solid var(--hy-border);
  display: inline-block;
  flex: 0 0 auto;
}
.tt-swatch-label {
  font-size: 12px;
  color: var(--hy-muted);
}
.tt-swatch-state {
  font-size: 13px;
  font-weight: 600;
}
.tt-sub {
  font-size: 13.5px;
  font-weight: 600;
  margin: 0 0 5px;
}
.tt-kv {
  min-width: 0;
  margin: 0;
}
.tt-kv dt,
.tt-kv dd {
  white-space: nowrap;
}
@media (max-width: 560px) {
  .tt-layout {
    flex-direction: column;
  }
  .tt-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
