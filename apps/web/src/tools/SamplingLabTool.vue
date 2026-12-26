<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { sampleSignal, type SamplingResult } from "@haoyang/science-tools";

const { t } = useI18n();

const f0Input = ref("875");
const fsInput = ref("1000");
const bitsInput = ref("3");
const count = ref(64);

interface SampPreset {
  key: "alias" | "clean" | "lowbit";
  f0: string;
  fs: string;
  bits: string;
  count: number;
}

const PRESETS: SampPreset[] = [
  { key: "alias", f0: "875", fs: "1000", bits: "3", count: 64 },
  { key: "clean", f0: "250", fs: "2000", bits: "8", count: 64 },
  { key: "lowbit", f0: "250", fs: "4000", bits: "2", count: 64 },
];

function applyPreset(preset: SampPreset): void {
  f0Input.value = preset.f0;
  fsInput.value = preset.fs;
  bitsInput.value = preset.bits;
  count.value = preset.count;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.f0 === f0Input.value.trim() &&
      p.fs === fsInput.value.trim() &&
      p.bits === bitsInput.value.trim() &&
      p.count === count.value,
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

const view = computed<{ error: string; result: SamplingResult | null }>(() => {
  const f0 = readNumber(f0Input.value);
  const fs = readNumber(fsInput.value);
  const bits = readNumber(bitsInput.value);
  if (f0 === null || fs === null || bits === null) {
    return { error: t("tools.sampling-lab.invalid"), result: null };
  }
  try {
    return {
      error: "",
      result: sampleSignal({
        signalFreqHz: f0,
        sampleRateHz: fs,
        bits,
        amplitude: 1,
        sampleCount: count.value,
      }),
    };
  } catch {
    return { error: t("tools.sampling-lab.invalid"), result: null };
  }
});

function niceTicks(min: number, max: number, countTicks = 4): number[] {
  const span = max - min;
  if (!(span > 0)) return [min];
  const rawStep = span / countTicks;
  const pow = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const candidates = [1, 2, 2.5, 5, 10].map((m) => m * pow);
  const step = candidates.find((c) => c >= rawStep) ?? candidates[candidates.length - 1]!;
  const start = Math.ceil(min / step - 1e-9) * step;
  const out: number[] = [];
  for (let v = start; v <= max + step * 1e-6; v += step) out.push(Number(v.toPrecision(10)));
  return out;
}

const WAVE = { W: 580, H: 256, left: 54, right: 18, top: 16, bottom: 40 };
const SPEC = { W: 580, H: 206, left: 54, right: 18, top: 16, bottom: 40 };

const wavePlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const N = r.samples.length;
  const offset = Math.min(4, Math.floor(N / 8));
  const win = Math.min(20, N - offset);
  const fs = r.input.sampleRateHz;
  const tMin = (offset - 0.5) / fs;
  const tMax = (offset + win - 0.5) / fs;
  const A = r.input.amplitude;
  const rFreq = r.reconstructedFreqHz;
  const plotW = WAVE.W - WAVE.left - WAVE.right;
  const plotH = WAVE.H - WAVE.top - WAVE.bottom;
  const xOf = (t: number): number => WAVE.left + ((t - tMin) / (tMax - tMin)) * plotW;
  const yMin = -A * 1.18;
  const yMax = A * 1.18;
  const yOf = (v: number): number => WAVE.top + ((yMax - v) / (yMax - yMin)) * plotH;

  const points: string[] = [];
  const recon: string[] = [];
  const sub = 220;
  for (let i = 0; i <= sub; i += 1) {
    const t = tMin + ((tMax - tMin) * i) / sub;
    const orig = A * Math.sin(2 * Math.PI * r.input.signalFreqHz * t);
    const rec = A * Math.sin(2 * Math.PI * rFreq * t);
    points.push(`${i === 0 ? "M" : "L"}${xOf(t).toFixed(2)},${yOf(orig).toFixed(2)}`);
    recon.push(`${i === 0 ? "M" : "L"}${xOf(t).toFixed(2)},${yOf(rec).toFixed(2)}`);
  }

  const stems = [] as { n: number; x: number; analogY: number; quantY: number; zeroY: number }[];
  for (let i = offset; i < offset + win; i += 1) {
    const s = r.samples[i]!;
    stems.push({
      n: i,
      x: xOf(s.time),
      analogY: yOf(s.analog),
      quantY: yOf(s.quantized),
      zeroY: yOf(0),
    });
  }
  const xTicks = niceTicks(tMin * 1000, tMax * 1000, 4).map((value) => ({ value, x: xOf(value / 1000) }));
  return {
    origPath: points.join(""),
    reconPath: recon.join(""),
    stems,
    zeroY: yOf(0),
    xTicks,
    yTicks: [-A, -A / 2, 0, A / 2, A].map((value) => ({ value, y: yOf(value) })),
    plotW,
    plotH,
  };
});

const specPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = SPEC.W - SPEC.left - SPEC.right;
  const plotH = SPEC.H - SPEC.top - SPEC.bottom;
  const fMax = r.nyquistHz;
  const xOf = (f: number): number => SPEC.left + (Math.min(fMax, Math.max(0, f)) / fMax) * plotW;
  const yOf = (m: number): number => SPEC.top + (1 - m) * plotH;
  const stems = r.spectrum.map((p) => ({
    freq: p.freqHz,
    mag: p.magnitude,
    x: xOf(p.freqHz),
    topY: yOf(p.magnitude),
    baseY: yOf(0),
  }));
  return {
    stems,
    xTicks: [0, fMax / 4, fMax / 2].map((value) => ({ value, x: xOf(value) })),
    yTicks: [0, 0.5, 1].map((value) => ({ value, y: yOf(value) })),
    aliasX: xOf(r.aliasFreqHz),
    baseY: yOf(0),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.sampling-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`samp-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.sampling-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.sampling-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="samp-f0">{{ t("tools.sampling-lab.fields.signalFreq") }}</label>
          <input id="samp-f0" v-model="f0Input" class="hy-input sp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="samp-fs">{{ t("tools.sampling-lab.fields.sampleRate") }}</label>
          <input id="samp-fs" v-model="fsInput" class="hy-input sp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="samp-bits">{{ t("tools.sampling-lab.fields.bits") }}</label>
          <input id="samp-bits" v-model="bitsInput" class="hy-input sp-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="samp-n">{{ t("tools.sampling-lab.fields.sampleCount") }}</label>
          <select id="samp-n" v-model.number="count" class="hy-input sp-mono">
            <option :value="32">32</option>
            <option :value="64">64</option>
            <option :value="128">128</option>
          </select>
        </div>
      </div>

      <p v-if="view.error" id="samp-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && wavePlot && specPlot">
        <div class="sp-layout">
          <div class="sp-main">
            <div class="sp-chart-head">
              <span class="sp-sub">{{ t("tools.sampling-lab.labels.waveChart") }}</span>
              <span class="sp-legend">
                <span><i class="sp-swatch sp-swatch--orig" />{{ t("tools.sampling-lab.labels.analogWave") }}</span>
                <span><i class="sp-swatch sp-swatch--recon" />{{ t("tools.sampling-lab.labels.reconstructedWave") }}</span>
              </span>
            </div>
            <svg id="samp-svg-wave" class="sp-svg" :viewBox="`0 0 ${WAVE.W} ${WAVE.H}`" role="img" :aria-label="t('tools.sampling-lab.labels.waveChart')">
              <line v-for="(tick, i) in wavePlot.yTicks" :key="`wy${i}`" :x1="WAVE.left" :y1="tick.y" :x2="WAVE.W - WAVE.right" :y2="tick.y" class="sp-grid" />
              <line v-for="(tick, i) in wavePlot.xTicks" :key="`wx${i}`" :x1="tick.x" :y1="WAVE.top" :x2="tick.x" :y2="WAVE.H - WAVE.bottom" class="sp-grid" />
              <line :x1="WAVE.left" :y1="wavePlot.zeroY" :x2="WAVE.W - WAVE.right" :y2="wavePlot.zeroY" class="sp-zero" />
              <line v-for="stem in wavePlot.stems" :key="`st${stem.n}`" :x1="stem.x" :y1="stem.zeroY" :x2="stem.x" :y2="stem.analogY" class="sp-stem" />
              <path :d="wavePlot.origPath" class="sp-curve sp-curve--orig" fill="none" />
              <path :d="wavePlot.reconPath" class="sp-curve sp-curve--recon" fill="none" />
              <template v-for="stem in wavePlot.stems" :key="`mk${stem.n}`">
                <line :x1="stem.x" :y1="stem.analogY" :x2="stem.x" :y2="stem.quantY" class="sp-qerr" />
                <circle :cx="stem.x" :cy="stem.analogY" r="3.1" class="sp-dot sp-dot--analog" />
                <circle :cx="stem.x" :cy="stem.quantY" r="2.4" class="sp-dot sp-dot--quant" />
              </template>
              <text v-for="(tick, i) in wavePlot.yTicks" :key="`wyl${i}`" :x="WAVE.left - 8" :y="tick.y + 4" class="sp-tick" text-anchor="end">{{ fmt(tick.value, 2) }}</text>
              <text v-for="(tick, i) in wavePlot.xTicks" :key="`wxl${i}`" :x="tick.x" :y="WAVE.H - 18" class="sp-tick" text-anchor="middle">{{ fmt(tick.value, 2) }}</text>
              <text :x="WAVE.left + wavePlot.plotW / 2" :y="WAVE.H - 4" class="sp-ax" text-anchor="middle">{{ t("tools.sampling-lab.labels.axisTime") }}</text>
              <text :x="14" :y="WAVE.top + wavePlot.plotH / 2" class="sp-ax" text-anchor="middle" :transform="`rotate(-90 14 ${WAVE.top + wavePlot.plotH / 2})`">{{ t("tools.sampling-lab.labels.axisVoltage") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.sampling-lab.notes.wave") }}</p>

            <div class="sp-chart-head">
              <span class="sp-sub">{{ t("tools.sampling-lab.labels.spectrumChart") }}</span>
            </div>
            <svg id="samp-svg-spec" class="sp-svg" :viewBox="`0 0 ${SPEC.W} ${SPEC.H}`" role="img" :aria-label="t('tools.sampling-lab.labels.spectrumChart')">
              <line v-for="(tick, i) in specPlot.yTicks" :key="`sy${i}`" :x1="SPEC.left" :y1="tick.y" :x2="SPEC.W - SPEC.right" :y2="tick.y" class="sp-grid" />
              <line v-for="(tick, i) in specPlot.xTicks" :key="`sx${i}`" :x1="tick.x" :y1="SPEC.top" :x2="tick.x" :y2="SPEC.H - SPEC.bottom" class="sp-grid" />
              <line :x1="specPlot.aliasX" :y1="SPEC.top" :x2="specPlot.aliasX" :y2="SPEC.H - SPEC.bottom" class="sp-markerline" />
              <template v-for="(stem, i) in specPlot.stems" :key="`sp${i}`">
                <line :x1="stem.x" :y1="stem.baseY" :x2="stem.x" :y2="stem.topY" class="sp-spec-stem" />
                <circle :cx="stem.x" :cy="stem.topY" r="2.2" class="sp-spec-dot" />
              </template>
              <text :x="specPlot.aliasX + 6" :y="SPEC.top + 10" class="sp-marker-label">{{ fmt(view.result.aliasFreqHz, 2) }} Hz</text>
              <text v-for="(tick, i) in specPlot.yTicks" :key="`syl${i}`" :x="SPEC.left - 8" :y="tick.y + 4" class="sp-tick" text-anchor="end">{{ tick.value }}</text>
              <text v-for="(tick, i) in specPlot.xTicks" :key="`sxl${i}`" :x="tick.x" :y="SPEC.H - 18" class="sp-tick" text-anchor="middle">{{ fmt(tick.value, 0) }}</text>
              <text :x="SPEC.left + specPlot.plotW / 2" :y="SPEC.H - 4" class="sp-ax" text-anchor="middle">{{ t("tools.sampling-lab.labels.axisFreq") }}</text>
              <text :x="14" :y="SPEC.top + specPlot.plotH / 2" class="sp-ax" text-anchor="middle" :transform="`rotate(-90 14 ${SPEC.top + specPlot.plotH / 2})`">{{ t("tools.sampling-lab.labels.axisMagnitude") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.sampling-lab.notes.spectrum") }}</p>
          </div>

          <div class="sp-side">
            <h3 class="sp-sub">{{ t("tools.sampling-lab.labels.readouts") }}</h3>
            <p id="samp-aliased" class="sp-badge" :class="view.result.aliased ? 'sp-badge--warn' : 'sp-badge--ok'">
              {{ view.result.aliased ? t("tools.sampling-lab.labels.aliasedYes") : t("tools.sampling-lab.labels.aliasedNo") }}
            </p>
            <dl class="hy-kv sp-kv">
              <dt>{{ t("tools.sampling-lab.labels.nyquist") }}</dt>
              <dd><span id="samp-nyquist" class="hy-code">{{ fmt(view.result.nyquistHz, 2) }} Hz</span></dd>
              <dt>{{ t("tools.sampling-lab.labels.aliasFreq") }}</dt>
              <dd><span id="samp-aliasfreq" class="hy-code">{{ fmt(view.result.aliasFreqHz, 2) }} Hz</span></dd>
              <dt>{{ t("tools.sampling-lab.labels.spectrumPeak") }}</dt>
              <dd><span id="samp-peak" class="hy-code">{{ fmt(view.result.peakSpectrumFreqHz, 2) }} Hz</span></dd>
              <dt>{{ t("tools.sampling-lab.labels.quantStep") }}</dt>
              <dd><span id="samp-step" class="hy-code">{{ fmt(view.result.quantizationStep, 4) }}</span></dd>
              <dt>{{ t("tools.sampling-lab.labels.rmsError") }}</dt>
              <dd><span id="samp-rms" class="hy-code">{{ fmt(view.result.rmsError, 5) }}</span></dd>
              <dt>{{ t("tools.sampling-lab.labels.snr") }}</dt>
              <dd><span id="samp-snr" class="hy-code">{{ fmt(view.result.snrDb, 2) }} dB</span></dd>
              <dt>{{ t("tools.sampling-lab.labels.snrTheory") }}</dt>
              <dd><span id="samp-snrt" class="hy-code">{{ fmt(view.result.theoreticalSnrDb, 2) }} dB</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.sampling-lab.notes.quant") }}</p>
            <p class="hy-note">{{ t("tools.sampling-lab.notes.alias") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.sp-mono {
  font-family: var(--hy-mono);
}
.sp-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.sp-main {
  flex: 1 1 460px;
  min-width: 280px;
}
.sp-side {
  flex: 0 0 258px;
  min-width: 236px;
}
.sp-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 5px 0 5px;
}
.sp-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.sp-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
  margin-bottom: 4px;
}
.sp-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.sp-zero {
  stroke: var(--hy-muted);
  stroke-width: 1;
  stroke-dasharray: 4 3;
}
.sp-stem {
  stroke: #94a3b8;
  stroke-width: 0.8;
  opacity: 0.6;
}
.sp-curve {
  stroke-linejoin: round;
}
.sp-curve--orig {
  stroke: #d97706;
  stroke-width: 2;
}
.sp-curve--recon {
  stroke: #2563eb;
  stroke-width: 2;
  stroke-dasharray: 6 4;
}
.sp-qerr {
  stroke: #dc2626;
  stroke-width: 1.3;
}
.sp-dot {
  stroke: var(--hy-surface);
  stroke-width: 0.9;
}
.sp-dot--analog {
  fill: var(--hy-surface-2);
  stroke: #d97706;
  stroke-width: 1.4;
}
.sp-dot--quant {
  fill: #2563eb;
}
.sp-spec-stem {
  stroke: #2563eb;
  stroke-width: 1.6;
}
.sp-spec-dot {
  fill: #2563eb;
}
.sp-markerline {
  stroke: #dc2626;
  stroke-width: 1.1;
  stroke-dasharray: 4 3;
}
.sp-marker-label {
  font-size: 10px;
  font-weight: 700;
  fill: #b91c1c;
  font-family: var(--hy-mono);
}
.sp-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.sp-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.sp-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.sp-kv dt,
.sp-kv dd {
  white-space: nowrap;
}
.sp-badge {
  font-size: 12.5px;
  padding: 4px 10px;
  border-radius: 8px;
  margin: 0 0 8px;
  border: 1px solid var(--hy-border);
  display: inline-block;
}
.sp-badge--ok {
  color: #047857;
  border-color: #059669;
  background: rgba(5, 150, 105, 0.08);
}
.sp-badge--warn {
  color: #b91c1c;
  border-color: #dc2626;
  background: rgba(220, 38, 38, 0.08);
}
.sp-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
}
.sp-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.sp-swatch {
  width: 14px;
  height: 0;
  border-top: 2px solid #d97706;
  display: inline-block;
}
.sp-swatch--recon {
  border-top: 2px dashed #2563eb;
}
@media (max-width: 560px) {
  .sp-layout {
    flex-direction: column;
  }
  .sp-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
