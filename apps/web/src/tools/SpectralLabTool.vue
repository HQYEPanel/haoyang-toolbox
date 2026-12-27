<script setup lang="ts">
import { computed, reactive } from "vue";
import { useI18n } from "vue-i18n";
import {
  SPECTRAL_NSAMPLES,
  SPECTRAL_WINDOWS,
  SPECTRAL_ZEROPADS,
  solveSpectral,
  type SpectralInput,
  type SpectralResult,
  type SpectralWindow,
} from "@haoyang/science-tools";

const { t } = useI18n();

interface SpForm {
  amp: string;
  freq: string;
  fs: string;
  n: string;
  window: SpectralWindow;
  zp: string;
}

const PRESETS: { key: string; form: SpForm }[] = [
  { key: "exact", form: { amp: "1", freq: "125", fs: "1000", n: "256", window: "rect", zp: "1" } },
  { key: "leakHann", form: { amp: "1", freq: "130", fs: "1000", n: "256", window: "hann", zp: "2" } },
  { key: "leakRect", form: { amp: "1", freq: "130", fs: "1000", n: "256", window: "rect", zp: "1" } },
  { key: "highRes", form: { amp: "2", freq: "437", fs: "2000", n: "1024", window: "blackman", zp: "8" } },
];

const form = reactive<SpForm>({ ...PRESETS[0]!.form });
const FORM_KEYS = Object.keys(PRESETS[0]!.form) as (keyof SpForm)[];

function applyPreset(p: { form: SpForm }): void {
  Object.assign(form, p.form);
}

const activePreset = computed(() => {
  const m = PRESETS.find((p) => FORM_KEYS.every((k) => p.form[k] === form[k]));
  return m?.key ?? "";
});

function readNumber(text: string): number | null {
  const v = text.trim();
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function fmt(value: number | null, digits = 2): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

function niceTicks(min: number, max: number, count = 4): number[] {
  const span = max - min;
  if (!(span > 0)) return [min];
  const raw = span / count;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((c) => c >= raw) ?? 10 * pow;
  const out: number[] = [];
  for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + step * 1e-6; v += step) {
    out.push(Number(v.toPrecision(10)));
  }
  return out;
}

const view = computed<{ result: SpectralResult | null; error: string }>(() => {
  const amp = readNumber(form.amp);
  const freq = readNumber(form.freq);
  const fs = readNumber(form.fs);
  const n = readNumber(form.n);
  const zp = readNumber(form.zp);
  if ([amp, freq, fs, n, zp].some((v) => v === null)) {
    return { result: null, error: t("tools.spectral-lab.invalid") };
  }
  try {
    const input: SpectralInput = {
      amplitude: amp!,
      freqHz: freq!,
      sampleRateHz: fs!,
      nSamples: n!,
      window: form.window,
      zeroPad: zp!,
    };
    return { result: solveSpectral(input), error: "" };
  } catch {
    return { result: null, error: t("tools.spectral-lab.invalid") };
  }
});

const CHART = { W: 540, H: 270, left: 50, right: 16, top: 16, bottom: 40 };

