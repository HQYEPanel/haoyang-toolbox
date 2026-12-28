<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solveGaussian, type GaussianInput, type GaussianResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface GaPreset {
  key: "hene" | "collimate" | "expand" | "focus";
  w0: string;
  wl: string;
  f: string;
  d1: string;
}

const PRESETS: GaPreset[] = [
  { key: "hene", w0: "200", wl: "632.8", f: "200", d1: "100" },
  { key: "collimate", w0: "200", wl: "632.8", f: "500", d1: "98.15" },
  { key: "expand", w0: "100", wl: "632.8", f: "100", d1: "200" },
  { key: "focus", w0: "500", wl: "1064", f: "100", d1: "300" },
];

const w0Input = ref(PRESETS[0]!.w0);
const wlInput = ref(PRESETS[0]!.wl);
const fInput = ref(PRESETS[0]!.f);
const d1Input = ref(PRESETS[0]!.d1);

function applyPreset(p: GaPreset): void {
  w0Input.value = p.w0;
  wlInput.value = p.wl;
  fInput.value = p.f;
  d1Input.value = p.d1;
}

const activePreset = computed(() => {
  const m = PRESETS.find(
    (p) =>
      p.w0 === w0Input.value.trim() &&
      p.wl === wlInput.value.trim() &&
      p.f === fInput.value.trim() &&
      p.d1 === d1Input.value.trim(),
  );
  return m?.key ?? "";
});

function readNumber(text: string): number | null {
  const v = text.trim();
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function fmt(value: number | null, digits = 2): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

function niceTicks(min: number, max: number, count = 4): number[] {
  const span = max - min;
  if (!(span > 0)) return [min];
  const raw = span / count;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((c) => c >= raw) ?? 10 * pow;
  const out: number[] = [];
  for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + step * 1e-6; v += step) {
    out.push(Number(v.toPrecision(10)));
  }
  return out;
}

const view = computed<{ result: GaussianResult | null; error: string }>(() => {
  const nums = [
    readNumber(w0Input.value),
    readNumber(wlInput.value),
    readNumber(fInput.value),
    readNumber(d1Input.value),
  ];
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.gaussian-lab.invalid") };
  try {
    const [waistUm, wavelengthNm, focalMm, lensDistanceMm] = nums as number[];
    const input: GaussianInput = {
      waistUm: waistUm!,
      wavelengthNm: wavelengthNm!,
      focalMm: focalMm!,
      lensDistanceMm: lensDistanceMm!,
    };
    return { result: solveGaussian(input), error: "" };
  } catch {
    return { result: null, error: t("tools.gaussian-lab.invalid") };
  }
});

const CHART = { W: 540, H: 280, left: 52, right: 16, top: 20, bottom: 40 };

