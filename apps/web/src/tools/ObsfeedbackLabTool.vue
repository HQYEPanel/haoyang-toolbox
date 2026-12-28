<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solveObsFeedback, type ObsFeedbackInput, type ObsFeedbackResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface ObForm {
  a11: string;
  a12: string;
  a21: string;
  a22: string;
  b1: string;
  b2: string;
  fbPole1: string;
  fbPole2: string;
  obsPole1: string;
  obsPole2: string;
}

interface ObPreset {
  key: "standard" | "slowObserver" | "fastObserver" | "lightDamping";
  data: ObForm;
}

const PRESETS: ObPreset[] = [
  {
    key: "standard",
    data: { a11: "0", a12: "1", a21: "-2", a22: "-3", b1: "0", b2: "1", fbPole1: "-4", fbPole2: "-5", obsPole1: "-8", obsPole2: "-9" },
  },
  {
    key: "slowObserver",
    data: { a11: "0", a12: "1", a21: "-2", a22: "-3", b1: "0", b2: "1", fbPole1: "-4", fbPole2: "-5", obsPole1: "-2", obsPole2: "-2.5" },
  },
  {
    key: "fastObserver",
    data: { a11: "0", a12: "1", a21: "-2", a22: "-3", b1: "0", b2: "1", fbPole1: "-4", fbPole2: "-5", obsPole1: "-20", obsPole2: "-25" },
  },
  {
    key: "lightDamping",
    data: { a11: "0", a12: "1", a21: "-5", a22: "-0.4", b1: "0", b2: "1", fbPole1: "-2", fbPole2: "-3", obsPole1: "-6", obsPole2: "-8" },
  },
];

const KEYS: (keyof ObForm)[] = ["a11", "a12", "a21", "a22", "b1", "b2", "fbPole1", "fbPole2", "obsPole1", "obsPole2"];

const form = ref<ObForm>({ ...PRESETS[0]!.data });

function applyPreset(p: ObPreset): void {
  form.value = { ...p.data };
}

const activePreset = computed(() => {
  const f = form.value;
  return PRESETS.find((p) => KEYS.every((k) => p.data[k] === f[k]))?.key ?? "";
});

function readNumber(text: string): number | null {
  const v = text.trim();
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function fmt(value: number | null, digits = 4): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

const view = computed<{ result: ObsFeedbackResult | null; error: string }>(() => {
  const parsed: Partial<Record<keyof ObForm, number>> = {};
  for (const key of KEYS) {
    const n = readNumber(form.value[key]);
    if (n === null) return { result: null, error: t("tools.obsfeedback-lab.invalid") };
    parsed[key] = n;
  }
  try {
    const input: ObsFeedbackInput = {
      a11: parsed.a11!, a12: parsed.a12!, a21: parsed.a21!, a22: parsed.a22!,
      b1: parsed.b1!, b2: parsed.b2!,
      fbPole1: parsed.fbPole1!, fbPole2: parsed.fbPole2!,
      obsPole1: parsed.obsPole1!, obsPole2: parsed.obsPole2!,
    };
    return { result: solveObsFeedback(input), error: "" };
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    if (code === "unobservable") return { result: null, error: t("tools.obsfeedback-lab.unobservable") };
    if (code === "uncontrollable") return { result: null, error: t("tools.obsfeedback-lab.uncontrollable") };
    return { result: null, error: t("tools.obsfeedback-lab.invalid") };
  }
});

const PW = 430;
const PH = 236;
const EH = 168;
const M = { left: 46, right: 14, top: 14, bottom: 32 };
const ME = { left: 46, right: 14, top: 12, bottom: 30 };

function niceTicks(min: number, max: number, count = 5): number[] {
  const span = max - min;
  if (!(span > 0)) return [min];
  const raw = span / count;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * pow).find((c) => c >= raw) ?? 10 * pow;
  const out: number[] = [];
  for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + step * 1e-6; v += step) {
    out.push(Number(v.toPrecision(10)));
  }
  return out;
}

