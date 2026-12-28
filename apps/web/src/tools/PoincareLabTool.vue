<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solvePoincare, type PoincareInput, type PoincareResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface PcForm {
  delta: string;
  alpha: string;
  beta: string;
  gamma: string;
  gammaMin: string;
  gammaMax: string;
  omega: string;
  transient: string;
  keep: string;
  steps: string;
}

interface PcPreset {
  key: "period1" | "period3" | "chaos" | "strongChaos" | "linear";
  data: PcForm;
}

const BASE: PcForm = {
  delta: "0.3", alpha: "-1", beta: "1", gamma: "0.15",
  gammaMin: "0.05", gammaMax: "0.5", omega: "1",
  transient: "40", keep: "60", steps: "30",
};

const PRESETS: PcPreset[] = [
  { key: "period1", data: { ...BASE } },
  { key: "period3", data: { ...BASE, gamma: "0.37", steps: "24" } },
  { key: "chaos", data: { ...BASE, gamma: "0.42", steps: "24" } },
  { key: "strongChaos", data: { ...BASE, gamma: "0.50" } },
  { key: "linear", data: { ...BASE, alpha: "1", beta: "0", delta: "0.2", gamma: "0.3", steps: "24" } },
];

const form = ref<PcForm>({ ...PRESETS[0]!.data });
const numKeys = ["delta", "alpha", "beta", "gamma", "gammaMin", "gammaMax", "omega", "transient", "keep", "steps"] as const;
type NumKey = (typeof numKeys)[number];

function applyPreset(p: PcPreset): void {
  form.value = { ...p.data };
}

