<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  RESPONSE_PERIOD_MAX,
  RESPONSE_PERIOD_MIN,
  solveResponse,
  type ResponseInput,
  type ResponseResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

const pgaInput = ref("0.2");
const zetaInput = ref("0.05");
const siteInput = ref("0.5");
const durInput = ref("20");
const periodInput = ref("0.5");

interface RsPreset {
  key: "design" | "hard" | "soft" | "damped";
  pga: string;
  zeta: string;
  site: string;
  dur: string;
  period: string;
}

const PRESETS: RsPreset[] = [
  { key: "design", pga: "0.2", zeta: "0.05", site: "0.5", dur: "20", period: "0.5" },
  { key: "hard", pga: "0.35", zeta: "0.05", site: "0.3", dur: "15", period: "0.3" },
  { key: "soft", pga: "0.15", zeta: "0.08", site: "0.9", dur: "30", period: "0.9" },
  { key: "damped", pga: "0.3", zeta: "0.2", site: "0.5", dur: "20", period: "0.75" },
];

function applyPreset(preset: RsPreset): void {
  pgaInput.value = preset.pga;
  zetaInput.value = preset.zeta;
  siteInput.value = preset.site;
  durInput.value = preset.dur;
  periodInput.value = preset.period;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.pga === pgaInput.value.trim() &&
      p.zeta === zetaInput.value.trim() &&
      p.site === siteInput.value.trim() &&
      p.dur === durInput.value.trim() &&
      p.period === periodInput.value.trim(),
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

interface RsView {
  error: string;
  result: ResponseResult | null;
}

const view = computed<RsView>(() => {
  const pga = readNumber(pgaInput.value);
  const zeta = readNumber(zetaInput.value);
  const site = readNumber(siteInput.value);
  const dur = readNumber(durInput.value);
  const period = readNumber(periodInput.value);
  if ([pga, zeta, site, dur, period].some((v) => v === null)) {
    return { error: t("tools.response-lab.invalid"), result: null };
  }
  const input: ResponseInput = {
    pgaG: pga as number,
    dampingRatio: zeta as number,
    sitePeriodS: site as number,
    durationS: dur as number,
    structurePeriodS: period as number,
  };
  try {
    return { error: "", result: solveResponse(input) };
  } catch {
    return { error: t("tools.response-lab.invalid"), result: null };
  }
});

const SPEC = { W: 560, H: 250, left: 58, right: 18, top: 16, bottom: 42 };
const HIST = { W: 560, H: 204, left: 58, right: 18, top: 14, bottom: 42 };

const specPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = SPEC.W - SPEC.left - SPEC.right;
  const plotH = SPEC.H - SPEC.top - SPEC.bottom;
  const logMin = Math.log10(RESPONSE_PERIOD_MIN);
  const logMax = Math.log10(RESPONSE_PERIOD_MAX);
  const xOf = (period: number): number =>
    SPEC.left + ((Math.log10(period) - logMin) / (logMax - logMin)) * plotW;
  const yMax = r.peak.saG * 1.18;
  const yOf = (value: number): number => SPEC.top + (1 - value / yMax) * plotH;
  const path = r.spectrum
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.periodS).toFixed(2)},${yOf(p.saG).toFixed(2)}`)
    .join("");
  const xTicks = [0.05, 0.1, 0.2, 0.5, 1, 2, 4].map((value) => ({
    value,
    x: xOf(value),
    label: String(value),
  }));
  const yTicks = niceTicks(0, yMax, 4).map((value) => ({ value, y: yOf(value) }));
  return {
    path,
    xTicks,
    yTicks,
    struct: { x: xOf(r.structure.periodS), y: yOf(r.structure.saG) },
    peak: { x: xOf(r.peak.periodS), y: yOf(r.peak.saG) },
    plotW,
    plotH,
  };
});

const histPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = HIST.W - HIST.left - HIST.right;
  const plotH = HIST.H - HIST.top - HIST.bottom;
  const xOf = (time: number): number => HIST.left + (time / r.durationS) * plotW;
  let maxAbs = 0;
  for (const h of r.history) maxAbs = Math.max(maxAbs, Math.abs(h.uM * 1000));
  const yMax = Math.max(0.001, maxAbs * 1.16);
  const yOf = (value: number): number =>
    HIST.top + (1 - (value + yMax) / (2 * yMax)) * plotH;
  const path = r.history
    .map((h, i) => `${i === 0 ? "M" : "L"}${xOf(h.timeS).toFixed(2)},${yOf(h.uM * 1000).toFixed(2)}`)
    .join("");
  const xTicks = niceTicks(0, r.durationS, 4).map((value) => ({ value, x: xOf(value) }));
  const yTicks = niceTicks(-yMax, yMax, 4).map((value) => ({ value, y: yOf(value) }));
  return { path, xTicks, yTicks, zeroY: yOf(0), maxAbs };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.response-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`rs-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.response-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.response-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="rs-pga">{{ t("tools.response-lab.fields.pgaG") }}</label>
          <input id="rs-pga" v-model="pgaInput" class="hy-input rs-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rs-zeta">{{ t("tools.response-lab.fields.dampingRatio") }}</label>
          <input id="rs-zeta" v-model="zetaInput" class="hy-input rs-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rs-site">{{ t("tools.response-lab.fields.sitePeriodS") }}</label>
          <input id="rs-site" v-model="siteInput" class="hy-input rs-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rs-dur">{{ t("tools.response-lab.fields.durationS") }}</label>
          <input id="rs-dur" v-model="durInput" class="hy-input rs-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rs-period">{{ t("tools.response-lab.fields.structurePeriodS") }}</label>
          <input id="rs-period" v-model="periodInput" class="hy-input rs-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="rs-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && specPlot && histPlot">
        <div class="rs-layout">
          <div class="rs-main">
            <div class="rs-chart-head">
              <span class="rs-sub">{{ t("tools.response-lab.labels.chartSpectrum") }}</span>
              <span class="rs-legend">
                <span><i class="rs-swatch rs-swatch--sa" />{{ t("tools.response-lab.labels.saCurve") }}</span>
                <span><i class="rs-dot rs-dot--struct" />{{ t("tools.response-lab.labels.structurePoint") }}</span>
                <span><i class="rs-dot rs-dot--peak" />{{ t("tools.response-lab.labels.spectrumPeak") }}</span>
              </span>
            </div>
            <svg id="rs-svg-spectrum" class="rs-svg" :viewBox="`0 0 ${SPEC.W} ${SPEC.H}`" role="img" :aria-label="t('tools.response-lab.labels.chartSpectrum')">
              <line v-for="(tick, i) in specPlot.yTicks" :key="`sy${i}`" :x1="SPEC.left" :y1="tick.y" :x2="SPEC.W - SPEC.right" :y2="tick.y" class="rs-grid" />
              <line v-for="(tick, i) in specPlot.xTicks" :key="`sx${i}`" :x1="tick.x" :y1="SPEC.top" :x2="tick.x" :y2="SPEC.H - SPEC.bottom" class="rs-grid" />
              <path id="rs-spec" :d="specPlot.path" class="rs-curve rs-curve--sa" fill="none" />
              <line :x1="specPlot.struct.x" :y1="SPEC.top" :x2="specPlot.struct.x" :y2="SPEC.H - SPEC.bottom" class="rs-guide" />
              <circle id="rs-spec-struct" :cx="specPlot.struct.x" :cy="specPlot.struct.y" r="5" class="rs-point rs-point--struct" />
              <circle :cx="specPlot.peak.x" :cy="specPlot.peak.y" r="4" class="rs-point rs-point--peak" />
              <text v-for="(tick, i) in specPlot.yTicks" :key="`syl${i}`" :x="SPEC.left - 7" :y="tick.y + 4" class="rs-tick" text-anchor="end">{{ fmt(tick.value, 2) }}</text>
              <text v-for="(tick, i) in specPlot.xTicks" :key="`sxl${i}`" :x="tick.x" :y="SPEC.H - 20" class="rs-tick" text-anchor="middle">{{ tick.label }}</text>
              <text :x="SPEC.left + specPlot.plotW / 2" :y="SPEC.H - 5" class="rs-ax" text-anchor="middle">{{ t("tools.response-lab.labels.axisPeriod") }}</text>
              <text :x="13" :y="SPEC.top + specPlot.plotH / 2" class="rs-ax" text-anchor="middle" :transform="`rotate(-90 13 ${SPEC.top + specPlot.plotH / 2})`">{{ t("tools.response-lab.labels.axisSa") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.response-lab.notes.spectrum") }}</p>

            <div class="rs-chart-head">
              <span class="rs-sub">{{ t("tools.response-lab.labels.chartHistory") }}</span>
              <span class="rs-legend">
                <span><i class="rs-swatch rs-swatch--hist" />{{ t("tools.response-lab.labels.displacementCurve") }}</span>
              </span>
            </div>
            <svg id="rs-svg-history" class="rs-svg" :viewBox="`0 0 ${HIST.W} ${HIST.H}`" role="img" :aria-label="t('tools.response-lab.labels.chartHistory')">
              <line v-for="(tick, i) in histPlot.yTicks" :key="`hy${i}`" :x1="HIST.left" :y1="tick.y" :x2="HIST.W - HIST.right" :y2="tick.y" class="rs-grid" />
              <line v-for="(tick, i) in histPlot.xTicks" :key="`hx${i}`" :x1="tick.x" :y1="HIST.top" :x2="tick.x" :y2="HIST.H - HIST.bottom" class="rs-grid" />
              <line :x1="HIST.left" :y1="histPlot.zeroY" :x2="HIST.W - HIST.right" :y2="histPlot.zeroY" class="rs-zero" />
              <path id="rs-hist" :d="histPlot.path" class="rs-curve rs-curve--hist" fill="none" />
              <text v-for="(tick, i) in histPlot.yTicks" :key="`hyl${i}`" :x="HIST.left - 7" :y="tick.y + 4" class="rs-tick" text-anchor="end">{{ fmt(tick.value, 2) }}</text>
              <text v-for="(tick, i) in histPlot.xTicks" :key="`hxl${i}`" :x="tick.x" :y="HIST.H - 20" class="rs-tick" text-anchor="middle">{{ fmt(tick.value, 1) }}</text>
              <text :x="HIST.left + (HIST.W - HIST.left - HIST.right) / 2" :y="HIST.H - 5" class="rs-ax" text-anchor="middle">{{ t("tools.response-lab.labels.axisTime") }}</text>
              <text :x="13" :y="HIST.top + (HIST.H - HIST.top - HIST.bottom) / 2" class="rs-ax" text-anchor="middle" :transform="`rotate(-90 13 ${HIST.top + (HIST.H - HIST.top - HIST.bottom) / 2})`">{{ t("tools.response-lab.labels.axisU") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.response-lab.notes.history") }}</p>
          </div>

          <div class="rs-side">
            <h3 class="rs-sub">{{ t("tools.response-lab.labels.ground") }}</h3>
            <dl class="hy-kv rs-kv">
              <dt>{{ t("tools.response-lab.labels.pgv") }}</dt>
              <dd><span id="rs-pgv" class="hy-code">{{ fmt(view.result.pgvMs, 4) }} m/s</span></dd>
              <dt>{{ t("tools.response-lab.labels.pgd") }}</dt>
              <dd><span id="rs-pgd" class="hy-code">{{ fmt(view.result.pgdM * 1000, 2) }} mm</span></dd>
              <dt>{{ t("tools.response-lab.labels.peakPeriod") }}</dt>
              <dd><span id="rs-peak-period" class="hy-code">{{ fmt(view.result.peak.periodS, 3) }} s</span></dd>
              <dt>{{ t("tools.response-lab.labels.peakSa") }}</dt>
              <dd><span id="rs-peak-sa" class="hy-code">{{ fmt(view.result.peak.saG, 4) }} g</span></dd>
              <dt>{{ t("tools.response-lab.labels.peakSv") }}</dt>
              <dd><span id="rs-peak-sv" class="hy-code">{{ fmt(view.result.peak.svMs, 4) }} m/s</span></dd>
              <dt>{{ t("tools.response-lab.labels.peakSd") }}</dt>
              <dd><span id="rs-peak-sd" class="hy-code">{{ fmt(view.result.peak.sdM * 1000, 2) }} mm</span></dd>
            </dl>
            <h3 class="rs-sub">{{ t("tools.response-lab.labels.structure") }}</h3>
            <dl class="hy-kv rs-kv">
              <dt>{{ t("tools.response-lab.labels.structSa") }}</dt>
              <dd><span id="rs-st-sa" class="hy-code">{{ fmt(view.result.structure.saG, 4) }} g</span></dd>
              <dt>{{ t("tools.response-lab.labels.structAbs") }}</dt>
              <dd><span id="rs-st-abs" class="hy-code">{{ fmt(view.result.structure.absAccG, 4) }} g</span></dd>
              <dt>{{ t("tools.response-lab.labels.structSd") }}</dt>
              <dd><span id="rs-st-sd" class="hy-code">{{ fmt(view.result.structure.sdM * 1000, 2) }} mm</span></dd>
              <dt>{{ t("tools.response-lab.labels.histPeak") }}</dt>
              <dd><span id="rs-hist-peak" class="hy-code">{{ fmt(histPlot.maxAbs, 2) }} mm</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.response-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.rs-mono {
  font-family: var(--hy-mono);
}
.rs-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.rs-main {
  flex: 1 1 480px;
  min-width: 280px;
}
.rs-side {
  flex: 0 0 248px;
  min-width: 220px;
}
.rs-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.rs-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.rs-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.rs-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.rs-zero {
  stroke: #94a3b8;
  stroke-width: 1;
}
.rs-guide {
  stroke: #94a3b8;
  stroke-width: 1;
  stroke-dasharray: 4 3;
}
.rs-curve {
  stroke-width: 2.3;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.rs-curve--sa {
  stroke: #2563eb;
}
.rs-curve--hist {
  stroke: #0f766e;
}
.rs-point {
  stroke: var(--hy-surface);
  stroke-width: 1.3;
}
.rs-point--struct {
  fill: #dc2626;
}
.rs-point--peak {
  fill: #d97706;
}
.rs-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.rs-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.rs-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
}
.rs-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.rs-swatch {
  width: 14px;
  height: 4px;
  border-radius: 2px;
  display: inline-block;
}
.rs-swatch--sa {
  background: #2563eb;
}
.rs-swatch--hist {
  background: #0f766e;
}
.rs-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
}
.rs-dot--struct {
  background: #dc2626;
}
.rs-dot--peak {
  background: #d97706;
}
.rs-kv {
  min-width: 0;
  margin: 0 0 10px;
}
.rs-kv dt,
.rs-kv dd {
  white-space: nowrap;
}
@media (max-width: 560px) {
  .rs-layout {
    flex-direction: column;
  }
  .rs-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
