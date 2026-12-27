<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  DIFFUSION_MODES,
  solveDiffusion,
  type DiffusionInput,
  type DiffusionMode,
  type DiffusionResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

interface DfPreset {
  key: "semistd" | "semishort" | "slabstd" | "slabmid";
  mode: DiffusionMode;
  d: string;
  c0: string;
  time: string;
  x: string;
  l: string;
  thr: string;
}

const PRESETS: DfPreset[] = [
  { key: "semistd", mode: "semi", d: "5e-10", c0: "100", time: "3600", x: "1", l: "1", thr: "1" },
  { key: "semishort", mode: "semi", d: "1e-10", c0: "50", time: "600", x: "0.5", l: "1", thr: "5" },
  { key: "slabstd", mode: "slab", d: "1e-12", c0: "50", time: "100000", x: "0.1", l: "0.5", thr: "1" },
  { key: "slabmid", mode: "slab", d: "1e-12", c0: "30", time: "50000", x: "0.25", l: "0.5", thr: "1" },
];

const mode = ref<DiffusionMode>(PRESETS[0]!.mode);
const dInput = ref(PRESETS[0]!.d);
const c0Input = ref(PRESETS[0]!.c0);
const timeInput = ref(PRESETS[0]!.time);
const xInput = ref(PRESETS[0]!.x);
const lInput = ref(PRESETS[0]!.l);
const thrInput = ref(PRESETS[0]!.thr);

function applyPreset(p: DfPreset): void {
  mode.value = p.mode;
  dInput.value = p.d;
  c0Input.value = p.c0;
  timeInput.value = p.time;
  xInput.value = p.x;
  lInput.value = p.l;
  thrInput.value = p.thr;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.mode === mode.value &&
      p.d === dInput.value.trim() &&
      p.c0 === c0Input.value.trim() &&
      p.time === timeInput.value.trim() &&
      p.x === xInput.value.trim() &&
      p.l === lInput.value.trim() &&
      p.thr === thrInput.value.trim(),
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

function fmtSci(value: number, digits = 3): string {
  if (!Number.isFinite(value)) return "—";
  if (value === 0) return "0";
  const abs = Math.abs(value);
  if (abs >= 1e-3 && abs < 1e4) return String(Number(value.toPrecision(digits)));
  return value.toExponential(digits - 1);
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

const view = computed<{ result: DiffusionResult | null; error: string }>(() => {
  const nums = [
    readNumber(dInput.value),
    readNumber(c0Input.value),
    readNumber(timeInput.value),
    readNumber(xInput.value),
    readNumber(lInput.value),
    readNumber(thrInput.value),
  ];
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.diffusion-lab.invalid") };
  try {
    const [d, c0, time, x, l, thr] = nums as number[];
    const input: DiffusionInput = {
      mode: mode.value,
      diffusivityM2S: d!,
      surfaceConc: c0!,
      timeS: time!,
      xMm: x!,
      thicknessMm: l!,
      thresholdPct: thr!,
    };
    return { result: solveDiffusion(input), error: "" };
  } catch {
    return { result: null, error: t("tools.diffusion-lab.invalid") };
  }
});

const PROFILE_COLORS = ["#f59e0b", "#60a5fa", "#2563eb"];
const PRO = { W: 540, H: 272, left: 54, right: 18, top: 20, bottom: 42 };

const profilePlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = PRO.W - PRO.left - PRO.right;
  const plotH = PRO.H - PRO.top - PRO.bottom;
  const xs = r.profiles[0]!.xsMm;
  const xMax = xs[xs.length - 1]!;
  const xOf = (x: number): number => PRO.left + (x / xMax) * plotW;
  const yOf = (v: number): number => PRO.top + (1 - v) * plotH;
  const paths = r.profiles.map((p, idx) => ({
    color: PROFILE_COLORS[idx]!,
    d: p.ratios
      .map((v, i) => `${i === 0 ? "M" : "L"}${xOf(xs[i]!).toFixed(2)},${yOf(v).toFixed(2)}`)
      .join(""),
  }));
  return {
    paths,
    xTicks: niceTicks(0, xMax, 4).map((v) => ({ v, x: xOf(v) })),
    yTicks: [0, 0.25, 0.5, 0.75, 1].map((v) => ({ v, y: yOf(v) })),
    sampleX: xOf(Math.min(r.input.xMm, xMax)),
    sampleY: yOf(r.ratioAtX),
    xMax,
    plotW,
    plotH,
  };
});