const plot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = CHART.W - CHART.left - CHART.right;
  const plotH = CHART.H - CHART.top - CHART.bottom;
  const peakDb = 20 * Math.log10(Math.max(r.peakMag, 1e-12));
  const yMax = Math.max(10, Math.ceil((peakDb + 5) / 10) * 10);
  const yMin = -100;
  const fMax = r.input.sampleRateHz / 2;
  const xOf = (f: number): number => CHART.left + (f / fMax) * plotW;
  const yOf = (db: number): number => {
    const clamped = Math.max(yMin, Math.min(yMax, db));
    return CHART.top + ((yMax - clamped) / (yMax - yMin)) * plotH;
  };
  const step = Math.max(1, Math.ceil(r.bins.length / 640));
  let d = "";
  let started = false;
  for (let i = 0; i < r.bins.length; i += step) {
    const b = r.bins[i]!;
    d += `${started ? "L" : "M"}${xOf(b.freqHz).toFixed(2)},${yOf(b.db).toFixed(2)}`;
    started = true;
  }
  const lastBin = r.bins[r.bins.length - 1]!;
  d += `L${xOf(lastBin.freqHz).toFixed(2)},${yOf(lastBin.db).toFixed(2)}`;
  return {
    d,
    peak: { x: xOf(r.peakFreqHz), y: yOf(peakDb) },
    xTicks: niceTicks(0, fMax, 4).map((v) => ({ v, x: xOf(v) })),
    yTicks: niceTicks(yMin, yMax, 5).map((v) => ({ v, y: yOf(v) })),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.spectral-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`sp-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.spectral-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.spectral-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="sp-amp">{{ t("tools.spectral-lab.fields.amplitude") }}</label>
          <input id="sp-amp" v-model="form.amp" class="hy-input sp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sp-f">{{ t("tools.spectral-lab.fields.freq") }}</label>
          <input id="sp-f" v-model="form.freq" class="hy-input sp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sp-fs">{{ t("tools.spectral-lab.fields.sampleRate") }}</label>
          <input id="sp-fs" v-model="form.fs" class="hy-input sp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sp-n">{{ t("tools.spectral-lab.fields.nSamples") }}</label>
          <select id="sp-n" v-model="form.n" class="hy-input sp-mono">
            <option v-for="n in SPECTRAL_NSAMPLES" :key="n" :value="String(n)">{{ n }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sp-win">{{ t("tools.spectral-lab.fields.window") }}</label>
          <select id="sp-win" v-model="form.window" class="hy-input sp-mono">
            <option v-for="w in SPECTRAL_WINDOWS" :key="w" :value="w">{{ t(`tools.spectral-lab.windows.${w}`) }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sp-zp">{{ t("tools.spectral-lab.fields.zeroPad") }}</label>
          <select id="sp-zp" v-model="form.zp" class="hy-input sp-mono">
            <option v-for="z in SPECTRAL_ZEROPADS" :key="z" :value="String(z)">×{{ z }}</option>
          </select>
        </div>
      </div>

      <p v-if="view.error" id="sp-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && plot">
        <div class="sp-layout">
          <div class="sp-main">
            <div class="sp-chart-head">
              <span class="sp-sub">{{ t("tools.spectral-lab.labels.chartSpectrum") }}</span>
              <span class="sp-legend">
                <span><i class="sp-swatch" />{{ t("tools.spectral-lab.labels.legendSpectrum") }}</span>
                <span><i class="sp-dot" />{{ t("tools.spectral-lab.labels.legendPeak") }}</span>
              </span>
            </div>
            <svg id="sp-svg-spec" class="sp-svg" :viewBox="`0 0 ${CHART.W} ${CHART.H}`" role="img" :aria-label="t('tools.spectral-lab.labels.chartSpectrum')">
              <line v-for="(tick, i) in plot.yTicks" :key="`sy${i}`" :x1="CHART.left" :y1="tick.y" :x2="CHART.W - CHART.right" :y2="tick.y" class="sp-grid" />
              <line v-for="(tick, i) in plot.xTicks" :key="`sx${i}`" :x1="tick.x" :y1="CHART.top" :x2="tick.x" :y2="CHART.H - CHART.bottom" class="sp-grid" />
              <path id="sp-path-spec" :d="plot.d" class="sp-curve" fill="none" />
              <circle :cx="plot.peak.x" :cy="plot.peak.y" r="3.8" class="sp-peak" />
              <text v-for="(tick, i) in plot.yTicks" :key="`syl${i}`" :x="CHART.left - 7" :y="tick.y + 3" class="sp-tick" text-anchor="end">{{ fmt(tick.v, 0) }}</text>
              <text v-for="(tick, i) in plot.xTicks" :key="`sxl${i}`" :x="tick.x" :y="CHART.H - 20" class="sp-tick" text-anchor="middle">{{ fmt(tick.v, 0) }}</text>
              <text :x="CHART.left + plot.plotW / 2" :y="CHART.H - 4" class="sp-ax" text-anchor="middle">{{ t("tools.spectral-lab.labels.axisFreq") }}</text>
              <text :x="13" :y="CHART.top + plot.plotH / 2" class="sp-ax" text-anchor="middle" :transform="`rotate(-90 13 ${CHART.top + plot.plotH / 2})`">{{ t("tools.spectral-lab.labels.axisMag") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.spectral-lab.notes.spectrum") }}</p>
            <p class="hy-note">{{ t("tools.spectral-lab.notes.readout") }}</p>
          </div>

          <div class="sp-side">
            <h3 class="sp-sub">{{ t("tools.spectral-lab.labels.groupFreq") }}</h3>
            <dl class="hy-kv sp-kv">
              <dt>{{ t("tools.spectral-lab.labels.df") }}</dt>
              <dd><span id="sp-df" class="hy-code">{{ fmt(view.result.dfHz, 4) }} Hz</span></dd>
              <dt>{{ t("tools.spectral-lab.labels.binWidth") }}</dt>
              <dd><span id="sp-bw" class="hy-code">{{ fmt(view.result.binWidthHz, 4) }} Hz</span></dd>
              <dt>{{ t("tools.spectral-lab.labels.nfft") }}</dt>
              <dd><span id="sp-nfft" class="hy-code">{{ view.result.nfft }}</span></dd>
              <dt>{{ t("tools.spectral-lab.labels.peakFreq") }}</dt>
              <dd><span id="sp-pf" class="hy-code">{{ fmt(view.result.peakFreqHz, 3) }} Hz</span></dd>
              <dt>{{ t("tools.spectral-lab.labels.peakMag") }}</dt>
              <dd><span id="sp-pm" class="hy-code">{{ fmt(view.result.peakMag, 4) }}</span></dd>
              <dt>{{ t("tools.spectral-lab.labels.ampErr") }}</dt>
              <dd><span id="sp-ae" class="hy-code">{{ fmt(view.result.ampErrPct, 2) }}%</span></dd>
              <dt>{{ t("tools.spectral-lab.labels.freqErr") }}</dt>
              <dd><span id="sp-fe" class="hy-code">{{ fmt(view.result.freqErrHz, 3) }} Hz</span></dd>
              <dt>{{ t("tools.spectral-lab.labels.freqErrBins") }}</dt>
              <dd><span id="sp-fb" class="hy-code">{{ fmt(view.result.freqErrBins, 3) }}</span></dd>
            </dl>

            <h3 class="sp-sub">{{ t("tools.spectral-lab.labels.groupWindow") }}</h3>
            <dl class="hy-kv sp-kv">
              <dt>{{ t("tools.spectral-lab.labels.coherentGain") }}</dt>
              <dd><span id="sp-cg" class="hy-code">{{ fmt(view.result.coherentGain, 3) }}</span></dd>
              <dt>{{ t("tools.spectral-lab.labels.mainlobeMeasured") }}</dt>
              <dd><span id="sp-ml" class="hy-code">{{ fmt(view.result.mainlobeMeasuredHz, 3) }} Hz</span></dd>
              <dt>{{ t("tools.spectral-lab.labels.mainlobeTheory") }}</dt>
              <dd><span id="sp-mt" class="hy-code">{{ fmt(view.result.mainlobeTheoryHz, 3) }} Hz</span></dd>
              <dt>{{ t("tools.spectral-lab.labels.sidelobeTheory") }}</dt>
              <dd><span id="sp-st" class="hy-code">{{ fmt(view.result.sidelobeTheoryDb, 1) }} dB</span></dd>
              <dt>{{ t("tools.spectral-lab.labels.sidelobeMeasured") }}</dt>
              <dd><span id="sp-sm" class="hy-code">{{ fmt(view.result.sidelobeMeasuredDb, 1) }} dB</span></dd>
            </dl>
            <p class="hy-note">{{ t(`tools.spectral-lab.notes.${form.window}`) }}</p>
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
  margin-top: 6px;
}
.sp-main {
  flex: 1 1 440px;
  min-width: 270px;
}
.sp-side {
  flex: 0 0 256px;
  min-width: 222px;
}
.sp-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 4px 0 5px;
}
.sp-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 10px 0 4px;
}
.sp-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.sp-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.sp-curve {
  stroke: #2563eb;
  stroke-width: 1.7;
  stroke-linejoin: round;
}
.sp-peak {
  fill: #f59e0b;
  stroke: #92400e;
  stroke-width: 1;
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
.sp-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.sp-swatch {
  display: inline-block;
  width: 15px;
  height: 3px;
  background: #2563eb;
  border-radius: 2px;
  margin-right: 4px;
  vertical-align: middle;
}
.sp-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #f59e0b;
  border: 1px solid #92400e;
  margin-right: 4px;
  vertical-align: middle;
  box-sizing: border-box;
}
.sp-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.sp-kv dt {
  font-size: 12.5px;
}
.sp-kv dd {
  font-size: 13px;
}
.sp-kv dt,
.sp-kv dd {
  white-space: nowrap;
}
</style>
