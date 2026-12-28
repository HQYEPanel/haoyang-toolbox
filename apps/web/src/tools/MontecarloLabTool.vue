<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solveMonteCarlo, type MonteCarloInput, type MonteCarloResult, type ReliabilityDist } from "@haoyang/science-tools";

const { t } = useI18n();

interface McForm {
  muR: string;
  covR: string;
  muS: string;
  covS: string;
  dist: ReliabilityDist;
  samples: string;
  seed: string;
}

interface McPreset {
  key: "normalSafe" | "normalNear" | "normalFail" | "lognormal";
  data: McForm;
}

const PRESETS: McPreset[] = [
  { key: "normalSafe", data: { muR: "120", covR: "0.15", muS: "80", covS: "0.2", dist: "normal", samples: "20000", seed: "20261228" } },
  { key: "normalNear", data: { muR: "100", covR: "0.2", muS: "90", covS: "0.25", dist: "normal", samples: "20000", seed: "42" } },
  { key: "normalFail", data: { muR: "100", covR: "0.25", muS: "130", covS: "0.2", dist: "normal", samples: "20000", seed: "12345" } },
  { key: "lognormal", data: { muR: "120", covR: "0.15", muS: "80", covS: "0.2", dist: "lognormal", samples: "20000", seed: "777" } },
];

const form = ref<McForm>({ ...PRESETS[0]!.data });
const numKeys = ["muR", "covR", "muS", "covS", "samples", "seed"] as const;
type NumKey = (typeof numKeys)[number];

function applyPreset(p: McPreset): void {
  form.value = { ...p.data };
}

const activePreset = computed(() => {
  const f = form.value;
  return PRESETS.find((p) => {
    if (p.data.dist !== f.dist) return false;
    for (const k of numKeys) if (p.data[k] !== f[k]) return false;
    return true;
  })?.key ?? "";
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

function fmtPct(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  if (value !== 0 && Math.abs(value) < 0.001) return value.toExponential(2) + " %";
  return fmt(value, 3) + " %";
}

const view = computed<{ result: MonteCarloResult | null; error: string }>(() => {
  const parsed: Partial<Record<NumKey, number>> = {};
  for (const key of numKeys) {
    const n = readNumber(form.value[key]);
    if (n === null) return { result: null, error: t("tools.montecarlo-lab.invalid") };
    parsed[key] = n;
  }
  try {
    const input: MonteCarloInput = {
      muR: parsed.muR!, covR: parsed.covR!, muS: parsed.muS!, covS: parsed.covS!,
      dist: form.value.dist, samples: parsed.samples!, seed: parsed.seed!,
    };
    return { result: solveMonteCarlo(input), error: "" };
  } catch {
    return { result: null, error: t("tools.montecarlo-lab.invalid") };
  }
});

const PW = 430;
const PH = 320;
const M = { left: 42, right: 16, top: 16, bottom: 64 };

function niceTicks(min: number, max: number, count = 5): number[] {
  const span = max - min;
  if (!(span > 0)) return [min];
  const raw = span / count;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * pow).find((c) => c >= raw) ?? 10 * pow;
  const out: number[] = [];
  for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + step * 1e-6; v += step) {
    out.push(Number(v.toPrecision(10)));
  }
  return out;
}