const activePreset = computed(() => {
  const f = form.value;
  return PRESETS.find((p) => {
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

const view = computed<{ result: PoincareResult | null; error: string }>(() => {
  const parsed: Partial<Record<NumKey, number>> = {};
  for (const key of numKeys) {
    const n = readNumber(form.value[key]);
    if (n === null) return { result: null, error: t("tools.poincare-lab.invalid") };
    parsed[key] = n;
  }
  try {
    const input: PoincareInput = {
      delta: parsed.delta!, alpha: parsed.alpha!, beta: parsed.beta!,
      gamma: parsed.gamma!, gammaMin: parsed.gammaMin!, gammaMax: parsed.gammaMax!,
      omega: parsed.omega!, transient: parsed.transient!, keep: parsed.keep!,
      bifurcationSteps: parsed.steps!,
    };
    return { result: solvePoincare(input), error: "" };
  } catch {
    return { result: null, error: t("tools.poincare-lab.invalid") };
  }
});

const attractorKey = computed(() => {
  const a = view.value.result?.attractor;
  if (a === "period1") return "tools.poincare-lab.labels.attP1";
  if (a === "period2") return "tools.poincare-lab.labels.attP2";
  if (a === "multiperiod") return "tools.poincare-lab.labels.attMulti";
  return a ? "tools.poincare-lab.labels.attChaos" : "";
});

const PW = 310;
const PH = 290;
const M = { left: 38, right: 12, top: 14, bottom: 48 };

function niceTicks(min: number, max: number, count = 4): number[] {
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

const charts = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = PW - M.left - M.right;
  const plotH = PH - M.top - M.bottom;

  const vs = r.section.map((p) => p.v);
  const xLo = r.xMin - Math.max(0.1, (r.xMax - r.xMin) * 0.15);
  const xHi = r.xMax + Math.max(0.1, (r.xMax - r.xMin) * 0.15);
  const vLo = Math.min(...vs) - Math.max(0.1, (Math.max(...vs) - Math.min(...vs)) * 0.15);
  const vHi = Math.max(...vs) + Math.max(0.1, (Math.max(...vs) - Math.min(...vs)) * 0.15);
  const secX = (v: number): number => M.left + ((v - xLo) / (xHi - xLo)) * plotW;
  const secY = (v: number): number => M.top + plotH - ((v - vLo) / (vHi - vLo)) * plotH;

  const xs = r.bifurcation.map((p) => p.x);
  const bLo = Math.min(...xs) - Math.max(0.1, (Math.max(...xs) - Math.min(...xs)) * 0.1);
  const bHi = Math.max(...xs) + Math.max(0.1, (Math.max(...xs) - Math.min(...xs)) * 0.1);
  const gMin = r.input.gammaMin;
  const gMax = r.input.gammaMax;
  const bifX = (v: number): number => M.left + ((v - gMin) / (gMax - gMin)) * plotW;
  const bifY = (v: number): number => M.top + plotH - ((v - bLo) / (bHi - bLo)) * plotH;

  return {
    secPoints: r.section.map((p) => ({ cx: secX(p.x), cy: secY(p.v) })),
    secZeroX: secX(0),
    secZeroY: secY(0),
    secXTicks: niceTicks(xLo, xHi, 4).map((v) => ({ v, x: secX(v) })),
    secYTicks: niceTicks(vLo, vHi, 4).map((v) => ({ v, y: secY(v) })),
    bifPoints: r.bifurcation.map((p) => ({ cx: bifX(p.gamma), cy: bifY(p.x) })),
    bifMainX: bifX(r.input.gamma),
    bifZeroY: bifY(0),
    bifXTicks: niceTicks(gMin, gMax, 4).map((v) => ({ v, x: bifX(v) })),
    bifYTicks: niceTicks(bLo, bHi, 4).map((v) => ({ v, y: bifY(v) })),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.poincare-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`pc-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.poincare-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.poincare-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="pc-delta">{{ t("tools.poincare-lab.fields.delta") }}</label>
          <input id="pc-delta" v-model="form.delta" class="hy-input pc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pc-alpha">{{ t("tools.poincare-lab.fields.alpha") }}</label>
          <input id="pc-alpha" v-model="form.alpha" class="hy-input pc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pc-beta">{{ t("tools.poincare-lab.fields.beta") }}</label>
          <input id="pc-beta" v-model="form.beta" class="hy-input pc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pc-gamma">{{ t("tools.poincare-lab.fields.gamma") }}</label>
          <input id="pc-gamma" v-model="form.gamma" class="hy-input pc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pc-gmin">{{ t("tools.poincare-lab.fields.gammaMin") }}</label>
          <input id="pc-gmin" v-model="form.gammaMin" class="hy-input pc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pc-gmax">{{ t("tools.poincare-lab.fields.gammaMax") }}</label>
          <input id="pc-gmax" v-model="form.gammaMax" class="hy-input pc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pc-omega">{{ t("tools.poincare-lab.fields.omega") }}</label>
          <input id="pc-omega" v-model="form.omega" class="hy-input pc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pc-transient">{{ t("tools.poincare-lab.fields.transient") }}</label>
          <input id="pc-transient" v-model="form.transient" class="hy-input pc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pc-keep">{{ t("tools.poincare-lab.fields.keep") }}</label>
          <input id="pc-keep" v-model="form.keep" class="hy-input pc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pc-steps">{{ t("tools.poincare-lab.fields.steps") }}</label>
          <input id="pc-steps" v-model="form.steps" class="hy-input pc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="pc-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && charts">
        <div class="pc-layout">
          <div class="pc-main">
            <div class="pc-charts">
              <div>
                <span class="pc-sub">{{ t("tools.poincare-lab.labels.chartSection") }}</span>
                <svg id="pc-svg-section" class="pc-svg" :viewBox="`0 0 ${PW} ${PH}`" role="img" :aria-label="t('tools.poincare-lab.labels.chartSection')">
                  <line v-for="(tick, i) in charts.secYTicks" :key="`pcsy${i}`" :x1="M.left" :y1="tick.y" :x2="PW - M.right" :y2="tick.y" class="pc-grid" />
                  <line v-for="(tick, i) in charts.secXTicks" :key="`pcsx${i}`" :x1="tick.x" :y1="M.top" :x2="tick.x" :y2="PH - M.bottom" class="pc-grid" />
                  <line :x1="M.left" :y1="charts.secZeroY" :x2="PW - M.right" :y2="charts.secZeroY" class="pc-axis" />
                  <line :x1="charts.secZeroX" :y1="M.top" :x2="charts.secZeroX" :y2="PH - M.bottom" class="pc-axis" />
                  <g id="pc-dots-section">
                    <circle v-for="(p, i) in charts.secPoints" :key="'pcs' + i" :cx="p.cx" :cy="p.cy" r="2.8" class="pc-dot-sec" />
                  </g>
                  <text v-for="(tick, i) in charts.secXTicks" :key="`pcsxl${i}`" :x="tick.x" :y="PH - 28" class="pc-tick" text-anchor="middle">{{ fmt(tick.v, 1) }}</text>
                  <text :x="M.left + charts.plotW / 2" :y="PH - 8" class="pc-ax" text-anchor="middle">{{ t("tools.poincare-lab.labels.axisX") }}</text>
                  <text :x="10" :y="M.top + charts.plotH / 2" class="pc-ax" text-anchor="middle" :transform="`rotate(-90 10 ${M.top + charts.plotH / 2})`">{{ t("tools.poincare-lab.labels.axisV") }}</text>
                </svg>
              </div>
              <div>
                <span class="pc-sub">{{ t("tools.poincare-lab.labels.chartBif") }}</span>
                <svg id="pc-svg-bif" class="pc-svg" :viewBox="`0 0 ${PW} ${PH}`" role="img" :aria-label="t('tools.poincare-lab.labels.chartBif')">
                  <line v-for="(tick, i) in charts.bifYTicks" :key="`pcby${i}`" :x1="M.left" :y1="tick.y" :x2="PW - M.right" :y2="tick.y" class="pc-grid" />
                  <line v-for="(tick, i) in charts.bifXTicks" :key="`pcbx${i}`" :x1="tick.x" :y1="M.top" :x2="tick.x" :y2="PH - M.bottom" class="pc-grid" />
                  <line :x1="M.left" :y1="charts.bifZeroY" :x2="PW - M.right" :y2="charts.bifZeroY" class="pc-axis" />
                  <g id="pc-dots-bif">
                    <circle v-for="(p, i) in charts.bifPoints" :key="'pcb' + i" :cx="p.cx" :cy="p.cy" r="1.6" class="pc-dot-bif" />
                  </g>
                  <line id="pc-line-main" :x1="charts.bifMainX" :y1="M.top" :x2="charts.bifMainX" :y2="PH - M.bottom" class="pc-mainline" />
                  <text v-for="(tick, i) in charts.bifXTicks" :key="`pcbxl${i}`" :x="tick.x" :y="PH - 28" class="pc-tick" text-anchor="middle">{{ fmt(tick.v, 2) }}</text>
                  <text :x="M.left + charts.plotW / 2" :y="PH - 8" class="pc-ax" text-anchor="middle">{{ t("tools.poincare-lab.labels.axisGamma") }}</text>
                  <text :x="10" :y="M.top + charts.plotH / 2" class="pc-ax" text-anchor="middle" :transform="`rotate(-90 10 ${M.top + charts.plotH / 2})`">{{ t("tools.poincare-lab.labels.axisX") }}</text>
                </svg>
              </div>
            </div>
            <div class="pc-legend">
              <span><i class="pc-swatch pc-sw-sec"></i>{{ t("tools.poincare-lab.labels.legendSec") }}</span>
              <span><i class="pc-swatch pc-sw-bif"></i>{{ t("tools.poincare-lab.labels.legendBif") }}</span>
              <span><i class="pc-swatch pc-sw-main"></i>{{ t("tools.poincare-lab.labels.legendMain") }}</span>
            </div>
            <p class="hy-note">{{ t("tools.poincare-lab.notes.method") }}</p>
          </div>

          <div class="pc-side">
            <h3 class="pc-sub">{{ t("tools.poincare-lab.labels.groupResult") }}</h3>
            <dl class="hy-kv pc-kv">
              <dt>{{ t("tools.poincare-lab.labels.attractor") }}</dt>
              <dd><span id="pc-attractor" class="hy-code">{{ attractorKey ? t(attractorKey) : "—" }}</span></dd>
              <dt>{{ t("tools.poincare-lab.labels.clusters") }}</dt>
              <dd><span id="pc-clusters" class="hy-code">{{ view.result.clusterCount }}</span></dd>
              <dt>{{ t("tools.poincare-lab.labels.xRange") }}</dt>
              <dd><span id="pc-xrange" class="hy-code">{{ fmt(view.result.xMin, 4) }} – {{ fmt(view.result.xMax, 4) }}</span></dd>
              <dt>{{ t("tools.poincare-lab.labels.lyapunov") }}</dt>
              <dd><span id="pc-lle" class="hy-code">{{ fmt(view.result.lyapunov, 4) }}</span></dd>
              <dt>{{ t("tools.poincare-lab.labels.divergence") }}</dt>
              <dd><span id="pc-div" class="hy-code">{{ fmt(view.result.divergence, 4) }}</span></dd>
              <dt>{{ t("tools.poincare-lab.labels.period") }}</dt>
              <dd><span id="pc-period" class="hy-code">{{ fmt(view.result.periodS, 4) }} s</span></dd>
              <dt>{{ t("tools.poincare-lab.labels.sectionCount") }}</dt>
              <dd><span id="pc-seccount" class="hy-code">{{ view.result.section.length }}</span></dd>
              <dt>{{ t("tools.poincare-lab.labels.bifCount") }}</dt>
              <dd><span id="pc-bifcount" class="hy-code">{{ view.result.bifurcation.length }}</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.poincare-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.pc-mono { font-family: var(--hy-mono); }
.pc-layout { display: flex; flex-wrap: wrap; gap: 18px; align-items: flex-start; }
.pc-main { flex: 1 1 620px; min-width: 280px; }
.pc-charts { display: flex; flex-wrap: wrap; gap: 14px; }
.pc-charts > div { flex: 1 1 280px; min-width: 240px; }
.pc-side { flex: 0 0 240px; min-width: 210px; }
.pc-sub { font-size: 13.5px; font-weight: 600; display: block; margin: 8px 0 4px; }
.pc-svg { width: 100%; max-width: 340px; height: auto; border: 1px solid var(--hy-border); border-radius: 10px; background: var(--hy-surface-2); display: block; }
.pc-grid { stroke: var(--hy-border); stroke-width: 0.6; }
.pc-axis { stroke: #94a3b8; stroke-width: 1; }
.pc-dot-sec { fill: #2563eb; }
.pc-dot-bif { fill: #0f766e; }
.pc-mainline { stroke: #f97316; stroke-width: 1.8; stroke-dasharray: 4 3; }
.pc-tick { font-size: 9.5px; fill: var(--hy-muted); font-family: var(--hy-mono); }
.pc-ax { font-size: 10px; fill: var(--hy-muted); }
.pc-kv { min-width: 0; margin: 0 0 8px; }
.pc-kv dt { font-size: 12.5px; }
.pc-kv dd { font-size: 13px; }
.pc-kv dt, .pc-kv dd { white-space: nowrap; }
.pc-legend { display: flex; flex-wrap: wrap; gap: 8px 14px; margin-top: 6px; font-size: 11.5px; color: var(--hy-muted); }
.pc-legend span { display: inline-flex; align-items: center; gap: 5px; }
.pc-swatch { display: inline-block; width: 9px; height: 9px; border-radius: 50%; }
.pc-sw-sec { background: #2563eb; }
.pc-sw-bif { background: #0f766e; }
.pc-sw-main { background: #f97316; border-radius: 0; width: 3px; height: 11px; }
</style>
