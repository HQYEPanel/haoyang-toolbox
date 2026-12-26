<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solveMotor, type MotorInput, type MotorResult } from "@haoyang/science-tools";

const { t } = useI18n();

const vLineInput = ref("380");
const freqInput = ref("50");
const pairsInput = ref("2");
const r1Input = ref("0.5");
const x1Input = ref("0.8");
const x2Input = ref("0.8");
const r2Input = ref("0.4");
const xmInput = ref("30");
const loadInput = ref("40");

const PAIR_OPTIONS = [1, 2, 3, 4, 5, 6];

interface MotorPreset {
  key: "standard" | "high-slip" | "low-voltage" | "overload";
  vLine: string;
  freq: string;
  pairs: string;
  r1: string;
  x1: string;
  x2: string;
  r2: string;
  xm: string;
  load: string;
}

const PRESETS: MotorPreset[] = [
  { key: "standard", vLine: "380", freq: "50", pairs: "2", r1: "0.5", x1: "0.8", x2: "0.8", r2: "0.4", xm: "30", load: "40" },
  { key: "high-slip", vLine: "380", freq: "50", pairs: "2", r1: "0.5", x1: "0.8", x2: "0.8", r2: "2", xm: "30", load: "40" },
  { key: "low-voltage", vLine: "300", freq: "50", pairs: "2", r1: "0.5", x1: "0.8", x2: "0.8", r2: "0.4", xm: "30", load: "40" },
  { key: "overload", vLine: "380", freq: "50", pairs: "2", r1: "0.5", x1: "0.8", x2: "0.8", r2: "0.4", xm: "30", load: "180" },
];

