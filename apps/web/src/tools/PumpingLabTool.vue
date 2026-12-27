<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solvePumping, type PumpingInput, type PumpingResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface PuPreset {
  key: "standard" | "lowK" | "early" | "leaky";
  tt: string;
  ss: string;
  qq: string;
  rr: string;
  time: string;
}

const PRESETS: PuPreset[] = [
  { key: "standard", tt: "100", ss: "0.0001", qq: "500", rr: "50", time: "1" },
  { key: "lowK", tt: "20", ss: "0.0005", qq: "300", rr: "30", time: "2" },
  { key: "early", tt: "200", ss: "0.0001", qq: "800", rr: "80", time: "0.2" },
  { key: "leaky", tt: "50", ss: "0.01", qq: "400", rr: "20", time: "0.05" },
];

const tInput = ref(PRESETS[0]!.tt);
const sInput = ref(PRESETS[0]!.ss);
const qInput = ref(PRESETS[0]!.qq);
const rInput = ref(PRESETS[0]!.rr);
const timeInput = ref(PRESETS[0]!.time);

function applyPreset(p: PuPreset): void {
  tInput.value = p.tt;
  sInput.value = p.ss;
  qInput.value = p.qq;
  rInput.value = p.rr;
  timeInput.value = p.time;
}

const activePreset = computed(() => {
  const m = PRESETS.find(
    (p) =>
      p.tt === tInput.value.trim() &&
      p.ss === sInput.value.trim() &&
      p.qq === qInput.value.trim() &&
      p.rr === rInput.value.trim() &&
      p.time === timeInput.value.trim(),
  );
  return m?.key ?? "";
});

