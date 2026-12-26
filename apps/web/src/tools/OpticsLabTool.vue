<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import {
  doubleSlitIntensity,
  gratingIntensity,
  sweepDoubleSlit,
  sweepGrating,
  wavelengthToRgb,
  type DoubleSlitResult,
  type GratingResult,
  type PatternPoint,
} from "@haoyang/science-tools";

const { t } = useI18n();

const mode = ref<"double" | "grating">("double");
const wlInput = ref("550");
const distInput = ref("1");
const dSpacingInput = ref("100");
const dWidthInput = ref("40");
const dHalfInput = ref("15");
const gSpacingInput = ref("20");
const gWidthInput = ref("4");
const gCountInput = ref("12");
const gHalfInput = ref("250");

const bandRef = ref<HTMLCanvasElement | null>(null);

function readNumber(text: string): number | null {
  const value = text.trim();
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function fmt(value: number | null | undefined, digits = 3): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

interface OpticsView {
  error: string;
  points: PatternPoint[];
  halfWidthMm: number;
  doubleInfo: DoubleSlitResult | null;
  gratingInfo: GratingResult | null;
  intensityAt: ((yMm: number) => number) | null;
}

const view = computed<OpticsView>(() => {
  const wavelengthNm = readNumber(wlInput.value);
  const screenDistanceM = readNumber(distInput.value);
  const base: OpticsView = {
    error: t("tools.optics-lab.doubleInvalid"),
    points: [],
    halfWidthMm: 1,
    doubleInfo: null,
    gratingInfo: null,
    intensityAt: null,
  };
  if (wavelengthNm === null || screenDistanceM === null) return base;

  if (mode.value === "double") {
    const slitSpacingUm = readNumber(dSpacingInput.value);
    const slitWidthUm = readNumber(dWidthInput.value);
    const halfWidthMm = readNumber(dHalfInput.value);
    if (slitSpacingUm === null || slitWidthUm === null || halfWidthMm === null) {
      return { ...base, error: t("tools.optics-lab.doubleInvalid") };
    }
    try {
      const input = { wavelengthNm, slitSpacingUm, slitWidthUm, screenDistanceM, halfWidthMm };
      const result = sweepDoubleSlit(input, 601);
      return {
        error: "",
        points: result.points,
        halfWidthMm,
        doubleInfo: result,
        gratingInfo: null,
        intensityAt: (yMm: number) => doubleSlitIntensity(input, yMm),
      };
    } catch {
      return { ...base, error: t("tools.optics-lab.doubleInvalid") };
    }
  }

  const gratingSpacingUm = readNumber(gSpacingInput.value);
  const slitWidthUm = readNumber(gWidthInput.value);
  const slitCount = readNumber(gCountInput.value);
  const halfWidthMm = readNumber(gHalfInput.value);
  if (gratingSpacingUm === null || slitWidthUm === null || slitCount === null || halfWidthMm === null) {
    return { ...base, error: t("tools.optics-lab.gratingInvalid") };
  }
  try {
    const input = { wavelengthNm, gratingSpacingUm, slitWidthUm, slitCount, screenDistanceM, halfWidthMm };
    const result = sweepGrating(input, 1201);
    return {
      error: "",
      points: result.points,
      halfWidthMm,
      doubleInfo: null,
      gratingInfo: result,
      intensityAt: (yMm: number) => gratingIntensity(input, yMm),
    };
  } catch {
    return { ...base, error: t("tools.optics-lab.gratingInvalid") };
  }
});

const SW = 600;
const SH = 236;
const SPAD = { left: 48, right: 14, top: 12, bottom: 42 };

const chart = computed(() => {
  const v = view.value;
  if (v.error || v.points.length === 0) return null;
  const plotW = SW - SPAD.left - SPAD.right;
  const plotH = SH - SPAD.top - SPAD.bottom;
  const half = v.halfWidthMm;
  const xOf = (yMm: number): number => SPAD.left + ((yMm + half) / (2 * half)) * plotW;
  const yOf = (value: number): number => SPAD.top + ((1.05 - Math.max(0, Math.min(1.05, value))) / 1.05) * plotH;
  const path = v.points
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.yMm).toFixed(2)},${yOf(p.intensity).toFixed(2)}`)
    .join("");
  const xTicks = [-half, -half / 2, 0, half / 2, half].map((value) => ({
    value,
    x: xOf(value),
    label: String(Number(value.toFixed(3))),
  }));
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((value) => ({ value, y: yOf(value) }));
  return { path, xTicks, yTicks, plotW, plotH, centerX: xOf(0) };
});

const readouts = computed(() => {
  const v = view.value;
  if (v.doubleInfo) {
    const info = v.doubleInfo;
    return {
      fringe: fmt(info.fringeSpacingMm, 3),
      angular: fmt(info.angularSpacingRad * 1000, 3),
      envelope: info.envelopeZerosMm.length > 0 ? `${info.envelopeZerosMm.map((z) => fmt(z, 2)).join(" / ")} mm` : "—",
    };
  }
  if (v.gratingInfo) {
    const info = v.gratingInfo;
    const visible = info.visibleOrders;
    const maxVisible = visible.reduce((acc, o) => Math.max(acc, Math.abs(o.order)), 0);
    return {
      maxOrder: String(info.maxOrder),
      firstAngle: info.firstOrderAngleDeg === null ? "—" : `${fmt(info.firstOrderAngleDeg, 3)}°`,
      firstY: info.firstOrderYMm === null ? "—" : `${fmt(info.firstOrderYMm, 2)} mm`,
      visible: `${visible.length} (±${maxVisible})`,
      resolving: String(info.resolvingPowerFirst),
      dispersion: info.angularDispersionDegPerNm === null ? "—" : `${fmt(info.angularDispersionDegPerNm, 4)} °/nm`,
    };
  }
  return null;
});

function drawBand(): void {
  const canvas = bandRef.value;
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = "#0b1020";
  ctx.fillRect(0, 0, w, h);
  const v = view.value;
  if (v.error || !v.intensityAt) return;
  const wl = readNumber(wlInput.value) ?? 550;
  const rgb = wavelengthToRgb(wl);
  const half = v.halfWidthMm;
  for (let x = 0; x < w; x += 1) {
    const yMm = -half + ((x + 0.5) / w) * 2 * half;
    const intensity = v.intensityAt(yMm);
    const k = Math.pow(Math.max(0, Math.min(1, intensity)), 0.72);
    const r = Math.round(255 * rgb.r * k);
    const g = Math.round(255 * rgb.g * k);
    const b = Math.round(255 * rgb.b * k);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(x, 0, 1, h);
  }
}

watch(
  view,
  async () => {
    await nextTick();
    drawBand();
  },
  { immediate: true },
);

onMounted(() => {
  drawBand();
});

function setMode(next: "double" | "grating"): void {
  mode.value = next;
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.optics-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            id="optics-tab-double"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': mode === 'double' }"
            @click="setMode('double')"
          >
            {{ t("tools.optics-lab.tabs.double") }}
          </button>
          <button
            id="optics-tab-grating"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': mode === 'grating' }"
            @click="setMode('grating')"
          >
            {{ t("tools.optics-lab.tabs.grating") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.optics-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="optics-wavelength">{{ t("tools.optics-lab.fields.wavelength") }}</label>
          <input id="optics-wavelength" v-model="wlInput" class="hy-input op-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="optics-distance">{{ t("tools.optics-lab.fields.distance") }}</label>
          <input id="optics-distance" v-model="distInput" class="hy-input op-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <template v-if="mode === 'double'">
          <div class="hy-field hy-field--plain">
            <label for="optics-d-spacing">{{ t("tools.optics-lab.fields.dSpacing") }}</label>
            <input id="optics-d-spacing" v-model="dSpacingInput" class="hy-input op-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="optics-d-width">{{ t("tools.optics-lab.fields.dWidth") }}</label>
            <input id="optics-d-width" v-model="dWidthInput" class="hy-input op-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="optics-d-half">{{ t("tools.optics-lab.fields.halfWidth") }}</label>
            <input id="optics-d-half" v-model="dHalfInput" class="hy-input op-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
        </template>
        <template v-else>
          <div class="hy-field hy-field--plain">
            <label for="optics-g-spacing">{{ t("tools.optics-lab.fields.gSpacing") }}</label>
            <input id="optics-g-spacing" v-model="gSpacingInput" class="hy-input op-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="optics-g-width">{{ t("tools.optics-lab.fields.gWidth") }}</label>
            <input id="optics-g-width" v-model="gWidthInput" class="hy-input op-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="optics-g-count">{{ t("tools.optics-lab.fields.gCount") }}</label>
            <input id="optics-g-count" v-model="gCountInput" class="hy-input op-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="optics-g-half">{{ t("tools.optics-lab.fields.halfWidth") }}</label>
            <input id="optics-g-half" v-model="gHalfInput" class="hy-input op-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
        </template>
      </div>

      <p v-if="view.error" id="optics-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="chart && readouts">
        <div class="op-layout">
          <div class="op-main">
            <div class="op-chart-head">
              <span class="op-sub">{{ t("tools.optics-lab.labels.intensityChart") }}</span>
              <span class="hy-note">{{ t("tools.optics-lab.labels.screenBand") }}</span>
            </div>
            <svg id="optics-svg" class="op-svg" :viewBox="`0 0 ${SW} ${SH}`" role="img" :aria-label="t('tools.optics-lab.labels.intensityChart')">
              <line v-for="(tick, i) in chart.yTicks" :key="`oy${i}`" :x1="SPAD.left" :y1="tick.y" :x2="SW - SPAD.right" :y2="tick.y" class="op-grid" />
              <line v-for="(tick, i) in chart.xTicks" :key="`ox${i}`" :x1="tick.x" :y1="SPAD.top" :x2="tick.x" :y2="SH - SPAD.bottom" class="op-grid" />
              <line :x1="chart.centerX" :y1="SPAD.top" :x2="chart.centerX" :y2="SH - SPAD.bottom" class="op-centerline" />
              <path :d="chart.path" class="op-curve" fill="none" />
              <text v-for="(tick, i) in chart.yTicks" :key="`oyl${i}`" :x="SPAD.left - 8" :y="tick.y + 4" class="op-tick" text-anchor="end">{{ tick.value }}</text>
              <text v-for="(tick, i) in chart.xTicks" :key="`oxl${i}`" :x="tick.x" :y="SH - 18" class="op-tick" text-anchor="middle">{{ tick.label }}</text>
              <text :x="SPAD.left + chart.plotW / 2" :y="SH - 4" class="op-ax" text-anchor="middle">{{ t("tools.optics-lab.labels.axisY") }}</text>
              <text :x="13" :y="SPAD.top + chart.plotH / 2" class="op-ax" text-anchor="middle" :transform="`rotate(-90 13 ${SPAD.top + chart.plotH / 2})`">{{ t("tools.optics-lab.labels.axisI") }}</text>
            </svg>
            <canvas id="optics-band" ref="bandRef" class="op-band" width="1200" height="72" :aria-label="t('tools.optics-lab.labels.screenBand')" />
          </div>

          <div class="op-side">
            <template v-if="view.doubleInfo">
              <dl class="hy-kv op-kv">
                <dt>{{ t("tools.optics-lab.labels.fringeSpacing") }}</dt>
                <dd><span id="optics-fringe" class="hy-code">{{ readouts.fringe }} mm</span></dd>
                <dt>{{ t("tools.optics-lab.labels.angularSpacing") }}</dt>
                <dd><span id="optics-angular" class="hy-code">{{ readouts.angular }} mrad</span></dd>
                <dt>{{ t("tools.optics-lab.labels.envelopeZero") }}</dt>
                <dd><span id="optics-envelope" class="hy-code">{{ readouts.envelope }}</span></dd>
              </dl>
              <p class="hy-note">{{ t("tools.optics-lab.notes.double") }}</p>
            </template>
            <template v-else-if="view.gratingInfo">
              <dl class="hy-kv op-kv">
                <dt>{{ t("tools.optics-lab.labels.maxOrder") }}</dt>
                <dd><span id="optics-maxorder" class="hy-code">{{ readouts.maxOrder }}</span></dd>
                <dt>{{ t("tools.optics-lab.labels.firstOrderAngle") }}</dt>
                <dd><span id="optics-first-angle" class="hy-code">{{ readouts.firstAngle }}</span></dd>
                <dt>{{ t("tools.optics-lab.labels.firstOrderY") }}</dt>
                <dd><span id="optics-first-y" class="hy-code">{{ readouts.firstY }}</span></dd>
                <dt>{{ t("tools.optics-lab.labels.visibleOrders") }}</dt>
                <dd><span id="optics-visible" class="hy-code">{{ readouts.visible }}</span></dd>
                <dt>{{ t("tools.optics-lab.labels.resolvingPower") }}</dt>
                <dd><span id="optics-resolving" class="hy-code">{{ readouts.resolving }}</span></dd>
                <dt>{{ t("tools.optics-lab.labels.dispersion") }}</dt>
                <dd><span id="optics-dispersion" class="hy-code">{{ readouts.dispersion }}</span></dd>
              </dl>
              <p class="hy-note">{{ t("tools.optics-lab.notes.grating") }}</p>
            </template>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.op-mono {
  font-family: var(--hy-mono);
}
.op-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.op-main {
  flex: 1 1 460px;
  min-width: 280px;
}
.op-side {
  flex: 0 0 285px;
  min-width: 250px;
}
.op-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 4px 0 5px;
}
.op-sub {
  font-size: 14px;
  font-weight: 600;
}
.op-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.op-band {
  display: block;
  width: 100%;
  height: 64px;
  border: 1px solid var(--hy-border);
  border-radius: 8px;
  margin-top: 10px;
  background: #0b1020;
}
.op-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.op-centerline {
  stroke: var(--hy-muted);
  stroke-width: 0.9;
  stroke-dasharray: 2 4;
}
.op-curve {
  stroke: var(--hy-accent);
  stroke-width: 1.8;
  stroke-linejoin: round;
}
.op-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.op-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.op-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.op-kv dt,
.op-kv dd {
  white-space: nowrap;
}
@media (max-width: 560px) {
  .op-layout {
    flex-direction: column;
  }
}
</style>