function applyPreset(preset: MotorPreset): void {
  vLineInput.value = preset.vLine;
  freqInput.value = preset.freq;
  pairsInput.value = preset.pairs;
  r1Input.value = preset.r1;
  x1Input.value = preset.x1;
  x2Input.value = preset.x2;
  r2Input.value = preset.r2;
  xmInput.value = preset.xm;
  loadInput.value = preset.load;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.vLine === vLineInput.value.trim() &&
      p.freq === freqInput.value.trim() &&
      p.pairs === pairsInput.value.trim() &&
      p.r1 === r1Input.value.trim() &&
      p.x1 === x1Input.value.trim() &&
      p.x2 === x2Input.value.trim() &&
      p.r2 === r2Input.value.trim() &&
      p.xm === xmInput.value.trim() &&
      p.load === loadInput.value.trim(),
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

interface MotorView {
  error: string;
  result: MotorResult | null;
  input: MotorInput | null;
}

const view = computed<MotorView>(() => {
  const vLine = readNumber(vLineInput.value);
  const freqHz = readNumber(freqInput.value);
  const polePairs = readNumber(pairsInput.value);
  const r1 = readNumber(r1Input.value);
  const x1 = readNumber(x1Input.value);
  const x2 = readNumber(x2Input.value);
  const r2 = readNumber(r2Input.value);
  const xm = readNumber(xmInput.value);
  const loadTorque = readNumber(loadInput.value);
  if ([vLine, freqHz, polePairs, r1, x1, x2, r2, xm, loadTorque].some((v) => v === null)) {
    return { error: t("tools.motor-lab.invalid"), result: null, input: null };
  }
  const input: MotorInput = {
    vLine: vLine as number,
    freqHz: freqHz as number,
    polePairs: polePairs as number,
    r1: r1 as number,
    x1: x1 as number,
    x2: x2 as number,
    r2: r2 as number,
    xm: xm as number,
    loadTorque: loadTorque as number,
  };
  try {
    return { error: "", result: solveMotor(input), input };
  } catch {
    return { error: t("tools.motor-lab.invalid"), result: null, input: null };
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

const TQ = { W: 560, H: 256, left: 54, right: 16, top: 16, bottom: 42 };
const CUR = { W: 560, H: 224, left: 54, right: 16, top: 16, bottom: 42 };

const torquePlot = computed(() => {
  const v = view.value;
  const r = v.result;
  const input = v.input;
  if (!r || !input) return null;
  const ns = r.synchronousRpm;
  let yMax = Math.max(r.maxTorque, r.startingTorque, input.loadTorque);
  if (r.operating) yMax = Math.max(yMax, r.operating.torqueNm);
  yMax *= 1.1;
  if (!(yMax > 0)) yMax = 1;
  const plotW = TQ.W - TQ.left - TQ.right;
  const plotH = TQ.H - TQ.top - TQ.bottom;
  const xOf = (rpm: number): number => TQ.left + (rpm / ns) * plotW;
  const yOf = (torque: number): number => TQ.top + (1 - torque / yMax) * plotH;
  const path = r.curve
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.speedRpm).toFixed(2)},${yOf(p.torqueNm).toFixed(2)}`)
    .join("");
  const peak = r.curve.reduce((best, p) => (p.torqueNm > best.torqueNm ? p : best), r.curve[0]!);
  return {
    path,
    xTicks: niceTicks(0, ns, 5).map((value) => ({ value, x: xOf(value) })),
    yTicks: niceTicks(0, yMax, 4).map((value) => ({ value, y: yOf(value) })),
    loadY: yOf(input.loadTorque),
    peak: { x: xOf(peak.speedRpm), y: yOf(peak.torqueNm) },
    operating: r.operating ? { x: xOf(r.operating.speedRpm), y: yOf(r.operating.torqueNm) } : null,
    plotW,
    plotH,
  };
});

const currentPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const ns = r.synchronousRpm;
  let iMax = r.startingCurrent;
  for (const p of r.curve) iMax = Math.max(iMax, p.currentA);
  if (r.operating) iMax = Math.max(iMax, r.operating.currentA);
  iMax *= 1.1;
  if (!(iMax > 0)) iMax = 1;
  const plotW = CUR.W - CUR.left - CUR.right;
  const plotH = CUR.H - CUR.top - CUR.bottom;
  const xOf = (rpm: number): number => CUR.left + (rpm / ns) * plotW;
  const yOf = (amp: number): number => CUR.top + (1 - amp / iMax) * plotH;
  const path = r.curve
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.speedRpm).toFixed(2)},${yOf(p.currentA).toFixed(2)}`)
    .join("");
  return {
    path,
    xTicks: niceTicks(0, ns, 5).map((value) => ({ value, x: xOf(value) })),
    yTicks: niceTicks(0, iMax, 4).map((value) => ({ value, y: yOf(value) })),
    operating: r.operating ? { x: xOf(r.operating.speedRpm), y: yOf(r.operating.currentA) } : null,
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.motor-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`mt-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.motor-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.motor-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="mt-vline">{{ t("tools.motor-lab.fields.vLine") }}</label>
          <input id="mt-vline" v-model="vLineInput" class="hy-input mt-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="mt-freq">{{ t("tools.motor-lab.fields.freq") }}</label>
          <input id="mt-freq" v-model="freqInput" class="hy-input mt-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="mt-pairs">{{ t("tools.motor-lab.fields.pairs") }}</label>
          <select id="mt-pairs" v-model="pairsInput" class="hy-input mt-mono">
            <option v-for="p in PAIR_OPTIONS" :key="p" :value="String(p)">{{ p }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="mt-r1">{{ t("tools.motor-lab.fields.r1") }}</label>
          <input id="mt-r1" v-model="r1Input" class="hy-input mt-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="mt-x1">{{ t("tools.motor-lab.fields.x1") }}</label>
          <input id="mt-x1" v-model="x1Input" class="hy-input mt-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="mt-x2">{{ t("tools.motor-lab.fields.x2") }}</label>
          <input id="mt-x2" v-model="x2Input" class="hy-input mt-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="mt-r2">{{ t("tools.motor-lab.fields.r2") }}</label>
          <input id="mt-r2" v-model="r2Input" class="hy-input mt-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="mt-xm">{{ t("tools.motor-lab.fields.xm") }}</label>
          <input id="mt-xm" v-model="xmInput" class="hy-input mt-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="mt-load">{{ t("tools.motor-lab.fields.loadTorque") }}</label>
          <input id="mt-load" v-model="loadInput" class="hy-input mt-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="mt-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && torquePlot && currentPlot">
        <div class="mt-layout">
          <div class="mt-main">
            <div class="mt-chart-head">
              <span class="mt-sub">{{ t("tools.motor-lab.labels.torqueChart") }}</span>
              <span class="mt-legend">
                <span><i class="mt-swatch mt-swatch--torque" />{{ t("tools.motor-lab.labels.torqueCurve") }}</span>
                <span><i class="mt-swatch mt-swatch--load" />{{ t("tools.motor-lab.labels.loadLine") }}</span>
                <span><i class="mt-swatch mt-swatch--peak" />{{ t("tools.motor-lab.labels.peakPoint") }}</span>
              </span>
            </div>
            <svg id="mt-svg-torque" class="mt-svg" :viewBox="`0 0 ${TQ.W} ${TQ.H}`" role="img" :aria-label="t('tools.motor-lab.labels.torqueChart')">
              <line v-for="(tick, i) in torquePlot.yTicks" :key="`ty${i}`" :x1="TQ.left" :y1="tick.y" :x2="TQ.W - TQ.right" :y2="tick.y" class="mt-grid" />
              <line v-for="(tick, i) in torquePlot.xTicks" :key="`tx${i}`" :x1="tick.x" :y1="TQ.top" :x2="tick.x" :y2="TQ.H - TQ.bottom" class="mt-grid" />
              <line :x1="TQ.left" :y1="torquePlot.loadY" :x2="TQ.W - TQ.right" :y2="torquePlot.loadY" class="mt-loadline" />
              <path :d="torquePlot.path" class="mt-curve mt-curve--torque" fill="none" />
              <circle id="mt-peak-dot" :cx="torquePlot.peak.x" :cy="torquePlot.peak.y" r="4" class="mt-dot mt-dot--peak" />
              <circle
                v-if="torquePlot.operating"
                id="mt-point-torque"
                :cx="torquePlot.operating.x"
                :cy="torquePlot.operating.y"
                r="5"
                class="mt-dot mt-dot--op"
              />
              <text v-for="(tick, i) in torquePlot.yTicks" :key="`tyl${i}`" :x="TQ.left - 7" :y="tick.y + 4" class="mt-tick" text-anchor="end">{{ fmt(tick.value, 0) }}</text>
              <text v-for="(tick, i) in torquePlot.xTicks" :key="`txl${i}`" :x="tick.x" :y="TQ.H - 20" class="mt-tick" text-anchor="middle">{{ fmt(tick.value, 0) }}</text>
              <text :x="TQ.left + torquePlot.plotW / 2" :y="TQ.H - 5" class="mt-ax" text-anchor="middle">{{ t("tools.motor-lab.labels.axisSpeed") }}</text>
              <text :x="13" :y="TQ.top + torquePlot.plotH / 2" class="mt-ax" text-anchor="middle" :transform="`rotate(-90 13 ${TQ.top + torquePlot.plotH / 2})`">{{ t("tools.motor-lab.labels.axisTorque") }}</text>
            </svg>

            <div class="mt-chart-head">
              <span class="mt-sub">{{ t("tools.motor-lab.labels.currentChart") }}</span>
              <span class="mt-legend">
                <span><i class="mt-swatch mt-swatch--current" />{{ t("tools.motor-lab.labels.currentCurve") }}</span>
              </span>
            </div>
            <svg id="mt-svg-current" class="mt-svg mt-svg--short" :viewBox="`0 0 ${CUR.W} ${CUR.H}`" role="img" :aria-label="t('tools.motor-lab.labels.currentChart')">
              <line v-for="(tick, i) in currentPlot.yTicks" :key="`cy${i}`" :x1="CUR.left" :y1="tick.y" :x2="CUR.W - CUR.right" :y2="tick.y" class="mt-grid" />
              <line v-for="(tick, i) in currentPlot.xTicks" :key="`cx${i}`" :x1="tick.x" :y1="CUR.top" :x2="tick.x" :y2="CUR.H - CUR.bottom" class="mt-grid" />
              <path :d="currentPlot.path" class="mt-curve mt-curve--current" fill="none" />
              <circle
                v-if="currentPlot.operating"
                id="mt-point-current"
                :cx="currentPlot.operating.x"
                :cy="currentPlot.operating.y"
                r="5"
                class="mt-dot mt-dot--op"
              />
              <text v-for="(tick, i) in currentPlot.yTicks" :key="`cyl${i}`" :x="CUR.left - 7" :y="tick.y + 4" class="mt-tick" text-anchor="end">{{ fmt(tick.value, 0) }}</text>
              <text v-for="(tick, i) in currentPlot.xTicks" :key="`cxl${i}`" :x="tick.x" :y="CUR.H - 20" class="mt-tick" text-anchor="middle">{{ fmt(tick.value, 0) }}</text>
              <text :x="CUR.left + currentPlot.plotW / 2" :y="CUR.H - 5" class="mt-ax" text-anchor="middle">{{ t("tools.motor-lab.labels.axisSpeed") }}</text>
              <text :x="13" :y="CUR.top + currentPlot.plotH / 2" class="mt-ax" text-anchor="middle" :transform="`rotate(-90 13 ${CUR.top + currentPlot.plotH / 2})`">{{ t("tools.motor-lab.labels.axisCurrent") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.motor-lab.notes.chart") }}</p>
          </div>

          <div class="mt-side">
            <p v-if="view.result.stalled" id="mt-stalled" class="mt-badge mt-badge--warn">{{ t("tools.motor-lab.labels.stalled") }}</p>
            <dl class="hy-kv mt-kv">
              <dt>{{ t("tools.motor-lab.labels.syncSpeed") }}</dt>
              <dd><span id="mt-ns" class="hy-code">{{ fmt(view.result.synchronousRpm, 2) }} rpm</span></dd>
              <dt>{{ t("tools.motor-lab.labels.maxTorque") }}</dt>
              <dd><span id="mt-tmax" class="hy-code">{{ fmt(view.result.maxTorque, 2) }} N·m</span></dd>
              <dt>{{ t("tools.motor-lab.labels.criticalSlip") }}</dt>
              <dd><span id="mt-smax" class="hy-code">{{ fmt(view.result.criticalSlip, 4) }}</span></dd>
              <dt>{{ t("tools.motor-lab.labels.startTorque") }}</dt>
              <dd><span id="mt-tst" class="hy-code">{{ fmt(view.result.startingTorque, 2) }} N·m</span></dd>
              <dt>{{ t("tools.motor-lab.labels.startCurrent") }}</dt>
              <dd><span id="mt-ist" class="hy-code">{{ fmt(view.result.startingCurrent, 2) }} A</span></dd>
            </dl>
            <h3 class="mt-sub">{{ t("tools.motor-lab.labels.operating") }}</h3>
            <dl class="hy-kv mt-kv">
              <dt>{{ t("tools.motor-lab.labels.slip") }}</dt>
              <dd>
                <span id="mt-slip" class="hy-code">{{ view.result.operating ? `${fmt(view.result.operating.slip * 100, 2)}%` : "—" }}</span>
              </dd>
              <dt>{{ t("tools.motor-lab.labels.speed") }}</dt>
              <dd>
                <span id="mt-speed" class="hy-code">{{ view.result.operating ? `${fmt(view.result.operating.speedRpm, 2)} rpm` : "—" }}</span>
              </dd>
              <dt>{{ t("tools.motor-lab.labels.current") }}</dt>
              <dd>
                <span id="mt-current" class="hy-code">{{ view.result.operating ? `${fmt(view.result.operating.currentA, 2)} A` : "—" }}</span>
              </dd>
              <dt>{{ t("tools.motor-lab.labels.efficiency") }}</dt>
              <dd>
                <span id="mt-eff" class="hy-code">{{ view.result.operating ? `${fmt(view.result.operating.efficiencyPct, 2)}%` : "—" }}</span>
              </dd>
              <dt>{{ t("tools.motor-lab.labels.powerFactor") }}</dt>
              <dd>
                <span id="mt-pf" class="hy-code">{{ view.result.operating ? fmt(view.result.operating.powerFactor, 4) : "—" }}</span>
              </dd>
              <dt>{{ t("tools.motor-lab.labels.outputPower") }}</dt>
              <dd>
                <span id="mt-pout" class="hy-code">{{ view.result.operating ? `${fmt(view.result.operating.outputKw, 3)} kW` : "—" }}</span>
              </dd>
              <dt>{{ t("tools.motor-lab.labels.inputPower") }}</dt>
              <dd>
                <span id="mt-pin" class="hy-code">{{ view.result.operating ? `${fmt(view.result.operating.inputKw, 3)} kW` : "—" }}</span>
              </dd>
            </dl>
            <p v-if="view.result.stalled" class="hy-note">{{ t("tools.motor-lab.labels.stalledHint") }}</p>
            <p class="hy-note">{{ t("tools.motor-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.mt-mono {
  font-family: var(--hy-mono);
}
.mt-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.mt-main {
  flex: 1 1 480px;
  min-width: 280px;
}
.mt-side {
  flex: 0 0 250px;
  min-width: 220px;
}
.mt-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 6px 0 5px;
}
.mt-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 8px 0 4px;
}
.mt-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.mt-svg--short {
  margin-bottom: 4px;
}
.mt-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.mt-curve {
  stroke-width: 2.2;
  stroke-linejoin: round;
}
.mt-curve--torque {
  stroke: #2563eb;
}
.mt-curve--current {
  stroke: #7c3aed;
}
.mt-loadline {
  stroke: #d97706;
  stroke-width: 1.3;
  stroke-dasharray: 6 4;
}
.mt-dot {
  stroke: var(--hy-surface);
  stroke-width: 1.3;
}
.mt-dot--peak {
  fill: #059669;
}
.mt-dot--op {
  fill: #dc2626;
}
.mt-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.mt-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.mt-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
}
.mt-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.mt-swatch {
  width: 14px;
  height: 4px;
  border-radius: 2px;
  display: inline-block;
}
.mt-swatch--torque {
  background: #2563eb;
}
.mt-swatch--load {
  background: #d97706;
}
.mt-swatch--peak {
  background: #059669;
}
.mt-swatch--current {
  background: #7c3aed;
}
.mt-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.mt-kv dt,
.mt-kv dd {
  white-space: nowrap;
}
.mt-badge {
  display: inline-block;
  font-size: 12.5px;
  padding: 4px 10px;
  border-radius: 8px;
  margin: 0 0 8px;
  border: 1px solid var(--hy-border);
}
.mt-badge--warn {
  color: #b91c1c;
  border-color: #dc2626;
  background: rgba(220, 38, 38, 0.08);
}
@media (max-width: 560px) {
  .mt-layout {
    flex-direction: column;
  }
  .mt-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
