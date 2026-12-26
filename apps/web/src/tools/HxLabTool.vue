<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  HX_MODES,
  hxEffectivenessCurve,
  solveHeatExchanger,
  type HxInput,
  type HxMode,
  type HxResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

const mode = ref<HxMode>("counterflow");
const hotInInput = ref("90");
const chInput = ref("10");
const coldInInput = ref("20");
const ccInput = ref("10");
const uaInput = ref("20");

interface HxPreset {
  key: "balanced" | "unbalanced" | "parallel";
  mode: HxMode;
  hotIn: string;
  ch: string;
  coldIn: string;
  cc: string;
  ua: string;
}

const PRESETS: HxPreset[] = [
  { key: "balanced", mode: "counterflow", hotIn: "90", ch: "10", coldIn: "20", cc: "10", ua: "20" },
  { key: "unbalanced", mode: "counterflow", hotIn: "100", ch: "10", coldIn: "30", cc: "20", ua: "15" },
  { key: "parallel", mode: "parallel", hotIn: "90", ch: "10", coldIn: "20", cc: "10", ua: "20" },
];

function applyPreset(preset: HxPreset): void {
  mode.value = preset.mode;
  hotInInput.value = preset.hotIn;
  chInput.value = preset.ch;
  coldInInput.value = preset.coldIn;
  ccInput.value = preset.cc;
  uaInput.value = preset.ua;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.mode === mode.value &&
      p.hotIn === hotInInput.value.trim() &&
      p.ch === chInput.value.trim() &&
      p.coldIn === coldInInput.value.trim() &&
      p.cc === ccInput.value.trim() &&
      p.ua === uaInput.value.trim(),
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

interface HxView {
  error: string;
  result: HxResult | null;
  curve: { ntu: number; counterflow: number; parallel: number }[] | null;
  maxNtu: number;
}

const view = computed<HxView>(() => {
  const hotInlet = readNumber(hotInInput.value);
  const hotCapacity = readNumber(chInput.value);
  const coldInlet = readNumber(coldInInput.value);
  const coldCapacity = readNumber(ccInput.value);
  const ua = readNumber(uaInput.value);
  if ([hotInlet, hotCapacity, coldInlet, coldCapacity, ua].some((v) => v === null)) {
    return { error: t("tools.hx-lab.invalid"), result: null, curve: null, maxNtu: 5 };
  }
  try {
    const input: HxInput = {
      hotInlet: hotInlet as number,
      hotCapacity: hotCapacity as number,
      coldInlet: coldInlet as number,
      coldCapacity: coldCapacity as number,
      ua: ua as number,
      mode: mode.value,
    };
    const result = solveHeatExchanger(input, 101);
    const maxNtu = Math.min(20, Math.max(5, Math.ceil(result.ntu * 1.25)));
    const curve = hxEffectivenessCurve(result.cr, maxNtu, 101);
    return { error: "", result, curve, maxNtu };
  } catch {
    return { error: t("tools.hx-lab.invalid"), result: null, curve: null, maxNtu: 5 };
  }
});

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

const PROF = { W: 560, H: 282, left: 56, right: 18, top: 16, bottom: 40 };
const NTU = { W: 560, H: 204, left: 56, right: 18, top: 16, bottom: 38 };

const profilePlot = computed(() => {
  const result = view.value.result;
  if (!result) return null;
  const temps = result.profile.flatMap((p) => [p.hot, p.cold]);
  let minT = Math.min(...temps);
  let maxT = Math.max(...temps);
  const pad = Math.max(2, (maxT - minT) * 0.1);
  minT -= pad;
  maxT += pad;
  const plotW = PROF.W - PROF.left - PROF.right;
  const plotH = PROF.H - PROF.top - PROF.bottom;
  const xOf = (xi: number): number => PROF.left + xi * plotW;
  const yOf = (temp: number): number => PROF.top + ((maxT - temp) / (maxT - minT)) * plotH;
  const toPath = (getter: (p: HxResult["profile"][number]) => number): string =>
    result.profile.map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.xi).toFixed(2)},${yOf(getter(p)).toFixed(2)}`).join("");
  return {
    hotPath: toPath((p) => p.hot),
    coldPath: toPath((p) => p.cold),
    yTicks: niceTicks(minT, maxT, 4).map((value) => ({ value, y: yOf(value) })),
    xTicks: [0, 0.25, 0.5, 0.75, 1].map((xi) => ({ xi, x: xOf(xi) })),
    hotStart: { x: xOf(0), y: yOf(result.profile[0]!.hot) },
    hotEnd: { x: xOf(1), y: yOf(result.profile[100]!.hot) },
    coldStart: { x: xOf(0), y: yOf(result.profile[0]!.cold) },
    coldEnd: { x: xOf(1), y: yOf(result.profile[100]!.cold) },
    plotW,
    plotH,
    yMin: minT,
    yMax: maxT,
  };
});

const ntuPlot = computed(() => {
  const v = view.value;
  if (!v.result || !v.curve) return null;
  const plotW = NTU.W - NTU.left - NTU.right;
  const plotH = NTU.H - NTU.top - NTU.bottom;
  const xOf = (ntu: number): number => NTU.left + (Math.min(v.maxNtu, Math.max(0, ntu)) / v.maxNtu) * plotW;
  const yOf = (eps: number): number => NTU.top + (1 - Math.min(1, Math.max(0, eps))) * plotH;
  const counterPath = v.curve
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.ntu).toFixed(2)},${yOf(p.counterflow).toFixed(2)}`)
    .join("");
  const parallelPath = v.curve
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.ntu).toFixed(2)},${yOf(p.parallel).toFixed(2)}`)
    .join("");
  return {
    counterPath,
    parallelPath,
    xTicks: niceTicks(0, v.maxNtu, 4).map((value) => ({ value, x: xOf(value) })),
    yTicks: [0, 0.25, 0.5, 0.75, 1].map((value) => ({ value, y: yOf(value) })),
    markerX: xOf(v.result.ntu),
    markerY: yOf(v.result.effectiveness),
    plotW,
    plotH,
  };
});

function modeLabel(m: HxMode): string {
  return t(`tools.hx-lab.modes.${m}`);
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.hx-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`hx-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.hx-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.hx-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="hx-mode">{{ t("tools.hx-lab.fields.mode") }}</label>
          <select id="hx-mode" v-model="mode" class="hy-input hx-mono">
            <option v-for="m in HX_MODES" :key="m" :value="m">{{ t(`tools.hx-lab.modes.${m}`) }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="hx-thin">{{ t("tools.hx-lab.fields.hotInlet") }}</label>
          <input id="hx-thin" v-model="hotInInput" class="hy-input hx-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="hx-ch">{{ t("tools.hx-lab.fields.hotCapacity") }}</label>
          <input id="hx-ch" v-model="chInput" class="hy-input hx-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="hx-tcin">{{ t("tools.hx-lab.fields.coldInlet") }}</label>
          <input id="hx-tcin" v-model="coldInInput" class="hy-input hx-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="hx-cc">{{ t("tools.hx-lab.fields.coldCapacity") }}</label>
          <input id="hx-cc" v-model="ccInput" class="hy-input hx-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="hx-ua">{{ t("tools.hx-lab.fields.ua") }}</label>
          <input id="hx-ua" v-model="uaInput" class="hy-input hx-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="hx-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && view.curve && profilePlot && ntuPlot">
        <div class="hx-layout">
          <div class="hx-main">
            <div class="hx-chart-head">
              <span class="hx-sub">{{ t("tools.hx-lab.labels.profileChart") }}</span>
              <span class="hx-legend">
                <span><i class="hx-swatch hx-swatch--hot" />{{ t("tools.hx-lab.labels.hot") }}</span>
                <span><i class="hx-swatch hx-swatch--cold" />{{ t("tools.hx-lab.labels.cold") }}</span>
              </span>
            </div>
            <svg id="hx-svg-profile" class="hx-svg" :viewBox="`0 0 ${PROF.W} ${PROF.H}`" role="img" :aria-label="t('tools.hx-lab.labels.profileChart')">
              <line v-for="(tick, i) in profilePlot.yTicks" :key="`py${i}`" :x1="PROF.left" :y1="tick.y" :x2="PROF.W - PROF.right" :y2="tick.y" class="hx-grid" />
              <line v-for="(tick, i) in profilePlot.xTicks" :key="`px${i}`" :x1="tick.x" :y1="PROF.top" :x2="tick.x" :y2="PROF.H - PROF.bottom" class="hx-grid" />
              <path :d="profilePlot.hotPath" class="hx-curve hx-curve--hot" fill="none" />
              <path :d="profilePlot.coldPath" class="hx-curve hx-curve--cold" fill="none" />
              <circle :cx="profilePlot.hotStart.x" :cy="profilePlot.hotStart.y" r="3.6" class="hx-dot hx-dot--hot" />
              <circle :cx="profilePlot.hotEnd.x" :cy="profilePlot.hotEnd.y" r="3.6" class="hx-dot hx-dot--hot" />
              <circle :cx="profilePlot.coldStart.x" :cy="profilePlot.coldStart.y" r="3.6" class="hx-dot hx-dot--cold" />
              <circle :cx="profilePlot.coldEnd.x" :cy="profilePlot.coldEnd.y" r="3.6" class="hx-dot hx-dot--cold" />
              <text v-for="(tick, i) in profilePlot.yTicks" :key="`pyl${i}`" :x="PROF.left - 8" :y="tick.y + 4" class="hx-tick" text-anchor="end">{{ fmt(tick.value, 1) }}</text>
              <text v-for="(tick, i) in profilePlot.xTicks" :key="`pxl${i}`" :x="tick.x" :y="PROF.H - 18" class="hx-tick" text-anchor="middle">{{ tick.xi }}</text>
              <text :x="PROF.left + profilePlot.plotW / 2" :y="PROF.H - 4" class="hx-ax" text-anchor="middle">{{ t("tools.hx-lab.labels.axisPosition") }}</text>
              <text :x="14" :y="PROF.top + profilePlot.plotH / 2" class="hx-ax" text-anchor="middle" :transform="`rotate(-90 14 ${PROF.top + profilePlot.plotH / 2})`">{{ t("tools.hx-lab.labels.axisTemp") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.hx-lab.notes.profile") }}</p>

            <div class="hx-chart-head">
              <span class="hx-sub">{{ t("tools.hx-lab.labels.ntuChart") }}</span>
              <span class="hx-legend">
                <span><i class="hx-swatch hx-swatch--counter" />{{ t("tools.hx-lab.labels.counterCurve") }}</span>
                <span><i class="hx-swatch hx-swatch--parallel" />{{ t("tools.hx-lab.labels.parallelCurve") }}</span>
              </span>
            </div>
            <svg id="hx-svg-ntu" class="hx-svg hx-svg--short" :viewBox="`0 0 ${NTU.W} ${NTU.H}`" role="img" :aria-label="t('tools.hx-lab.labels.ntuChart')">
              <line v-for="(tick, i) in ntuPlot.yTicks" :key="`ny${i}`" :x1="NTU.left" :y1="tick.y" :x2="NTU.W - NTU.right" :y2="tick.y" class="hx-grid" />
              <line v-for="(tick, i) in ntuPlot.xTicks" :key="`nx${i}`" :x1="tick.x" :y1="NTU.top" :x2="tick.x" :y2="NTU.H - NTU.bottom" class="hx-grid" />
              <line :x1="ntuPlot.markerX" :y1="NTU.top" :x2="ntuPlot.markerX" :y2="NTU.H - NTU.bottom" class="hx-markerline" />
              <path :d="ntuPlot.counterPath" class="hx-curve hx-curve--counter" fill="none" />
              <path :d="ntuPlot.parallelPath" class="hx-curve hx-curve--parallel" fill="none" />
              <circle :cx="ntuPlot.markerX" :cy="ntuPlot.markerY" r="4.5" class="hx-dot hx-dot--marker" />
              <text v-for="(tick, i) in ntuPlot.yTicks" :key="`nyl${i}`" :x="NTU.left - 8" :y="tick.y + 4" class="hx-tick" text-anchor="end">{{ tick.value }}</text>
              <text v-for="(tick, i) in ntuPlot.xTicks" :key="`nxl${i}`" :x="tick.x" :y="NTU.H - 16" class="hx-tick" text-anchor="middle">{{ fmt(tick.value, 1) }}</text>
              <text :x="NTU.left + ntuPlot.plotW / 2" :y="NTU.H - 3" class="hx-ax" text-anchor="middle">NTU</text>
              <text :x="14" :y="NTU.top + ntuPlot.plotH / 2" class="hx-ax" text-anchor="middle" :transform="`rotate(-90 14 ${NTU.top + ntuPlot.plotH / 2})`">ε</text>
            </svg>
          </div>

          <div class="hx-side">
            <h3 class="hx-sub">{{ t("tools.hx-lab.labels.readouts") }}</h3>
            <dl class="hy-kv hx-kv">
              <dt>{{ t("tools.hx-lab.labels.mode") }}</dt>
              <dd><span class="hy-code">{{ modeLabel(view.result.input.mode) }}</span></dd>
              <dt>{{ t("tools.hx-lab.labels.effectiveness") }}</dt>
              <dd><span id="hx-eps" class="hy-code">{{ fmt(view.result.effectiveness, 4) }}</span></dd>
              <dt>NTU</dt>
              <dd><span id="hx-ntu" class="hy-code">{{ fmt(view.result.ntu, 4) }}</span></dd>
              <dt>Cr</dt>
              <dd><span id="hx-cr" class="hy-code">{{ fmt(view.result.cr, 4) }}</span></dd>
              <dt>{{ t("tools.hx-lab.labels.heatDuty") }}</dt>
              <dd><span id="hx-q" class="hy-code">{{ fmt(view.result.heatDuty, 2) }} kW</span></dd>
              <dt>{{ t("tools.hx-lab.labels.maxHeat") }}</dt>
              <dd><span id="hx-qmax" class="hy-code">{{ fmt(view.result.maxHeat, 2) }} kW</span></dd>
              <dt>{{ t("tools.hx-lab.labels.hotOutlet") }}</dt>
              <dd><span id="hx-thout" class="hy-code">{{ fmt(view.result.hotOutlet, 2) }} °C</span></dd>
              <dt>{{ t("tools.hx-lab.labels.coldOutlet") }}</dt>
              <dd><span id="hx-tcout" class="hy-code">{{ fmt(view.result.coldOutlet, 2) }} °C</span></dd>
              <dt>{{ t("tools.hx-lab.labels.lmtd") }}</dt>
              <dd><span id="hx-lmtd" class="hy-code">{{ fmt(view.result.lmtd, 2) }} K</span></dd>
              <dt>{{ t("tools.hx-lab.labels.lmtdCheck") }}</dt>
              <dd><span id="hx-check" class="hy-code">{{ fmt(view.result.lmtdCheck, 6) }}</span></dd>
            </dl>
            <p id="hx-cross" class="hx-badge" :class="view.result.temperatureCross ? 'hx-badge--warn' : 'hx-badge--ok'">
              {{ view.result.temperatureCross ? t("tools.hx-lab.labels.crossYes") : t("tools.hx-lab.labels.crossNo") }}
            </p>
            <p class="hy-note">{{ t("tools.hx-lab.notes.check") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.hx-mono {
  font-family: var(--hy-mono);
}
.hx-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.hx-main {
  flex: 1 1 460px;
  min-width: 280px;
}
.hx-side {
  flex: 0 0 290px;
  min-width: 250px;
}
.hx-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 5px 0 5px;
}
.hx-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.hx-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.hx-svg--short {
  margin-bottom: 4px;
}
.hx-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.hx-curve {
  stroke-width: 2.2;
  stroke-linejoin: round;
}
.hx-curve--hot {
  stroke: #dc2626;
}
.hx-curve--cold {
  stroke: #2563eb;
}
.hx-curve--counter {
  stroke: #2563eb;
}
.hx-curve--parallel {
  stroke: #d97706;
  stroke-dasharray: 6 4;
}
.hx-markerline {
  stroke: #dc2626;
  stroke-width: 1;
  stroke-dasharray: 4 3;
}
.hx-dot {
  stroke: var(--hy-surface);
  stroke-width: 1.2;
}
.hx-dot--hot {
  fill: #dc2626;
}
.hx-dot--cold {
  fill: #2563eb;
}
.hx-dot--marker {
  fill: #dc2626;
}
.hx-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.hx-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.hx-kv {
  min-width: 0;
  margin: 0 0 6px;
}
.hx-kv dt,
.hx-kv dd {
  white-space: nowrap;
}
.hx-badge {
  font-size: 12.5px;
  padding: 4px 10px;
  border-radius: 8px;
  margin: 4px 0 8px;
  border: 1px solid var(--hy-border);
}
.hx-badge--ok {
  color: #047857;
  border-color: #059669;
  background: rgba(5, 150, 105, 0.08);
}
.hx-badge--warn {
  color: #b45309;
  border-color: #d97706;
  background: rgba(217, 119, 6, 0.08);
}
.hx-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
}
.hx-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.hx-swatch {
  width: 14px;
  height: 4px;
  border-radius: 2px;
  display: inline-block;
}
.hx-swatch--hot {
  background: #dc2626;
}
.hx-swatch--cold {
  background: #2563eb;
}
.hx-swatch--counter {
  background: #2563eb;
}
.hx-swatch--parallel {
  background: #d97706;
}
@media (max-width: 560px) {
  .hx-layout {
    flex-direction: column;
  }
  .hx-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
