<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  IIR_MODES,
  IIR_TYPES,
  solveIir,
  type IirInput,
  type IirMode,
  type IirResult,
  type IirType,
} from "@haoyang/science-tools";

const { t } = useI18n();

interface IirPreset {
  key: "butterLP" | "chebLP" | "butterHP" | "chebHP";
  type: IirType;
  mode: IirMode;
  order: string;
  fs: string;
  fc: string;
  ripple: string;
}

const PRESETS: IirPreset[] = [
  { key: "butterLP", type: "butterworth", mode: "lowpass", order: "4", fs: "1000", fc: "100", ripple: "1" },
  { key: "chebLP", type: "chebyshev1", mode: "lowpass", order: "4", fs: "1000", fc: "100", ripple: "1" },
  { key: "butterHP", type: "butterworth", mode: "highpass", order: "4", fs: "2000", fc: "200", ripple: "1" },
  { key: "chebHP", type: "chebyshev1", mode: "highpass", order: "3", fs: "1000", fc: "150", ripple: "0.5" },
];

const filterType = ref<IirType>(PRESETS[0]!.type);
const mode = ref<IirMode>(PRESETS[0]!.mode);
const orderInput = ref(PRESETS[0]!.order);
const fsInput = ref(PRESETS[0]!.fs);
const fcInput = ref(PRESETS[0]!.fc);
const rippleInput = ref(PRESETS[0]!.ripple);

function applyPreset(p: IirPreset): void {
  filterType.value = p.type;
  mode.value = p.mode;
  orderInput.value = p.order;
  fsInput.value = p.fs;
  fcInput.value = p.fc;
  rippleInput.value = p.ripple;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.type === filterType.value &&
      p.mode === mode.value &&
      p.order === orderInput.value.trim() &&
      p.fs === fsInput.value.trim() &&
      p.fc === fcInput.value.trim() &&
      p.ripple === rippleInput.value.trim(),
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

const view = computed<{ result: IirResult | null; error: string }>(() => {
  const nums = [
    readNumber(orderInput.value),
    readNumber(fsInput.value),
    readNumber(fcInput.value),
    readNumber(rippleInput.value),
  ];
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.iir-lab.invalid") };
  try {
    const [order, sampleRateHz, cutoffHz, rippleDb] = nums as number[];
    const input: IirInput = {
      filterType: filterType.value,
      mode: mode.value,
      order: order!,
      sampleRateHz: sampleRateHz!,
      cutoffHz: cutoffHz!,
      rippleDb: rippleDb!,
    };
    return { result: solveIir(input), error: "" };
  } catch {
    return { result: null, error: t("tools.iir-lab.invalid") };
  }
});

const MAG = { W: 540, H: 286, left: 54, right: 18, top: 18, bottom: 42 };
const DB_MIN = -100;
const DB_MAX = 5;

const magPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = MAG.W - MAG.left - MAG.right;
  const plotH = MAG.H - MAG.top - MAG.bottom;
  const fMax = r.input.sampleRateHz / 2;
  const xOf = (f: number): number => MAG.left + (f / fMax) * plotW;
  const yOf = (db: number): number => MAG.top + ((DB_MAX - Math.max(DB_MIN, Math.min(DB_MAX, db))) / (DB_MAX - DB_MIN)) * plotH;
  const path = r.freqHz
    .map((f, i) => `${i === 0 ? "M" : "L"}${xOf(f).toFixed(2)},${yOf(r.magDb[i]!).toFixed(2)}`)
    .join("");
  const yTicks = [-100, -80, -60, -40, -20, 0].map((v) => ({ v, y: yOf(v) }));
  const xTicks = niceTicks(0, fMax, 4).map((v) => ({ v, x: xOf(v) }));
  return {
    path,
    yTicks,
    xTicks,
    xFc: xOf(r.input.cutoffHz),
    xStop: xOf(r.stopbandFreqHz),
    dotX: xOf(r.input.cutoffHz),
    dotY: yOf(r.gainAtCutoffDb),
    plotW,
    plotH,
  };
});

const ZP = { W: 300, H: 300, cx: 150, cy: 150, R: 112 };

const zPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const xOf = (re: number): number => ZP.cx + re * ZP.R;
  const yOf = (im: number): number => ZP.cy - im * ZP.R;
  return {
    poles: r.poles.map((p) => ({ x: xOf(p.re), y: yOf(p.im) })),
    zeros: r.zeros.map((z) => ({ x: xOf(z.re), y: yOf(z.im) })),
    cx: ZP.cx,
    cy: ZP.cy,
    R: ZP.R,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.iir-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`iir-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.iir-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.iir-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="iir-type">{{ t("tools.iir-lab.fields.filterType") }}</label>
          <select id="iir-type" v-model="filterType" class="hy-input iir-mono">
            <option v-for="ft in IIR_TYPES" :key="ft" :value="ft">
              {{ t(`tools.iir-lab.types.${ft}`) }}
            </option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="iir-mode">{{ t("tools.iir-lab.fields.mode") }}</label>
          <select id="iir-mode" v-model="mode" class="hy-input iir-mono">
            <option v-for="m in IIR_MODES" :key="m" :value="m">
              {{ t(`tools.iir-lab.modes.${m}`) }}
            </option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="iir-order">{{ t("tools.iir-lab.fields.order") }}</label>
          <input id="iir-order" v-model="orderInput" class="hy-input iir-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="iir-fs">{{ t("tools.iir-lab.fields.sampleRateHz") }}</label>
          <input id="iir-fs" v-model="fsInput" class="hy-input iir-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="iir-fc">{{ t("tools.iir-lab.fields.cutoffHz") }}</label>
          <input id="iir-fc" v-model="fcInput" class="hy-input iir-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="iir-ripple">{{ t("tools.iir-lab.fields.rippleDb") }}</label>
          <input id="iir-ripple" v-model="rippleInput" class="hy-input iir-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :disabled="filterType === 'butterworth'" />
        </div>
      </div>

      <p v-if="view.error" id="iir-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && magPlot && zPlot">
        <div class="iir-layout">
          <div class="iir-main">
            <div class="iir-chart-head">
              <span class="iir-sub">{{ t("tools.iir-lab.labels.chartMag") }}</span>
              <span class="iir-legend">
                <span><i class="iir-swatch iir-swatch--mag" />{{ t("tools.iir-lab.labels.legendMag") }}</span>
                <span><i class="iir-swatch iir-swatch--fc" />{{ t("tools.iir-lab.labels.legendCutoff") }}</span>
                <span><i class="iir-swatch iir-swatch--stop" />{{ t("tools.iir-lab.labels.legendStop") }}</span>
              </span>
            </div>
            <svg id="iir-svg-mag" class="iir-svg" :viewBox="`0 0 ${MAG.W} ${MAG.H}`" role="img" :aria-label="t('tools.iir-lab.labels.chartMag')">
              <line v-for="(tick, i) in magPlot.yTicks" :key="`my${i}`" :x1="MAG.left" :y1="tick.y" :x2="MAG.W - MAG.right" :y2="tick.y" class="iir-grid" />
              <line v-for="(tick, i) in magPlot.xTicks" :key="`mx${i}`" :x1="tick.x" :y1="MAG.top" :x2="tick.x" :y2="MAG.H - MAG.bottom" class="iir-grid" />
              <line :x1="magPlot.xFc" :y1="MAG.top" :x2="magPlot.xFc" :y2="MAG.H - MAG.bottom" class="iir-fc" />
              <line :x1="magPlot.xStop" :y1="MAG.top" :x2="magPlot.xStop" :y2="MAG.H - MAG.bottom" class="iir-stop" />
              <path id="iir-path-mag" :d="magPlot.path" class="iir-curve" fill="none" />
              <circle id="iir-dot-cut" :cx="magPlot.dotX" :cy="magPlot.dotY" r="4" class="iir-point" />
              <text v-for="(tick, i) in magPlot.yTicks" :key="`myl${i}`" :x="MAG.left - 8" :y="tick.y + 4" class="iir-tick" text-anchor="end">{{ tick.v }}</text>
              <text v-for="(tick, i) in magPlot.xTicks" :key="`mxl${i}`" :x="tick.x" :y="MAG.H - 22" class="iir-tick" text-anchor="middle">{{ fmt(tick.v, tick.v < 10 ? 1 : 0) }}</text>
              <text :x="MAG.left + magPlot.plotW / 2" :y="MAG.H - 5" class="iir-ax" text-anchor="middle">{{ t("tools.iir-lab.labels.axisFreq") }}</text>
              <text :x="14" :y="MAG.top + magPlot.plotH / 2" class="iir-ax" text-anchor="middle" :transform="`rotate(-90 14 ${MAG.top + magPlot.plotH / 2})`">{{ t("tools.iir-lab.labels.axisMag") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.iir-lab.notes.mag") }}</p>

            <h3 class="iir-sub">{{ t("tools.iir-lab.labels.sosTitle") }}</h3>
            <div class="iir-table-wrap">
              <table class="iir-table">
                <thead>
                  <tr>
                    <th>{{ t("tools.iir-lab.labels.colSection") }}</th>
                    <th>b0</th>
                    <th>b1</th>
                    <th>b2</th>
                    <th>a1</th>
                    <th>a2</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(s, i) in view.result.sos" :key="i">
                    <td>{{ i + 1 }}</td>
                    <td><span :id="`iir-sos-${i}-b0`">{{ fmt(s.b0, 6) }}</span></td>
                    <td><span :id="`iir-sos-${i}-b1`">{{ fmt(s.b1, 6) }}</span></td>
                    <td><span :id="`iir-sos-${i}-b2`">{{ fmt(s.b2, 6) }}</span></td>
                    <td><span :id="`iir-sos-${i}-a1`">{{ fmt(s.a1, 6) }}</span></td>
                    <td><span :id="`iir-sos-${i}-a2`">{{ fmt(s.a2, 6) }}</span></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p class="hy-note">{{ t("tools.iir-lab.notes.readout") }}</p>
          </div>

          <div class="iir-side">
            <div class="iir-chart-head">
              <span class="iir-sub">{{ t("tools.iir-lab.labels.chartZ") }}</span>
            </div>
            <svg id="iir-svg-z" class="iir-zsvg" :viewBox="`0 0 ${ZP.W} ${ZP.H}`" role="img" :aria-label="t('tools.iir-lab.labels.chartZ')">
              <line :x1="ZP.cx - ZP.R - 18" :y1="ZP.cy" :x2="ZP.cx + ZP.R + 18" :y2="ZP.cy" class="iir-axis" />
              <line :x1="ZP.cx" :y1="ZP.cy - ZP.R - 18" :x2="ZP.cx" :y2="ZP.cy + ZP.R + 18" class="iir-axis" />
              <circle :cx="ZP.cx" :cy="ZP.cy" :r="ZP.R" class="iir-unit" />
              <template v-for="(z, i) in zPlot.zeros" :key="`z${i}`">
                <circle :cx="z.x" :cy="z.y" r="4.2" class="iir-zero" />
              </template>
              <template v-for="(p, i) in zPlot.poles" :key="`p${i}`">
                <line :x1="p.x - 4.5" :y1="p.y - 4.5" :x2="p.x + 4.5" :y2="p.y + 4.5" class="iir-pole" />
                <line :x1="p.x - 4.5" :y1="p.y + 4.5" :x2="p.x + 4.5" :y2="p.y - 4.5" class="iir-pole" />
              </template>
              <text :x="ZP.cx + ZP.R + 14" :y="ZP.cy + 14" class="iir-tick" text-anchor="end">Re</text>
              <text :x="ZP.cx + 6" :y="ZP.cy - ZP.R - 8" class="iir-tick">Im</text>
              <text :x="ZP.cx - ZP.R - 6" :y="ZP.cy + 15" class="iir-tick" text-anchor="end">−1</text>
              <text :x="ZP.cx + ZP.R + 6" :y="ZP.cy + 15" class="iir-tick">1</text>
            </svg>
            <p class="hy-note">{{ t("tools.iir-lab.notes.zplane") }}</p>

            <h3 class="iir-sub">{{ t("tools.iir-lab.labels.groupMetrics") }}</h3>
            <dl class="hy-kv iir-kv">
              <dt>{{ t("tools.iir-lab.labels.sections") }}</dt>
              <dd><span id="iir-sections" class="hy-code">{{ view.result.sections }}</span></dd>
              <dt>{{ t("tools.iir-lab.labels.gainCutoff") }}</dt>
              <dd><span id="iir-gain-cut" class="hy-code">{{ fmt(view.result.gainAtCutoffDb, 3) }} dB</span></dd>
              <dt>{{ t("tools.iir-lab.labels.stopFreq") }}</dt>
              <dd><span id="iir-stop-freq" class="hy-code">{{ fmt(view.result.stopbandFreqHz, 2) }} Hz</span></dd>
              <dt>{{ t("tools.iir-lab.labels.stopAtten") }}</dt>
              <dd><span id="iir-stop-att" class="hy-code">{{ fmt(view.result.stopbandAttenDb, 2) }} dB</span></dd>
              <dt>{{ t("tools.iir-lab.labels.groupDelay") }}</dt>
              <dd><span id="iir-gd" class="hy-code">{{ fmt(view.result.groupDelayAtEdge, 3) }}</span></dd>
              <dt>{{ t("tools.iir-lab.labels.maxPole") }}</dt>
              <dd><span id="iir-maxpole" class="hy-code">{{ fmt(view.result.maxPoleRadius, 5) }}</span></dd>
              <dt>{{ t("tools.iir-lab.labels.prewarp") }}</dt>
              <dd><span id="iir-prewarp" class="hy-code">{{ fmt(view.result.prewarpOmega, 5) }}</span></dd>
            </dl>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.iir-mono {
  font-family: var(--hy-mono);
}
.iir-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.iir-main {
  flex: 1 1 440px;
  min-width: 280px;
}
.iir-side {
  flex: 0 0 300px;
  min-width: 240px;
}
.iir-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.iir-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 10px 0 4px;
}
.iir-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.iir-zsvg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.iir-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.iir-fc {
  stroke: #059669;
  stroke-width: 1.2;
  stroke-dasharray: 4 3;
}
.iir-stop {
  stroke: #d97706;
  stroke-width: 1.2;
  stroke-dasharray: 3 3;
}
.iir-curve {
  stroke: #2563eb;
  stroke-width: 2.1;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.iir-point {
  fill: #059669;
  stroke: #fff;
  stroke-width: 1.2;
}
.iir-axis {
  stroke: var(--hy-border);
  stroke-width: 1.2;
}
.iir-unit {
  fill: none;
  stroke: #57534e;
  stroke-width: 1.3;
  stroke-dasharray: 5 3;
}
.iir-zero {
  fill: #fff;
  stroke: #dc2626;
  stroke-width: 1.8;
}
.iir-pole {
  stroke: #2563eb;
  stroke-width: 2;
  stroke-linecap: round;
}
.iir-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.iir-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.iir-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.iir-swatch {
  display: inline-block;
  width: 13px;
  height: 3px;
  margin-right: 4px;
  vertical-align: middle;
  border-radius: 2px;
}
.iir-swatch--mag {
  background: #2563eb;
}
.iir-swatch--fc {
  background: repeating-linear-gradient(90deg, #059669 0 4px, transparent 4px 7px);
}
.iir-swatch--stop {
  background: repeating-linear-gradient(90deg, #d97706 0 4px, transparent 4px 7px);
}
.iir-table-wrap {
  overflow-x: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
}
.iir-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
  font-family: var(--hy-mono);
}
.iir-table th,
.iir-table td {
  padding: 5px 8px;
  text-align: right;
  border-bottom: 1px solid var(--hy-border);
  white-space: nowrap;
}
.iir-table th:first-child,
.iir-table td:first-child {
  text-align: left;
}
.iir-table th {
  color: var(--hy-muted);
  font-weight: 600;
  background: var(--hy-surface-2);
  font-family: inherit;
}
.iir-table tr:last-child td {
  border-bottom: 0;
}
.iir-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.iir-kv dt {
  font-size: 12.5px;
}
.iir-kv dd {
  font-size: 13px;
}
.iir-kv dt,
.iir-kv dd {
  white-space: nowrap;
}
</style>