const chart = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = PW - M.left - M.right;
  const plotH = PH - M.top - M.bottom;
  const maxCount = Math.max(1, ...r.bins.map((b) => b.count));
  const bw = plotW / r.bins.length;
  const xOf = (v: number): number => M.left + ((v - r.gMin) / (r.gMax - r.gMin)) * plotW;
  const yOf = (v: number): number => M.top + plotH - (v / maxCount) * plotH;
  const bars = r.bins.map((b, i) => ({
    x: M.left + i * bw,
    y: yOf(b.count),
    h: (b.count / maxCount) * plotH,
    fail: b.failures > 0,
  }));
  return {
    bars,
    bw,
    zeroX: r.zeroInRange ? xOf(0) : null,
    axisY0: yOf(0),
    xTicks: niceTicks(r.gMin, r.gMax, 5).map((v) => ({ v, x: xOf(v) })),
    yTicks: niceTicks(0, maxCount, 4).map((v) => ({ v, y: yOf(v) })),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.montecarlo-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`mc-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.montecarlo-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.montecarlo-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="mc-mur">{{ t("tools.montecarlo-lab.fields.muR") }}</label>
          <input id="mc-mur" v-model="form.muR" class="hy-input mc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="mc-covr">{{ t("tools.montecarlo-lab.fields.covR") }}</label>
          <input id="mc-covr" v-model="form.covR" class="hy-input mc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="mc-mus">{{ t("tools.montecarlo-lab.fields.muS") }}</label>
          <input id="mc-mus" v-model="form.muS" class="hy-input mc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="mc-covs">{{ t("tools.montecarlo-lab.fields.covS") }}</label>
          <input id="mc-covs" v-model="form.covS" class="hy-input mc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="mc-dist">{{ t("tools.montecarlo-lab.fields.dist") }}</label>
          <select id="mc-dist" v-model="form.dist" class="hy-input mc-mono">
            <option value="normal">{{ t("tools.montecarlo-lab.labels.distNormal") }}</option>
            <option value="lognormal">{{ t("tools.montecarlo-lab.labels.distLognormal") }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="mc-samples">{{ t("tools.montecarlo-lab.fields.samples") }}</label>
          <input id="mc-samples" v-model="form.samples" class="hy-input mc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="mc-seed">{{ t("tools.montecarlo-lab.fields.seed") }}</label>
          <input id="mc-seed" v-model="form.seed" class="hy-input mc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="mc-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && chart">
        <div class="mc-layout">
          <div class="mc-main">
            <span class="mc-sub">{{ t("tools.montecarlo-lab.labels.chartHist") }}</span>
            <svg id="mc-svg-hist" class="mc-svg" :viewBox="`0 0 ${PW} ${PH}`" role="img" :aria-label="t('tools.montecarlo-lab.labels.chartHist')">
              <line v-for="(tick, i) in chart.yTicks" :key="`mcy${i}`" :x1="M.left" :y1="tick.y" :x2="PW - M.right" :y2="tick.y" class="mc-grid" />
              <line :x1="M.left" :y1="chart.axisY0" :x2="PW - M.right" :y2="chart.axisY0" class="mc-axis" />
              <rect
                v-for="(bar, i) in chart.bars"
                :key="`mcb${i}`"
                :x="bar.x + 0.6"
                :y="bar.y"
                :width="Math.max(0.5, chart.bw - 1.2)"
                :height="bar.h"
                :class="bar.fail ? 'mc-bar-fail' : 'mc-bar-safe'"
              />
              <line v-if="chart.zeroX !== null" id="mc-line-zero" :x1="chart.zeroX" :y1="M.top" :x2="chart.zeroX" :y2="PH - M.bottom" class="mc-zero" />
              <text v-for="(tick, i) in chart.yTicks" :key="`mcyl${i}`" :x="M.left - 6" :y="tick.y + 3" class="mc-tick" text-anchor="end">{{ fmt(tick.v, 0) }}</text>
              <text v-for="(tick, i) in chart.xTicks" :key="`mcxl${i}`" :x="tick.x" :y="PH - 44" class="mc-tick" text-anchor="middle">{{ fmt(tick.v, 0) }}</text>
              <text :x="M.left + chart.plotW / 2" :y="PH - 28" class="mc-ax" text-anchor="middle">{{ t("tools.montecarlo-lab.labels.axisG") }}</text>
              <text :x="10" :y="M.top + chart.plotH / 2" class="mc-ax" text-anchor="middle" :transform="`rotate(-90 10 ${M.top + chart.plotH / 2})`">{{ t("tools.montecarlo-lab.labels.axisCount") }}</text>
              <text :x="M.left" :y="PH - 10" class="mc-legend mc-leg-fail">{{ t("tools.montecarlo-lab.labels.legendFail") }}</text>
              <text v-if="chart.zeroX !== null" :x="M.left + chart.plotW / 2" :y="PH - 10" class="mc-legend mc-leg-zero" text-anchor="middle">{{ t("tools.montecarlo-lab.labels.zeroLine") }}</text>
              <text :x="M.left + chart.plotW" :y="PH - 10" class="mc-legend mc-leg-safe" text-anchor="end">{{ t("tools.montecarlo-lab.labels.legendSafe") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.montecarlo-lab.notes.method") }}</p>
          </div>

          <div class="mc-side">
            <h3 class="mc-sub">{{ t("tools.montecarlo-lab.labels.groupMc") }}</h3>
            <dl class="hy-kv mc-kv">
              <dt>{{ t("tools.montecarlo-lab.labels.failures") }}</dt>
              <dd><span id="mc-fail" class="hy-code">{{ view.result.failures }} / {{ view.result.input.samples }}</span></dd>
              <dt>{{ t("tools.montecarlo-lab.labels.pfMc") }}</dt>
              <dd><span id="mc-pf" class="hy-code">{{ fmtPct(view.result.pfMc * 100) }}</span></dd>
              <dt>{{ t("tools.montecarlo-lab.labels.betaMc") }}</dt>
              <dd><span id="mc-beta" class="hy-code">{{ fmt(view.result.betaMc, 4) }}</span></dd>
              <dt>{{ t("tools.montecarlo-lab.labels.ci") }}</dt>
              <dd><span id="mc-ci" class="hy-code">{{ fmtPct(view.result.ciLow * 100) }} – {{ fmtPct(view.result.ciHigh * 100) }}</span></dd>
            </dl>

            <h3 class="mc-sub">{{ t("tools.montecarlo-lab.labels.groupExact") }}</h3>
            <dl class="hy-kv mc-kv">
              <dt>{{ t("tools.montecarlo-lab.labels.pfExact") }}</dt>
              <dd><span id="mc-pfex" class="hy-code">{{ fmtPct(view.result.pfExact * 100) }}</span></dd>
              <dt>{{ t("tools.montecarlo-lab.labels.betaExact") }}</dt>
              <dd><span id="mc-betaex" class="hy-code">{{ fmt(view.result.betaExact, 4) }}</span></dd>
              <dt>{{ t("tools.montecarlo-lab.labels.pfErr") }}</dt>
              <dd><span id="mc-pferr" class="hy-code">{{ fmtPct(view.result.pfErrorPct) }}</span></dd>
              <dt>{{ t("tools.montecarlo-lab.labels.betaErr") }}</dt>
              <dd><span id="mc-betaerr" class="hy-code">{{ fmt(view.result.betaError, 4) }}</span></dd>
            </dl>

            <h3 class="mc-sub">{{ t("tools.montecarlo-lab.labels.groupStats") }}</h3>
            <dl class="hy-kv mc-kv">
              <dt>{{ t("tools.montecarlo-lab.labels.gMean") }}</dt>
              <dd><span id="mc-gmean" class="hy-code">{{ fmt(view.result.gMean, 4) }}</span></dd>
              <dt>{{ t("tools.montecarlo-lab.labels.gStd") }}</dt>
              <dd><span id="mc-gstd" class="hy-code">{{ fmt(view.result.gStd, 4) }}</span></dd>
              <dt>{{ t("tools.montecarlo-lab.labels.rMean") }}</dt>
              <dd><span id="mc-rmean" class="hy-code">{{ fmt(view.result.rSampleMean, 4) }}</span></dd>
              <dt>{{ t("tools.montecarlo-lab.labels.sMean") }}</dt>
              <dd><span id="mc-smean" class="hy-code">{{ fmt(view.result.sSampleMean, 4) }}</span></dd>
              <dt>{{ t("tools.montecarlo-lab.labels.gMin") }}</dt>
              <dd><span id="mc-gmin" class="hy-code">{{ fmt(view.result.gMin, 3) }}</span></dd>
              <dt>{{ t("tools.montecarlo-lab.labels.gMax") }}</dt>
              <dd><span id="mc-gmax" class="hy-code">{{ fmt(view.result.gMax, 3) }}</span></dd>
              <dt>{{ t("tools.montecarlo-lab.labels.verdict") }}</dt>
              <dd><span id="mc-verdict" class="hy-code" :class="view.result.betaExact > 3 ? 'mc-ok' : 'mc-bad'">{{ t(view.result.betaExact > 3 ? "tools.montecarlo-lab.labels.pass" : "tools.montecarlo-lab.labels.fail") }}</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.montecarlo-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.mc-mono { font-family: var(--hy-mono); }
.mc-layout { display: flex; flex-wrap: wrap; gap: 18px; align-items: flex-start; }
.mc-main { flex: 1 1 380px; min-width: 270px; }
.mc-side { flex: 0 0 256px; min-width: 220px; }
.mc-sub { font-size: 14px; font-weight: 600; display: block; margin: 10px 0 4px; }
.mc-svg { width: 100%; max-width: 460px; height: auto; border: 1px solid var(--hy-border); border-radius: 10px; background: var(--hy-surface-2); display: block; }
.mc-grid { stroke: var(--hy-border); stroke-width: 0.7; }
.mc-axis { stroke: #94a3b8; stroke-width: 1.1; }
.mc-bar-fail { fill: #f97316; }
.mc-bar-safe { fill: #3b82f6; }
.mc-zero { stroke: #dc2626; stroke-width: 1.6; stroke-dasharray: 5 4; }
.mc-tick { font-size: 10px; fill: var(--hy-muted); font-family: var(--hy-mono); }
.mc-ax { font-size: 10px; fill: var(--hy-muted); }
.mc-legend { font-size: 9.5px; }
.mc-leg-fail { fill: #ea580c; }
.mc-leg-safe { fill: #2563eb; }
.mc-leg-zero { fill: #dc2626; }
.mc-kv { min-width: 0; margin: 0 0 8px; }
.mc-kv dt { font-size: 12.5px; }
.mc-kv dd { font-size: 13px; }
.mc-kv dt, .mc-kv dd { white-space: nowrap; }
.mc-ok { color: #047857; }
.mc-bad { color: #dc2626; }
</style>
