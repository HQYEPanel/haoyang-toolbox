<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  WAVEPLATES,
  solvePolar,
  type PolarInput,
  type PolarResult,
  type Waveplate,
} from "@haoyang/science-tools";

const { t } = useI18n();

interface PlPreset {
  key: "malus" | "circular" | "half" | "elliptical";
  input: string;
  p1: string;
  wp: Waveplate;
  wpDeg: string;
  p2: string;
}

const PRESETS: PlPreset[] = [
  { key: "malus", input: "0", p1: "0", wp: "none", wpDeg: "0", p2: "60" },
  { key: "circular", input: "0", p1: "0", wp: "quarter", wpDeg: "45", p2: "0" },
  { key: "half", input: "0", p1: "0", wp: "half", wpDeg: "22.5", p2: "45" },
  { key: "elliptical", input: "0", p1: "0", wp: "quarter", wpDeg: "30", p2: "0" },
];

const inputAngle = ref(PRESETS[0]!.input);
const polarizerDeg = ref(PRESETS[0]!.p1);
const waveplate = ref<Waveplate>(PRESETS[0]!.wp);
const waveplateDeg = ref(PRESETS[0]!.wpDeg);
const analyzerDeg = ref(PRESETS[0]!.p2);

function applyPreset(p: PlPreset): void {
  inputAngle.value = p.input;
  polarizerDeg.value = p.p1;
  waveplate.value = p.wp;
  waveplateDeg.value = p.wpDeg;
  analyzerDeg.value = p.p2;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.input === inputAngle.value.trim() &&
      p.p1 === polarizerDeg.value.trim() &&
      p.wp === waveplate.value &&
      p.wpDeg === waveplateDeg.value.trim() &&
      p.p2 === analyzerDeg.value.trim(),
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

const view = computed<{ result: PolarResult | null; error: string }>(() => {
  const nums = [
    readNumber(inputAngle.value),
    readNumber(polarizerDeg.value),
    readNumber(waveplateDeg.value),
    readNumber(analyzerDeg.value),
  ];
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.polar-lab.invalid") };
  try {
    const [inputAngleDeg, polarizerDegValue, waveplateDegValue, analyzerDegValue] = nums as number[];
    const input: PolarInput = {
      inputAngleDeg: inputAngleDeg!,
      polarizerDeg: polarizerDegValue!,
      waveplate: waveplate.value,
      waveplateDeg: waveplateDegValue!,
      analyzerDeg: analyzerDegValue!,
    };
    return { result: solvePolar(input), error: "" };
  } catch {
    return { result: null, error: t("tools.polar-lab.invalid") };
  }
});

const ELL = { W: 300, H: 300, cx: 150, cy: 150, R: 104 };

const ellipsePlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const xOf = (x: number): number => ELL.cx + x * ELL.R;
  const yOf = (y: number): number => ELL.cy - y * ELL.R;
  const path = r.ellipse
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.x).toFixed(2)},${yOf(p.y).toFixed(2)}`)
    .join("");
  return { path, xOf, yOf, cx: ELL.cx, cy: ELL.cy, R: ELL.R };
});

const AN = { W: 540, H: 250, left: 54, right: 18, top: 18, bottom: 42 };

const analyzerPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = AN.W - AN.left - AN.right;
  const plotH = AN.H - AN.top - AN.bottom;
  const yMax = Math.max(1, r.maxIntensity * 1.12);
  const xOf = (deg: number): number => AN.left + (deg / 180) * plotW;
  const yOf = (v: number): number => AN.top + (1 - v / yMax) * plotH;
  const path = r.analyzerCurve
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.deg).toFixed(2)},${yOf(p.intensity).toFixed(2)}`)
    .join("");
  const curDeg = ((r.input.analyzerDeg % 180) + 180) % 180;
  return {
    path,
    dotX: xOf(curDeg),
    dotY: yOf(r.intensityAfterAnalyzer),
    xTicks: [0, 45, 90, 135, 180].map((v) => ({ v, x: xOf(v) })),
    yTicks: [0, 0.25, 0.5, 0.75, 1].map((v) => ({ v, y: yOf(v) })).filter((tk) => tk.v <= yMax + 1e-9),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.polar-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`pl-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.polar-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.polar-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="pl-in">{{ t("tools.polar-lab.fields.inputAngleDeg") }}</label>
          <input id="pl-in" v-model="inputAngle" class="hy-input pl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pl-p1">{{ t("tools.polar-lab.fields.polarizerDeg") }}</label>
          <input id="pl-p1" v-model="polarizerDeg" class="hy-input pl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pl-wp">{{ t("tools.polar-lab.fields.waveplate") }}</label>
          <select id="pl-wp" v-model="waveplate" class="hy-input pl-mono">
            <option v-for="w in WAVEPLATES" :key="w" :value="w">{{ t(`tools.polar-lab.waveplates.${w}`) }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pl-wpdeg">{{ t("tools.polar-lab.fields.waveplateDeg") }}</label>
          <input id="pl-wpdeg" v-model="waveplateDeg" class="hy-input pl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :disabled="waveplate === 'none'" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pl-p2">{{ t("tools.polar-lab.fields.analyzerDeg") }}</label>
          <input id="pl-p2" v-model="analyzerDeg" class="hy-input pl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="pl-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && ellipsePlot && analyzerPlot">
        <div class="pl-layout">
          <div class="pl-left">
            <div class="pl-chart-head">
              <span class="pl-sub">{{ t("tools.polar-lab.labels.chartEllipse") }}</span>
            </div>
            <svg id="pl-svg-ellipse" class="pl-svg" :viewBox="`0 0 ${ELL.W} ${ELL.H}`" role="img" :aria-label="t('tools.polar-lab.labels.chartEllipse')">
              <line :x1="ELL.cx - ELL.R - 18" :y1="ELL.cy" :x2="ELL.cx + ELL.R + 18" :y2="ELL.cy" class="pl-axis" />
              <line :x1="ELL.cx" :y1="ELL.cy - ELL.R - 18" :x2="ELL.cx" :y2="ELL.cy + ELL.R + 18" class="pl-axis" />
              <circle :cx="ELL.cx" :cy="ELL.cy" :r="ELL.R" class="pl-unit" />
              <path id="pl-path-ellipse" :d="ellipsePlot.path" class="pl-ellipse" fill="none" />
              <circle :cx="ELL.cx" :cy="ELL.cy" r="2.2" class="pl-center" />
              <text :x="ELL.cx + ELL.R + 12" :y="ELL.cy + 16" class="pl-tick" text-anchor="end">Ex</text>
              <text :x="ELL.cx + 8" :y="ELL.cy - ELL.R - 8" class="pl-tick">Ey</text>
            </svg>
            <p class="hy-note">{{ t("tools.polar-lab.notes.ellipse") }}</p>
          </div>

          <div class="pl-right">
            <div class="pl-chart-head">
              <span class="pl-sub">{{ t("tools.polar-lab.labels.chartAnalyzer") }}</span>
              <span class="pl-legend">
                <span><i class="pl-swatch" />{{ t("tools.polar-lab.labels.legendCurve") }}</span>
                <span><i class="pl-dot-legend" />{{ t("tools.polar-lab.labels.legendNow") }}</span>
              </span>
            </div>
            <svg id="pl-svg-analyzer" class="pl-svg" :viewBox="`0 0 ${AN.W} ${AN.H}`" role="img" :aria-label="t('tools.polar-lab.labels.chartAnalyzer')">
              <line v-for="(tick, i) in analyzerPlot.yTicks" :key="`ay${i}`" :x1="AN.left" :y1="tick.y" :x2="AN.W - AN.right" :y2="tick.y" class="pl-grid" />
              <line v-for="(tick, i) in analyzerPlot.xTicks" :key="`ax${i}`" :x1="tick.x" :y1="AN.top" :x2="tick.x" :y2="AN.H - AN.bottom" class="pl-grid" />
              <path id="pl-path-analyzer" :d="analyzerPlot.path" class="pl-curve" fill="none" />
              <line :x1="analyzerPlot.dotX" :y1="AN.top" :x2="analyzerPlot.dotX" :y2="AN.H - AN.bottom" class="pl-now" />
              <circle id="pl-dot-analyzer" :cx="analyzerPlot.dotX" :cy="analyzerPlot.dotY" r="4.2" class="pl-point" />
              <text v-for="(tick, i) in analyzerPlot.yTicks" :key="`ayl${i}`" :x="AN.left - 8" :y="tick.y + 4" class="pl-tick" text-anchor="end">{{ tick.v }}</text>
              <text v-for="(tick, i) in analyzerPlot.xTicks" :key="`axl${i}`" :x="tick.x" :y="AN.H - 22" class="pl-tick" text-anchor="middle">{{ tick.v }}</text>
              <text :x="AN.left + analyzerPlot.plotW / 2" :y="AN.H - 5" class="pl-ax" text-anchor="middle">{{ t("tools.polar-lab.labels.axisAnalyzerDeg") }}</text>
              <text :x="14" :y="AN.top + analyzerPlot.plotH / 2" class="pl-ax" text-anchor="middle" :transform="`rotate(-90 14 ${AN.top + analyzerPlot.plotH / 2})`">{{ t("tools.polar-lab.labels.axisIntensity") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.polar-lab.notes.analyzer") }}</p>
            <p class="hy-note">{{ t("tools.polar-lab.notes.convention") }}</p>

            <h3 class="pl-sub">{{ t("tools.polar-lab.labels.groupAfterP1") }}</h3>
            <dl class="hy-kv pl-kv">
              <dt>{{ t("tools.polar-lab.labels.i1") }}</dt>
              <dd><span id="pl-i1" class="hy-code">{{ fmt(view.result.intensityAfterPolarizer, 4) }}</span></dd>
              <dt>{{ t("tools.polar-lab.labels.retardance") }}</dt>
              <dd><span id="pl-ret" class="hy-code">{{ fmt(view.result.retardanceDeg, 1) }}°</span></dd>
            </dl>
            <h3 class="pl-sub">{{ t("tools.polar-lab.labels.groupState") }}</h3>
            <dl class="hy-kv pl-kv">
              <dt>{{ t("tools.polar-lab.labels.s1") }}</dt>
              <dd><span id="pl-s1" class="hy-code">{{ fmt(view.result.normStokes.s1, 4) }}</span></dd>
              <dt>{{ t("tools.polar-lab.labels.s2") }}</dt>
              <dd><span id="pl-s2" class="hy-code">{{ fmt(view.result.normStokes.s2, 4) }}</span></dd>
              <dt>{{ t("tools.polar-lab.labels.s3") }}</dt>
              <dd><span id="pl-s3" class="hy-code">{{ fmt(view.result.normStokes.s3, 4) }}</span></dd>
              <dt>{{ t("tools.polar-lab.labels.ori") }}</dt>
              <dd><span id="pl-ori" class="hy-code">{{ fmt(view.result.orientationDeg, 2) }}°</span></dd>
              <dt>{{ t("tools.polar-lab.labels.ell") }}</dt>
              <dd><span id="pl-ell" class="hy-code">{{ fmt(view.result.ellipticityDeg, 2) }}°</span></dd>
              <dt>{{ t("tools.polar-lab.labels.ratio") }}</dt>
              <dd><span id="pl-ratio" class="hy-code">{{ view.result.axisMajor > 1e-9 ? fmt(view.result.axisMinor / view.result.axisMajor, 4) : "—" }}</span></dd>
              <dt>{{ t("tools.polar-lab.labels.handedness") }}</dt>
              <dd><span id="pl-hand" class="hy-code">{{ t(`tools.polar-lab.labels.handednessValues.${view.result.handedness}`) }}</span></dd>
            </dl>
            <h3 class="pl-sub">{{ t("tools.polar-lab.labels.groupAnalyzer") }}</h3>
            <dl class="hy-kv pl-kv">
              <dt>{{ t("tools.polar-lab.labels.iout") }}</dt>
              <dd><span id="pl-iout" class="hy-code">{{ fmt(view.result.intensityAfterAnalyzer, 4) }}</span></dd>
              <dt>{{ t("tools.polar-lab.labels.trans") }}</dt>
              <dd><span id="pl-trans" class="hy-code">{{ fmt(view.result.transmission * 100, 2) }}%</span></dd>
              <dt>{{ t("tools.polar-lab.labels.er") }}</dt>
              <dd><span id="pl-er" class="hy-code">{{ view.result.extinctionRatioDb !== null ? `${fmt(view.result.extinctionRatioDb, 2)} dB` : "—" }}</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.polar-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.pl-mono {
  font-family: var(--hy-mono);
}
.pl-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.pl-left {
  flex: 0 0 290px;
  min-width: 240px;
}
.pl-right {
  flex: 1 1 420px;
  min-width: 280px;
}
.pl-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.pl-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 10px 0 4px;
}
.pl-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.pl-axis {
  stroke: var(--hy-border);
  stroke-width: 1.2;
}
.pl-unit {
  fill: none;
  stroke: #57534e;
  stroke-width: 1.1;
  stroke-dasharray: 5 3;
  opacity: 0.6;
}
.pl-ellipse {
  stroke: #2563eb;
  stroke-width: 2.4;
  stroke-linejoin: round;
}
.pl-center {
  fill: #2563eb;
}
.pl-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.pl-curve {
  stroke: #7c3aed;
  stroke-width: 2.1;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.pl-now {
  stroke: #d97706;
  stroke-width: 1.1;
  stroke-dasharray: 3 3;
}
.pl-point {
  fill: #d97706;
  stroke: #fff;
  stroke-width: 1.2;
}
.pl-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.pl-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.pl-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.pl-swatch {
  display: inline-block;
  width: 13px;
  height: 3px;
  margin-right: 4px;
  vertical-align: middle;
  border-radius: 2px;
  background: #7c3aed;
}
.pl-dot-legend {
  display: inline-block;
  width: 7px;
  height: 7px;
  margin-right: 4px;
  border-radius: 50%;
  background: #d97706;
  vertical-align: middle;
}
.pl-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.pl-kv dt {
  font-size: 12.5px;
}
.pl-kv dd {
  font-size: 13px;
}
.pl-kv dt,
.pl-kv dd {
  white-space: nowrap;
}
</style>
