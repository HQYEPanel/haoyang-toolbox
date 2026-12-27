<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  DRAINAGE_MODES,
  solveConsolidation,
  type ConsolidationInput,
  type ConsolidationResult,
  type DrainageMode,
} from "@haoyang/science-tools";

const { t } = useI18n();

interface CsPreset {
  key: "standard" | "single" | "thick" | "early";
  h: string;
  drainage: DrainageMode;
  cv: string;
  time: string;
  sigma0: string;
  ds: string;
  e0: string;
  cc: string;
  target: string;
}

const PRESETS: CsPreset[] = [
  { key: "standard", h: "8", drainage: "double", cv: "2", time: "1", sigma0: "100", ds: "100", e0: "1.0", cc: "0.3", target: "80" },
  { key: "single", h: "8", drainage: "single", cv: "2", time: "1", sigma0: "100", ds: "100", e0: "1.0", cc: "0.3", target: "90" },
  { key: "thick", h: "20", drainage: "double", cv: "1", time: "15", sigma0: "80", ds: "120", e0: "1.2", cc: "0.35", target: "90" },
  { key: "early", h: "10", drainage: "double", cv: "3", time: "0.1", sigma0: "100", ds: "80", e0: "0.9", cc: "0.25", target: "90" },
];

const hInput = ref(PRESETS[0]!.h);
const drainage = ref<DrainageMode>(PRESETS[0]!.drainage);
const cvInput = ref(PRESETS[0]!.cv);
const timeInput = ref(PRESETS[0]!.time);
const sigma0Input = ref(PRESETS[0]!.sigma0);
const dsInput = ref(PRESETS[0]!.ds);
const e0Input = ref(PRESETS[0]!.e0);
const ccInput = ref(PRESETS[0]!.cc);
const targetInput = ref(PRESETS[0]!.target);

