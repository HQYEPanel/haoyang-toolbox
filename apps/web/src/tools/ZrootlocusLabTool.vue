<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solveZRootLocus, type ZRootInput, type ZRootResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface ZrForm {
  plantA: string;
  sampleTimeS: string;
  gain: string;
}

interface ZrPreset {
  key: "mild" | "nearCritical" | "damped" | "unstable";
  data: ZrForm;
}

const PRESETS: ZrPreset[] = [
  { key: "mild", data: { plantA: "1", sampleTimeS: "0.1", gain: "4" } },
  { key: "nearCritical", data: { plantA: "1", sampleTimeS: "0.1", gain: "16" } },
  { key: "damped", data: { plantA: "2", sampleTimeS: "0.5", gain: "1" } },
  { key: "unstable", data: { plantA: "1", sampleTimeS: "0.1", gain: "25" } },
];

const KEYS: (keyof ZrForm)[] = ["plantA", "sampleTimeS", "gain"];
const form = ref<ZrForm>({ ...PRESETS[0]!.data });

function applyPreset(p: ZrPreset): void {
  form.value = { ...p.data };
}

const activePreset = computed(() => {
  const f = form.value;
  return PRESETS.find((p) => KEYS.every((k) => p.data[k] === f[k]))?.key ?? "";
});

function readNumber(text: string): number | null {
  const v = text.trim();
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function fmt(value: number | null, digits = 4): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

function fmtCoeff(value: number): string {
  if (!Number.isFinite(value)) return "—";
  if (Math.abs(value) >= 1e4 || (Math.abs(value) < 1e-3 && value !== 0)) return value.toExponential(4);
  return value.toFixed(6);
}

const view = computed<{ result: ZRootResult | null; error: string }>(() => {
  const parsed: Partial<Record<keyof ZrForm, number>> = {};
  for (const key of KEYS) {
    const n = readNumber(form.value[key]);
    if (n === null) return { result: null, error: t("tools.zrootlocus-lab.invalid") };
    parsed[key] = n;
  }
  try {
    const input: ZRootInput = { plantA: parsed.plantA!, sampleTimeS: parsed.sampleTimeS!, gain: parsed.gain! };
    return { result: solveZRootLocus(input), error: "" };
  } catch {
    return { result: null, error: t("tools.zrootlocus-lab.invalid") };
  }
});

const ZW = 440;
const ZH = 300;
const STEP_W = 440;
const STEP_H = 204;

const zChart = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const cx = 150;
  const cy = 150;
  const scale = 104;
  const xOf = (re: number): number => cx + re * scale;
  const yOf = (im: number): number => cy - im * scale;
  const path1 = r.locus.map((p) => `${xOf(p.root1.re).toFixed(2)},${yOf(p.root1.im).toFixed(2)}`).join(" ");
  const path2 = r.locus.map((p) => `${xOf(p.root2.re).toFixed(2)},${yOf(p.root2.im).toFixed(2)}`).join(" ");
  return {
    cx,
    cy,
    scale,
    path1,
    path2,
    crit: r.criticalRoots.map((p) => ({ x: xOf(p.re), y: yOf(p.im) })),
    cur: r.currentRoots.map((p) => ({ x: xOf(p.re), y: yOf(p.im) })),
  };
});

const stepChart = computed(() => {
  const r = view.value.result;
  if (!r || r.response.length === 0) return null;
  const m = { left: 44, right: 14, top: 14, bottom: 30 };
  const plotW = STEP_W - m.left - m.right;
  const plotH = STEP_H - m.top - m.bottom;
  const ys = r.response.map((p) => p.y);
  const yMin = Math.min(0, ...ys);
  const yMax = Math.max(1.05, Math.max(...ys) * 1.04);
  const maxStep = r.response[r.response.length - 1]!.step;
  const xOf = (n: number): number => m.left + (n / maxStep) * plotW;
  const yOf = (v: number): number => m.top + plotH - ((v - yMin) / (yMax - yMin)) * plotH;
  const path = r.response.map((p) => `${xOf(p.step).toFixed(2)},${yOf(p.y).toFixed(2)}`).join(" ");
  const ticks = [0, 20, 40, 60, 80].filter((n) => n <= maxStep).map((n) => ({ n, x: xOf(n) }));
  const yTicks = [0, 0.5, 1, 1.5, 2].filter((v) => v <= yMax && v >= yMin).map((v) => ({ v, y: yOf(v) }));
  return { path, ticks, yTicks, refY: yOf(1), zeroY: yOf(0), plotW, plotH };
});

