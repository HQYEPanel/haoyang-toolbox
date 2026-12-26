<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  queueMetrics,
  queueWaitCurve,
  type QueueCurveResult,
  type QueueMetrics,
} from "@haoyang/science-tools";

const { t } = useI18n();

const lambdaInput = ref("6");
const muInput = ref("4");
const serversInput = ref("2");

function readNumber(text: string): number | null {
  const value = text.trim();
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function fmt(value: number, digits = 3): string {
  if (!Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

interface QueueView {
  error: string;
  metrics: QueueMetrics | null;
  curve: QueueCurveResult | null;
}

const view = computed<QueueView>(() => {
  const lambda = readNumber(lambdaInput.value);
  const mu = readNumber(muInput.value);
  const servers = readNumber(serversInput.value);
  if (lambda === null || mu === null || servers === null) {
    return { error: t("tools.queue-lab.invalid"), metrics: null, curve: null };
  }
  try {
    const metrics = queueMetrics({ arrivalRate: lambda, serviceRate: mu, servers });
    const curve = queueWaitCurve({ serviceRate: mu, servers }, 81);
    return { error: "", metrics, curve };
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    return {
      error: message === "unstable" ? t("tools.queue-lab.unstable") : t("tools.queue-lab.invalid"),
      metrics: null,
      curve: null,
    };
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

const WQ = { W: 540, H: 214, left: 58, right: 18, top: 16, bottom: 42 };
const DIST = { W: 540, H: 200, left: 52, right: 16, top: 16, bottom: 38 };

const wqChart = computed(() => {
  const v = view.value;
  if (!v.metrics || !v.curve) return null;
  const { metrics, curve } = v;
  const maxY = Math.max(1e-6, ...curve.points.map((p) => p.avgWait)) * 1.08;
  const plotW = WQ.W - WQ.left - WQ.right;
  const plotH = WQ.H - WQ.top - WQ.bottom;
  const xOf = (lambda: number): number => WQ.left + Math.min(1, Math.max(0, lambda / curve.maxLambda)) * plotW;
  const yOf = (value: number): number => WQ.top + ((maxY - Math.min(maxY, value)) / maxY) * plotH;
  const path = curve.points
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.arrivalRate).toFixed(2)},${yOf(p.avgWait).toFixed(2)}`)
    .join("");
  const markerX = xOf(metrics.arrivalRate);
  const markerY = yOf(metrics.avgWait);
  const xTicks = niceTicks(0, curve.maxLambda, 4).map((value) => ({ value, x: xOf(value) }));
  const yTicks = niceTicks(0, maxY, 4).map((value) => ({ value, y: yOf(value) }));
  return { path, markerX, markerY, xTicks, yTicks, plotW, plotH, maxLambda: curve.maxLambda };
});

const distChart = computed(() => {
  const m = view.value.metrics;
  if (!m) return null;
  const bars = m.distribution.slice(0, Math.min(25, m.distribution.length));
  const maxP = Math.max(...bars.map((b) => b.probability)) * 1.15;
  const plotW = DIST.W - DIST.left - DIST.right;
  const plotH = DIST.H - DIST.top - DIST.bottom;
  const slot = plotW / Math.max(1, bars.length);
  const yOf = (p: number): number => DIST.top + ((maxP - p) / maxP) * plotH;
  const rects = bars.map((b, i) => ({
    n: b.n,
    x: DIST.left + i * slot + slot * 0.16,
    y: yOf(b.probability),
    width: slot * 0.68,
    height: Math.max(0, DIST.H - DIST.bottom - yOf(b.probability)),
    waiting: b.n >= m.servers,
    probability: b.probability,
  }));
  const yTicks = niceTicks(0, maxP, 4).map((value) => ({ value, y: yOf(value) }));
  const labelEvery = bars.length > 16 ? 5 : bars.length > 10 ? 2 : 1;
  const xLabels = bars
    .map((b, i) => ({ n: b.n, x: DIST.left + i * slot + slot / 2, show: b.n % labelEvery === 0 }))
    .filter((item) => item.show);
  return { rects, yTicks, xLabels, plotW, plotH };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.queue-lab.name") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.queue-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="queue-lambda">{{ t("tools.queue-lab.fields.arrivalRate") }}</label>
          <input id="queue-lambda" v-model="lambdaInput" class="hy-input qu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="queue-mu">{{ t("tools.queue-lab.fields.serviceRate") }}</label>
          <input id="queue-mu" v-model="muInput" class="hy-input qu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="queue-c">{{ t("tools.queue-lab.fields.servers") }}</label>
          <input id="queue-c" v-model="serversInput" class="hy-input qu-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="queue-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.metrics && wqChart && distChart">
        <div class="qu-layout">
          <div class="qu-main">
            <div class="qu-chart-head">
              <span class="qu-sub">{{ t("tools.queue-lab.labels.wqChart") }}</span>
              <span class="hy-note">{{ t("tools.queue-lab.labels.currentMarker") }}</span>
            </div>
            <svg id="queue-wq-svg" class="qu-svg" :viewBox="`0 0 ${WQ.W} ${WQ.H}`" role="img" :aria-label="t('tools.queue-lab.labels.wqChart')">
              <line v-for="(tick, i) in wqChart.yTicks" :key="`wy${i}`" :x1="WQ.left" :y1="tick.y" :x2="WQ.W - WQ.right" :y2="tick.y" class="qu-grid" />
              <line v-for="(tick, i) in wqChart.xTicks" :key="`wx${i}`" :x1="tick.x" :y1="WQ.top" :x2="tick.x" :y2="WQ.H - WQ.bottom" class="qu-grid" />
              <line :x1="wqChart.markerX" :y1="WQ.top" :x2="wqChart.markerX" :y2="WQ.H - WQ.bottom" class="qu-markerline" />
              <path :d="wqChart.path" class="qu-curve" fill="none" />
              <circle :cx="wqChart.markerX" :cy="wqChart.markerY" r="5" class="qu-marker" />
              <text v-for="(tick, i) in wqChart.yTicks" :key="`wyl${i}`" :x="WQ.left - 8" :y="tick.y + 4" class="qu-tick" text-anchor="end">{{ fmt(tick.value, 2) }}</text>
              <text v-for="(tick, i) in wqChart.xTicks" :key="`wxl${i}`" :x="tick.x" :y="WQ.H - 18" class="qu-tick" text-anchor="middle">{{ fmt(tick.value, 1) }}</text>
              <text :x="WQ.left + wqChart.plotW / 2" :y="WQ.H - 4" class="qu-ax" text-anchor="middle">{{ t("tools.queue-lab.labels.axisLambda") }}</text>
              <text :x="14" :y="WQ.top + wqChart.plotH / 2" class="qu-ax" text-anchor="middle" :transform="`rotate(-90 14 ${WQ.top + wqChart.plotH / 2})`">{{ t("tools.queue-lab.labels.axisWait") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.queue-lab.notes.curve") }}</p>

            <div class="qu-chart-head">
              <span class="qu-sub">{{ t("tools.queue-lab.labels.distChart") }}</span>
              <span class="qu-legend">
                <span><i class="qu-swatch qu-swatch--normal" />N &lt; c</span>
                <span><i class="qu-swatch qu-swatch--wait" />N ≥ c</span>
              </span>
            </div>
            <svg id="queue-dist-svg" class="qu-svg" :viewBox="`0 0 ${DIST.W} ${DIST.H}`" role="img" :aria-label="t('tools.queue-lab.labels.distChart')">
              <line v-for="(tick, i) in distChart.yTicks" :key="`dy${i}`" :x1="DIST.left" :y1="tick.y" :x2="DIST.W - DIST.right" :y2="tick.y" class="qu-grid" />
              <rect
                v-for="bar in distChart.rects"
                :key="`b${bar.n}`"
                :x="bar.x"
                :y="bar.y"
                :width="bar.width"
                :height="bar.height"
                :class="bar.waiting ? 'qu-bar qu-bar--wait' : 'qu-bar'"
              />
              <text v-for="(tick, i) in distChart.yTicks" :key="`dyl${i}`" :x="DIST.left - 8" :y="tick.y + 4" class="qu-tick" text-anchor="end">{{ fmt(tick.value, 2) }}</text>
              <text v-for="item in distChart.xLabels" :key="`dx${item.n}`" :x="item.x" :y="DIST.H - 16" class="qu-tick" text-anchor="middle">{{ item.n }}</text>
              <text :x="DIST.left + distChart.plotW / 2" :y="DIST.H - 3" class="qu-ax" text-anchor="middle">{{ t("tools.queue-lab.labels.axisN") }}</text>
              <text :x="13" :y="DIST.top + distChart.plotH / 2" class="qu-ax" text-anchor="middle" :transform="`rotate(-90 13 ${DIST.top + distChart.plotH / 2})`">{{ t("tools.queue-lab.labels.axisProb") }}</text>
            </svg>
          </div>

          <div class="qu-side">
            <h3 class="qu-sub">{{ t("tools.queue-lab.labels.readouts") }}</h3>
            <dl class="hy-kv qu-kv">
              <dt>{{ t("tools.queue-lab.labels.offeredLoad") }}</dt>
              <dd><span id="queue-a" class="hy-code">{{ fmt(view.metrics.offeredLoad, 4) }}</span></dd>
              <dt>{{ t("tools.queue-lab.labels.rho") }}</dt>
              <dd><span id="queue-rho" class="hy-code">{{ fmt(view.metrics.rho, 4) }}</span></dd>
              <dt>{{ t("tools.queue-lab.labels.p0") }}</dt>
              <dd><span id="queue-p0" class="hy-code">{{ fmt(view.metrics.p0, 4) }}</span></dd>
              <dt>{{ t("tools.queue-lab.labels.waitProb") }}</dt>
              <dd><span id="queue-pwait" class="hy-code">{{ fmt(view.metrics.waitProbability, 4) }}</span></dd>
              <dt>{{ t("tools.queue-lab.labels.avgQueue") }}</dt>
              <dd><span id="queue-lq" class="hy-code">{{ fmt(view.metrics.avgQueue, 4) }}</span></dd>
              <dt>{{ t("tools.queue-lab.labels.avgWait") }}</dt>
              <dd><span id="queue-wq" class="hy-code">{{ fmt(view.metrics.avgWait, 4) }}</span></dd>
              <dt>{{ t("tools.queue-lab.labels.avgNumber") }}</dt>
              <dd><span id="queue-l" class="hy-code">{{ fmt(view.metrics.avgNumber, 4) }}</span></dd>
              <dt>{{ t("tools.queue-lab.labels.avgTime") }}</dt>
              <dd><span id="queue-w" class="hy-code">{{ fmt(view.metrics.avgTimeInSystem, 4) }}</span></dd>
              <dt>{{ t("tools.queue-lab.labels.capacity") }}</dt>
              <dd><span id="queue-capacity" class="hy-code">{{ fmt(view.metrics.servers * view.metrics.serviceRate, 3) }}</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.queue-lab.notes.formula") }}</p>
            <p class="hy-note">{{ t("tools.queue-lab.notes.units") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.qu-mono {
  font-family: var(--hy-mono);
}
.qu-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.qu-main {
  flex: 1 1 460px;
  min-width: 280px;
}
.qu-side {
  flex: 0 0 248px;
  min-width: 220px;
}
.qu-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 6px 0 5px;
}
.qu-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.qu-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
  margin-bottom: 6px;
}
.qu-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.qu-markerline {
  stroke: #dc2626;
  stroke-width: 1.1;
  stroke-dasharray: 4 3;
}
.qu-curve {
  stroke: var(--hy-accent);
  stroke-width: 2.2;
  stroke-linejoin: round;
}
.qu-marker {
  fill: #dc2626;
  stroke: var(--hy-surface);
  stroke-width: 1.4;
}
.qu-bar {
  fill: #93c5fd;
  stroke: #2563eb;
  stroke-width: 0.6;
}
.qu-bar--wait {
  fill: #fcd34d;
  stroke: #d97706;
}
.qu-legend {
  display: inline-flex;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
}
.qu-legend span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.qu-swatch {
  width: 10px;
  height: 10px;
  border-radius: 2px;
  display: inline-block;
}
.qu-swatch--normal {
  background: #93c5fd;
  border: 1px solid #2563eb;
}
.qu-swatch--wait {
  background: #fcd34d;
  border: 1px solid #d97706;
}
.qu-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.qu-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.qu-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.qu-kv dt,
.qu-kv dd {
  white-space: nowrap;
}
@media (max-width: 560px) {
  .qu-layout {
    flex-direction: column;
  }
  .qu-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