function applyPreset(p: CsPreset): void {
  hInput.value = p.h;
  drainage.value = p.drainage;
  cvInput.value = p.cv;
  timeInput.value = p.time;
  sigma0Input.value = p.sigma0;
  dsInput.value = p.ds;
  e0Input.value = p.e0;
  ccInput.value = p.cc;
  targetInput.value = p.target;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.h === hInput.value.trim() &&
      p.drainage === drainage.value &&
      p.cv === cvInput.value.trim() &&
      p.time === timeInput.value.trim() &&
      p.sigma0 === sigma0Input.value.trim() &&
      p.ds === dsInput.value.trim() &&
      p.e0 === e0Input.value.trim() &&
      p.cc === ccInput.value.trim() &&
      p.target === targetInput.value.trim(),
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

const view = computed<{ result: ConsolidationResult | null; error: string }>(() => {
  const nums = [
    readNumber(hInput.value),
    readNumber(cvInput.value),
    readNumber(timeInput.value),
    readNumber(sigma0Input.value),
    readNumber(dsInput.value),
    readNumber(e0Input.value),
    readNumber(ccInput.value),
    readNumber(targetInput.value),
  ];
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.consol-lab.invalid") };
  try {
    const [h, cv, time, sigma0, ds, e0, cc, target] = nums as number[];
    const input: ConsolidationInput = {
      layerThicknessM: h!,
      drainage: drainage.value,
      cvM2Yr: cv!,
      timeYr: time!,
      sigma0Kpa: sigma0!,
      dSigmaKpa: ds!,
      e0: e0!,
      cc: cc!,
      targetUPct: target!,
    };
    return { result: solveConsolidation(input), error: "" };
  } catch {
    return { result: null, error: t("tools.consol-lab.invalid") };
  }
});

const SETTLE = { W: 540, H: 276, left: 60, right: 18, top: 18, bottom: 42 };

const settlePlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const curve = r.settlementCurve;
  const plotW = SETTLE.W - SETTLE.left - SETTLE.right;
  const plotH = SETTLE.H - SETTLE.top - SETTLE.bottom;
  const tMax = curve[curve.length - 1]!.timeYr;
  const yMax = Math.max(r.finalSettlementMm, 1e-9) * 1.08;
  const xOf = (time: number): number => SETTLE.left + (time / tMax) * plotW;
  const yOf = (s: number): number => SETTLE.top + (1 - s / yMax) * plotH;
  const path = curve
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.timeYr).toFixed(2)},${yOf(p.settlementMm).toFixed(2)}`)
    .join("");
  const targetS = (r.finalSettlementMm * r.input.targetUPct) / 100;
  return {
    path,
    xTicks: niceTicks(0, tMax, 4).map((v) => ({ v, x: xOf(v) })),
    yTicks: niceTicks(0, yMax, 4).map((v) => ({ v, y: yOf(v) })),
    current: { x: xOf(r.input.timeYr), y: yOf(r.settlementMm) },
    targetY: yOf(targetS),
    plotW,
    plotH,
  };
});

const ISO = { W: 540, H: 250, left: 58, right: 26, top: 20, bottom: 42 };
const ISO_COLORS = ["#f59e0b", "#2563eb", "#7c3aed"];
const ISO_KEYS = ["isoQuarter", "isoNow", "isoFour"];

const isoPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = ISO.W - ISO.left - ISO.right;
  const plotH = ISO.H - ISO.top - ISO.bottom;
  const xOf = (ratio: number): number => ISO.left + ratio * plotW;
  const yOf = (depth: number): number => ISO.top + depth * plotH;
  const lines = r.isochrones.map((iso, idx) => ({
    color: ISO_COLORS[idx]!,
    path: iso.excessRatio
      .map((u, i) => `${i === 0 ? "M" : "L"}${xOf(u).toFixed(2)},${yOf(iso.depthRatio[i]!).toFixed(2)}`)
      .join(""),
  }));
  return {
    lines,
    xTicks: [0, 0.25, 0.5, 0.75, 1].map((v) => ({ v, x: xOf(v) })),
    yTicks: [0, 0.25, 0.5, 0.75, 1].map((v) => ({ v, y: yOf(v) })),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.consol-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`cs-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.consol-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.consol-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="cs-h">{{ t("tools.consol-lab.fields.layerThicknessM") }}</label>
          <input id="cs-h" v-model="hInput" class="hy-input cs-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cs-drainage">{{ t("tools.consol-lab.fields.drainage") }}</label>
          <select id="cs-drainage" v-model="drainage" class="hy-input cs-mono">
            <option v-for="mode in DRAINAGE_MODES" :key="mode" :value="mode">
              {{ t(`tools.consol-lab.drainageModes.${mode}`) }}
            </option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cs-cv">{{ t("tools.consol-lab.fields.cvM2Yr") }}</label>
          <input id="cs-cv" v-model="cvInput" class="hy-input cs-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cs-t">{{ t("tools.consol-lab.fields.timeYr") }}</label>
          <input id="cs-t" v-model="timeInput" class="hy-input cs-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cs-sigma0">{{ t("tools.consol-lab.fields.sigma0Kpa") }}</label>
          <input id="cs-sigma0" v-model="sigma0Input" class="hy-input cs-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cs-ds">{{ t("tools.consol-lab.fields.dSigmaKpa") }}</label>
          <input id="cs-ds" v-model="dsInput" class="hy-input cs-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cs-e0">{{ t("tools.consol-lab.fields.e0") }}</label>
          <input id="cs-e0" v-model="e0Input" class="hy-input cs-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cs-cc">{{ t("tools.consol-lab.fields.cc") }}</label>
          <input id="cs-cc" v-model="ccInput" class="hy-input cs-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cs-target">{{ t("tools.consol-lab.fields.targetUPct") }}</label>
          <input id="cs-target" v-model="targetInput" class="hy-input cs-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="cs-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && settlePlot && isoPlot">
        <div class="cs-layout">
          <div class="cs-main">
            <div class="cs-chart-head">
              <span class="cs-sub">{{ t("tools.consol-lab.labels.chartSettle") }}</span>
              <span class="cs-legend">
                <span><i class="cs-swatch cs-swatch--curve" />{{ t("tools.consol-lab.labels.legendCurve") }}</span>
                <span><i class="cs-point" />{{ t("tools.consol-lab.labels.legendNow") }}</span>
                <span><i class="cs-swatch cs-swatch--target" />{{ t("tools.consol-lab.labels.legendTarget") }}</span>
              </span>
            </div>
            <svg id="cs-svg-settle" class="cs-svg" :viewBox="`0 0 ${SETTLE.W} ${SETTLE.H}`" role="img" :aria-label="t('tools.consol-lab.labels.chartSettle')">
              <line v-for="(tick, i) in settlePlot.yTicks" :key="`sy${i}`" :x1="SETTLE.left" :y1="tick.y" :x2="SETTLE.W - SETTLE.right" :y2="tick.y" class="cs-grid" />
              <line v-for="(tick, i) in settlePlot.xTicks" :key="`sx${i}`" :x1="tick.x" :y1="SETTLE.top" :x2="tick.x" :y2="SETTLE.H - SETTLE.bottom" class="cs-grid" />
              <line id="cs-target-line" :x1="SETTLE.left" :y1="settlePlot.targetY" :x2="SETTLE.W - SETTLE.right" :y2="settlePlot.targetY" class="cs-target" />
              <path id="cs-path-settle" :d="settlePlot.path" class="cs-curve" fill="none" />
              <line :x1="settlePlot.current.x" :y1="SETTLE.top" :x2="settlePlot.current.x" :y2="SETTLE.H - SETTLE.bottom" class="cs-now" />
              <circle id="cs-dot-now" :cx="settlePlot.current.x" :cy="settlePlot.current.y" r="4.2" class="cs-point" />
              <text v-for="(tick, i) in settlePlot.yTicks" :key="`syl${i}`" :x="SETTLE.left - 8" :y="tick.y + 4" class="cs-tick" text-anchor="end">{{ fmt(tick.v, 0) }}</text>
              <text v-for="(tick, i) in settlePlot.xTicks" :key="`sxl${i}`" :x="tick.x" :y="SETTLE.H - 22" class="cs-tick" text-anchor="middle">{{ fmt(tick.v, tick.v < 10 ? 1 : 0) }}</text>
              <text :x="SETTLE.left + settlePlot.plotW / 2" :y="SETTLE.H - 5" class="cs-ax" text-anchor="middle">{{ t("tools.consol-lab.labels.axisTime") }}</text>
              <text :x="14" :y="SETTLE.top + settlePlot.plotH / 2" class="cs-ax" text-anchor="middle" :transform="`rotate(-90 14 ${SETTLE.top + settlePlot.plotH / 2})`">{{ t("tools.consol-lab.labels.axisSettle") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.consol-lab.notes.settle") }}</p>

            <div class="cs-chart-head">
              <span class="cs-sub">{{ t("tools.consol-lab.labels.chartIso") }}</span>
              <span class="cs-legend">
                <span v-for="(key, i) in ISO_KEYS" :key="key">
                  <i class="cs-swatch" :style="{ background: ISO_COLORS[i] }" />{{ t(`tools.consol-lab.labels.${key}`) }}
                </span>
              </span>
            </div>
            <svg id="cs-svg-iso" class="cs-svg" :viewBox="`0 0 ${ISO.W} ${ISO.H}`" role="img" :aria-label="t('tools.consol-lab.labels.chartIso')">
              <line v-for="(tick, i) in isoPlot.xTicks" :key="`ix${i}`" :x1="tick.x" :y1="ISO.top" :x2="tick.x" :y2="ISO.H - ISO.bottom" class="cs-grid" />
              <line v-for="(tick, i) in isoPlot.yTicks" :key="`iy${i}`" :x1="ISO.left" :y1="tick.y" :x2="ISO.W - ISO.right" :y2="tick.y" class="cs-grid" />
              <path v-for="(line, i) in isoPlot.lines" :key="`il${i}`" :d="line.path" class="cs-curve" :stroke="line.color" fill="none" />
              <text v-for="(tick, i) in isoPlot.xTicks" :key="`ixl${i}`" :x="tick.x" :y="ISO.H - 22" class="cs-tick" text-anchor="middle">{{ tick.v }}</text>
              <text v-for="(tick, i) in isoPlot.yTicks" :key="`iyl${i}`" :x="ISO.left - 8" :y="tick.y + 4" class="cs-tick" text-anchor="end">{{ tick.v }}</text>
              <text :x="ISO.left + isoPlot.plotW / 2" :y="ISO.H - 5" class="cs-ax" text-anchor="middle">{{ t("tools.consol-lab.labels.axisPore") }}</text>
              <text :x="14" :y="ISO.top + isoPlot.plotH / 2" class="cs-ax" text-anchor="middle" :transform="`rotate(-90 14 ${ISO.top + isoPlot.plotH / 2})`">{{ t("tools.consol-lab.labels.axisDepth") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.consol-lab.notes.iso") }}</p>
          </div>

          <div class="cs-side">
            <h3 class="cs-sub">{{ t("tools.consol-lab.labels.groupNow") }}</h3>
            <dl class="hy-kv cs-kv">
              <dt>{{ t("tools.consol-lab.labels.hd") }}</dt>
              <dd><span id="cs-hd" class="hy-code">{{ fmt(view.result.hdM, 2) }} m</span></dd>
              <dt>{{ t("tools.consol-lab.labels.tv") }}</dt>
              <dd><span id="cs-tv" class="hy-code">{{ fmt(view.result.tv, 4) }}</span></dd>
              <dt>{{ t("tools.consol-lab.labels.avgU") }}</dt>
              <dd><span id="cs-u" class="hy-code">{{ fmt(view.result.avgU * 100, 2) }}%</span></dd>
              <dt>{{ t("tools.consol-lab.labels.finalSettle") }}</dt>
              <dd><span id="cs-sf" class="hy-code">{{ fmt(view.result.finalSettlementMm, 1) }} mm</span></dd>
              <dt>{{ t("tools.consol-lab.labels.settleNow") }}</dt>
              <dd><span id="cs-s" class="hy-code">{{ fmt(view.result.settlementMm, 1) }} mm</span></dd>
            </dl>
            <h3 class="cs-sub">{{ t("tools.consol-lab.labels.groupTime") }}</h3>
            <dl class="hy-kv cs-kv">
              <dt>{{ t("tools.consol-lab.labels.targetU") }}</dt>
              <dd><span id="cs-target-u" class="hy-code">{{ fmt(view.result.targetTv, 4) }}</span></dd>
              <dt>{{ t("tools.consol-lab.labels.timeTarget") }}</dt>
              <dd><span id="cs-ttarget" class="hy-code">{{ fmt(view.result.timeForTargetYr, 2) }} yr</span></dd>
              <dt>{{ t("tools.consol-lab.labels.time90") }}</dt>
              <dd><span id="cs-t90" class="hy-code">{{ fmt(view.result.time90Yr, 2) }} yr</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.consol-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.cs-mono {
  font-family: var(--hy-mono);
}
.cs-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.cs-main {
  flex: 1 1 460px;
  min-width: 280px;
}
.cs-side {
  flex: 0 0 236px;
  min-width: 208px;
}
.cs-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.cs-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.cs-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.cs-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.cs-curve {
  stroke-width: 2.1;
  stroke-linejoin: round;
  stroke-linecap: round;
  stroke: #2563eb;
}
.cs-target {
  stroke: #059669;
  stroke-width: 1.3;
  stroke-dasharray: 5 3;
}
.cs-now {
  stroke: #d97706;
  stroke-width: 1.1;
  stroke-dasharray: 3 3;
}
.cs-point {
  fill: #d97706;
  stroke: #fff;
  stroke-width: 1.2;
}
.cs-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.cs-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.cs-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.cs-swatch {
  display: inline-block;
  width: 13px;
  height: 3px;
  margin-right: 4px;
  vertical-align: middle;
  border-radius: 2px;
}
.cs-swatch--curve {
  background: #2563eb;
}
.cs-swatch--target {
  background: repeating-linear-gradient(90deg, #059669 0 4px, transparent 4px 7px);
}
.cs-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.cs-kv dt {
  font-size: 12.5px;
}
.cs-kv dd {
  font-size: 13px;
}
.cs-kv dt,
.cs-kv dd {
  white-space: nowrap;
}
</style>
