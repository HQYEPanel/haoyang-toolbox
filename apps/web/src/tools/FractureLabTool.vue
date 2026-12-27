<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  FRACTURE_GEOMETRIES,
  geometryFactor,
  solveFracture,
  type FractureGeometry,
  type FractureInput,
  type FractureResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

const geometry = ref<FractureGeometry>("edge");
const crackInput = ref("5");
const widthInput = ref("100");
const stressInput = ref("200");
const toughInput = ref("80");
const rangeInput = ref("150");
const cInput = ref("1e-9");
const mInput = ref("3");

interface FrPreset {
  key: "edge" | "center" | "brittle" | "long";
  geometry: FractureGeometry;
  crack: string;
  width: string;
  stress: string;
  toughness: string;
  range: string;
  c: string;
  m: string;
}

const PRESETS: FrPreset[] = [
  { key: "edge", geometry: "edge", crack: "5", width: "100", stress: "200", toughness: "80", range: "150", c: "1e-9", m: "3" },
  { key: "center", geometry: "center", crack: "8", width: "200", stress: "250", toughness: "60", range: "120", c: "2e-9", m: "3" },
  { key: "brittle", geometry: "edge", crack: "2", width: "80", stress: "600", toughness: "35", range: "200", c: "5e-10", m: "3.5" },
  { key: "long", geometry: "center", crack: "1", width: "300", stress: "150", toughness: "90", range: "100", c: "1e-9", m: "3" },
];

function applyPreset(preset: FrPreset): void {
  geometry.value = preset.geometry;
  crackInput.value = preset.crack;
  widthInput.value = preset.width;
  stressInput.value = preset.stress;
  toughInput.value = preset.toughness;
  rangeInput.value = preset.range;
  cInput.value = preset.c;
  mInput.value = preset.m;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.geometry === geometry.value &&
      p.crack === crackInput.value.trim() &&
      p.width === widthInput.value.trim() &&
      p.stress === stressInput.value.trim() &&
      p.toughness === toughInput.value.trim() &&
      p.range === rangeInput.value.trim() &&
      p.c === cInput.value.trim() &&
      p.m === mInput.value.trim(),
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

function fmtCycleTick(value: number): string {
  if (value >= 1e6) return `${(value / 1e6).toFixed(1)}M`;
  if (value >= 1e3) return `${(value / 1e3).toFixed(0)}k`;
  return fmt(value, 0);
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

interface FrView {
  error: string;
  result: FractureResult | null;
}

const view = computed<FrView>(() => {
  const crack = readNumber(crackInput.value);
  const width = readNumber(widthInput.value);
  const stress = readNumber(stressInput.value);
  const toughness = readNumber(toughInput.value);
  const range = readNumber(rangeInput.value);
  const c = readNumber(cInput.value);
  const m = readNumber(mInput.value);
  if ([crack, width, stress, toughness, range, c, m].some((v) => v === null)) {
    return { error: t("tools.fracture-lab.invalid"), result: null };
  }
  const input: FractureInput = {
    geometry: geometry.value,
    crackMm: crack as number,
    widthMm: width as number,
    stressMpa: stress as number,
    toughness: toughness as number,
    stressRangeMpa: range as number,
    parisC: c as number,
    parisM: m as number,
  };
  try {
    return { error: "", result: solveFracture(input) };
  } catch {
    return { error: t("tools.fracture-lab.invalid"), result: null };
  }
});

const kChart = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const W = 560;
  const H = 238;
  const left = 58;
  const right = 18;
  const top = 16;
  const bottom = 42;
  const plotW = W - left - right;
  const plotH = H - top - bottom;
  const limit =
    r.geometry === "center" ? 0.499999 * r.widthMm : 0.6 * r.widthMm;
  const critical = r.criticalCrackMm;
  let aMax: number;
  if (critical !== null) {
    aMax = Math.min(limit, Math.max(r.crackMm * 1.45, critical * 1.55));
  } else {
    aMax = limit;
  }
  const aStart = Math.min(1e-5, aMax * 0.001);
  let kMaxAtEnd = 0;
  for (let i = 0; i <= 100; i += 1) {
    const a = aStart + ((aMax - aStart) * i) / 100;
    const y = geometryFactor(r.geometry, a, r.widthMm);
    const k = y * r.stressMpa * Math.sqrt((Math.PI * a) / 1000);
    if (k > kMaxAtEnd) kMaxAtEnd = k;
  }
  const yMax = Math.max(r.toughness * 1.16, kMaxAtEnd * 1.06, r.kI * 1.12);
  const xOf = (a: number): number => left + (a / aMax) * plotW;
  const yOf = (k: number): number => top + (1 - k / yMax) * plotH;
  let path = "";
  for (let i = 0; i <= 100; i += 1) {
    const a = aStart + ((aMax - aStart) * i) / 100;
    const k =
      geometryFactor(r.geometry, a, r.widthMm) * r.stressMpa * Math.sqrt((Math.PI * a) / 1000);
    path += `${i === 0 ? "M" : "L"}${xOf(a).toFixed(2)},${yOf(k).toFixed(2)}`;
  }
  const critDot =
    critical !== null && critical <= aMax
      ? { x: xOf(critical), y: yOf(geometryFactor(r.geometry, critical, r.widthMm) * r.stressMpa * Math.sqrt((Math.PI * critical) / 1000)) }
      : null;
  return {
    W,
    H,
    left,
    right,
    top,
    bottom,
    plotW,
    plotH,
    path,
    xTicks: niceTicks(0, aMax, 4).map((value) => ({ value, x: xOf(value) })),
    yTicks: niceTicks(0, yMax, 4).map((value) => ({ value, y: yOf(value) })),
    kICy: yOf(r.toughness),
    current: { x: xOf(r.crackMm), y: yOf(r.kI) },
    critDot,
  };
});