const chart = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = PW - M.left - M.right;
  const plotH = PH - M.top - M.bottom;
  const allY = r.points.flatMap((p) => [p.yIdeal, p.yActual]);
  const yMin = Math.min(0, ...allY);
  const yMax = Math.max(1, ...allY) * 1.06;
  const xOf = (tt: number): number => M.left + (tt / r.simEndS) * plotW;
  const yOf = (v: number): number => M.top + plotH - ((v - yMin) / (yMax - yMin)) * plotH;
  const idealPath = r.points.map((p) => `${xOf(p.t).toFixed(2)},${yOf(p.yIdeal).toFixed(2)}`).join(" ");
  const actualPath = r.points.map((p) => `${xOf(p.t).toFixed(2)},${yOf(p.yActual).toFixed(2)}`).join(" ");
  const xTicks = niceTicks(0, r.simEndS, 5).map((v) => ({ v, x: xOf(v) }));
  const yTicks = niceTicks(yMin, yMax, 4).map((v) => ({ v, y: yOf(v) }));

  const ePlotH = EH - ME.top - ME.bottom;
  const eMax = r.errorInitNorm * 1.05;
  const eyOf = (v: number): number => ME.top + ePlotH - (v / eMax) * ePlotH;
  const errPath = r.points.map((p) => `${xOf(p.t).toFixed(2)},${eyOf(p.errNorm).toFixed(2)}`).join(" ");
  const eTicks = niceTicks(0, eMax, 3).map((v) => ({ v, y: eyOf(v) }));
  return {
    idealPath,
    actualPath,
    errPath,
    xTicks,
    yTicks,
    eTicks,
    refY: yOf(1),
    zeroY: yOf(0),
    errorSettleX: xOf(r.errorSettlingS),
    plotW,
    plotH,
    ePlotH,
  };
});

function poleText(re: number, im: number): string {
  if (Math.abs(im) < 1e-6) return fmt(re, 4);
  return `${fmt(re, 4)} ± j${fmt(Math.abs(im), 4)}`;
}

