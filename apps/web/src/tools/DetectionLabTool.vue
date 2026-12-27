<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  solveDetection,
  type DetectionInput,
  type DetectionResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

interface DtPreset {
  key: "radar" | "weak" | "integrated" | "strong";
  snr: string;
  pulses: string;
  pfa: string;
}

const PRESETS: DtPreset[] = [
  { key: "radar", snr: "10", pulses: "1", pfa: "0.001" },
  { key: "weak", snr: "0", pulses: "1", pfa: "0.001" },
  { key: "integrated", snr: "3", pulses: "8", pfa: "0.0001" },
  { key: "strong", snr: "20", pulses: "1", pfa: "0.000001" },
];

const snrInput = ref("10");
const pulsesInput = ref("1");
const pfaInput = ref("0.001");

function applyPreset(p: DtPreset): void {
  snrInput.value = p.snr;
  pulsesInput.value = p.pulses;
  pfaInput.value = p.pfa;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.snr === snrInput.value.trim() &&
      p.pulses === pulsesInput.value.trim() &&
      p.pfa === pfaInput.value.trim(),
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

function fmtProb(value: number): string {
  if (!(value > 0)) return "0";
  return value >= 0.001 ? fmt(value, 5) : value.toExponential(2);
}

const view = computed<{ result: DetectionResult | null; error: string }>(() => {
  const snr = readNumber(snrInput.value);
  const pulses = readNumber(pulsesInput.value);
  const pfa = readNumber(pfaInput.value);
  if (snr === null || pulses === null || pfa === null) {
    return { result: null, error: t("tools.detection-lab.invalid") };
  }
  try {
    const input: DetectionInput = { singleSnrDb: snr, pulses, pfa };
    return { result: solveDetection(input), error: "" };
  } catch {
    return { result: null, error: t("tools.detection-lab.invalid") };
  }
});

const verdictKey = computed(() => {
  const r = view.value.result;
  if (!r) return "";
  return r.pd >= 0.9 ? "high" : r.pd >= 0.5 ? "medium" : "low";
});

const ROC = { W: 540, H: 300, left: 56, right: 20, top: 18, bottom: 42 };
const PD = { W: 540, H: 264, left: 56, right: 20, top: 18, bottom: 42 };

const rocPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = ROC.W - ROC.left - ROC.right;
  const plotH = ROC.H - ROC.top - ROC.bottom;
  const xOf = (v: number): number => ROC.left + v * plotW;
  const yOf = (v: number): number => ROC.top + (1 - v) * plotH;
  const path = r.roc
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.pfa).toFixed(2)},${yOf(p.pd).toFixed(2)}`)
    .join("");
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  return {
    path,
    diag: `M${xOf(0).toFixed(2)},${yOf(0).toFixed(2)}L${xOf(1).toFixed(2)},${yOf(1).toFixed(2)}`,
    op: { x: xOf(r.pfa), y: yOf(r.pd) },
    xTicks: ticks.map((v) => ({ v, x: xOf(v) })),
    yTicks: ticks.map((v) => ({ v, y: yOf(v) })),
    plotW,
    plotH,
  };
});

const pdPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = PD.W - PD.left - PD.right;
  const plotH = PD.H - PD.top - PD.bottom;
  const xOf = (db: number): number => PD.left + ((db + 10) / 40) * plotW;
  const yOf = (pd: number): number => PD.top + (1 - pd) * plotH;
  const path = r.pdCurve
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.singleSnrDb).toFixed(2)},${yOf(p.pd).toFixed(2)}`)
    .join("");
  return {
    path,
    refY: yOf(0.9),
    cur: { x: xOf(r.input.singleSnrDb), y: yOf(r.pd) },
    req: { x: xOf(Math.min(30, r.requiredSnrDbFor90)), y: yOf(0.9) },
    xTicks: [-10, 0, 10, 20, 30].map((v) => ({ v, x: xOf(v) })),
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
        <h2>{{ t("tools.detection-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`dt-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.detection-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.detection-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="dt-snr">{{ t("tools.detection-lab.fields.singleSnrDb") }}</label>
          <input id="dt-snr" v-model="snrInput" class="hy-input dt-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="dt-pulses">{{ t("tools.detection-lab.fields.pulses") }}</label>
          <input id="dt-pulses" v-model="pulsesInput" class="hy-input dt-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="dt-pfa-target">{{ t("tools.detection-lab.fields.pfa") }}</label>
          <input id="dt-pfa-target" v-model="pfaInput" class="hy-input dt-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="dt-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && rocPlot && pdPlot">
        <div class="dt-layout">
          <div class="dt-main">
            <div class="dt-chart-head">
              <span class="dt-sub">{{ t("tools.detection-lab.labels.chartRoc") }}</span>
              <span class="dt-legend">
                <span><i class="dt-swatch dt-swatch--roc" />{{ t("tools.detection-lab.labels.rocCurve") }}</span>
                <span><i class="dt-dot-legend" />{{ t("tools.detection-lab.labels.operatingPoint") }}</span>
              </span>
            </div>
            <svg id="dt-svg-roc" class="dt-svg" :viewBox="`0 0 ${ROC.W} ${ROC.H}`" role="img" :aria-label="t('tools.detection-lab.labels.chartRoc')">
              <line v-for="(tick, i) in rocPlot.yTicks" :key="`ry${i}`" :x1="ROC.left" :y1="tick.y" :x2="ROC.W - ROC.right" :y2="tick.y" class="dt-grid" />
              <line v-for="(tick, i) in rocPlot.xTicks" :key="`rx${i}`" :x1="tick.x" :y1="ROC.top" :x2="tick.x" :y2="ROC.H - ROC.bottom" class="dt-grid" />
              <path :d="rocPlot.diag" class="dt-diag" fill="none" />
              <path id="dt-roc-curve" :d="rocPlot.path" class="dt-curve" fill="none" />
              <circle id="dt-op-dot" :cx="rocPlot.op.x" :cy="rocPlot.op.y" r="5" class="dt-dot" />
              <text v-for="(tick, i) in rocPlot.yTicks" :key="`ryl${i}`" :x="ROC.left - 8" :y="tick.y + 4" class="dt-tick" text-anchor="end">{{ fmt(tick.v, 2) }}</text>
              <text v-for="(tick, i) in rocPlot.xTicks" :key="`rxl${i}`" :x="tick.x" :y="ROC.H - 20" class="dt-tick" text-anchor="middle">{{ fmt(tick.v, 2) }}</text>
              <text :x="ROC.left + rocPlot.plotW / 2" :y="ROC.H - 5" class="dt-ax" text-anchor="middle">{{ t("tools.detection-lab.labels.axisPfa") }}</text>
              <text :x="14" :y="ROC.top + rocPlot.plotH / 2" class="dt-ax" text-anchor="middle" :transform="`rotate(-90 14 ${ROC.top + rocPlot.plotH / 2})`">{{ t("tools.detection-lab.labels.axisPd") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.detection-lab.notes.roc") }}</p>

            <div class="dt-chart-head">
              <span class="dt-sub">{{ t("tools.detection-lab.labels.chartPd") }}</span>
              <span class="dt-legend">
                <span><i class="dt-swatch dt-swatch--pd" />{{ t("tools.detection-lab.labels.pdCurve") }}</span>
                <span><i class="dt-swatch dt-swatch--ref" />{{ t("tools.detection-lab.labels.pdRef") }}</span>
              </span>
            </div>
            <svg id="dt-svg-pd" class="dt-svg" :viewBox="`0 0 ${PD.W} ${PD.H}`" role="img" :aria-label="t('tools.detection-lab.labels.chartPd')">
              <line v-for="(tick, i) in pdPlot.yTicks" :key="`py${i}`" :x1="PD.left" :y1="tick.y" :x2="PD.W - PD.right" :y2="tick.y" class="dt-grid" />
              <line v-for="(tick, i) in pdPlot.xTicks" :key="`px${i}`" :x1="tick.x" :y1="PD.top" :x2="tick.x" :y2="PD.H - PD.bottom" class="dt-grid" />
              <line :x1="PD.left" :y1="pdPlot.refY" :x2="PD.W - PD.right" :y2="pdPlot.refY" class="dt-ref" />
              <path id="dt-pd-curve" :d="pdPlot.path" class="dt-curve dt-curve--pd" fill="none" />
              <circle :cx="pdPlot.req.x" :cy="pdPlot.req.y" r="4" class="dt-dot dt-dot--req" />
              <circle id="dt-cur-dot" :cx="pdPlot.cur.x" :cy="pdPlot.cur.y" r="5" class="dt-dot" />
              <text v-for="(tick, i) in pdPlot.yTicks" :key="`pyl${i}`" :x="PD.left - 8" :y="tick.y + 4" class="dt-tick" text-anchor="end">{{ fmt(tick.v, 2) }}</text>
              <text v-for="(tick, i) in pdPlot.xTicks" :key="`pxl${i}`" :x="tick.x" :y="PD.H - 20" class="dt-tick" text-anchor="middle">{{ tick.v }}</text>
              <text :x="PD.left + pdPlot.plotW / 2" :y="PD.H - 5" class="dt-ax" text-anchor="middle">{{ t("tools.detection-lab.labels.axisSnr") }}</text>
              <text :x="14" :y="PD.top + pdPlot.plotH / 2" class="dt-ax" text-anchor="middle" :transform="`rotate(-90 14 ${PD.top + pdPlot.plotH / 2})`">{{ t("tools.detection-lab.labels.axisPd") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.detection-lab.notes.pd") }}</p>
          </div>

          <div class="dt-side">
            <p class="dt-verdict" :class="`dt-verdict--${verdictKey}`">
              <span id="dt-verdict">{{ t(`tools.detection-lab.verdicts.${verdictKey}`) }}</span>
            </p>
            <h3 class="dt-sub">{{ t("tools.detection-lab.labels.linkGroup") }}</h3>
            <dl class="hy-kv dt-kv">
              <dt>{{ t("tools.detection-lab.labels.singleSnr") }}</dt>
              <dd><span id="dt-snr-out" class="hy-code">{{ fmt(view.result.input.singleSnrDb, 2) }} dB</span></dd>
              <dt>{{ t("tools.detection-lab.labels.integrationGain") }}</dt>
              <dd><span id="dt-gain" class="hy-code">{{ fmt(view.result.integrationGainDb, 3) }} dB</span></dd>
              <dt>{{ t("tools.detection-lab.labels.arraySnr") }}</dt>
              <dd><span id="dt-arrsnr" class="hy-code">{{ fmt(view.result.arraySnrDb, 3) }} dB</span></dd>
              <dt>{{ t("tools.detection-lab.labels.dPrime") }}</dt>
              <dd><span id="dt-dp" class="hy-code">{{ fmt(view.result.dPrime, 4) }}</span></dd>
              <dt>{{ t("tools.detection-lab.labels.threshold") }}</dt>
              <dd><span id="dt-thr" class="hy-code">{{ fmt(view.result.threshold, 4) }}</span></dd>
            </dl>
            <h3 class="dt-sub">{{ t("tools.detection-lab.labels.perfGroup") }}</h3>
            <dl class="hy-kv dt-kv">
              <dt>{{ t("tools.detection-lab.labels.pfa") }}</dt>
              <dd><span id="dt-pfa" class="hy-code">{{ fmtProb(view.result.pfa) }}</span></dd>
              <dt>{{ t("tools.detection-lab.labels.pd") }}</dt>
              <dd><span id="dt-pd" class="hy-code">{{ fmt(view.result.pd, 5) }}</span></dd>
              <dt>{{ t("tools.detection-lab.labels.missProb") }}</dt>
              <dd><span id="dt-miss" class="hy-code">{{ fmtProb(view.result.missProb) }}</span></dd>
              <dt>{{ t("tools.detection-lab.labels.requiredSnr") }}</dt>
              <dd><span id="dt-req" class="hy-code">{{ fmt(view.result.requiredSnrDbFor90, 3) }} dB</span></dd>
              <dt>{{ t("tools.detection-lab.labels.auc") }}</dt>
              <dd><span id="dt-auc" class="hy-code">{{ fmt(view.result.rocAuc, 4) }}</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.detection-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.dt-mono {
  font-family: var(--hy-mono);
}
.dt-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.dt-main {
  flex: 1 1 460px;
  min-width: 280px;
}
.dt-side {
  flex: 0 0 250px;
  min-width: 220px;
}
.dt-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.dt-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.dt-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.dt-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.dt-diag {
  stroke: #9ca3af;
  stroke-width: 1.1;
  stroke-dasharray: 4 4;
}
.dt-ref {
  stroke: #0f766e;
  stroke-width: 1.4;
  stroke-dasharray: 6 4;
}
.dt-curve {
  stroke: #2563eb;
  stroke-width: 2.3;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.dt-curve--pd {
  stroke: #7c3aed;
}
.dt-dot {
  fill: #dc2626;
  stroke: var(--hy-surface);
  stroke-width: 1.4;
}
.dt-dot--req {
  fill: #0f766e;
}
.dt-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.dt-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.dt-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.dt-swatch {
  display: inline-block;
  width: 12px;
  height: 3px;
  margin-right: 4px;
  vertical-align: middle;
  border-radius: 2px;
}
.dt-swatch--roc {
  background: #2563eb;
}
.dt-swatch--pd {
  background: #7c3aed;
}
.dt-swatch--ref {
  background: #0f766e;
}
.dt-dot-legend {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-right: 4px;
  border-radius: 50%;
  background: #dc2626;
  vertical-align: middle;
}
.dt-verdict {
  display: inline-block;
  margin: 4px 0 10px;
  padding: 6px 12px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 600;
}
.dt-verdict--high {
  background: rgba(22, 163, 74, 0.14);
  color: #15803d;
}
.dt-verdict--medium {
  background: rgba(217, 119, 6, 0.16);
  color: #b45309;
}
.dt-verdict--low {
  background: rgba(220, 38, 38, 0.14);
  color: #b91c1c;
}
.dt-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.dt-kv dt,
.dt-kv dd {
  white-space: nowrap;
}
</style>