function readNumber(text: string): number | null {
  const v = text.trim();
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function fmt(value: number | null, digits = 3): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

function fmtSci(value: number, digits = 3): string {
  if (!Number.isFinite(value)) return "—";
  if (value !== 0 && Math.abs(value) < 0.001) return value.toExponential(digits);
  return value.toFixed(6);
}

function fmtSig(value: number, digits = 4): string {
  if (!Number.isFinite(value)) return "—";
  if (value === 0) return "0";
  const abs = Math.abs(value);
  if (abs >= 100) return value.toFixed(1);
  if (abs >= 1) return value.toFixed(digits - 1);
  if (abs >= 0.001) return value.toFixed(digits + 1);
  return value.toExponential(2);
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

const view = computed<{ result: PumpingResult | null; error: string }>(() => {
  const nums = [
    readNumber(tInput.value),
    readNumber(sInput.value),
    readNumber(qInput.value),
    readNumber(rInput.value),
    readNumber(timeInput.value),
  ];
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.pumping-lab.invalid") };
  try {
    const [transmissivityM2d, storativity, pumpingRateM3d, distanceM, timeD] = nums as number[];
    const input: PumpingInput = {
      transmissivityM2d: transmissivityM2d!,
      storativity: storativity!,
      pumpingRateM3d: pumpingRateM3d!,
      distanceM: distanceM!,
      timeD: timeD!,
    };
    return { result: solvePumping(input), error: "" };
  } catch {
    return { result: null, error: t("tools.pumping-lab.invalid") };
  }
});

const CHART = { W: 540, H: 270, left: 52, right: 16, top: 16, bottom: 40 };

const plot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = CHART.W - CHART.left - CHART.right;
  const plotH = CHART.H - CHART.top - CHART.bottom;
  const first = r.curve[0]!;
  const last = r.curve[r.curve.length - 1]!;
  const xMin = Math.log10(first.tD);
  const xMax = Math.log10(last.tD);
  let yMax = 0;
  for (const p of r.curve) yMax = Math.max(yMax, p.sM);
  for (const p of r.fit.points) yMax = Math.max(yMax, p.sM, r.fit.slopeM * Math.log10(p.tD) + r.fit.intercept);
  yMax *= 1.1;
  const xOf = (lgT: number): number => CHART.left + ((lgT - xMin) / (xMax - xMin)) * plotW;
  const yOf = (s: number): number => CHART.top + ((yMax - s) / yMax) * plotH;
  let d = "";
  r.curve.forEach((p, i) => {
    d += `${i === 0 ? "M" : "L"}${xOf(Math.log10(p.tD)).toFixed(2)},${yOf(p.sM).toFixed(2)}`;
  });
  // Jacob 拟合直线（按观测点对数时间范围绘制，外延到覆盖当前时间）
  const lgStart = Math.log10(r.fit.points[0]!.tD);
  const lgEnd = Math.log10(r.fit.points[r.fit.points.length - 1]!.tD);
  const fitLine = {
    x1: xOf(lgStart),
    y1: yOf(r.fit.slopeM * lgStart + r.fit.intercept),
    x2: xOf(lgEnd),
    y2: yOf(r.fit.slopeM * lgEnd + r.fit.intercept),
  };
  return {
    d,
    fitLine,
    points: r.fit.points.map((p) => ({ x: xOf(Math.log10(p.tD)), y: yOf(p.sM) })),
    curX: xOf(Math.log10(r.input.timeD)),
    curY: yOf(r.drawdownM),
    xTicks: niceTicks(xMin, xMax, 5).map((v) => ({ v, x: xOf(v) })),
    yTicks: niceTicks(0, yMax, 4).map((v) => ({ v, y: yOf(v) })),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.pumping-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`pu-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.pumping-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.pumping-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="pu-t">{{ t("tools.pumping-lab.fields.transmissivity") }}</label>
          <input id="pu-t" v-model="tInput" class="hy-input pu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pu-s">{{ t("tools.pumping-lab.fields.storativity") }}</label>
          <input id="pu-s" v-model="sInput" class="hy-input pu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pu-q">{{ t("tools.pumping-lab.fields.pumpingRate") }}</label>
          <input id="pu-q" v-model="qInput" class="hy-input pu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pu-r">{{ t("tools.pumping-lab.fields.distance") }}</label>
          <input id="pu-r" v-model="rInput" class="hy-input pu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pu-time">{{ t("tools.pumping-lab.fields.time") }}</label>
          <input id="pu-time" v-model="timeInput" class="hy-input pu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="pu-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && plot">
        <div class="pu-layout">
          <div class="pu-main">
            <div class="pu-chart-head">
              <span class="pu-sub">{{ t("tools.pumping-lab.labels.chartCurve") }}</span>
              <span class="pu-legend">
                <span><i class="pu-swatch" />{{ t("tools.pumping-lab.labels.legendTheis") }}</span>
                <span><i class="pu-swatch pu-swatch--fit" />{{ t("tools.pumping-lab.labels.legendFit") }}</span>
                <span><i class="pu-dot" />{{ t("tools.pumping-lab.labels.legendObs") }}</span>
                <span><i class="pu-dot pu-dot--cur" />{{ t("tools.pumping-lab.labels.legendCur") }}</span>
              </span>
            </div>
            <svg id="pu-svg-curve" class="pu-svg" :viewBox="`0 0 ${CHART.W} ${CHART.H}`" role="img" :aria-label="t('tools.pumping-lab.labels.chartCurve')">
              <line v-for="(tick, i) in plot.yTicks" :key="`py${i}`" :x1="CHART.left" :y1="tick.y" :x2="CHART.W - CHART.right" :y2="tick.y" class="pu-grid" />
              <line v-for="(tick, i) in plot.xTicks" :key="`px${i}`" :x1="tick.x" :y1="CHART.top" :x2="tick.x" :y2="CHART.H - CHART.bottom" class="pu-grid" />
              <path id="pu-path-curve" :d="plot.d" class="pu-curve" fill="none" />
              <line id="pu-line-fit" :x1="plot.fitLine.x1" :y1="plot.fitLine.y1" :x2="plot.fitLine.x2" :y2="plot.fitLine.y2" class="pu-fit" />
              <circle v-for="(p, i) in plot.points" :key="`po${i}`" :cx="p.x" :cy="p.y" r="2.6" class="pu-obs" />
              <line :x1="plot.curX" :y1="CHART.top" :x2="plot.curX" :y2="CHART.H - CHART.bottom" class="pu-mark" />
              <circle :cx="plot.curX" :cy="plot.curY" r="4" class="pu-cur" />
              <text v-for="(tick, i) in plot.yTicks" :key="`pyl${i}`" :x="CHART.left - 7" :y="tick.y + 3" class="pu-tick" text-anchor="end">{{ fmt(tick.v, 1) }}</text>
              <text v-for="(tick, i) in plot.xTicks" :key="`pxl${i}`" :x="tick.x" :y="CHART.H - 20" class="pu-tick" text-anchor="middle">{{ fmt(tick.v, tick.v % 1 === 0 ? 0 : 1) }}</text>
              <text :x="CHART.left + plot.plotW / 2" :y="CHART.H - 4" class="pu-ax" text-anchor="middle">{{ t("tools.pumping-lab.labels.axisLgTime") }}</text>
              <text :x="13" :y="CHART.top + plot.plotH / 2" class="pu-ax" text-anchor="middle" :transform="`rotate(-90 13 ${CHART.top + plot.plotH / 2})`">{{ t("tools.pumping-lab.labels.axisDrawdown") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.pumping-lab.notes.curve") }}</p>
            <p class="hy-note">{{ t("tools.pumping-lab.notes.readout") }}</p>
          </div>

          <div class="pu-side">
            <h3 class="pu-sub">{{ t("tools.pumping-lab.labels.groupNow") }}</h3>
            <dl class="hy-kv pu-kv">
              <dt>u</dt>
              <dd><span id="pu-u" class="hy-code">{{ view.result.u.toPrecision(4) }}</span></dd>
              <dt>{{ t("tools.pumping-lab.labels.wellFn") }}</dt>
              <dd><span id="pu-w" class="hy-code">{{ fmt(view.result.wellFunction, 4) }}</span></dd>
              <dt>{{ t("tools.pumping-lab.labels.drawdown") }}</dt>
              <dd><span id="pu-draw" class="hy-code">{{ fmt(view.result.drawdownM, 3) }} m</span></dd>
              <dt>{{ t("tools.pumping-lab.labels.jacobS") }}</dt>
              <dd><span id="pu-sj" class="hy-code">{{ fmt(view.result.jacobDrawdownM, 3) }} m</span></dd>
              <dt>{{ t("tools.pumping-lab.labels.jacobErr") }}</dt>
              <dd><span id="pu-je" class="hy-code">{{ fmt(view.result.jacobErrPct, 3) }}%</span></dd>
            </dl>

            <h3 class="pu-sub">{{ t("tools.pumping-lab.labels.groupTheory") }}</h3>
            <dl class="hy-kv pu-kv">
              <dt>{{ t("tools.pumping-lab.labels.theorySlope") }}</dt>
              <dd><span id="pu-slope" class="hy-code">{{ fmt(view.result.jacobSlope, 4) }} m</span></dd>
              <dt>{{ t("tools.pumping-lab.labels.theoryT0") }}</dt>
              <dd><span id="pu-t0" class="hy-code">{{ fmtSig(view.result.jacobT0D, 3) }} d</span></dd>
            </dl>

            <h3 class="pu-sub">{{ t("tools.pumping-lab.labels.groupFit") }}</h3>
            <dl class="hy-kv pu-kv">
              <dt>{{ t("tools.pumping-lab.labels.tFit") }}</dt>
              <dd><span id="pu-tfit" class="hy-code">{{ fmt(view.result.fit.tFit, 2) }} m²/d</span></dd>
              <dt>{{ t("tools.pumping-lab.labels.sFit") }}</dt>
              <dd><span id="pu-sfit" class="hy-code">{{ fmtSci(view.result.fit.sFit, 3) }}</span></dd>
              <dt>R²</dt>
              <dd><span id="pu-r2" class="hy-code">{{ fmt(view.result.fit.r2, 5) }}</span></dd>
              <dt>{{ t("tools.pumping-lab.labels.tErr") }}</dt>
              <dd><span id="pu-terr" class="hy-code">{{ fmt(view.result.fit.tErrPct, 3) }}%</span></dd>
              <dt>{{ t("tools.pumping-lab.labels.sErr") }}</dt>
              <dd><span id="pu-serr" class="hy-code">{{ fmt(view.result.fit.sErrPct, 3) }}%</span></dd>
              <dt>{{ t("tools.pumping-lab.labels.fitSlope") }}</dt>
              <dd><span id="pu-fslope" class="hy-code">{{ fmt(view.result.fit.slopeM, 4) }} m</span></dd>
            </dl>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.pu-mono {
  font-family: var(--hy-mono);
}
.pu-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
  margin-top: 6px;
}
.pu-main {
  flex: 1 1 440px;
  min-width: 270px;
}
.pu-side {
  flex: 0 0 252px;
  min-width: 220px;
}
.pu-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 4px 0 5px;
}
.pu-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 10px 0 4px;
}
.pu-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.pu-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.pu-curve {
  stroke: #2563eb;
  stroke-width: 2;
  stroke-linejoin: round;
}
.pu-fit {
  stroke: #059669;
  stroke-width: 1.6;
  stroke-dasharray: 6 4;
}
.pu-obs {
  fill: #059669;
  opacity: 0.85;
}
.pu-mark {
  stroke: #f59e0b;
  stroke-width: 1.2;
  stroke-dasharray: 4 3;
}
.pu-cur {
  fill: #f59e0b;
  stroke: #92400e;
  stroke-width: 1.2;
}
.pu-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.pu-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.pu-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.pu-swatch {
  display: inline-block;
  width: 15px;
  height: 3px;
  background: #2563eb;
  border-radius: 2px;
  margin-right: 4px;
  vertical-align: middle;
}
.pu-swatch--fit {
  background: repeating-linear-gradient(90deg, #059669 0 4px, transparent 4px 7px);
}
.pu-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #059669;
  margin-right: 4px;
  vertical-align: middle;
}
.pu-dot--cur {
  background: #f59e0b;
  border: 1px solid #92400e;
  box-sizing: border-box;
}
.pu-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.pu-kv dt {
  font-size: 12.5px;
}
.pu-kv dd {
  font-size: 13px;
}
.pu-kv dt,
.pu-kv dd {
  white-space: nowrap;
}
</style>
