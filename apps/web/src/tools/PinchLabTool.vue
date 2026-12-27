<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  parsePinchStreams,
  solvePinch,
  type PinchInput,
  type PinchResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

interface PnPreset {
  key: "classic" | "compact" | "balanced" | "heavy";
  hot: string;
  cold: string;
  dt: string;
}

const HOT_CLASSIC = "H1 250 150 0.6\nH2 120 40 0.5";
const COLD_CLASSIC = "C1 100 200 1.0\nC2 30 80 0.4";

const PRESETS: PnPreset[] = [
  { key: "classic", hot: HOT_CLASSIC, cold: COLD_CLASSIC, dt: "10" },
  {
    key: "compact",
    hot: "H1 210 50 0.5\nH2 140 50 0.7\nH3 180 60 0.5",
    cold: "C1 60 180 0.8\nC2 50 130 0.3\nC3 80 200 0.5",
    dt: "10",
  },
  {
    key: "balanced",
    hot: "H1 180 110 0.7\nH2 140 40 0.8",
    cold: "C1 80 200 0.8\nC2 20 100 0.7",
    dt: "20",
  },
  {
    key: "heavy",
    hot: "H1 200 20 0.7\nH2 180 40 1.0\nH3 160 90 0.8",
    cold: "C1 50 130 1.0\nC2 70 190 0.6\nC3 30 190 0.9",
    dt: "10",
  },
];

const hotText = ref(HOT_CLASSIC);
const coldText = ref(COLD_CLASSIC);
const dtInput = ref("10");

function applyPreset(preset: PnPreset): void {
  hotText.value = preset.hot;
  coldText.value = preset.cold;
  dtInput.value = preset.dt;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.hot === hotText.value.trim() &&
      p.cold === coldText.value.trim() &&
      p.dt === dtInput.value.trim(),
  );
  return match?.key ?? "";
});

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

interface PnView {
  error: string;
  result: PinchResult | null;
}

const view = computed<PnView>(() => {
  const dt = Number(dtInput.value.trim());
  if (!dtInput.value.trim() || !Number.isFinite(dt)) {
    return { error: t("tools.pinch-lab.invalid"), result: null };
  }
  try {
    const hot = parsePinchStreams(hotText.value);
    const cold = parsePinchStreams(coldText.value);
    const input: PinchInput = { hot, cold, minApproachK: dt };
    return { error: "", result: solvePinch(input) };
  } catch {
    return { error: t("tools.pinch-lab.invalid"), result: null };
  }
});

const COMP = { W: 560, H: 256, left: 58, right: 18, top: 16, bottom: 42 };
const GGC = { W: 560, H: 224, left: 58, right: 18, top: 16, bottom: 42 };

const compPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = COMP.W - COMP.left - COMP.right;
  const plotH = COMP.H - COMP.top - COMP.bottom;
  let xMax = 0;
  let tMin = Infinity;
  let tMax = -Infinity;
  for (const p of [...r.hotComposite, ...r.coldComposite]) {
    xMax = Math.max(xMax, p.heatKw);
    tMin = Math.min(tMin, p.tempC);
    tMax = Math.max(tMax, p.tempC);
  }
  xMax = Math.max(1e-6, xMax);
  const tPad = (tMax - tMin) * 0.08 || 1;
  const yMin = tMin - tPad;
  const yMax = tMax + tPad;
  const xOf = (heat: number): number => COMP.left + (heat / xMax) * plotW;
  const yOf = (temp: number): number => COMP.top + (1 - (temp - yMin) / (yMax - yMin)) * plotH;
  const pathOf = (pts: { tempC: number; heatKw: number }[]): string =>
    pts
      .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.heatKw).toFixed(2)},${yOf(p.tempC).toFixed(2)}`)
      .join("");
  return {
    hotPath: pathOf(r.hotComposite),
    coldPath: pathOf(r.coldComposite),
    xTicks: niceTicks(0, xMax, 4).map((value) => ({ value, x: xOf(value) })),
    yTicks: niceTicks(yMin, yMax, 5).map((value) => ({ value, y: yOf(value) })),
    pinchHotY: yOf(r.pinchHotC),
    pinchColdY: yOf(r.pinchColdC),
    plotW,
    plotH,
  };
});

const ggcPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = GGC.W - GGC.left - GGC.right;
  const plotH = GGC.H - GGC.top - GGC.bottom;
  let xMax = 0;
  let tMin = Infinity;
  let tMax = -Infinity;
  for (const p of r.grandComposite) {
    xMax = Math.max(xMax, p.heatKw);
    tMin = Math.min(tMin, p.tempC);
    tMax = Math.max(tMax, p.tempC);
  }
  xMax = Math.max(1e-6, xMax);
  const tPad = (tMax - tMin) * 0.08 || 1;
  const yMin = tMin - tPad;
  const yMax = tMax + tPad;
  const xOf = (heat: number): number => GGC.left + (heat / xMax) * plotW;
  const yOf = (temp: number): number => GGC.top + (1 - (temp - yMin) / (yMax - yMin)) * plotH;
  const path = r.grandComposite
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.heatKw).toFixed(2)},${yOf(p.tempC).toFixed(2)}`)
    .join("");
  const dots = r.grandComposite.map((p) => ({ x: xOf(p.heatKw), y: yOf(p.tempC) }));
  return {
    path,
    dots,
    xTicks: niceTicks(0, xMax, 4).map((value) => ({ value, x: xOf(value) })),
    yTicks: niceTicks(yMin, yMax, 4).map((value) => ({ value, y: yOf(value) })),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.pinch-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`pn-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.pinch-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.pinch-lab.hint") }}</p>

      <div class="pn-editors">
        <div class="pn-editor">
          <label for="pn-hot">{{ t("tools.pinch-lab.fields.hot") }}</label>
          <textarea id="pn-hot" v-model="hotText" class="hy-input pn-mono" rows="3" spellcheck="false" />
        </div>
        <div class="pn-editor">
          <label for="pn-cold">{{ t("tools.pinch-lab.fields.cold") }}</label>
          <textarea id="pn-cold" v-model="coldText" class="hy-input pn-mono" rows="3" spellcheck="false" />
        </div>
        <div class="pn-dt">
          <label for="pn-dt">{{ t("tools.pinch-lab.fields.minApproachK") }}</label>
          <input id="pn-dt" v-model="dtInput" class="hy-input pn-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="pn-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && compPlot && ggcPlot">
        <div class="pn-layout">
          <div class="pn-main">
            <div class="pn-chart-head">
              <span class="pn-sub">{{ t("tools.pinch-lab.labels.chartComposite") }}</span>
              <span class="pn-legend">
                <span><i class="pn-swatch pn-swatch--hot" />{{ t("tools.pinch-lab.labels.hotCurve") }}</span>
                <span><i class="pn-swatch pn-swatch--cold" />{{ t("tools.pinch-lab.labels.coldCurve") }}</span>
                <span><i class="pn-swatch pn-swatch--pinch" />{{ t("tools.pinch-lab.labels.pinchLine") }}</span>
              </span>
            </div>
            <svg id="pn-svg-comp" class="pn-svg" :viewBox="`0 0 ${COMP.W} ${COMP.H}`" role="img" :aria-label="t('tools.pinch-lab.labels.chartComposite')">
              <line v-for="(tick, i) in compPlot.yTicks" :key="`cy${i}`" :x1="COMP.left" :y1="tick.y" :x2="COMP.W - COMP.right" :y2="tick.y" class="pn-grid" />
              <line v-for="(tick, i) in compPlot.xTicks" :key="`cx${i}`" :x1="tick.x" :y1="COMP.top" :x2="tick.x" :y2="COMP.H - COMP.bottom" class="pn-grid" />
              <line :x1="COMP.left" :y1="compPlot.pinchHotY" :x2="COMP.W - COMP.right" :y2="compPlot.pinchHotY" class="pn-pinch pn-pinch--hot" />
              <line :x1="COMP.left" :y1="compPlot.pinchColdY" :x2="COMP.W - COMP.right" :y2="compPlot.pinchColdY" class="pn-pinch pn-pinch--cold" />
              <path id="pn-comp-hot" :d="compPlot.hotPath" class="pn-curve pn-curve--hot" fill="none" />
              <path id="pn-comp-cold" :d="compPlot.coldPath" class="pn-curve pn-curve--cold" fill="none" />
              <text v-for="(tick, i) in compPlot.yTicks" :key="`cyl${i}`" :x="COMP.left - 7" :y="tick.y + 4" class="pn-tick" text-anchor="end">{{ fmt(tick.value, 0) }}</text>
              <text v-for="(tick, i) in compPlot.xTicks" :key="`cxl${i}`" :x="tick.x" :y="COMP.H - 20" class="pn-tick" text-anchor="middle">{{ fmt(tick.value, 0) }}</text>
              <text :x="COMP.left + compPlot.plotW / 2" :y="COMP.H - 5" class="pn-ax" text-anchor="middle">{{ t("tools.pinch-lab.labels.axisHeat") }}</text>
              <text :x="13" :y="COMP.top + compPlot.plotH / 2" class="pn-ax" text-anchor="middle" :transform="`rotate(-90 13 ${COMP.top + compPlot.plotH / 2})`">{{ t("tools.pinch-lab.labels.axisTemp") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.pinch-lab.notes.composite") }}</p>

            <div class="pn-chart-head">
              <span class="pn-sub">{{ t("tools.pinch-lab.labels.chartGgc") }}</span>
              <span class="pn-legend">
                <span><i class="pn-swatch pn-swatch--ggc" />{{ t("tools.pinch-lab.labels.ggcCurve") }}</span>
              </span>
            </div>
            <svg id="pn-svg-ggc" class="pn-svg" :viewBox="`0 0 ${GGC.W} ${GGC.H}`" role="img" :aria-label="t('tools.pinch-lab.labels.chartGgc')">
              <line v-for="(tick, i) in ggcPlot.yTicks" :key="`gy${i}`" :x1="GGC.left" :y1="tick.y" :x2="GGC.W - GGC.right" :y2="tick.y" class="pn-grid" />
              <line v-for="(tick, i) in ggcPlot.xTicks" :key="`gx${i}`" :x1="tick.x" :y1="GGC.top" :x2="tick.x" :y2="GGC.H - GGC.bottom" class="pn-grid" />
              <path id="pn-ggc" :d="ggcPlot.path" class="pn-curve pn-curve--ggc" fill="none" />
              <circle v-for="(p, i) in ggcPlot.dots" :key="`gd${i}`" :cx="p.x" :cy="p.y" r="3" class="pn-dot" />
              <text v-for="(tick, i) in ggcPlot.yTicks" :key="`gyl${i}`" :x="GGC.left - 7" :y="tick.y + 4" class="pn-tick" text-anchor="end">{{ fmt(tick.value, 0) }}</text>
              <text v-for="(tick, i) in ggcPlot.xTicks" :key="`gxl${i}`" :x="tick.x" :y="GGC.H - 20" class="pn-tick" text-anchor="middle">{{ fmt(tick.value, 0) }}</text>
              <text :x="GGC.left + ggcPlot.plotW / 2" :y="GGC.H - 5" class="pn-ax" text-anchor="middle">{{ t("tools.pinch-lab.labels.axisHeat") }}</text>
              <text :x="13" :y="GGC.top + ggcPlot.plotH / 2" class="pn-ax" text-anchor="middle" :transform="`rotate(-90 13 ${GGC.top + ggcPlot.plotH / 2})`">{{ t("tools.pinch-lab.labels.axisShiftTemp") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.pinch-lab.notes.ggc") }}</p>
          </div>

          <div class="pn-side">
            <h3 class="pn-sub">{{ t("tools.pinch-lab.labels.utilities") }}</h3>
            <dl class="hy-kv pn-kv">
              <dt>{{ t("tools.pinch-lab.labels.minHeating") }}</dt>
              <dd><span id="pn-qh" class="hy-code">{{ fmt(view.result.minHeatingKw, 2) }} kW</span></dd>
              <dt>{{ t("tools.pinch-lab.labels.minCooling") }}</dt>
              <dd><span id="pn-qc" class="hy-code">{{ fmt(view.result.minCoolingKw, 2) }} kW</span></dd>
              <dt>{{ t("tools.pinch-lab.labels.recovery") }}</dt>
              <dd><span id="pn-recovery" class="hy-code">{{ fmt(view.result.maxRecoveryKw, 2) }} kW</span></dd>
              <dt>{{ t("tools.pinch-lab.labels.hotDuty") }}</dt>
              <dd><span id="pn-duty-hot" class="hy-code">{{ fmt(view.result.hotDutyKw, 2) }} kW</span></dd>
              <dt>{{ t("tools.pinch-lab.labels.coldDuty") }}</dt>
              <dd><span id="pn-duty-cold" class="hy-code">{{ fmt(view.result.coldDutyKw, 2) }} kW</span></dd>
            </dl>
            <h3 class="pn-sub">{{ t("tools.pinch-lab.labels.pinchGroup") }}</h3>
            <dl class="hy-kv pn-kv">
              <dt>{{ t("tools.pinch-lab.labels.pinchHot") }}</dt>
              <dd><span id="pn-pinch-hot" class="hy-code">{{ fmt(view.result.pinchHotC, 2) }} °C</span></dd>
              <dt>{{ t("tools.pinch-lab.labels.pinchCold") }}</dt>
              <dd><span id="pn-pinch-cold" class="hy-code">{{ fmt(view.result.pinchColdC, 2) }} °C</span></dd>
              <dt>{{ t("tools.pinch-lab.labels.intervalCount") }}</dt>
              <dd><span id="pn-interval-count" class="hy-code">{{ view.result.intervals.length }}</span></dd>
            </dl>
            <p v-if="view.result.multiplePinch" id="pn-multi" class="hy-note">{{ t("tools.pinch-lab.notes.multiple") }}</p>
            <p class="hy-note">{{ t("tools.pinch-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.pn-mono {
  font-family: var(--hy-mono);
}
.pn-editors {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: flex-end;
  margin-bottom: 10px;
}
.pn-editor {
  flex: 1 1 240px;
  min-width: 200px;
}
.pn-editor label,
.pn-dt label {
  display: block;
  font-size: 12.5px;
  color: var(--hy-muted);
  margin-bottom: 4px;
}
.pn-editor textarea {
  width: 100%;
  resize: vertical;
  line-height: 1.5;
}
.pn-dt {
  flex: 0 0 118px;
}
.pn-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.pn-main {
  flex: 1 1 470px;
  min-width: 280px;
}
.pn-side {
  flex: 0 0 250px;
  min-width: 220px;
}
.pn-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.pn-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.pn-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.pn-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.pn-curve {
  stroke-width: 2.3;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.pn-curve--hot {
  stroke: #dc2626;
}
.pn-curve--cold {
  stroke: #2563eb;
}
.pn-curve--ggc {
  stroke: #7c3aed;
}
.pn-pinch {
  stroke-width: 1.1;
  stroke-dasharray: 5 4;
}
.pn-pinch--hot {
  stroke: #f87171;
}
.pn-pinch--cold {
  stroke: #60a5fa;
}
.pn-dot {
  fill: #7c3aed;
  stroke: var(--hy-surface);
  stroke-width: 0.8;
}
.pn-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.pn-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.pn-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
}
.pn-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.pn-swatch {
  width: 14px;
  height: 4px;
  border-radius: 2px;
  display: inline-block;
}
.pn-swatch--hot {
  background: #dc2626;
}
.pn-swatch--cold {
  background: #2563eb;
}
.pn-swatch--ggc {
  background: #7c3aed;
}
.pn-swatch--pinch {
  background: repeating-linear-gradient(90deg, #94a3b8 0 4px, transparent 4px 7px);
}
.pn-kv {
  min-width: 0;
  margin: 0 0 10px;
}
.pn-kv dt,
.pn-kv dd {
  white-space: nowrap;
}
@media (max-width: 560px) {
  .pn-layout {
    flex-direction: column;
  }
  .pn-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
