<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solveForm, type FormDist, type FormInput, type FormResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface FmForm {
  muR: string;
  covR: string;
  muS: string;
  covS: string;
  dist: FormDist;
}

interface FmPreset {
  key: "standard" | "near" | "lognormal" | "highRel";
  data: FmForm;
}

const PRESETS: FmPreset[] = [
  { key: "standard", data: { muR: "100", covR: "0.1", muS: "60", covS: "0.15", dist: "normal" } },
  { key: "near", data: { muR: "100", covR: "0.15", muS: "80", covS: "0.2", dist: "normal" } },
  { key: "lognormal", data: { muR: "120", covR: "0.15", muS: "80", covS: "0.2", dist: "lognormal" } },
  { key: "highRel", data: { muR: "200", covR: "0.1", muS: "80", covS: "0.15", dist: "normal" } },
];

const NUM_KEYS = ["muR", "covR", "muS", "covS"] as const;
type NumKey = (typeof NUM_KEYS)[number];

const form = ref<FmForm>({ ...PRESETS[0]!.data });

function applyPreset(p: FmPreset): void {
  form.value = { ...p.data };
}

const activePreset = computed(() => {
  const f = form.value;
  return (
    PRESETS.find((p) => p.data.dist === f.dist && NUM_KEYS.every((k) => p.data[k] === f[k]))?.key ?? ""
  );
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

function fmtPf(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  if (value === 0) return "0";
  if (value < 1e-4) return value.toExponential(3);
  return value.toFixed(6);
}

const view = computed<{ result: FormResult | null; error: string }>(() => {
  const parsed: Partial<Record<NumKey, number>> = {};
  for (const key of NUM_KEYS) {
    const n = readNumber(form.value[key]);
    if (n === null) return { result: null, error: t("tools.form-lab.invalid") };
    parsed[key] = n;
  }
  try {
    const input: FormInput = {
      muR: parsed.muR!,
      covR: parsed.covR!,
      muS: parsed.muS!,
      covS: parsed.covS!,
      dist: form.value.dist,
    };
    return { result: solveForm(input), error: "" };
  } catch {
    return { result: null, error: t("tools.form-lab.invalid") };
  }
});

const SVG_W = 380;
const SVG_H = 370;

const chart = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const cx = 190;
  const cy = 180;
  const half = 140;
  const scale = half / r.uRange;
  const xOf = (u1: number): number => cx + u1 * scale;
  const yOf = (u2: number): number => cy - u2 * scale;
  const curvePath = r.curve
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.u1).toFixed(2)},${yOf(p.u2).toFixed(2)}`)
    .join(" ");
  const px = xOf(r.uStar[0]);
  const py = yOf(r.uStar[1]);
  const ticks = [-1, -0.5, 0.5, 1].map((f) => f * r.uRange);
  return {
    cx,
    cy,
    half,
    curvePath,
    px,
    py,
    designX: px,
    designY: py,
    betaLabelX: (cx + px) / 2 + 8,
    betaLabelY: (cy + py) / 2 - 6,
    ticks: ticks.map((v) => ({ v, x: xOf(v), y: yOf(v) })),
    boxX: cx - half,
    boxY: cy - half,
    boxSize: half * 2,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.form-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`fm-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.form-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.form-lab.hint") }}</p>

      <div class="hy-form-row">
        <div v-for="key in NUM_KEYS" :key="key" class="hy-field hy-field--plain">
          <label :for="`fm-${key}`">{{ t(`tools.form-lab.fields.${key}`) }}</label>
          <input :id="`fm-${key}`" v-model="form[key]" class="hy-input fm-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="fm-dist">{{ t("tools.form-lab.fields.dist") }}</label>
          <select id="fm-dist" v-model="form.dist" class="hy-input fm-mono">
            <option value="normal">{{ t("tools.form-lab.labels.distNormal") }}</option>
            <option value="lognormal">{{ t("tools.form-lab.labels.distLognormal") }}</option>
          </select>
        </div>
      </div>

      <p v-if="view.error" id="fm-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && chart">
        <div class="fm-layout">
          <div class="fm-main">
            <span class="fm-sub">{{ t("tools.form-lab.labels.chart") }}</span>
            <svg id="fm-svg" class="fm-svg" :viewBox="`0 0 ${SVG_W} ${SVG_H}`" role="img" :aria-label="t('tools.form-lab.labels.chart')">
              <rect :x="chart.boxX" :y="chart.boxY" :width="chart.boxSize" :height="chart.boxSize" class="fm-box" />
              <line :x1="chart.boxX" :y1="chart.cy" :x2="chart.boxX + chart.boxSize" :y2="chart.cy" class="fm-axis" />
              <line :x1="chart.cx" :y1="chart.boxY" :x2="chart.cx" :y2="chart.boxY + chart.boxSize" class="fm-axis" />
              <text v-for="(tk, i) in chart.ticks" :key="`fmx${i}`" :x="tk.x" :y="chart.cy + 12" class="fm-tick" text-anchor="middle">{{ tk.v.toFixed(1) }}</text>
              <text v-for="(tk, i) in chart.ticks" :key="`fmy${i}`" :x="chart.cx - 5" :y="tk.y" class="fm-tick" text-anchor="end">{{ tk.v.toFixed(1) }}</text>
              <path id="fm-curve" :d="chart.curvePath" class="fm-curve" />
              <line id="fm-line" :x1="chart.cx" :y1="chart.cy" :x2="chart.px" :y2="chart.py" class="fm-beta-line" />
              <circle id="fm-origin" :cx="chart.cx" :cy="chart.cy" r="3" class="fm-origin" />
              <circle id="fm-point" :cx="chart.px" :cy="chart.py" r="5.5" class="fm-point" />
              <text id="fm-beta-label" :x="chart.betaLabelX" :y="chart.betaLabelY" class="fm-beta-text">β = {{ fmt(view.result.beta, 3) }}</text>
              <text :x="chart.boxX + chart.boxSize - 6" :y="chart.cy - 5" class="fm-tick" text-anchor="end">u1</text>
              <text :x="chart.cx + 6" :y="chart.boxY + 12" class="fm-tick">u2</text>
            </svg>
            <p class="fm-legend-row">
              <span><i class="fm-swatch fm-swatch--curve" />{{ t("tools.form-lab.labels.legendCurve") }}</span>
              <span><i class="fm-swatch fm-swatch--beta" />{{ t("tools.form-lab.labels.legendBeta") }}</span>
              <span><i class="fm-swatch fm-swatch--point" />{{ t("tools.form-lab.labels.legendPoint") }}</span>
            </p>
            <p class="hy-note">{{ t("tools.form-lab.notes.chart") }}</p>
          </div>

          <div class="fm-side">
            <h3 class="fm-sub">{{ t("tools.form-lab.labels.groupForm") }}</h3>
            <dl class="hy-kv fm-kv">
              <dt>{{ t("tools.form-lab.labels.beta") }}</dt>
              <dd><span id="fm-beta" class="hy-code">{{ fmt(view.result.beta, 4) }}</span></dd>
              <dt>{{ t("tools.form-lab.labels.pf") }}</dt>
              <dd><span id="fm-pf" class="hy-code">{{ fmtPf(view.result.pf) }}</span></dd>
              <dt>{{ t("tools.form-lab.labels.betaCenter") }}</dt>
              <dd><span id="fm-b0" class="hy-code">{{ fmt(view.result.betaCenter, 4) }}</span></dd>
              <dt>{{ t("tools.form-lab.labels.iter") }}</dt>
              <dd><span id="fm-iter" class="hy-code">{{ view.result.iterations }}</span></dd>
              <dt>{{ t("tools.form-lab.labels.solver") }}</dt>
              <dd><span id="fm-solver" class="hy-code">{{ t(`tools.form-lab.labels.solver_${view.result.solver}`) }}</span></dd>
            </dl>

            <h3 class="fm-sub">{{ t("tools.form-lab.labels.groupPoint") }}</h3>
            <dl class="hy-kv fm-kv">
              <dt>{{ t("tools.form-lab.labels.designR") }}</dt>
              <dd><span id="fm-dr" class="hy-code">{{ fmt(view.result.designR, 4) }}</span></dd>
              <dt>{{ t("tools.form-lab.labels.designS") }}</dt>
              <dd><span id="fm-ds" class="hy-code">{{ fmt(view.result.designS, 4) }}</span></dd>
              <dt>{{ t("tools.form-lab.labels.alphaR") }}</dt>
              <dd><span id="fm-ar" class="hy-code">{{ fmt(view.result.alpha[0], 4) }}</span></dd>
              <dt>{{ t("tools.form-lab.labels.alphaS") }}</dt>
              <dd><span id="fm-as" class="hy-code">{{ fmt(view.result.alpha[1], 4) }}</span></dd>
              <dt>{{ t("tools.form-lab.labels.importanceR") }}</dt>
              <dd><span id="fm-ir" class="hy-code">{{ fmt(view.result.importancePct[0], 2) }} %</span></dd>
              <dt>{{ t("tools.form-lab.labels.importanceS") }}</dt>
              <dd><span id="fm-is" class="hy-code">{{ fmt(view.result.importancePct[1], 2) }} %</span></dd>
            </dl>

            <h3 class="fm-sub">{{ t("tools.form-lab.labels.groupSens") }}</h3>
            <dl class="hy-kv fm-kv">
              <dt>{{ t("tools.form-lab.labels.dMuR") }}</dt>
              <dd><span id="fm-smur" class="hy-code">{{ fmt(view.result.sensitivity.dMuR, 4) }}</span></dd>
              <dt>{{ t("tools.form-lab.labels.dMuS") }}</dt>
              <dd><span id="fm-smus" class="hy-code">{{ fmt(view.result.sensitivity.dMuS, 4) }}</span></dd>
              <dt>{{ t("tools.form-lab.labels.dSigmaR") }}</dt>
              <dd><span id="fm-ssr" class="hy-code">{{ fmt(view.result.sensitivity.dSigmaR, 4) }}</span></dd>
              <dt>{{ t("tools.form-lab.labels.dSigmaS") }}</dt>
              <dd><span id="fm-sss" class="hy-code">{{ fmt(view.result.sensitivity.dSigmaS, 4) }}</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.form-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.fm-mono { font-family: var(--hy-mono); }