const fbPoleText = computed(() => {
  const r = view.value.result;
  if (!r) return "—";
  return `${poleText(r.feedbackPoles[0]!.re, r.feedbackPoles[0]!.im)} / ${poleText(r.feedbackPoles[1]!.re, r.feedbackPoles[1]!.im)}`;
});
const obsPoleText = computed(() => {
  const r = view.value.result;
  if (!r) return "—";
  return `${poleText(r.observerPoles[0]!.re, r.observerPoles[0]!.im)} / ${poleText(r.observerPoles[1]!.re, r.observerPoles[1]!.im)}`;
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.obsfeedback-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`ob-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.obsfeedback-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.obsfeedback-lab.hint") }}</p>

      <div class="hy-form-row">
        <div v-for="key in KEYS" :key="key" class="hy-field hy-field--plain">
          <label :for="`ob-${key}`">{{ t(`tools.obsfeedback-lab.fields.${key}`) }}</label>
          <input :id="`ob-${key}`" v-model="form[key]" class="hy-input ob-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="ob-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && chart">
        <div class="ob-layout">
          <div class="ob-main">
            <span class="ob-sub">{{ t("tools.obsfeedback-lab.labels.chartResponse") }}</span>
            <svg id="ob-svg-response" class="ob-svg" :viewBox="`0 0 ${PW} ${PH}`" role="img" :aria-label="t('tools.obsfeedback-lab.labels.chartResponse')">
              <line v-for="(tk, i) in chart.yTicks" :key="`oby${i}`" :x1="M.left" :y1="tk.y" :x2="PW - M.right" :y2="tk.y" class="ob-grid" />
              <line v-for="(tk, i) in chart.xTicks" :key="`obx${i}`" :x1="tk.x" :y1="M.top" :x2="tk.x" :y2="PH - M.bottom" class="ob-grid" />
              <line :x1="M.left" :y1="chart.zeroY" :x2="PW - M.right" :y2="chart.zeroY" class="ob-axis" />
              <line id="ob-ref-line" :x1="M.left" :y1="chart.refY" :x2="PW - M.right" :y2="chart.refY" class="ob-ref" />
              <polyline id="ob-line-ideal" :points="chart.idealPath" class="ob-line-ideal" />
              <polyline id="ob-line-actual" :points="chart.actualPath" class="ob-line-actual" />
              <text v-for="(tk, i) in chart.yTicks" :key="`obyt${i}`" :x="M.left - 6" :y="tk.y + 3" class="ob-tick" text-anchor="end">{{ fmt(tk.v, 2) }}</text>
              <text v-for="(tk, i) in chart.xTicks" :key="`obxt${i}`" :x="tk.x" :y="PH - M.bottom + 14" class="ob-tick" text-anchor="middle">{{ fmt(tk.v, 2) }}</text>
              <text :x="M.left + chart.plotW / 2" :y="PH - 4" class="ob-ax" text-anchor="middle">{{ t("tools.obsfeedback-lab.labels.axisTime") }}</text>
              <text :x="10" :y="M.top + chart.plotH / 2" class="ob-ax" text-anchor="middle" :transform="`rotate(-90 10 ${M.top + chart.plotH / 2})`">{{ t("tools.obsfeedback-lab.labels.axisY") }}</text>
            </svg>
            <p class="ob-legend-row">
              <span><i class="ob-swatch ob-swatch--ideal" />{{ t("tools.obsfeedback-lab.labels.legendIdeal") }}</span>
              <span><i class="ob-swatch ob-swatch--actual" />{{ t("tools.obsfeedback-lab.labels.legendActual") }}</span>
              <span><i class="ob-swatch ob-swatch--ref" />{{ t("tools.obsfeedback-lab.labels.legendRef") }}</span>
            </p>
            <p class="hy-note">{{ t("tools.obsfeedback-lab.notes.response") }}</p>

            <span class="ob-sub">{{ t("tools.obsfeedback-lab.labels.chartError") }}</span>
            <svg id="ob-svg-error" class="ob-svg ob-svg--short" :viewBox="`0 0 ${PW} ${EH}`" role="img" :aria-label="t('tools.obsfeedback-lab.labels.chartError')">
              <line v-for="(tk, i) in chart.eTicks" :key="`oey${i}`" :x1="ME.left" :y1="tk.y" :x2="PW - ME.right" :y2="tk.y" class="ob-grid" />
              <line :x1="ME.left" :y1="EH - ME.bottom" :x2="PW - ME.right" :y2="EH - ME.bottom" class="ob-axis" />
              <line id="ob-err-settle" :x1="chart.errorSettleX" :y1="ME.top" :x2="chart.errorSettleX" :y2="EH - ME.bottom" class="ob-settle" />
              <polyline id="ob-line-err" :points="chart.errPath" class="ob-line-err" />
              <text v-for="(tk, i) in chart.eTicks" :key="`oeyt${i}`" :x="ME.left - 6" :y="tk.y + 3" class="ob-tick" text-anchor="end">{{ fmt(tk.v, 2) }}</text>
              <text v-for="(tk, i) in chart.xTicks" :key="`oext${i}`" :x="tk.x" :y="EH - ME.bottom + 14" class="ob-tick" text-anchor="middle">{{ fmt(tk.v, 2) }}</text>
              <text :x="ME.left + chart.plotW / 2" :y="EH - 4" class="ob-ax" text-anchor="middle">{{ t("tools.obsfeedback-lab.labels.axisTime") }}</text>
              <text :x="10" :y="ME.top + chart.ePlotH / 2" class="ob-ax" text-anchor="middle" :transform="`rotate(-90 10 ${ME.top + chart.ePlotH / 2})`">{{ t("tools.obsfeedback-lab.labels.axisErr") }}</text>
            </svg>
          </div>

          <div class="ob-side">
            <h3 class="ob-sub">{{ t("tools.obsfeedback-lab.labels.groupGain") }}</h3>
            <dl class="hy-kv ob-kv">
              <dt>{{ t("tools.obsfeedback-lab.labels.k1") }}</dt>
              <dd><span id="ob-k1" class="hy-code">{{ fmt(view.result.feedbackGain[0], 4) }}</span></dd>
              <dt>{{ t("tools.obsfeedback-lab.labels.k2") }}</dt>
              <dd><span id="ob-k2" class="hy-code">{{ fmt(view.result.feedbackGain[1], 4) }}</span></dd>
              <dt>{{ t("tools.obsfeedback-lab.labels.l1") }}</dt>
              <dd><span id="ob-l1" class="hy-code">{{ fmt(view.result.observerGain[0], 4) }}</span></dd>
              <dt>{{ t("tools.obsfeedback-lab.labels.l2") }}</dt>
              <dd><span id="ob-l2" class="hy-code">{{ fmt(view.result.observerGain[1], 4) }}</span></dd>
              <dt>{{ t("tools.obsfeedback-lab.labels.feedforward") }}</dt>
              <dd><span id="ob-ff" class="hy-code">{{ fmt(view.result.feedforwardGain, 4) }}</span></dd>
            </dl>

            <h3 class="ob-sub">{{ t("tools.obsfeedback-lab.labels.groupPoles") }}</h3>
            <dl class="hy-kv ob-kv">
              <dt>{{ t("tools.obsfeedback-lab.labels.fbPoles") }}</dt>
              <dd><span id="ob-poles-fb" class="hy-code">{{ fbPoleText }}</span></dd>
              <dt>{{ t("tools.obsfeedback-lab.labels.obsPoles") }}</dt>
              <dd><span id="ob-poles-obs" class="hy-code">{{ obsPoleText }}</span></dd>
              <dt>{{ t("tools.obsfeedback-lab.labels.poleError") }}</dt>
              <dd><span id="ob-pole-err" class="hy-code">{{ view.result.poleError.toExponential(2) }}</span></dd>
              <dt>{{ t("tools.obsfeedback-lab.labels.separated") }}</dt>
              <dd><span id="ob-separated" class="hy-code" :class="view.result.separated ? 'ob-ok' : 'ob-bad'">{{ t(view.result.separated ? "tools.obsfeedback-lab.labels.yes" : "tools.obsfeedback-lab.labels.no") }}</span></dd>
            </dl>

            <h3 class="ob-sub">{{ t("tools.obsfeedback-lab.labels.groupResponse") }}</h3>
            <dl class="hy-kv ob-kv">
              <dt>{{ t("tools.obsfeedback-lab.labels.idealOvershoot") }}</dt>
              <dd><span id="ob-ideal-os" class="hy-code">{{ fmt(view.result.ideal.overshootPct, 3) }} %</span></dd>
              <dt>{{ t("tools.obsfeedback-lab.labels.actualOvershoot") }}</dt>
              <dd><span id="ob-actual-os" class="hy-code">{{ fmt(view.result.actual.overshootPct, 3) }} %</span></dd>
              <dt>{{ t("tools.obsfeedback-lab.labels.idealSettle") }}</dt>
              <dd><span id="ob-ideal-ts" class="hy-code">{{ fmt(view.result.ideal.settlingTimeS, 3) }} s</span></dd>
              <dt>{{ t("tools.obsfeedback-lab.labels.actualSettle") }}</dt>
              <dd><span id="ob-actual-ts" class="hy-code">{{ fmt(view.result.actual.settlingTimeS, 3) }} s</span></dd>
              <dt>{{ t("tools.obsfeedback-lab.labels.errorSettle") }}</dt>
              <dd><span id="ob-err-ts" class="hy-code">{{ fmt(view.result.errorSettlingS, 3) }} s</span></dd>
              <dt>{{ t("tools.obsfeedback-lab.labels.simEnd") }}</dt>
              <dd><span id="ob-sim-end" class="hy-code">{{ fmt(view.result.simEndS, 3) }} s</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.obsfeedback-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.ob-mono { font-family: var(--hy-mono); }
.ob-layout { display: flex; flex-wrap: wrap; gap: 18px; align-items: flex-start; }
.ob-main { flex: 1 1 400px; min-width: 270px; }
.ob-side { flex: 0 0 250px; min-width: 220px; }
.ob-sub { font-size: 14px; font-weight: 600; display: block; margin: 10px 0 4px; }
.ob-svg { width: 100%; max-width: 440px; height: auto; border: 1px solid var(--hy-border); border-radius: 10px; background: var(--hy-surface-2); display: block; }
.ob-svg--short { max-width: 440px; }
.ob-grid { stroke: var(--hy-border); stroke-width: 0.7; }
.ob-axis { stroke: #94a3b8; stroke-width: 1.1; }
.ob-ref { stroke: #64748b; stroke-width: 1.1; stroke-dasharray: 5 4; }
.ob-settle { stroke: #16a34a; stroke-width: 1.1; stroke-dasharray: 4 4; }
.ob-line-ideal { fill: none; stroke: #2563eb; stroke-width: 1.8; }
.ob-line-actual { fill: none; stroke: #f97316; stroke-width: 1.8; }
.ob-line-err { fill: none; stroke: #7c3aed; stroke-width: 1.8; }
.ob-tick { font-size: 10px; fill: var(--hy-muted); font-family: var(--hy-mono); }
.ob-ax { font-size: 10px; fill: var(--hy-muted); }
.ob-legend-row { display: flex; flex-wrap: wrap; gap: 12px; font-size: 12px; color: var(--hy-muted); margin: 6px 0; }
.ob-swatch { display: inline-block; width: 12px; height: 3px; vertical-align: middle; margin-right: 4px; }
.ob-swatch--ideal { background: #2563eb; }
.ob-swatch--actual { background: #f97316; }
.ob-swatch--ref { background: #64748b; }
.ob-kv { min-width: 0; margin: 0 0 8px; }
.ob-kv dt { font-size: 12.5px; }
.ob-kv dd { font-size: 13px; }
.ob-ok { color: #047857; }
.ob-bad { color: #dc2626; }
</style>