const plot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = CHART.W - CHART.left - CHART.right;
  const plotH = CHART.H - CHART.top - CHART.bottom;
  const zMax = Math.max(r.curveAfter[r.curveAfter.length - 1]!.zMm, r.input.lensDistanceMm, 1);
  let wMax = 0;
  for (const p of [...r.curveBefore, ...r.curveAfter]) wMax = Math.max(wMax, p.wMm);
  const yMax = wMax * 1.12;
  const xOf = (z: number): number => CHART.left + (z / zMax) * plotW;
  const yOf = (w: number): number => CHART.top + ((yMax - w) / yMax) * plotH;
  const pathOf = (pts: { zMm: number; wMm: number }[]): string =>
    pts.map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.zMm).toFixed(2)},${yOf(p.wMm).toFixed(2)}`).join(" ");
  const waistInRange = r.waistAfterPosMm >= 0 && r.waistAfterPosMm <= zMax;
  return {
    dBefore: pathOf(r.curveBefore),
    dAfter: pathOf(r.curveAfter),
    lensX: xOf(r.input.lensDistanceMm),
    waistX: waistInRange ? xOf(r.waistAfterPosMm) : null,
    waistY: waistInRange ? yOf(r.waistAfterMm) : null,
    xTicks: niceTicks(0, zMax, 5).map((v) => ({ v, x: xOf(v) })),
    yTicks: niceTicks(0, yMax, 4).map((v) => ({ v, y: yOf(v) })),
    plotW,
    plotH,
    waistInRange,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.gaussian-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`ga-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.gaussian-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.gaussian-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="ga-w0">{{ t("tools.gaussian-lab.fields.waist") }}</label>
          <input id="ga-w0" v-model="w0Input" class="hy-input ga-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ga-wl">{{ t("tools.gaussian-lab.fields.wavelength") }}</label>
          <input id="ga-wl" v-model="wlInput" class="hy-input ga-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ga-f">{{ t("tools.gaussian-lab.fields.focal") }}</label>
          <input id="ga-f" v-model="fInput" class="hy-input ga-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ga-d1">{{ t("tools.gaussian-lab.fields.lensDistance") }}</label>
          <input id="ga-d1" v-model="d1Input" class="hy-input ga-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="ga-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && plot">
        <div class="ga-layout">
          <div class="ga-main">
            <div class="ga-chart-head">
              <span class="ga-sub">{{ t("tools.gaussian-lab.labels.chart") }}</span>
              <span class="ga-legend">
                <span><i class="ga-swatch" />{{ t("tools.gaussian-lab.labels.legendCurve") }}</span>
                <span><i class="ga-lens-icon" />{{ t("tools.gaussian-lab.labels.legendLens") }}</span>
                <span><i class="ga-waist-icon" />{{ t("tools.gaussian-lab.labels.legendWaist") }}</span>
              </span>
            </div>
            <svg id="ga-svg-profile" class="ga-svg" :viewBox="`0 0 ${CHART.W} ${CHART.H}`" role="img" :aria-label="t('tools.gaussian-lab.labels.chart')">
              <line v-for="(tick, i) in plot.yTicks" :key="`gy${i}`" :x1="CHART.left" :y1="tick.y" :x2="CHART.W - CHART.right" :y2="tick.y" class="ga-grid" />
              <line v-for="(tick, i) in plot.xTicks" :key="`gx${i}`" :x1="tick.x" :y1="CHART.top" :x2="tick.x" :y2="CHART.H - CHART.bottom" class="ga-grid" />
              <path id="ga-path-before" :d="plot.dBefore" class="ga-curve" fill="none" />
              <path id="ga-path-after" :d="plot.dAfter" class="ga-curve" fill="none" />
              <line id="ga-line-lens" :x1="plot.lensX" :y1="CHART.top" :x2="plot.lensX" :y2="CHART.H - CHART.bottom" class="ga-lens" />
              <text :x="plot.lensX" :y="CHART.top - 6" class="ga-ax" text-anchor="middle">{{ t("tools.gaussian-lab.labels.lensTag") }}</text>
              <template v-if="plot.waistX !== null && plot.waistY !== null">
                <line :x1="plot.waistX" :y1="plot.waistY" :x2="plot.waistX" :y2="CHART.H - CHART.bottom" class="ga-waist-line" />
                <circle :cx="plot.waistX" :cy="plot.waistY" r="4" class="ga-waist-dot" />
              </template>
              <text v-for="(tick, i) in plot.yTicks" :key="`gyl${i}`" :x="CHART.left - 7" :y="tick.y + 3" class="ga-tick" text-anchor="end">{{ fmt(tick.v, 2) }}</text>
              <text v-for="(tick, i) in plot.xTicks" :key="`gxl${i}`" :x="tick.x" :y="CHART.H - 20" class="ga-tick" text-anchor="middle">{{ fmt(tick.v, 0) }}</text>
              <text :x="CHART.left + plot.plotW / 2" :y="CHART.H - 4" class="ga-ax" text-anchor="middle">{{ t("tools.gaussian-lab.labels.axisZ") }}</text>
              <text :x="13" :y="CHART.top + plot.plotH / 2" class="ga-ax" text-anchor="middle" :transform="`rotate(-90 13 ${CHART.top + plot.plotH / 2})`">{{ t("tools.gaussian-lab.labels.axisW") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.gaussian-lab.notes.curve") }}</p>
          </div>

          <div class="ga-side">
            <h3 class="ga-sub">{{ t("tools.gaussian-lab.labels.groupIn") }}</h3>
            <dl class="hy-kv ga-kv">
              <dt>{{ t("tools.gaussian-lab.labels.zr0") }}</dt>
              <dd><span id="ga-zr0" class="hy-code">{{ fmt(view.result.rayleigh0Mm, 2) }} mm</span></dd>
              <dt>{{ t("tools.gaussian-lab.labels.wLens") }}</dt>
              <dd><span id="ga-wlens" class="hy-code">{{ fmt(view.result.wAtLensMm * 1000, 2) }} μm</span></dd>
              <dt>{{ t("tools.gaussian-lab.labels.div0") }}</dt>
              <dd><span id="ga-div0" class="hy-code">{{ fmt(view.result.divergence0Mrad, 3) }} mrad</span></dd>
            </dl>
            <h3 class="ga-sub">{{ t("tools.gaussian-lab.labels.groupOut") }}</h3>
            <dl class="hy-kv ga-kv">
              <dt>{{ t("tools.gaussian-lab.labels.w0After") }}</dt>
              <dd><span id="ga-w0a" class="hy-code">{{ fmt(view.result.waistAfterMm * 1000, 2) }} μm</span></dd>
              <dt>{{ t("tools.gaussian-lab.labels.zr2") }}</dt>
              <dd><span id="ga-zr2" class="hy-code">{{ fmt(view.result.rayleighAfterMm, 2) }} mm</span></dd>
              <dt>{{ t("tools.gaussian-lab.labels.d2") }}</dt>
              <dd><span id="ga-d2" class="hy-code">{{ fmt(view.result.waistAfterFromLensMm, 2) }} mm</span></dd>
              <dt>{{ t("tools.gaussian-lab.labels.pos") }}</dt>
              <dd><span id="ga-pos" class="hy-code">{{ fmt(view.result.waistAfterPosMm, 1) }} mm</span></dd>
              <dt>{{ t("tools.gaussian-lab.labels.magnification") }}</dt>
              <dd><span id="ga-mag" class="hy-code">{{ fmt(view.result.magnification, 4) }}</span></dd>
              <dt>{{ t("tools.gaussian-lab.labels.div2") }}</dt>
              <dd><span id="ga-div2" class="hy-code">{{ fmt(view.result.divergenceAfterMrad, 3) }} mrad</span></dd>
              <dt>{{ t("tools.gaussian-lab.labels.beamState") }}</dt>
              <dd>
                <span id="ga-col" class="hy-code" :class="view.result.collimated ? 'ga-warn' : ''">
                  {{ t(view.result.collimated ? "tools.gaussian-lab.labels.collimated" : "tools.gaussian-lab.labels.focused") }}
                </span>
              </dd>
            </dl>
            <h3 class="ga-sub">{{ t("tools.gaussian-lab.labels.groupQ") }}</h3>
            <dl class="hy-kv ga-kv">
              <dt>Re(q2)</dt>
              <dd><span id="ga-qre" class="hy-code">{{ fmt(view.result.qAfter.re, 2) }} mm</span></dd>
              <dt>Im(q2)</dt>
              <dd><span id="ga-qim" class="hy-code">{{ fmt(view.result.qAfter.im, 2) }} mm</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.gaussian-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.ga-mono {
  font-family: var(--hy-mono);
}
.ga-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.ga-main {
  flex: 1 1 440px;
  min-width: 270px;
}
.ga-side {
  flex: 0 0 250px;
  min-width: 218px;
}
.ga-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 4px 0 5px;
}
.ga-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 10px 0 4px;
}
.ga-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.ga-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.ga-curve {
  stroke: #2563eb;
  stroke-width: 2;
  stroke-linejoin: round;
}
.ga-lens {
  stroke: #f59e0b;
  stroke-width: 1.6;
  stroke-dasharray: 6 4;
}
.ga-waist-line {
  stroke: #059669;
  stroke-width: 1.3;
  stroke-dasharray: 3 3;
}
.ga-waist-dot {
  fill: #059669;
  stroke: #065f46;
  stroke-width: 1;
}
.ga-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.ga-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.ga-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.ga-swatch {
  display: inline-block;
  width: 14px;
  height: 3px;
  background: #2563eb;
  border-radius: 2px;
  margin-right: 4px;
  vertical-align: middle;
}
.ga-lens-icon {
  display: inline-block;
  width: 0;
  height: 10px;
  border-left: 2px dashed #f59e0b;
  margin-right: 4px;
  vertical-align: middle;
}
.ga-waist-icon {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #059669;
  margin-right: 4px;
  vertical-align: middle;
}
.ga-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.ga-kv dt {
  font-size: 12.5px;
}
.ga-kv dd {
  font-size: 13px;
}
.ga-kv dt,
.ga-kv dd {
  white-space: nowrap;
}
.ga-warn {
  color: #b45309;
}
</style>
