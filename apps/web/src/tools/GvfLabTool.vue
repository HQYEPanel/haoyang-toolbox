<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  GVF_DIRECTIONS,
  GVF_SHAPES,
  solveGvf,
  type GvfDirection,
  type GvfInput,
  type GvfResult,
  type GvfShape,
} from "@haoyang/science-tools";

const { t } = useI18n();

const shape = ref<GvfShape>("rect");
const direction = ref<GvfDirection>("upstream");
const bInput = ref("5");
const zInput = ref("0");
const nInput = ref("0.02");
const s0Input = ref("0.001");
const qInput = ref("10");
const y0Input = ref("2.5");
const lInput = ref("200");

interface GvPreset {
  key: "m1" | "m2" | "s2" | "trap";
  shape: GvfShape;
  direction: GvfDirection;
  b: string;
  z: string;
  n: string;
  s0: string;
  q: string;
  y0: string;
  l: string;
}

const PRESETS: GvPreset[] = [
  { key: "m1", shape: "rect", direction: "upstream", b: "5", z: "0", n: "0.02", s0: "0.001", q: "10", y0: "2.5", l: "200" },
  { key: "m2", shape: "rect", direction: "upstream", b: "5", z: "0", n: "0.02", s0: "0.001", q: "10", y0: "1.0", l: "100" },
  { key: "s2", shape: "rect", direction: "downstream", b: "4", z: "0", n: "0.015", s0: "0.02", q: "15", y0: "1.0", l: "60" },
  { key: "trap", shape: "trap", direction: "upstream", b: "3", z: "1.5", n: "0.025", s0: "0.0008", q: "12", y0: "2.8", l: "150" },
];

function applyPreset(preset: GvPreset): void {
  shape.value = preset.shape;
  direction.value = preset.direction;
  bInput.value = preset.b;
  zInput.value = preset.z;
  nInput.value = preset.n;
  s0Input.value = preset.s0;
  qInput.value = preset.q;
  y0Input.value = preset.y0;
  lInput.value = preset.l;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.shape === shape.value &&
      p.direction === direction.value &&
      p.b === bInput.value.trim() &&
      p.z === zInput.value.trim() &&
      p.n === nInput.value.trim() &&
      p.s0 === s0Input.value.trim() &&
      p.q === qInput.value.trim() &&
      p.y0 === y0Input.value.trim() &&
      p.l === lInput.value.trim(),
  );
  return match?.key ?? "";
});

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

interface GvView {
  error: string;
  result: GvfResult | null;
}

const view = computed<GvView>(() => {
  const b = readNumber(bInput.value);
  const z = readNumber(zInput.value);
  const n = readNumber(nInput.value);
  const s0 = readNumber(s0Input.value);
  const q = readNumber(qInput.value);
  const y0 = readNumber(y0Input.value);
  const l = readNumber(lInput.value);
  if ([b, z, n, s0, q, y0, l].some((v) => v === null)) {
    return { error: t("tools.gvf-lab.invalid"), result: null };
  }
  const input: GvfInput = {
    shape: shape.value,
    bottomWidthM: b as number,
    sideSlope: z as number,
    manningN: n as number,
    bedSlope: s0 as number,
    discharge: q as number,
    controlDepthM: y0 as number,
    direction: direction.value,
    lengthM: l as number,
  };
  try {
    return { error: "", result: solveGvf(input) };
  } catch {
    return { error: t("tools.gvf-lab.invalid"), result: null };
  }
});

const PROFILE = { W: 560, H: 260, left: 62, right: 18, top: 16, bottom: 42 };
const ENERGY = { W: 560, H: 232, left: 62, right: 18, top: 16, bottom: 42 };

const profilePlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = PROFILE.W - PROFILE.left - PROFILE.right;
  const plotH = PROFILE.H - PROFILE.top - PROFILE.bottom;
  let xMin = 0;
  let xMax = 0;
  for (const p of r.points) {
    xMin = Math.min(xMin, p.xM);
    xMax = Math.max(xMax, p.xM);
  }
  if (xMax - xMin < 1e-9) xMax = xMin + 1;
  const bedAt = (x: number): number => -r.bedSlope * x;
  let yMin = Infinity;
  let yMax = -Infinity;
  const include = (v: number): void => {
    yMin = Math.min(yMin, v);
    yMax = Math.max(yMax, v);
  };
  for (const p of r.points) {
    include(p.bedElevM);
    include(p.wseM);
  }
  for (const x of [xMin, xMax]) {
    include(bedAt(x));
    include(bedAt(x) + r.normalDepthM);
    include(bedAt(x) + r.criticalDepthM);
  }
  const pad = Math.max(1e-6, (yMax - yMin) * 0.1);
  yMin -= pad;
  yMax += pad;
  const xOf = (x: number): number => PROFILE.left + ((x - xMin) / (xMax - xMin)) * plotW;
  const yOf = (elev: number): number => PROFILE.top + (1 - (elev - yMin) / (yMax - yMin)) * plotH;
  const wsePath = r.points
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.xM).toFixed(2)},${yOf(p.wseM).toFixed(2)}`)
    .join("");
  const bedPath = `M${xOf(xMin).toFixed(2)},${yOf(bedAt(xMin)).toFixed(2)}L${xOf(xMax).toFixed(2)},${yOf(bedAt(xMax)).toFixed(2)}`;
  const normalPath = `M${xOf(xMin).toFixed(2)},${yOf(bedAt(xMin) + r.normalDepthM).toFixed(2)}L${xOf(xMax).toFixed(2)},${yOf(bedAt(xMax) + r.normalDepthM).toFixed(2)}`;
  const criticalPath = `M${xOf(xMin).toFixed(2)},${yOf(bedAt(xMin) + r.criticalDepthM).toFixed(2)}L${xOf(xMax).toFixed(2)},${yOf(bedAt(xMax) + r.criticalDepthM).toFixed(2)}`;
  return {
    wsePath,
    bedPath,
    normalPath,
    criticalPath,
    control: { x: xOf(0), y: yOf(r.controlDepthM) },
    xTicks: niceTicks(xMin, xMax, 4).map((value) => ({ value, x: xOf(value) })),
    yTicks: niceTicks(yMin, yMax, 4).map((value) => ({ value, y: yOf(value) })),
    plotW,
    plotH,
  };
});

const energyPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = ENERGY.W - ENERGY.left - ENERGY.right;
  const plotH = ENERGY.H - ENERGY.top - ENERGY.bottom;
  // 比能在 y→0 时发散，按控制点与临界点比能的 2.2 倍截断横轴，聚焦可用区
  const eCap = Math.max(r.controlEnergyM, r.criticalEnergyM) * 2.2 + 0.1;
  const curve = r.specificEnergyCurve.filter((p) => p.energyM <= eCap);
  const shown = curve.length > 1 ? curve : r.specificEnergyCurve;
  let eMin = Math.max(0, Math.min(r.controlEnergyM, r.criticalEnergyM));
  let eMax = eCap;
  let yMax = Math.max(r.controlDepthM, r.criticalDepthM);
  for (const p of shown) {
    eMin = Math.min(eMin, p.energyM);
    yMax = Math.max(yMax, p.depthM);
  }
  eMin = Math.max(0, eMin - (eMax - eMin) * 0.04);
  eMax += (eMax - eMin) * 0.04;
  yMax *= 1.08;
  const xOf = (energy: number): number => ENERGY.left + ((energy - eMin) / (eMax - eMin)) * plotW;
  const yOf = (depth: number): number => ENERGY.top + (1 - depth / yMax) * plotH;
  const path = shown
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.energyM).toFixed(2)},${yOf(p.depthM).toFixed(2)}`)
    .join("");
  return {
    path,
    critical: { x: xOf(r.criticalEnergyM), y: yOf(r.criticalDepthM) },
    control: { x: xOf(r.controlEnergyM), y: yOf(r.controlDepthM) },
    xTicks: niceTicks(eMin, eMax, 4).map((value) => ({ value, x: xOf(value) })),
    yTicks: niceTicks(0, yMax, 4).map((value) => ({ value, y: yOf(value) })),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.gvf-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`gv-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.gvf-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.gvf-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain gv-select-field">
          <label for="gv-shape">{{ t("tools.gvf-lab.fields.shape") }}</label>
          <select id="gv-shape" v-model="shape" class="hy-input gv-mono">
            <option v-for="s in GVF_SHAPES" :key="s" :value="s">{{ t(`tools.gvf-lab.shapes.${s}`) }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="gv-b">{{ t("tools.gvf-lab.fields.bottomWidthM") }}</label>
          <input id="gv-b" v-model="bInput" class="hy-input gv-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="gv-z">{{ t("tools.gvf-lab.fields.sideSlope") }}</label>
          <input id="gv-z" v-model="zInput" class="hy-input gv-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :disabled="shape === 'rect'" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="gv-n">{{ t("tools.gvf-lab.fields.manningN") }}</label>
          <input id="gv-n" v-model="nInput" class="hy-input gv-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="gv-s0">{{ t("tools.gvf-lab.fields.bedSlope") }}</label>
          <input id="gv-s0" v-model="s0Input" class="hy-input gv-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="gv-q">{{ t("tools.gvf-lab.fields.discharge") }}</label>
          <input id="gv-q" v-model="qInput" class="hy-input gv-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="gv-y0">{{ t("tools.gvf-lab.fields.controlDepthM") }}</label>
          <input id="gv-y0" v-model="y0Input" class="hy-input gv-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain gv-select-field">
          <label for="gv-dir">{{ t("tools.gvf-lab.fields.direction") }}</label>
          <select id="gv-dir" v-model="direction" class="hy-input gv-mono">
            <option v-for="d in GVF_DIRECTIONS" :key="d" :value="d">{{ t(`tools.gvf-lab.directions.${d}`) }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="gv-l">{{ t("tools.gvf-lab.fields.lengthM") }}</label>
          <input id="gv-l" v-model="lInput" class="hy-input gv-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="gv-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && profilePlot && energyPlot">
        <div class="gv-layout">
          <div class="gv-main">
            <div class="gv-chart-head">
              <span class="gv-sub">{{ t("tools.gvf-lab.labels.chartProfile") }}</span>
              <span class="gv-legend">
                <span><i class="gv-swatch gv-swatch--bed" />{{ t("tools.gvf-lab.labels.bedLine") }}</span>
                <span><i class="gv-swatch gv-swatch--wse" />{{ t("tools.gvf-lab.labels.wseCurve") }}</span>
                <span><i class="gv-swatch gv-swatch--normal" />{{ t("tools.gvf-lab.labels.normalLine") }}</span>
                <span><i class="gv-swatch gv-swatch--critical" />{{ t("tools.gvf-lab.labels.criticalLine") }}</span>
              </span>
            </div>
            <svg id="gv-svg-profile" class="gv-svg" :viewBox="`0 0 ${PROFILE.W} ${PROFILE.H}`" role="img" :aria-label="t('tools.gvf-lab.labels.chartProfile')">
              <line v-for="(tick, i) in profilePlot.yTicks" :key="`gy${i}`" :x1="PROFILE.left" :y1="tick.y" :x2="PROFILE.W - PROFILE.right" :y2="tick.y" class="gv-grid" />
              <line v-for="(tick, i) in profilePlot.xTicks" :key="`gx${i}`" :x1="tick.x" :y1="PROFILE.top" :x2="tick.x" :y2="PROFILE.H - PROFILE.bottom" class="gv-grid" />
              <path id="gv-critical-line" :d="profilePlot.criticalPath" class="gv-ref gv-ref--critical" fill="none" />
              <path id="gv-normal-line" :d="profilePlot.normalPath" class="gv-ref gv-ref--normal" fill="none" />
              <path id="gv-bed" :d="profilePlot.bedPath" class="gv-curve gv-curve--bed" fill="none" />
              <path id="gv-wse" :d="profilePlot.wsePath" class="gv-curve gv-curve--wse" fill="none" />
              <circle id="gv-control-dot" :cx="profilePlot.control.x" :cy="profilePlot.control.y" r="5" class="gv-dot gv-dot--control" />
              <text v-for="(tick, i) in profilePlot.yTicks" :key="`gyl${i}`" :x="PROFILE.left - 7" :y="tick.y + 4" class="gv-tick" text-anchor="end">{{ fmt(tick.value, 2) }}</text>
              <text v-for="(tick, i) in profilePlot.xTicks" :key="`gxl${i}`" :x="tick.x" :y="PROFILE.H - 20" class="gv-tick" text-anchor="middle">{{ fmt(tick.value, 0) }}</text>
              <text :x="PROFILE.left + profilePlot.plotW / 2" :y="PROFILE.H - 5" class="gv-ax" text-anchor="middle">{{ t("tools.gvf-lab.labels.axisX") }}</text>
              <text :x="13" :y="PROFILE.top + profilePlot.plotH / 2" class="gv-ax" text-anchor="middle" :transform="`rotate(-90 13 ${PROFILE.top + profilePlot.plotH / 2})`">{{ t("tools.gvf-lab.labels.axisElevation") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.gvf-lab.notes.profile") }}</p>

            <div class="gv-chart-head">
              <span class="gv-sub">{{ t("tools.gvf-lab.labels.chartEnergy") }}</span>
              <span class="gv-legend">
                <span><i class="gv-swatch gv-swatch--energy" />{{ t("tools.gvf-lab.labels.energyCurve") }}</span>
                <span><i class="gv-dot-legend gv-dot-legend--critical" />{{ t("tools.gvf-lab.labels.criticalPoint") }}</span>
                <span><i class="gv-dot-legend gv-dot-legend--control" />{{ t("tools.gvf-lab.labels.controlPoint") }}</span>
              </span>
            </div>
            <svg id="gv-svg-energy" class="gv-svg" :viewBox="`0 0 ${ENERGY.W} ${ENERGY.H}`" role="img" :aria-label="t('tools.gvf-lab.labels.chartEnergy')">
              <line v-for="(tick, i) in energyPlot.yTicks" :key="`ey${i}`" :x1="ENERGY.left" :y1="tick.y" :x2="ENERGY.W - ENERGY.right" :y2="tick.y" class="gv-grid" />
              <line v-for="(tick, i) in energyPlot.xTicks" :key="`ex${i}`" :x1="tick.x" :y1="ENERGY.top" :x2="tick.x" :y2="ENERGY.H - ENERGY.bottom" class="gv-grid" />
              <path id="gv-energy" :d="energyPlot.path" class="gv-curve gv-curve--energy" fill="none" />
              <circle id="gv-critical-dot" :cx="energyPlot.critical.x" :cy="energyPlot.critical.y" r="5" class="gv-dot gv-dot--critical" />
              <circle id="gv-control-e-dot" :cx="energyPlot.control.x" :cy="energyPlot.control.y" r="5" class="gv-dot gv-dot--control" />
              <text v-for="(tick, i) in energyPlot.yTicks" :key="`eyl${i}`" :x="ENERGY.left - 7" :y="tick.y + 4" class="gv-tick" text-anchor="end">{{ fmt(tick.value, 2) }}</text>
              <text v-for="(tick, i) in energyPlot.xTicks" :key="`exl${i}`" :x="tick.x" :y="ENERGY.H - 20" class="gv-tick" text-anchor="middle">{{ fmt(tick.value, 2) }}</text>
              <text :x="ENERGY.left + energyPlot.plotW / 2" :y="ENERGY.H - 5" class="gv-ax" text-anchor="middle">{{ t("tools.gvf-lab.labels.axisEnergy") }}</text>
              <text :x="13" :y="ENERGY.top + energyPlot.plotH / 2" class="gv-ax" text-anchor="middle" :transform="`rotate(-90 13 ${ENERGY.top + energyPlot.plotH / 2})`">{{ t("tools.gvf-lab.labels.axisDepth") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.gvf-lab.notes.energy") }}</p>
          </div>

          <div class="gv-side">
            <p class="gv-badge">
              <span id="gv-profile">{{ view.result.profileType }}</span>
              <span class="gv-badge-sep">·</span>
              <span id="gv-slope">{{ t(`tools.gvf-lab.slopes.${view.result.slopeClass}`) }}</span>
            </p>
            <p v-if="view.result.approachedCritical" id="gv-crit-warn" class="hy-note">{{ t("tools.gvf-lab.notes.approachedCritical") }}</p>
            <p v-if="view.result.stopped && !view.result.approachedCritical" id="gv-stop-warn" class="hy-note">{{ t("tools.gvf-lab.notes.stopped") }}</p>
            <h3 class="gv-sub">{{ t("tools.gvf-lab.labels.depthGroup") }}</h3>
            <dl class="hy-kv gv-kv">
              <dt>{{ t("tools.gvf-lab.labels.normalDepth") }}</dt>
              <dd><span id="gv-yn" class="hy-code">{{ fmt(view.result.normalDepthM, 4) }} m</span></dd>
              <dt>{{ t("tools.gvf-lab.labels.criticalDepth") }}</dt>
              <dd><span id="gv-yc" class="hy-code">{{ fmt(view.result.criticalDepthM, 4) }} m</span></dd>
              <dt>{{ t("tools.gvf-lab.labels.criticalEnergy") }}</dt>
              <dd><span id="gv-ec" class="hy-code">{{ fmt(view.result.criticalEnergyM, 4) }} m</span></dd>
              <dt>{{ t("tools.gvf-lab.labels.controlFr") }}</dt>
              <dd><span id="gv-fr" class="hy-code">{{ fmt(view.result.controlFr, 4) }}</span></dd>
            </dl>
            <h3 class="gv-sub">{{ t("tools.gvf-lab.labels.controlGroup") }}</h3>
            <dl class="hy-kv gv-kv">
              <dt>{{ t("tools.gvf-lab.labels.controlVelocity") }}</dt>
              <dd><span id="gv-vel" class="hy-code">{{ fmt(view.result.controlVelocityMs, 3) }} m/s</span></dd>
              <dt>{{ t("tools.gvf-lab.labels.controlEnergy") }}</dt>
              <dd><span id="gv-energy-out" class="hy-code">{{ fmt(view.result.controlEnergyM, 3) }} m</span></dd>
              <dt>{{ t("tools.gvf-lab.labels.actualLength") }}</dt>
              <dd><span id="gv-actual" class="hy-code">{{ fmt(view.result.actualLengthM, 1) }} m</span></dd>
              <dt>{{ t("tools.gvf-lab.labels.depthRange") }}</dt>
              <dd><span id="gv-range" class="hy-code">{{ fmt(view.result.minDepthM, 3) }}–{{ fmt(view.result.maxDepthM, 3) }} m</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.gvf-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.gv-mono {
  font-family: var(--hy-mono);
}
.gv-select-field {
  flex: 0 0 126px;
  min-width: 112px;
}
.gv-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.gv-main {
  flex: 1 1 470px;
  min-width: 280px;
}
.gv-side {
  flex: 0 0 252px;
  min-width: 220px;
}
.gv-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.gv-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.gv-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.gv-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.gv-curve {
  stroke-width: 2.2;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.gv-curve--wse {
  stroke: #2563eb;
}
.gv-curve--bed {
  stroke: #475569;
  stroke-width: 2.4;
}
.gv-curve--energy {
  stroke: #0f766e;
}
.gv-ref {
  stroke-width: 1.2;
  stroke-dasharray: 6 4;
}
.gv-ref--normal {
  stroke: #d97706;
}
.gv-ref--critical {
  stroke: #dc2626;
}
.gv-dot {
  stroke: var(--hy-surface);
  stroke-width: 1.4;
}
.gv-dot--control {
  fill: #0f766e;
}
.gv-dot--critical {
  fill: #dc2626;
}
.gv-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.gv-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.gv-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
}
.gv-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.gv-swatch {
  width: 14px;
  height: 4px;
  border-radius: 2px;
  display: inline-block;
}
.gv-swatch--wse {
  background: #2563eb;
}
.gv-swatch--bed {
  background: #475569;
}
.gv-swatch--energy {
  background: #0f766e;
}
.gv-swatch--normal {
  background: repeating-linear-gradient(90deg, #d97706 0 4px, transparent 4px 7px);
}
.gv-swatch--critical {
  background: repeating-linear-gradient(90deg, #dc2626 0 4px, transparent 4px 7px);
}
.gv-dot-legend {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
}
.gv-dot-legend--critical {
  background: #dc2626;
}
.gv-dot-legend--control {
  background: #0f766e;
}
.gv-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 8px;
  padding: 3px 12px;
  border-radius: 999px;
  background: color-mix(in srgb, #2563eb 13%, transparent);
  color: #1d4ed8;
  font-weight: 700;
  font-family: var(--hy-mono);
}
.gv-badge-sep {
  opacity: 0.5;
}
.gv-kv {
  min-width: 0;
  margin: 0 0 10px;
}
.gv-kv dt,
.gv-kv dd {
  white-space: nowrap;
}
@media (max-width: 560px) {
  .gv-layout {
    flex-direction: column;
  }
  .gv-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