const CUR = { W: 540, H: 252, left: 58, right: 18, top: 20, bottom: 42 };

const curvePlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = CUR.W - CUR.left - CUR.right;
  const plotH = CUR.H - CUR.top - CUR.bottom;
  const tMax = r.input.timeS;
  let vMax = 0;
  for (const p of r.curve) vMax = Math.max(vMax, p.value);
  if (r.curveKind === "uptake") vMax = Math.max(vMax, 1);
  vMax = vMax > 0 ? vMax * 1.1 : 1;
  const xOf = (time: number): number => CUR.left + (time / tMax) * plotW;
  const yOf = (v: number): number => CUR.top + (1 - v / vMax) * plotH;
  const path = r.curve
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.timeS).toFixed(2)},${yOf(p.value).toFixed(2)}`)
    .join("");
  const last = r.curve[r.curve.length - 1]!;
  return {
    path,
    xTicks: niceTicks(0, tMax, 4).map((v) => ({ v, x: xOf(v) })),
    yTicks: niceTicks(0, vMax, 4).map((v) => ({ v, y: yOf(v) })),
    now: { x: xOf(last.timeS), y: yOf(last.value) },
    plotW,
    plotH,
  };
});

const curveMeta = computed(() => {
  const r = view.value.result;
  const isDepth = r?.curveKind === "depth";
  return {
    title: t(isDepth ? "tools.diffusion-lab.labels.chartDepth" : "tools.diffusion-lab.labels.chartUptake"),
    axisY: t(isDepth ? "tools.diffusion-lab.labels.axisDepth" : "tools.diffusion-lab.labels.axisUptake"),
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.diffusion-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`df-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.diffusion-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.diffusion-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="df-mode">{{ t("tools.diffusion-lab.fields.mode") }}</label>
          <select id="df-mode" v-model="mode" class="hy-input df-mono">
            <option v-for="m in DIFFUSION_MODES" :key="m" :value="m">
              {{ t(`tools.diffusion-lab.modes.${m}`) }}
            </option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="df-d">{{ t("tools.diffusion-lab.fields.diffusivityM2S") }}</label>
          <input id="df-d" v-model="dInput" class="hy-input df-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="df-c0">{{ t("tools.diffusion-lab.fields.surfaceConc") }}</label>
          <input id="df-c0" v-model="c0Input" class="hy-input df-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="df-t">{{ t("tools.diffusion-lab.fields.timeS") }}</label>
          <input id="df-t" v-model="timeInput" class="hy-input df-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="df-x">{{ t("tools.diffusion-lab.fields.xMm") }}</label>
          <input id="df-x" v-model="xInput" class="hy-input df-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="df-l">{{ t("tools.diffusion-lab.fields.thicknessMm") }}</label>
          <input id="df-l" v-model="lInput" class="hy-input df-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :disabled="mode === 'semi'" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="df-thr">{{ t("tools.diffusion-lab.fields.thresholdPct") }}</label>
          <input id="df-thr" v-model="thrInput" class="hy-input df-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="df-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && profilePlot && curvePlot">
        <div class="df-layout">
          <div class="df-main">
            <div class="df-chart-head">
              <span class="df-sub">{{ t("tools.diffusion-lab.labels.chartProfile") }}</span>
              <span class="df-legend">
                <span v-for="(label, i) in ['legendQuarter', 'legendHalf', 'legendFull']" :key="label">
                  <i class="df-swatch" :style="{ background: PROFILE_COLORS[i] }" />{{ t(`tools.diffusion-lab.labels.${label}`) }}
                </span>
                <span><i class="df-dot" />{{ t("tools.diffusion-lab.labels.legendSample") }}</span>
              </span>
            </div>
            <svg id="df-svg-profile" class="df-svg" :viewBox="`0 0 ${PRO.W} ${PRO.H}`" role="img" :aria-label="t('tools.diffusion-lab.labels.chartProfile')">
              <line v-for="(tick, i) in profilePlot.yTicks" :key="`py${i}`" :x1="PRO.left" :y1="tick.y" :x2="PRO.W - PRO.right" :y2="tick.y" class="df-grid" />
              <line v-for="(tick, i) in profilePlot.xTicks" :key="`px${i}`" :x1="tick.x" :y1="PRO.top" :x2="tick.x" :y2="PRO.H - PRO.bottom" class="df-grid" />
              <path v-for="(line, i) in profilePlot.paths" :key="`pp${i}`" :d="line.d" class="df-curve" :stroke="line.color" fill="none" />
              <line :x1="profilePlot.sampleX" :y1="PRO.top" :x2="profilePlot.sampleX" :y2="PRO.H - PRO.bottom" class="df-sample" />
              <circle id="df-dot-sample" :cx="profilePlot.sampleX" :cy="profilePlot.sampleY" r="4" class="df-point" />
              <text v-for="(tick, i) in profilePlot.yTicks" :key="`pyl${i}`" :x="PRO.left - 8" :y="tick.y + 4" class="df-tick" text-anchor="end">{{ tick.v }}</text>
              <text v-for="(tick, i) in profilePlot.xTicks" :key="`pxl${i}`" :x="tick.x" :y="PRO.H - 22" class="df-tick" text-anchor="middle">{{ fmt(tick.v, tick.v < 10 ? 2 : 1) }}</text>
              <text :x="PRO.left + profilePlot.plotW / 2" :y="PRO.H - 5" class="df-ax" text-anchor="middle">{{ t("tools.diffusion-lab.labels.axisX") }}</text>
              <text :x="14" :y="PRO.top + profilePlot.plotH / 2" class="df-ax" text-anchor="middle" :transform="`rotate(-90 14 ${PRO.top + profilePlot.plotH / 2})`">{{ t("tools.diffusion-lab.labels.axisRatio") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.diffusion-lab.notes.profile") }}</p>

            <div class="df-chart-head">
              <span class="df-sub">{{ curveMeta.title }}</span>
              <span class="df-legend">
                <span><i class="df-swatch df-swatch--curve" />{{ curveMeta.title }}</span>
                <span><i class="df-dot" />{{ t("tools.diffusion-lab.labels.legendNow") }}</span>
              </span>
            </div>
            <svg id="df-svg-curve" class="df-svg" :viewBox="`0 0 ${CUR.W} ${CUR.H}`" role="img" :aria-label="curveMeta.title">
              <line v-for="(tick, i) in curvePlot.yTicks" :key="`cy${i}`" :x1="CUR.left" :y1="tick.y" :x2="CUR.W - CUR.right" :y2="tick.y" class="df-grid" />
              <line v-for="(tick, i) in curvePlot.xTicks" :key="`cx${i}`" :x1="tick.x" :y1="CUR.top" :x2="tick.x" :y2="CUR.H - CUR.bottom" class="df-grid" />
              <path id="df-path-curve" :d="curvePlot.path" class="df-curve df-curve--main" stroke="#2563eb" fill="none" />
              <circle id="df-dot-now" :cx="curvePlot.now.x" :cy="curvePlot.now.y" r="4" class="df-point" />
              <text v-for="(tick, i) in curvePlot.yTicks" :key="`cyl${i}`" :x="CUR.left - 8" :y="tick.y + 4" class="df-tick" text-anchor="end">{{ fmt(tick.v, tick.v < 10 ? 2 : 0) }}</text>
              <text v-for="(tick, i) in curvePlot.xTicks" :key="`cxl${i}`" :x="tick.x" :y="CUR.H - 22" class="df-tick" text-anchor="middle">{{ fmt(tick.v, tick.v < 10 ? 1 : 0) }}</text>
              <text :x="CUR.left + curvePlot.plotW / 2" :y="CUR.H - 5" class="df-ax" text-anchor="middle">{{ t("tools.diffusion-lab.labels.axisTime") }}</text>
              <text :x="14" :y="CUR.top + curvePlot.plotH / 2" class="df-ax" text-anchor="middle" :transform="`rotate(-90 14 ${CUR.top + curvePlot.plotH / 2})`">{{ curveMeta.axisY }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.diffusion-lab.notes.curve") }}</p>
          </div>

          <div class="df-side">
            <h3 class="df-sub">{{ t("tools.diffusion-lab.labels.groupPoint") }}</h3>
            <dl class="hy-kv df-kv">
              <dt>{{ t("tools.diffusion-lab.labels.ratioAtX") }}</dt>
              <dd><span id="df-ratio" class="hy-code">{{ fmt(view.result.ratioAtX, 4) }}</span></dd>
              <dt v-if="view.result.mode === 'semi'">{{ t("tools.diffusion-lab.labels.flux") }}</dt>
              <dd v-if="view.result.mode === 'semi'"><span id="df-flux" class="hy-code">{{ fmtSci(view.result.flux ?? 0, 3) }} mol/(m²·s)</span></dd>
              <dt v-if="view.result.mode === 'semi'">{{ t("tools.diffusion-lab.labels.penetrated") }}</dt>
              <dd v-if="view.result.mode === 'semi'"><span id="df-pen" class="hy-code">{{ fmtSci(view.result.penetrated ?? 0, 3) }} mol/m²</span></dd>
              <dt v-if="view.result.mode === 'slab'">{{ t("tools.diffusion-lab.labels.fourier") }}</dt>
              <dd v-if="view.result.mode === 'slab'"><span id="df-fo" class="hy-code">{{ fmt(view.result.fourierNumber ?? 0, 4) }}</span></dd>
              <dt v-if="view.result.mode === 'slab'">{{ t("tools.diffusion-lab.labels.uptake") }}</dt>
              <dd v-if="view.result.mode === 'slab'"><span id="df-uptake" class="hy-code">{{ fmt(view.result.uptakePct ?? 0, 2) }}%</span></dd>
              <dt v-if="view.result.mode === 'slab'">{{ t("tools.diffusion-lab.labels.amount") }}</dt>
              <dd v-if="view.result.mode === 'slab'"><span id="df-amount" class="hy-code">{{ fmtSci(view.result.amountPerArea ?? 0, 3) }} mol/m²</span></dd>
            </dl>
            <template v-if="view.result.mode === 'semi'">
              <h3 class="df-sub">{{ t("tools.diffusion-lab.labels.groupDepth") }}</h3>
              <dl class="hy-kv df-kv">
                <dt>{{ t("tools.diffusion-lab.labels.x50") }}</dt>
                <dd><span id="df-x50" class="hy-code">{{ fmt(view.result.x50Mm ?? 0, 4) }} mm</span></dd>
                <dt>{{ t("tools.diffusion-lab.labels.xThreshold") }}</dt>
                <dd><span id="df-xthr" class="hy-code">{{ fmt(view.result.xThresholdMm ?? 0, 4) }} mm</span></dd>
                <dt>{{ t("tools.diffusion-lab.labels.timeForX") }}</dt>
                <dd><span id="df-timex" class="hy-code">{{ fmt(view.result.timeForX ?? 0, 2) }} s</span></dd>
              </dl>
            </template>
            <template v-else>
              <h3 class="df-sub">{{ t("tools.diffusion-lab.labels.groupTime") }}</h3>
              <dl class="hy-kv df-kv">
                <dt>{{ t("tools.diffusion-lab.labels.time95") }}</dt>
                <dd><span id="df-t95" class="hy-code">{{ fmt(view.result.time95S ?? 0, 1) }} s</span></dd>
              </dl>
            </template>
            <p class="hy-note">{{ t("tools.diffusion-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.df-mono {
  font-family: var(--hy-mono);
}
.df-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.df-main {
  flex: 1 1 460px;
  min-width: 280px;
}
.df-side {
  flex: 0 0 254px;
  min-width: 220px;
}
.df-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.df-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.df-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.df-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.df-curve {
  stroke-width: 2;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.df-curve--main {
  stroke-width: 2.2;
}
.df-sample {
  stroke: #d97706;
  stroke-width: 1.1;
  stroke-dasharray: 3 3;
}
.df-point {
  fill: #d97706;
  stroke: #fff;
  stroke-width: 1.2;
}
.df-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.df-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.df-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.df-swatch {
  display: inline-block;
  width: 13px;
  height: 3px;
  margin-right: 4px;
  vertical-align: middle;
  border-radius: 2px;
}
.df-swatch--curve {
  background: #2563eb;
}
.df-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  margin-right: 4px;
  border-radius: 50%;
  background: #d97706;
  vertical-align: middle;
}
.df-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.df-kv dt {
  font-size: 12.5px;
}
.df-kv dd {
  font-size: 13px;
}
.df-kv dt,
.df-kv dd {
  white-space: nowrap;
}
</style>
