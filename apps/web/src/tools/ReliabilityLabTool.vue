<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  RELIABILITY_MODELS,
  solveReliability,
  type ReliabilityInput,
  type ReliabilityModel,
  type ReliabilityResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

const model = ref<ReliabilityModel>("series");
const componentsInput = ref("5");
const kInput = ref("2");
const betaInput = ref("1");
const etaInput = ref("1000");
const missionInput = ref("200");

interface RlPreset {
  key: "series" | "parallel" | "koo" | "wear";
  model: ReliabilityModel;
  n: string;
  k: string;
  beta: string;
  eta: string;
  t: string;
}

const PRESETS: RlPreset[] = [
  { key: "series", model: "series", n: "5", k: "2", beta: "1", eta: "1000", t: "200" },
  { key: "parallel", model: "parallel", n: "2", k: "1", beta: "1", eta: "1000", t: "500" },
  { key: "koo", model: "koutofn", n: "3", k: "2", beta: "2", eta: "2000", t: "1000" },
  { key: "wear", model: "series", n: "3", k: "1", beta: "3", eta: "5000", t: "2500" },
];

function applyPreset(preset: RlPreset): void {
  model.value = preset.model;
  componentsInput.value = preset.n;
  kInput.value = preset.k;
  betaInput.value = preset.beta;
  etaInput.value = preset.eta;
  missionInput.value = preset.t;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.model === model.value &&
      p.n === componentsInput.value.trim() &&
      p.k === kInput.value.trim() &&
      p.beta === betaInput.value.trim() &&
      p.eta === etaInput.value.trim() &&
      p.t === missionInput.value.trim(),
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

interface RlView {
  error: string;
  result: ReliabilityResult | null;
}

const view = computed<RlView>(() => {
  const n = readNumber(componentsInput.value);
  const k = readNumber(kInput.value);
  const beta = readNumber(betaInput.value);
  const eta = readNumber(etaInput.value);
  const mission = readNumber(missionInput.value);
  if ([n, k, beta, eta, mission].some((v) => v === null)) {
    return { error: t("tools.reliability-lab.invalid"), result: null };
  }
  const input: ReliabilityInput = {
    model: model.value,
    components: n as number,
    k: k as number,
    weibullShape: beta as number,
    weibullScaleH: eta as number,
    missionTimeH: mission as number,
  };
  try {
    return { error: "", result: solveReliability(input) };
  } catch {
    return { error: t("tools.reliability-lab.invalid"), result: null };
  }
});

const ratio = computed(() => {
  const r = view.value.result;
  if (!r || r.componentR <= 1e-12) return null;
  return r.systemR / r.componentR;
});

const CHART = { W: 560, H: 252, left: 58, right: 18, top: 16, bottom: 42 };

const curvePlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = CHART.W - CHART.left - CHART.right;
  const plotH = CHART.H - CHART.top - CHART.bottom;
  const xOf = (timeH: number): number => CHART.left + (timeH / r.curveEndH) * plotW;
  const yOf = (value: number): number => CHART.top + (1 - value) * plotH;
  const build = (key: "componentR" | "systemR"): string =>
    r.curve
      .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.timeH).toFixed(2)},${yOf(p[key]).toFixed(2)}`)
      .join("");
  const missionX = xOf(r.missionTimeH);
  return {
    sysPath: build("systemR"),
    compPath: build("componentR"),
    xTicks: niceTicks(0, r.curveEndH, 4).map((value) => ({ value, x: xOf(value) })),
    yTicks: [0, 0.25, 0.5, 0.75, 1].map((value) => ({ value, y: yOf(value) })),
    missionX,
    missionSysY: yOf(r.systemR),
    missionCompY: yOf(r.componentR),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.reliability-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`rl-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.reliability-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.reliability-lab.hint") }}</p>

      <div class="rl-mode-row">
        <span class="rl-mode-title">{{ t("tools.reliability-lab.labels.model") }}</span>
        <button
          v-for="item in RELIABILITY_MODELS"
          :id="`rl-model-${item}`"
          :key="item"
          type="button"
          class="hy-chip hy-chip--btn"
          :class="{ 'hy-chip--active': model === item }"
          @click="model = item"
        >
          {{ t(`tools.reliability-lab.models.${item}`) }}
        </button>
      </div>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="rl-n">{{ t("tools.reliability-lab.fields.components") }}</label>
          <input id="rl-n" v-model="componentsInput" class="hy-input rl-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rl-k">{{ t("tools.reliability-lab.fields.k") }}</label>
          <input id="rl-k" v-model="kInput" class="hy-input rl-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" :disabled="model !== 'koutofn'" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rl-beta">{{ t("tools.reliability-lab.fields.weibullShape") }}</label>
          <input id="rl-beta" v-model="betaInput" class="hy-input rl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rl-eta">{{ t("tools.reliability-lab.fields.weibullScaleH") }}</label>
          <input id="rl-eta" v-model="etaInput" class="hy-input rl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rl-t">{{ t("tools.reliability-lab.fields.missionTimeH") }}</label>
          <input id="rl-t" v-model="missionInput" class="hy-input rl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="rl-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && curvePlot">
        <div class="rl-layout">
          <div class="rl-main">
            <div class="rl-chart-head">
              <span class="rl-sub">{{ t("tools.reliability-lab.labels.chartCurve") }}</span>
              <span class="rl-legend">
                <span><i class="rl-swatch rl-swatch--sys" />{{ t("tools.reliability-lab.labels.systemCurve") }}</span>
                <span><i class="rl-swatch rl-swatch--comp" />{{ t("tools.reliability-lab.labels.componentCurve") }}</span>
                <span><i class="rl-swatch rl-swatch--mission" />{{ t("tools.reliability-lab.labels.missionLine") }}</span>
              </span>
            </div>
            <svg id="rl-svg-curve" class="rl-svg" :viewBox="`0 0 ${CHART.W} ${CHART.H}`" role="img" :aria-label="t('tools.reliability-lab.labels.chartCurve')">
              <line v-for="(tick, i) in curvePlot.yTicks" :key="`ry${i}`" :x1="CHART.left" :y1="tick.y" :x2="CHART.W - CHART.right" :y2="tick.y" class="rl-grid" />
              <line v-for="(tick, i) in curvePlot.xTicks" :key="`rx${i}`" :x1="tick.x" :y1="CHART.top" :x2="tick.x" :y2="CHART.H - CHART.bottom" class="rl-grid" />
              <path id="rl-curve-comp" :d="curvePlot.compPath" class="rl-curve rl-curve--comp" fill="none" />
              <path id="rl-curve-sys" :d="curvePlot.sysPath" class="rl-curve rl-curve--sys" fill="none" />
              <line :x1="curvePlot.missionX" :y1="CHART.top" :x2="curvePlot.missionX" :y2="CHART.H - CHART.bottom" class="rl-mission" />
              <circle :cx="curvePlot.missionX" :cy="curvePlot.missionCompY" r="4" class="rl-dot rl-dot--comp" />
              <circle id="rl-mission-dot" :cx="curvePlot.missionX" :cy="curvePlot.missionSysY" r="5" class="rl-dot rl-dot--sys" />
              <text v-for="(tick, i) in curvePlot.yTicks" :key="`ryl${i}`" :x="CHART.left - 7" :y="tick.y + 4" class="rl-tick" text-anchor="end">{{ tick.value.toFixed(2) }}</text>
              <text v-for="(tick, i) in curvePlot.xTicks" :key="`rxl${i}`" :x="tick.x" :y="CHART.H - 20" class="rl-tick" text-anchor="middle">{{ tick.value.toFixed(0) }}</text>
              <text :x="CHART.left + curvePlot.plotW / 2" :y="CHART.H - 5" class="rl-ax" text-anchor="middle">{{ t("tools.reliability-lab.labels.axisTime") }}</text>
              <text :x="13" :y="CHART.top + curvePlot.plotH / 2" class="rl-ax" text-anchor="middle" :transform="`rotate(-90 13 ${CHART.top + curvePlot.plotH / 2})`">{{ t("tools.reliability-lab.labels.axisReliability") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.reliability-lab.notes.curve") }}</p>

            <div class="rl-chart-head">
              <span class="rl-sub">{{ t("tools.reliability-lab.labels.chartBars") }}</span>
            </div>
            <svg id="rl-svg-bars" class="rl-svg rl-svg--short" viewBox="0 0 420 92" role="img" :aria-label="t('tools.reliability-lab.labels.chartBars')">
              <rect x="78" y="16" width="280" height="18" rx="5" class="rl-bar-bg" />
              <rect id="rl-bar-comp" x="78" y="16" height="18" rx="5" class="rl-bar rl-bar--comp" :width="view.result.componentR * 280" />
              <text x="70" y="30" class="rl-bar-label" text-anchor="end">{{ t("tools.reliability-lab.labels.componentShort") }}</text>
              <text :x="80 + view.result.componentR * 280 + 8" y="30" class="rl-bar-value">{{ fmt(view.result.componentR, 4) }}</text>
              <rect x="78" y="52" width="280" height="18" rx="5" class="rl-bar-bg" />
              <rect id="rl-bar-sys" x="78" y="52" height="18" rx="5" class="rl-bar rl-bar--sys" :width="view.result.systemR * 280" />
              <text x="70" y="66" class="rl-bar-label" text-anchor="end">{{ t("tools.reliability-lab.labels.systemShort") }}</text>
              <text :x="80 + view.result.systemR * 280 + 8" y="66" class="rl-bar-value">{{ fmt(view.result.systemR, 4) }}</text>
            </svg>
          </div>

          <div class="rl-side">
            <h3 class="rl-sub">{{ t("tools.reliability-lab.labels.missionGroup") }}</h3>
            <dl class="hy-kv rl-kv">
              <dt>{{ t("tools.reliability-lab.labels.componentR") }}</dt>
              <dd><span id="rl-cr" class="hy-code">{{ fmt(view.result.componentR, 4) }}</span></dd>
              <dt>{{ t("tools.reliability-lab.labels.systemR") }}</dt>
              <dd><span id="rl-sr" class="hy-code">{{ fmt(view.result.systemR, 4) }}</span></dd>
              <dt>{{ t("tools.reliability-lab.labels.failPct") }}</dt>
              <dd><span id="rl-fail" class="hy-code">{{ fmt(view.result.systemFailPct, 2) }}%</span></dd>
              <dt>{{ t("tools.reliability-lab.labels.ratio") }}</dt>
              <dd><span id="rl-ratio" class="hy-code">{{ ratio === null ? "—" : fmt(ratio, 3) }}</span></dd>
            </dl>
            <h3 class="rl-sub">{{ t("tools.reliability-lab.labels.mttfGroup") }}</h3>
            <dl class="hy-kv rl-kv">
              <dt>{{ t("tools.reliability-lab.labels.mttfSystem") }}</dt>
              <dd><span id="rl-mttf-sys" class="hy-code">{{ fmt(view.result.mttfSystemH, 1) }} h</span></dd>
              <dt>{{ t("tools.reliability-lab.labels.mttfComponent") }}</dt>
              <dd><span id="rl-mttf-comp" class="hy-code">{{ fmt(view.result.mttfComponentH, 1) }} h</span></dd>
              <dt>{{ t("tools.reliability-lab.labels.weibullParams") }}</dt>
              <dd><span id="rl-params" class="hy-code">β {{ fmt(view.result.weibullShape, 2) }} · η {{ fmt(view.result.weibullScaleH, 0) }} h</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.reliability-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.rl-mono {
  font-family: var(--hy-mono);
}
.rl-mode-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin: 0 0 10px;
}
.rl-mode-title {
  font-size: 12.5px;
  color: var(--hy-muted);
  margin-right: 2px;
}
.rl-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.rl-main {
  flex: 1 1 470px;
  min-width: 280px;
}
.rl-side {
  flex: 0 0 244px;
  min-width: 214px;
}
.rl-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.rl-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.rl-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.rl-svg--short {
  max-width: 460px;
}
.rl-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.rl-curve {
  stroke-width: 2.3;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.rl-curve--sys {
  stroke: #2563eb;
}
.rl-curve--comp {
  stroke: #64748b;
  stroke-width: 1.6;
  stroke-dasharray: 5 4;
}
.rl-mission {
  stroke: #dc2626;
  stroke-width: 1.1;
  stroke-dasharray: 4 3;
}
.rl-dot {
  stroke: var(--hy-surface);
  stroke-width: 1.3;
}
.rl-dot--sys {
  fill: #2563eb;
}
.rl-dot--comp {
  fill: #64748b;
}
.rl-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.rl-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.rl-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
}
.rl-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.rl-swatch {
  width: 14px;
  height: 4px;
  border-radius: 2px;
  display: inline-block;
}
.rl-swatch--sys {
  background: #2563eb;
}
.rl-swatch--comp {
  background: repeating-linear-gradient(90deg, #64748b 0 4px, transparent 4px 7px);
}
.rl-swatch--mission {
  background: repeating-linear-gradient(90deg, #dc2626 0 3px, transparent 3px 6px);
}
.rl-bar-bg {
  fill: var(--hy-border);
}
.rl-bar--comp {
  fill: #94a3b8;
}
.rl-bar--sys {
  fill: #2563eb;
}
.rl-bar-label {
  font-size: 11px;
  fill: var(--hy-muted);
}
.rl-bar-value {
  font-size: 11px;
  fill: var(--hy-text);
  font-family: var(--hy-mono);
}
.rl-kv {
  min-width: 0;
  margin: 0 0 10px;
}
.rl-kv dt,
.rl-kv dd {
  white-space: nowrap;
}
@media (max-width: 560px) {
  .rl-layout {
    flex-direction: column;
  }
  .rl-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