.fm-layout { display: flex; flex-wrap: wrap; gap: 18px; align-items: flex-start; }
.fm-main { flex: 1 1 360px; min-width: 270px; }
.fm-side { flex: 0 0 244px; min-width: 214px; }
.fm-sub { font-size: 14px; font-weight: 600; display: block; margin: 10px 0 4px; }
.fm-svg { width: 100%; max-width: 390px; height: auto; border: 1px solid var(--hy-border); border-radius: 10px; background: var(--hy-surface-2); display: block; }
.fm-box { fill: none; stroke: var(--hy-border); stroke-width: 1; }
.fm-axis { stroke: #94a3b8; stroke-width: 1; stroke-dasharray: 4 4; }
.fm-curve { fill: none; stroke: #2563eb; stroke-width: 2; }
.fm-beta-line { stroke: #f97316; stroke-width: 1.6; stroke-dasharray: 5 4; }
.fm-origin { fill: #475569; }
.fm-point { fill: #dc2626; stroke: #7f1d1d; stroke-width: 1; }
.fm-beta-text { font-size: 11px; fill: #c2410c; font-family: var(--hy-mono); }
.fm-tick { font-size: 10px; fill: var(--hy-muted); font-family: var(--hy-mono); }
.fm-legend-row { display: flex; flex-wrap: wrap; gap: 12px; font-size: 12px; color: var(--hy-muted); margin: 6px 0; }
.fm-swatch { display: inline-block; width: 12px; height: 3px; vertical-align: middle; margin-right: 4px; }
.fm-swatch--curve { background: #2563eb; }
.fm-swatch--beta { background: #f97316; }
.fm-swatch--point { background: #dc2626; }
.fm-kv { min-width: 0; margin: 0 0 8px; }
.fm-kv dt { font-size: 12.5px; }
.fm-kv dd { font-size: 13px; }
</style>