const rootsText = computed(() => {
  const r = view.value.result;
  if (!r) return "—";
  const [a, b] = r.currentRoots;
  const format = (p: { re: number; im: number }): string => {
    if (Math.abs(p.im) < 1e-9) return p.re.toFixed(4);
    return `${p.re.toFixed(4)} ± j${Math.abs(p.im).toFixed(4)}`;
  };
  if (Math.abs(a.im) < 1e-9) {
    const hi = Math.max(a.re, b.re);
    const lo = Math.min(a.re, b.re);
    return `${hi.toFixed(4)} / ${lo.toFixed(4)}`;
  }
  return format(a);
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.zrootlocus-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`zr-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.zrootlocus-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.zrootlocus-lab.hint") }}</p>

      <div class="hy-form-row">
        <div v-for="key in KEYS" :key="key" class="hy-field hy-field--plain">
          <label :for="`zr-${key}`">{{ t(`tools.zrootlocus-lab.fields.${key}`) }}</label>
          <input :id="`zr-${key}`" v-model="form[key]" class="hy-input zr-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="zr-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && zChart">
        <div class="zr-layout">
          <div class="zr-main">
            <span class="zr-sub">{{ t("tools.zrootlocus-lab.labels.chartZ") }}</span>
            <svg id="zr-svg-z" class="zr-svg" :viewBox="`0 0 ${ZW} ${ZH}`" role="img" :aria-label="t('tools.zrootlocus-lab.labels.chartZ')">
              <line :x1="zChart.cx - 135" :y1="zChart.cy" :x2="zChart.cx + 135" :y2="zChart.cy" class="zr-axis" />
              <line :x1="zChart.cx" :y1="zChart.cy - 135" :x2="zChart.cx" :y2="zChart.cy + 135" class="zr-axis" />
              <circle :cx="zChart.cx" :cy="zChart.cy" :r="zChart.scale" class="zr-unit" />
              <polyline id="zr-locus-1" :points="zChart.path1" class="zr-locus" />
              <polyline id="zr-locus-2" :points="zChart.path2" class="zr-locus" />
              <circle v-for="(p, i) in zChart.crit" :key="`zrc${i}`" :cx="p.x" :cy="p.y" r="4" class="zr-crit" />
              <circle v-for="(p, i) in zChart.cur" :key="`zrk${i}`" :cx="p.x" :cy="p.y" r="5" class="zr-cur" />
              <text :x="zChart.cx + 135" :y="zChart.cy + 14" class="zr-tick" text-anchor="end">Re</text>
              <text :x="zChart.cx + 6" :y="zChart.cy - 135" class="zr-tick">Im</text>
              <text :x="zChart.cx + zChart.scale" :y="zChart.cy - 6" class="zr-tick" text-anchor="middle">1</text>
              <text :x="zChart.cx - zChart.scale" :y="zChart.cy - 6" class="zr-tick" text-anchor="middle">−1</text>
              <text :x="zChart.cx + 8" :y="zChart.cy - zChart.scale + 10" class="zr-tick">j</text>
              <text :x="zChart.cx + 8" :y="zChart.cy + zChart.scale - 2" class="zr-tick">−j</text>
            </svg>
            <p class="zr-legend-row">
              <span><i class="zr-swatch zr-swatch--locus" />{{ t("tools.zrootlocus-lab.labels.legendLocus") }}</span>
              <span><i class="zr-swatch zr-swatch--crit" />{{ t("tools.zrootlocus-lab.labels.legendCrit") }}</span>
              <span><i class="zr-swatch zr-swatch--cur" />{{ t("tools.zrootlocus-lab.labels.legendCur") }}</span>
            </p>

            <span class="zr-sub">{{ t("tools.zrootlocus-lab.labels.chartStep") }}</span>
            <svg v-if="stepChart" id="zr-svg-step" class="zr-svg" :viewBox="`0 0 ${STEP_W} ${STEP_H}`" role="img" :aria-label="t('tools.zrootlocus-lab.labels.chartStep')">
              <line v-for="(tk, i) in stepChart.yTicks" :key="`zry${i}`" :x1="44" :y1="tk.y" :x2="STEP_W - 14" :y2="tk.y" class="zr-grid" />
              <line :x1="44" :y1="stepChart.zeroY" :x2="STEP_W - 14" :y2="stepChart.zeroY" class="zr-axis" />
              <line :x1="44" :y1="stepChart.refY" :x2="STEP_W - 14" :y2="stepChart.refY" class="zr-ref" />
              <polyline id="zr-line-step" :points="stepChart.path" class="zr-step" />
              <text v-for="(tk, i) in stepChart.yTicks" :key="`zryt${i}`" x="38" :y="tk.y + 3" class="zr-tick" text-anchor="end">{{ tk.v.toFixed(1) }}</text>
              <text v-for="(tk, i) in stepChart.ticks" :key="`zrxt${i}`" :x="tk.x" :y="STEP_H - 14" class="zr-tick" text-anchor="middle">{{ tk.n }}</text>
              <text :x="44 + stepChart.plotW / 2" :y="STEP_H - 2" class="zr-ax" text-anchor="middle">{{ t("tools.zrootlocus-lab.labels.axisStep") }}</text>
            </svg>
            <p v-else id="zr-step-none" class="hy-note zr-warn">{{ t("tools.zrootlocus-lab.notes.unstable") }}</p>
            <p class="hy-note">{{ t("tools.zrootlocus-lab.notes.z") }}</p>
          </div>

          <div class="zr-side">
            <h3 class="zr-sub">{{ t("tools.zrootlocus-lab.labels.groupDiscrete") }}</h3>
            <dl class="hy-kv zr-kv">
              <dt>{{ t("tools.zrootlocus-lab.labels.b1") }}</dt>
              <dd><span id="zr-b1" class="hy-code">{{ fmtCoeff(view.result.b1) }}</span></dd>
              <dt>{{ t("tools.zrootlocus-lab.labels.b0") }}</dt>
              <dd><span id="zr-b0" class="hy-code">{{ fmtCoeff(view.result.b0) }}</span></dd>
              <dt>{{ t("tools.zrootlocus-lab.labels.d1") }}</dt>
              <dd><span id="zr-d1" class="hy-code">{{ fmtCoeff(view.result.d1) }}</span></dd>
              <dt>{{ t("tools.zrootlocus-lab.labels.d0") }}</dt>
              <dd><span id="zr-d0" class="hy-code">{{ fmtCoeff(view.result.d0) }}</span></dd>
            </dl>

            <h3 class="zr-sub">{{ t("tools.zrootlocus-lab.labels.groupStability") }}</h3>
            <dl class="hy-kv zr-kv">
              <dt>{{ t("tools.zrootlocus-lab.labels.kcr") }}</dt>
              <dd><span id="zr-kcr" class="hy-code">{{ fmt(view.result.criticalGain, 4) }}</span></dd>
              <dt>{{ t("tools.zrootlocus-lab.labels.roots") }}</dt>
              <dd><span id="zr-roots" class="hy-code">{{ rootsText }}</span></dd>
              <dt>{{ t("tools.zrootlocus-lab.labels.maxMag") }}</dt>
              <dd><span id="zr-maxmag" class="hy-code">{{ fmt(view.result.maxMag, 5) }}</span></dd>
              <dt>{{ t("tools.zrootlocus-lab.labels.stable") }}</dt>
              <dd><span id="zr-stable" class="hy-code" :class="view.result.stable ? 'zr-ok' : 'zr-bad'">{{ t(view.result.stable ? "tools.zrootlocus-lab.labels.yes" : "tools.zrootlocus-lab.labels.no") }}</span></dd>
            </dl>

            <h3 class="zr-sub">{{ t("tools.zrootlocus-lab.labels.groupTime") }}</h3>
            <dl class="hy-kv zr-kv">
              <dt>{{ t("tools.zrootlocus-lab.labels.zeta") }}</dt>
              <dd><span id="zr-zeta" class="hy-code">{{ fmt(view.result.zeta, 4) }}</span></dd>
              <dt>{{ t("tools.zrootlocus-lab.labels.wn") }}</dt>
              <dd><span id="zr-wn" class="hy-code">{{ fmt(view.result.omegaNRadS, 4) }} rad/s</span></dd>
              <dt>{{ t("tools.zrootlocus-lab.labels.osEst") }}</dt>
              <dd><span id="zr-os-est" class="hy-code">{{ fmt(view.result.overshootEstPct, 3) }} %</span></dd>
              <dt>{{ t("tools.zrootlocus-lab.labels.os") }}</dt>
              <dd><span id="zr-os" class="hy-code">{{ fmt(view.result.overshootPct, 3) }} %</span></dd>
              <dt>{{ t("tools.zrootlocus-lab.labels.peak") }}</dt>
              <dd><span id="zr-peak" class="hy-code">{{ view.result.peakStep === null ? "—" : String(view.result.peakStep) }}</span></dd>
              <dt>{{ t("tools.zrootlocus-lab.labels.ts") }}</dt>
              <dd><span id="zr-ts" class="hy-code">{{ fmt(view.result.settlingTimeS, 3) }} s</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.zrootlocus-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.zr-mono { font-family: var(--hy-mono); }
.zr-layout { display: flex; flex-wrap: wrap; gap: 18px; align-items: flex-start; }
.zr-main { flex: 1 1 400px; min-width: 270px; }
.zr-side { flex: 0 0 244px; min-width: 214px; }
.zr-sub { font-size: 14px; font-weight: 600; display: block; margin: 10px 0 4px; }
.zr-svg { width: 100%; max-width: 440px; height: auto; border: 1px solid var(--hy-border); border-radius: 10px; background: var(--hy-surface-2); display: block; }
.zr-grid { stroke: var(--hy-border); stroke-width: 0.7; }
.zr-axis { stroke: #94a3b8; stroke-width: 1.1; }
.zr-unit { fill: none; stroke: #dc2626; stroke-width: 1.2; stroke-dasharray: 5 4; }
.zr-locus { fill: none; stroke: #2563eb; stroke-width: 1.6; }
.zr-crit { fill: none; stroke: #16a34a; stroke-width: 1.8; }
.zr-cur { fill: #f97316; stroke: #c2410c; stroke-width: 1.1; }
.zr-step { fill: none; stroke: #2563eb; stroke-width: 1.8; }
.zr-ref { stroke: #64748b; stroke-width: 1.1; stroke-dasharray: 5 4; }
.zr-tick { font-size: 10px; fill: var(--hy-muted); font-family: var(--hy-mono); }
.zr-ax { font-size: 10px; fill: var(--hy-muted); }
.zr-legend-row { display: flex; flex-wrap: wrap; gap: 12px; font-size: 12px; color: var(--hy-muted); margin: 6px 0; }
.zr-swatch { display: inline-block; width: 12px; height: 3px; vertical-align: middle; margin-right: 4px; }
.zr-swatch--locus { background: #2563eb; }
.zr-swatch--crit { background: #16a34a; }
.zr-swatch--cur { background: #f97316; }
.zr-kv { min-width: 0; margin: 0 0 8px; }
.zr-kv dt { font-size: 12.5px; }
.zr-kv dd { font-size: 13px; }
.zr-ok { color: #047857; }
.zr-bad { color: #dc2626; }
.zr-warn { color: #b45309; }
</style>
