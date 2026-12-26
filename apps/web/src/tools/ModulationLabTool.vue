<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  MODULATION_KINDS,
  solveModulation,
  type ModulationInput,
  type ModulationKind,
  type ModulationResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

const kind = ref<ModulationKind>("am");
const carrierAmpInput = ref("10");
const carrierFreqInput = ref("400");
const messageAmpInput = ref("5");
const messageFreqInput = ref("20");
const deviationInput = ref("50");

interface ModPreset {
  key: "am" | "overmod" | "dsb" | "fm-narrow" | "fm-wide";
  kind: ModulationKind;
  carrierAmp: string;
  carrierFreq: string;
  messageAmp: string;
  messageFreq: string;
  deviation: string;
}

const PRESETS: ModPreset[] = [
  { key: "am", kind: "am", carrierAmp: "10", carrierFreq: "400", messageAmp: "5", messageFreq: "20", deviation: "50" },
  { key: "overmod", kind: "am", carrierAmp: "10", carrierFreq: "400", messageAmp: "12", messageFreq: "20", deviation: "50" },
  { key: "dsb", kind: "dsb", carrierAmp: "10", carrierFreq: "400", messageAmp: "5", messageFreq: "20", deviation: "50" },
  { key: "fm-narrow", kind: "fm", carrierAmp: "10", carrierFreq: "400", messageAmp: "5", messageFreq: "20", deviation: "10" },
  { key: "fm-wide", kind: "fm", carrierAmp: "10", carrierFreq: "400", messageAmp: "5", messageFreq: "20", deviation: "50" },
];

function applyPreset(preset: ModPreset): void {
  kind.value = preset.kind;
  carrierAmpInput.value = preset.carrierAmp;
  carrierFreqInput.value = preset.carrierFreq;
  messageAmpInput.value = preset.messageAmp;
  messageFreqInput.value = preset.messageFreq;
  deviationInput.value = preset.deviation;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.kind === kind.value &&
      p.carrierAmp === carrierAmpInput.value.trim() &&
      p.carrierFreq === carrierFreqInput.value.trim() &&
      p.messageAmp === messageAmpInput.value.trim() &&
      p.messageFreq === messageFreqInput.value.trim() &&
      (p.kind !== "fm" || p.deviation === deviationInput.value.trim()),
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

interface ModView {
  error: string;
  result: ModulationResult | null;
  input: ModulationInput | null;
}

const view = computed<ModView>(() => {
  const carrierAmp = readNumber(carrierAmpInput.value);
  const carrierFreq = readNumber(carrierFreqInput.value);
  const messageAmp = readNumber(messageAmpInput.value);
  const messageFreq = readNumber(messageFreqInput.value);
  const deviation = readNumber(deviationInput.value);
  if ([carrierAmp, carrierFreq, messageAmp, messageFreq].some((v) => v === null)) {
    return { error: t("tools.modulation-lab.invalid"), result: null, input: null };
  }
  if (kind.value === "fm" && deviation === null) {
    return { error: t("tools.modulation-lab.invalid"), result: null, input: null };
  }
  const input: ModulationInput = {
    kind: kind.value,
    carrierAmp: carrierAmp as number,
    carrierFreq: carrierFreq as number,
    messageAmp: messageAmp as number,
    messageFreq: messageFreq as number,
    deviation: kind.value === "fm" ? (deviation as number) : undefined,
  };
  try {
    return { error: "", result: solveModulation(input), input };
  } catch {
    return { error: t("tools.modulation-lab.invalid"), result: null, input: null };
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

const WAVE = { W: 560, H: 264, left: 48, right: 14, top: 14, bottom: 42 };
const SPEC = { W: 560, H: 204, left: 48, right: 16, top: 16, bottom: 42 };

const wavePlot = computed(() => {
  const v = view.value;
  const r = v.result;
  const input = v.input;
  if (!r || !input) return null;
  const ac = input.carrierAmp;
  const am = input.messageAmp;
  const sigMax = r.waveform.reduce((m, p) => Math.max(m, Math.abs(p.signal)), 0);
  const envMax = r.kind === "am" ? ac + am : r.kind === "fm" ? ac : am;
  const yMax = Math.max(sigMax, envMax, 1e-9) * 1.08;
  const plotW = WAVE.W - WAVE.left - WAVE.right;
  const plotH = WAVE.H - WAVE.top - WAVE.bottom;
  const duration = r.durationMs;
  const xOf = (ms: number): number => WAVE.left + (ms / duration) * plotW;
  const yOf = (value: number): number => WAVE.top + ((yMax - value) / (2 * yMax)) * plotH;
  const signalPath = r.waveform.map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.timeMs).toFixed(2)},${yOf(p.signal).toFixed(2)}`).join("");
  const messagePath = r.waveform
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.timeMs).toFixed(2)},${yOf(am * p.message).toFixed(2)}`)
    .join("");
  let envUpPath = "";
  let envDownPath = "";
  if (r.kind === "am") {
    envUpPath = r.waveform
      .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.timeMs).toFixed(2)},${yOf(ac + am * p.message).toFixed(2)}`)
      .join("");
    envDownPath = r.waveform
      .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.timeMs).toFixed(2)},${yOf(-ac + am * p.message).toFixed(2)}`)
      .join("");
  } else if (r.kind === "fm") {
    envUpPath = `M${xOf(0).toFixed(2)},${yOf(ac).toFixed(2)}L${xOf(duration).toFixed(2)},${yOf(ac).toFixed(2)}`;
    envDownPath = `M${xOf(0).toFixed(2)},${yOf(-ac).toFixed(2)}L${xOf(duration).toFixed(2)},${yOf(-ac).toFixed(2)}`;
  }
  const xTicks = [0, 1, 2, 3, 4].map((k) => {
    const ms = (duration * k) / 4;
    return { ms, x: xOf(ms) };
  });
  const yTicks = niceTicks(-yMax, yMax, 4).map((value) => ({ value, y: yOf(value) }));
  return {
    signalPath,
    messagePath,
    envUpPath,
    envDownPath,
    hasEnvelope: envUpPath.length > 0,
    xTicks,
    yTicks,
    zeroY: yOf(0),
    plotW,
    plotH,
  };
});

const specPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const lines = r.spectrum;
  const maxAbsOrder = lines.reduce((m, l) => Math.max(m, Math.abs(l.order)), 1);
  const xMax = maxAbsOrder <= 1 ? 1.6 : maxAbsOrder + 0.6;
  const ampMax = lines.reduce((m, l) => Math.max(m, l.amplitude), 0) * 1.12 || 1;
  const plotW = SPEC.W - SPEC.left - SPEC.right;
  const plotH = SPEC.H - SPEC.top - SPEC.bottom;
  const xOf = (order: number): number => SPEC.left + ((order + xMax) / (2 * xMax)) * plotW;
  const yOf = (amp: number): number => SPEC.top + (1 - amp / ampMax) * plotH;
  const zeroY = yOf(0);
  const stems = lines.map((l) => ({
    order: l.order,
    x: xOf(l.order),
    y: yOf(l.amplitude),
    side: l.side,
  }));
  let ticks: number[] = [];
  if (maxAbsOrder <= 4) {
    for (let n = -maxAbsOrder; n <= maxAbsOrder; n += 1) ticks.push(n);
  } else {
    const step = Math.ceil(maxAbsOrder / 8);
    ticks.push(0);
    for (let n = step; n <= maxAbsOrder; n += step) ticks.push(-n, n);
  }
  ticks.sort((a, b) => a - b);
  return {
    stems,
    zeroY,
    xOf,
    yTicks: niceTicks(0, ampMax, 4).map((value) => ({ value, y: yOf(value) })),
    xTicks: ticks.map((order) => ({ order, x: xOf(order) })),
    carrierX: xOf(0),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.modulation-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`md-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.modulation-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.modulation-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="md-kind">{{ t("tools.modulation-lab.fields.kind") }}</label>
          <select id="md-kind" v-model="kind" class="hy-input md-mono">
            <option v-for="k in MODULATION_KINDS" :key="k" :value="k">{{ t(`tools.modulation-lab.kinds.${k}`) }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="md-ac">{{ t("tools.modulation-lab.fields.carrierAmp") }}</label>
          <input id="md-ac" v-model="carrierAmpInput" class="hy-input md-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="md-fc">{{ t("tools.modulation-lab.fields.carrierFreq") }}</label>
          <input id="md-fc" v-model="carrierFreqInput" class="hy-input md-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="md-am">{{ t("tools.modulation-lab.fields.messageAmp") }}</label>
          <input id="md-am" v-model="messageAmpInput" class="hy-input md-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="md-fm">{{ t("tools.modulation-lab.fields.messageFreq") }}</label>
          <input id="md-fm" v-model="messageFreqInput" class="hy-input md-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="md-dev">{{ t("tools.modulation-lab.fields.deviation") }}</label>
          <input
            id="md-dev"
            v-model="deviationInput"
            class="hy-input md-mono"
            type="text"
            inputmode="decimal"
            autocomplete="off"
            spellcheck="false"
            :disabled="kind !== 'fm'"
          />
        </div>
      </div>

      <p v-if="view.error" id="md-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && wavePlot && specPlot">
        <div class="md-layout">
          <div class="md-main">
            <div class="md-chart-head">
              <span class="md-sub">{{ t("tools.modulation-lab.labels.waveChart") }}</span>
              <span class="md-legend">
                <span><i class="md-swatch md-swatch--signal" />{{ t("tools.modulation-lab.labels.signal") }}</span>
                <span><i class="md-swatch md-swatch--message" />{{ t("tools.modulation-lab.labels.message") }}</span>
                <span v-if="wavePlot.hasEnvelope"><i class="md-swatch md-swatch--env" />{{ t("tools.modulation-lab.labels.envelope") }}</span>
              </span>
            </div>
            <svg id="md-svg-wave" class="md-svg" :viewBox="`0 0 ${WAVE.W} ${WAVE.H}`" role="img" :aria-label="t('tools.modulation-lab.labels.waveChart')">
              <line v-for="(tick, i) in wavePlot.yTicks" :key="`my${i}`" :x1="WAVE.left" :y1="tick.y" :x2="WAVE.W - WAVE.right" :y2="tick.y" class="md-grid" />
              <line v-for="(tick, i) in wavePlot.xTicks" :key="`mx${i}`" :x1="tick.x" :y1="WAVE.top" :x2="tick.x" :y2="WAVE.H - WAVE.bottom" class="md-grid" />
              <line :x1="WAVE.left" :y1="wavePlot.zeroY" :x2="WAVE.W - WAVE.right" :y2="wavePlot.zeroY" class="md-axis" />
              <path v-if="wavePlot.envUpPath" :d="wavePlot.envUpPath" class="md-curve md-curve--env" fill="none" />
              <path v-if="wavePlot.envDownPath" :d="wavePlot.envDownPath" class="md-curve md-curve--env" fill="none" />
              <path :d="wavePlot.messagePath" class="md-curve md-curve--message" fill="none" />
              <path :d="wavePlot.signalPath" class="md-curve md-curve--signal" fill="none" />
              <text v-for="(tick, i) in wavePlot.yTicks" :key="`myl${i}`" :x="WAVE.left - 7" :y="tick.y + 4" class="md-tick" text-anchor="end">{{ fmt(tick.value, 1) }}</text>
              <text v-for="(tick, i) in wavePlot.xTicks" :key="`mxl${i}`" :x="tick.x" :y="WAVE.H - 20" class="md-tick" text-anchor="middle">{{ fmt(tick.ms, 0) }}</text>
              <text :x="WAVE.left + wavePlot.plotW / 2" :y="WAVE.H - 5" class="md-ax" text-anchor="middle">{{ t("tools.modulation-lab.labels.axisTime") }}</text>
              <text :x="13" :y="WAVE.top + wavePlot.plotH / 2" class="md-ax" text-anchor="middle" :transform="`rotate(-90 13 ${WAVE.top + wavePlot.plotH / 2})`">{{ t("tools.modulation-lab.labels.axisVolt") }}</text>
            </svg>

            <div class="md-chart-head">
              <span class="md-sub">{{ t("tools.modulation-lab.labels.spectrumChart") }}</span>
            </div>
            <svg id="md-svg-spec" class="md-svg md-svg--short" :viewBox="`0 0 ${SPEC.W} ${SPEC.H}`" role="img" :aria-label="t('tools.modulation-lab.labels.spectrumChart')">
              <line v-for="(tick, i) in specPlot.yTicks" :key="`sy${i}`" :x1="SPEC.left" :y1="tick.y" :x2="SPEC.W - SPEC.right" :y2="tick.y" class="md-grid" />
              <line :x1="specPlot.carrierX" :y1="SPEC.top" :x2="specPlot.carrierX" :y2="SPEC.H - SPEC.bottom" class="md-carrierline" />
              <line :x1="SPEC.left" :y1="specPlot.zeroY" :x2="SPEC.W - SPEC.right" :y2="specPlot.zeroY" class="md-axis" />
              <template v-for="stem in specPlot.stems" :key="stem.order">
                <line
                  :x1="stem.x"
                  :y1="specPlot.zeroY"
                  :x2="stem.x"
                  :y2="stem.y"
                  class="md-stem"
                  :class="`md-stem--${stem.side}`"
                />
                <circle :cx="stem.x" :cy="stem.y" r="3.2" class="md-stem-dot" :class="`md-stem-dot--${stem.side}`" />
              </template>
              <text v-for="(tick, i) in specPlot.yTicks" :key="`syl${i}`" :x="SPEC.left - 7" :y="tick.y + 4" class="md-tick" text-anchor="end">{{ fmt(tick.value, 1) }}</text>
              <text v-for="(tick, i) in specPlot.xTicks" :key="`sxl${i}`" :x="tick.x" :y="SPEC.H - 20" class="md-tick" text-anchor="middle">{{ tick.order }}</text>
              <text :x="SPEC.left + specPlot.plotW / 2" :y="SPEC.H - 5" class="md-ax" text-anchor="middle">{{ t("tools.modulation-lab.labels.axisSpectrum") }}</text>
              <text :x="13" :y="SPEC.top + specPlot.plotH / 2" class="md-ax" text-anchor="middle" :transform="`rotate(-90 13 ${SPEC.top + specPlot.plotH / 2})`">{{ t("tools.modulation-lab.labels.axisAmplitude") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.modulation-lab.notes.wave") }}</p>
          </div>

          <div class="md-side">
            <h3 class="md-sub">{{ t("tools.modulation-lab.labels.readouts") }}</h3>
            <dl class="hy-kv md-kv">
              <dt>{{ t("tools.modulation-lab.labels.mode") }}</dt>
              <dd><span id="md-type" class="hy-code">{{ t(`tools.modulation-lab.kinds.${view.result.kind}`) }}</span></dd>
              <dt>{{ view.result.kind === "fm" ? t("tools.modulation-lab.labels.beta") : t("tools.modulation-lab.labels.modIndex") }}</dt>
              <dd><span id="md-modindex" class="hy-code">{{ fmt(view.result.modIndex, 4) }}</span></dd>
              <dt>{{ t("tools.modulation-lab.labels.modPct") }}</dt>
              <dd><span id="md-pct" class="hy-code">{{ fmt(view.result.modulationPct, 2) }}%</span></dd>
              <dt>{{ t("tools.modulation-lab.labels.bandwidth") }}</dt>
              <dd><span id="md-bw" class="hy-code">{{ fmt(view.result.bandwidthHz, 2) }} Hz</span></dd>
              <dt>{{ t("tools.modulation-lab.labels.peakDeviation") }}</dt>
              <dd>
                <span id="md-peakdev" class="hy-code">{{ view.result.kind === "fm" ? `${fmt(view.result.peakDeviationHz, 2)} Hz` : "—" }}</span>
              </dd>
              <dt>{{ t("tools.modulation-lab.labels.totalPower") }}</dt>
              <dd><span id="md-ptotal" class="hy-code">{{ fmt(view.result.totalPower, 2) }} W</span></dd>
              <dt>{{ t("tools.modulation-lab.labels.carrierPower") }}</dt>
              <dd><span id="md-pcarrier" class="hy-code">{{ fmt(view.result.carrierPower, 2) }} W</span></dd>
              <dt>{{ t("tools.modulation-lab.labels.sidebandPower") }}</dt>
              <dd><span id="md-pside" class="hy-code">{{ fmt(view.result.sidebandPower, 2) }} W</span></dd>
              <dt>{{ t("tools.modulation-lab.labels.efficiency") }}</dt>
              <dd><span id="md-eff" class="hy-code">{{ fmt(view.result.efficiencyPct, 2) }}%</span></dd>
            </dl>
            <p
              v-if="view.result.kind === 'am'"
              id="md-over"
              class="md-badge"
              :class="view.result.overModulated ? 'md-badge--warn' : 'md-badge--ok'"
            >
              {{ view.result.overModulated ? t("tools.modulation-lab.labels.overYes") : t("tools.modulation-lab.labels.overNo") }}
            </p>
            <p class="hy-note">{{ t("tools.modulation-lab.notes.power") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.md-mono {
  font-family: var(--hy-mono);
}
.md-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.md-main {
  flex: 1 1 480px;
  min-width: 280px;
}
.md-side {
  flex: 0 0 250px;
  min-width: 220px;
}
.md-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 6px 0 5px;
}
.md-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.md-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.md-svg--short {
  margin-bottom: 4px;
}
.md-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.md-axis {
  stroke: var(--hy-muted);
  stroke-width: 1;
}
.md-curve {
  stroke-width: 1.6;
  stroke-linejoin: round;
}
.md-curve--signal {
  stroke: #dc2626;
  stroke-width: 1.7;
}
.md-curve--message {
  stroke: #2563eb;
  stroke-width: 1.5;
  stroke-dasharray: 5 3;
}
.md-curve--env {
  stroke: #059669;
  stroke-width: 1.2;
  stroke-dasharray: 2 3;
}
.md-carrierline {
  stroke: var(--hy-border);
  stroke-width: 1;
  stroke-dasharray: 4 3;
}
.md-stem {
  stroke: #d97706;
  stroke-width: 2;
}
.md-stem--carrier {
  stroke: #2563eb;
}
.md-stem-dot {
  fill: #d97706;
}
.md-stem-dot--carrier {
  fill: #2563eb;
}
.md-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.md-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.md-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
}
.md-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.md-swatch {
  width: 14px;
  height: 4px;
  border-radius: 2px;
  display: inline-block;
}
.md-swatch--signal {
  background: #dc2626;
}
.md-swatch--message {
  background: #2563eb;
}
.md-swatch--env {
  background: #059669;
}
.md-kv {
  min-width: 0;
  margin: 0 0 6px;
}
.md-kv dt,
.md-kv dd {
  white-space: nowrap;
}
.md-badge {
  font-size: 12.5px;
  padding: 4px 10px;
  border-radius: 8px;
  margin: 4px 0 8px;
  border: 1px solid var(--hy-border);
}
.md-badge--ok {
  color: #047857;
  border-color: #059669;
  background: rgba(5, 150, 105, 0.08);
}
.md-badge--warn {
  color: #b45309;
  border-color: #d97706;
  background: rgba(217, 119, 6, 0.08);
}
@media (max-width: 560px) {
  .md-layout {
    flex-direction: column;
  }
  .md-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