const growthChart = computed(() => {
  const r = view.value.result;
  if (!r || r.growthCurve.length < 2 || r.cyclesToFailure === null || r.cyclesToFailure <= 0) {
    return null;
  }
  const W = 560;
  const H = 220;
  const left = 58;
  const right = 18;
  const top = 16;
  const bottom = 42;
  const plotW = W - left - right;
  const plotH = H - top - bottom;
  const total = r.cyclesToFailure;
  let aMax = 0;
  for (const p of r.growthCurve) aMax = Math.max(aMax, p.crackMm);
  aMax *= 1.06;
  const xOf = (cycles: number): number => left + (cycles / total) * plotW;
  const yOf = (a: number): number => top + (1 - a / aMax) * plotH;
  const path = r.growthCurve
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.cycles).toFixed(2)},${yOf(p.crackMm).toFixed(2)}`)
    .join("");
  const last = r.growthCurve[r.growthCurve.length - 1]!;
  return {
    W,
    H,
    left,
    right,
    top,
    bottom,
    plotW,
    plotH,
    path,
    xTicks: niceTicks(0, total, 4).map((value) => ({ value, x: xOf(value) })),
    yTicks: niceTicks(0, aMax, 4).map((value) => ({ value, y: yOf(value) })),
    start: { x: xOf(0), y: yOf(r.crackMm) },
    end: { x: xOf(total), y: yOf(last.crackMm) },
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.fracture-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`fr-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.fracture-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.fracture-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain fr-geom-field">
          <label for="fr-geom">{{ t("tools.fracture-lab.fields.geometry") }}</label>
          <select id="fr-geom" v-model="geometry" class="hy-input fr-mono">
            <option v-for="g in FRACTURE_GEOMETRIES" :key="g" :value="g">
              {{ t(`tools.fracture-lab.geometries.${g}`) }}
            </option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="fr-crack">{{ t("tools.fracture-lab.fields.crackMm") }}</label>
          <input id="fr-crack" v-model="crackInput" class="hy-input fr-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="fr-width">{{ t("tools.fracture-lab.fields.widthMm") }}</label>
          <input id="fr-width" v-model="widthInput" class="hy-input fr-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="fr-stress">{{ t("tools.fracture-lab.fields.stressMpa") }}</label>
          <input id="fr-stress" v-model="stressInput" class="hy-input fr-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="fr-tough">{{ t("tools.fracture-lab.fields.toughness") }}</label>
          <input id="fr-tough" v-model="toughInput" class="hy-input fr-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="fr-range">{{ t("tools.fracture-lab.fields.stressRangeMpa") }}</label>
          <input id="fr-range" v-model="rangeInput" class="hy-input fr-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="fr-c">{{ t("tools.fracture-lab.fields.parisC") }}</label>
          <input id="fr-c" v-model="cInput" class="hy-input fr-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="fr-m">{{ t("tools.fracture-lab.fields.parisM") }}</label>
          <input id="fr-m" v-model="mInput" class="hy-input fr-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="fr-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && kChart">
        <div class="fr-layout">
          <div class="fr-main">
            <div class="fr-chart-head">
              <span class="fr-sub">{{ t("tools.fracture-lab.labels.chartK") }}</span>
              <span class="fr-legend">
                <span><i class="fr-swatch fr-swatch--k" />{{ t("tools.fracture-lab.labels.kCurve") }}</span>
                <span><i class="fr-dash fr-dash--kic" />{{ t("tools.fracture-lab.labels.kicLine") }}</span>
                <span><i class="fr-dot-legend fr-dot-legend--current" />{{ t("tools.fracture-lab.labels.currentCrack") }}</span>
              </span>
            </div>
            <svg id="fr-svg-k" class="fr-svg" :viewBox="`0 0 ${kChart.W} ${kChart.H}`" role="img" :aria-label="t('tools.fracture-lab.labels.chartK')">
              <line v-for="(tick, i) in kChart.yTicks" :key="`ky${i}`" :x1="kChart.left" :y1="tick.y" :x2="kChart.W - kChart.right" :y2="tick.y" class="fr-grid" />
              <line v-for="(tick, i) in kChart.xTicks" :key="`kx${i}`" :x1="tick.x" :y1="kChart.top" :x2="tick.x" :y2="kChart.H - kChart.bottom" class="fr-grid" />
              <line id="fr-kic-line" :x1="kChart.left" :y1="kChart.kICy" :x2="kChart.W - kChart.right" :y2="kChart.kICy" class="fr-kic" />
              <path id="fr-kcurve" :d="kChart.path" class="fr-curve fr-curve--k" fill="none" />
              <circle id="fr-dot-cur" :cx="kChart.current.x" :cy="kChart.current.y" r="5" class="fr-pt fr-pt--current" />
              <circle v-if="kChart.critDot" id="fr-dot-crit" :cx="kChart.critDot.x" :cy="kChart.critDot.y" r="5" class="fr-pt fr-pt--crit" />
              <text v-for="(tick, i) in kChart.yTicks" :key="`kyl${i}`" :x="kChart.left - 7" :y="tick.y + 4" class="fr-tick" text-anchor="end">{{ fmt(tick.value, 0) }}</text>
              <text v-for="(tick, i) in kChart.xTicks" :key="`kxl${i}`" :x="tick.x" :y="kChart.H - 20" class="fr-tick" text-anchor="middle">{{ fmt(tick.value, 0) }}</text>
              <text :x="kChart.left + kChart.plotW / 2" :y="kChart.H - 5" class="fr-ax" text-anchor="middle">{{ t("tools.fracture-lab.labels.axisCrack") }}</text>
              <text :x="13" :y="kChart.top + kChart.plotH / 2" class="fr-ax" text-anchor="middle" :transform="`rotate(-90 13 ${kChart.top + kChart.plotH / 2})`">{{ t("tools.fracture-lab.labels.axisK") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.fracture-lab.notes.chartK") }}</p>

            <div class="fr-chart-head">
              <span class="fr-sub">{{ t("tools.fracture-lab.labels.chartGrowth") }}</span>
              <span class="fr-legend">
                <span><i class="fr-swatch fr-swatch--growth" />{{ t("tools.fracture-lab.labels.growthCurve") }}</span>
              </span>
            </div>
            <svg v-if="growthChart" id="fr-svg-growth" class="fr-svg" :viewBox="`0 0 ${growthChart.W} ${growthChart.H}`" role="img" :aria-label="t('tools.fracture-lab.labels.chartGrowth')">
              <line v-for="(tick, i) in growthChart.yTicks" :key="`gy${i}`" :x1="growthChart.left" :y1="tick.y" :x2="growthChart.W - growthChart.right" :y2="tick.y" class="fr-grid" />
              <line v-for="(tick, i) in growthChart.xTicks" :key="`gx${i}`" :x1="tick.x" :y1="growthChart.top" :x2="tick.x" :y2="growthChart.H - growthChart.bottom" class="fr-grid" />
              <path id="fr-growth" :d="growthChart.path" class="fr-curve fr-curve--growth" fill="none" />
              <circle :cx="growthChart.start.x" :cy="growthChart.start.y" r="4.5" class="fr-pt fr-pt--start" />
              <circle :cx="growthChart.end.x" :cy="growthChart.end.y" r="4.5" class="fr-pt fr-pt--crit" />
              <text v-for="(tick, i) in growthChart.yTicks" :key="`gyl${i}`" :x="growthChart.left - 7" :y="tick.y + 4" class="fr-tick" text-anchor="end">{{ fmt(tick.value, 1) }}</text>
              <text v-for="(tick, i) in growthChart.xTicks" :key="`gxl${i}`" :x="tick.x" :y="growthChart.H - 20" class="fr-tick" text-anchor="middle">{{ fmtCycleTick(tick.value) }}</text>
              <text :x="growthChart.left + growthChart.plotW / 2" :y="growthChart.H - 5" class="fr-ax" text-anchor="middle">{{ t("tools.fracture-lab.labels.axisCycles") }}</text>
              <text :x="13" :y="growthChart.top + growthChart.plotH / 2" class="fr-ax" text-anchor="middle" :transform="`rotate(-90 13 ${growthChart.top + growthChart.plotH / 2})`">{{ t("tools.fracture-lab.labels.axisCrack") }}</text>
            </svg>
            <p v-else id="fr-growth-note" class="hy-note">{{ t("tools.fracture-lab.notes.noGrowth") }}</p>
            <p v-if="growthChart" class="hy-note">{{ t("tools.fracture-lab.notes.chartGrowth") }}</p>
          </div>

          <div class="fr-side">
            <h3 class="fr-sub">{{ t("tools.fracture-lab.labels.staticGroup") }}</h3>
            <p class="fr-status" :class="view.result.safe ? 'fr-status--safe' : 'fr-status--bad'">
              <span id="fr-status">{{ view.result.safe ? t("tools.fracture-lab.status.safe") : t("tools.fracture-lab.status.unsafe") }}</span>
            </p>
            <dl class="hy-kv fr-kv">
              <dt>{{ t("tools.fracture-lab.labels.geometryFactor") }}</dt>
              <dd><span id="fr-y" class="hy-code">{{ fmt(view.result.geometryFactor, 4) }}</span></dd>
              <dt>{{ t("tools.fracture-lab.labels.kI") }}</dt>
              <dd><span id="fr-ki" class="hy-code">{{ fmt(view.result.kI, 2) }} MPa·√m</span></dd>
              <dt>{{ t("tools.fracture-lab.labels.safetyFactor") }}</dt>
              <dd><span id="fr-sf" class="hy-code">{{ fmt(view.result.safetyFactor, 2) }}</span></dd>
              <dt>{{ t("tools.fracture-lab.labels.criticalCrack") }}</dt>
              <dd><span id="fr-ac" class="hy-code">{{ view.result.criticalCrackMm === null ? "—" : `${fmt(view.result.criticalCrackMm, 2)} mm` }}</span></dd>
              <dt>{{ t("tools.fracture-lab.labels.criticalStress") }}</dt>
              <dd><span id="fr-sc" class="hy-code">{{ fmt(view.result.criticalStressMpa, 2) }} MPa</span></dd>
            </dl>
            <p v-if="!view.result.criticalWithinRange" id="fr-range-note" class="hy-note">{{ t("tools.fracture-lab.notes.outOfRange") }}</p>
            <h3 class="fr-sub">{{ t("tools.fracture-lab.labels.fatigueGroup") }}</h3>
            <dl class="hy-kv fr-kv">
              <dt>{{ t("tools.fracture-lab.labels.deltaK") }}</dt>
              <dd><span id="fr-dk" class="hy-code">{{ fmt(view.result.deltaK, 2) }} MPa·√m</span></dd>
              <dt>{{ t("tools.fracture-lab.labels.dadn") }}</dt>
              <dd><span id="fr-dadn" class="hy-code">{{ view.result.dadnMmPerCycle.toExponential(2) }} mm/cycle</span></dd>
              <dt>{{ t("tools.fracture-lab.labels.cycles") }}</dt>
              <dd><span id="fr-cycles" class="hy-code">{{ view.result.cyclesToFailure === null ? "—" : fmt(view.result.cyclesToFailure, 0) }}</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.fracture-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.fr-mono {
  font-family: var(--hy-mono);
}
.fr-geom-field {
  flex: 0 0 132px;
  min-width: 118px;
}
.fr-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.fr-main {
  flex: 1 1 470px;
  min-width: 280px;
}
.fr-side {
  flex: 0 0 258px;
  min-width: 228px;
}
.fr-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.fr-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.fr-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.fr-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.fr-kic {
  stroke: #dc2626;
  stroke-width: 1.3;
  stroke-dasharray: 6 4;
}
.fr-curve {
  stroke-width: 2.3;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.fr-curve--k {
  stroke: #2563eb;
}
.fr-curve--growth {
  stroke: #0f766e;
}
.fr-pt {
  stroke: var(--hy-surface);
  stroke-width: 1.3;
}
.fr-pt--current {
  fill: #2563eb;
}
.fr-pt--crit {
  fill: #dc2626;
}
.fr-pt--start {
  fill: #0f766e;
}
.fr-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.fr-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.fr-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
}
.fr-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.fr-swatch {
  width: 14px;
  height: 4px;
  border-radius: 2px;
  display: inline-block;
}
.fr-swatch--k {
  background: #2563eb;
}
.fr-swatch--growth {
  background: #0f766e;
}
.fr-dash {
  width: 14px;
  height: 0;
  display: inline-block;
  border-top: 2px dashed #dc2626;
}
.fr-dot-legend {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
}
.fr-dot-legend--current {
  background: #2563eb;
}
.fr-status {
  display: inline-block;
  margin: 0 0 8px;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 12.5px;
  font-weight: 600;
}
.fr-status--safe {
  background: color-mix(in srgb, #059669 16%, transparent);
  color: #047857;
}
.fr-status--bad {
  background: color-mix(in srgb, #dc2626 16%, transparent);
  color: #b91c1c;
}
.fr-kv {
  min-width: 0;
  margin: 0 0 10px;
}
.fr-kv dt,
.fr-kv dd {
  white-space: nowrap;
}
@media (max-width: 560px) {
  .fr-layout {
    flex-direction: column;
  }
  .fr-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
