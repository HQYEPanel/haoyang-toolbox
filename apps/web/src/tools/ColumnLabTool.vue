<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  COLUMN_CURVES,
  solveColumn,
  type ColumnCurve,
  type ColumnInput,
  type ColumnResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

interface ClPreset {
  key: "std" | "beam" | "slender" | "stocky";
  curve: ColumnCurve;
  a: string;
  i: string;
  l: string;
  fy: string;
  e: string;
  n: string;
  m: string;
  w: string;
  beta: string;
}

const PRESETS: ClPreset[] = [
  { key: "std", curve: "b", a: "40", i: "60", l: "6", fy: "235", e: "206", n: "300", m: "0", w: "400", beta: "1" },
  { key: "beam", curve: "c", a: "60", i: "80", l: "8", fy: "345", e: "206", n: "450", m: "70", w: "900", beta: "1" },
  { key: "slender", curve: "a", a: "50", i: "45", l: "12", fy: "235", e: "206", n: "150", m: "20", w: "450", beta: "0.85" },
  { key: "stocky", curve: "d", a: "80", i: "90", l: "3", fy: "355", e: "206", n: "1200", m: "50", w: "1000", beta: "0.65" },
];

const CURVE_COLORS: Record<ColumnCurve, string> = { a: "#059669", b: "#2563eb", c: "#f59e0b", d: "#dc2626" };

const curve = ref<ColumnCurve>(PRESETS[0]!.curve);
const aInput = ref(PRESETS[0]!.a);
const iInput = ref(PRESETS[0]!.i);
const lInput = ref(PRESETS[0]!.l);
const fyInput = ref(PRESETS[0]!.fy);
const eInput = ref(PRESETS[0]!.e);
const nInput = ref(PRESETS[0]!.n);
const mInput = ref(PRESETS[0]!.m);
const wInput = ref(PRESETS[0]!.w);
const betaInput = ref(PRESETS[0]!.beta);

function applyPreset(p: ClPreset): void {
  curve.value = p.curve;
  aInput.value = p.a;
  iInput.value = p.i;
  lInput.value = p.l;
  fyInput.value = p.fy;
  eInput.value = p.e;
  nInput.value = p.n;
  mInput.value = p.m;
  wInput.value = p.w;
  betaInput.value = p.beta;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.curve === curve.value &&
      p.a === aInput.value.trim() &&
      p.i === iInput.value.trim() &&
      p.l === lInput.value.trim() &&
      p.fy === fyInput.value.trim() &&
      p.e === eInput.value.trim() &&
      p.n === nInput.value.trim() &&
      p.m === mInput.value.trim() &&
      p.w === wInput.value.trim() &&
      p.beta === betaInput.value.trim(),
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

const view = computed<{ result: ColumnResult | null; error: string }>(() => {
  const nums = [
    readNumber(aInput.value),
    readNumber(iInput.value),
    readNumber(lInput.value),
    readNumber(fyInput.value),
    readNumber(eInput.value),
    readNumber(nInput.value),
    readNumber(mInput.value),
    readNumber(wInput.value),
    readNumber(betaInput.value),
  ];
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.column-lab.invalid") };
  try {
    const [areaCm2, gyrationMm, lengthM, fyMpa, eGpa, axialKn, momentKnm, modulusCm3, betaM] = nums as number[];
    const input: ColumnInput = {
      curve: curve.value,
      areaCm2: areaCm2!,
      gyrationMm: gyrationMm!,
      lengthM: lengthM!,
      fyMpa: fyMpa!,
      eGpa: eGpa!,
      axialKn: axialKn!,
      momentKnm: momentKnm!,
      modulusCm3: modulusCm3!,
      betaM: betaM!,
    };
    return { result: solveColumn(input), error: "" };
  } catch {
    return { result: null, error: t("tools.column-lab.invalid") };
  }
});

const CURVES = { W: 540, H: 280, left: 54, right: 18, top: 18, bottom: 42 };

const curvePlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = CURVES.W - CURVES.left - CURVES.right;
  const plotH = CURVES.H - CURVES.top - CURVES.bottom;
  const xOf = (lb: number): number => CURVES.left + (lb / 3) * plotW;
  const yOf = (chi: number): number => CURVES.top + (1 - chi / 1.05) * plotH;
  const paths = r.curves.map((c) => ({
    curve: c.curve,
    color: CURVE_COLORS[c.curve],
    d: c.points
      .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.lambdaBar).toFixed(2)},${yOf(p.chi).toFixed(2)}`)
      .join(""),
  }));
  return {
    paths,
    dotX: xOf(Math.min(3, Math.max(0, r.lambdaBar))),
    dotY: yOf(r.chi),
    xTicks: [0, 0.5, 1, 1.5, 2, 2.5, 3].map((v) => ({ v, x: xOf(v) })),
    yTicks: [0, 0.25, 0.5, 0.75, 1].map((v) => ({ v, y: yOf(v) })),
    plotW,
    plotH,
  };
});

const INTER = { W: 540, H: 280, left: 54, right: 18, top: 18, bottom: 42 };

const interPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = INTER.W - INTER.left - INTER.right;
  const plotH = INTER.H - INTER.top - INTER.bottom;
  const xMax = Math.max(r.interactionCurve[0]?.momentKnm ?? 0, r.input.momentKnm, 1) * 1.1;
  const yMax = Math.max(r.nbKn, r.input.axialKn, 1) * 1.08;
  const xOf = (m: number): number => INTER.left + (m / xMax) * plotW;
  const yOf = (n: number): number => INTER.top + (1 - n / yMax) * plotH;
  const path = r.interactionCurve
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.momentKnm).toFixed(2)},${yOf(p.axialKn).toFixed(2)}`)
    .join("");
  return {
    path,
    dotX: xOf(r.input.momentKnm),
    dotY: yOf(r.input.axialKn),
    xTicks: niceTicks(0, xMax, 4).map((v) => ({ v, x: xOf(v) })),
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
        <h2>{{ t("tools.column-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`cl-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.column-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.column-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="cl-curve">{{ t("tools.column-lab.fields.curve") }}</label>
          <select id="cl-curve" v-model="curve" class="hy-input cl-mono">
            <option v-for="c in COLUMN_CURVES" :key="c" :value="c">{{ t(`tools.column-lab.curves.${c}`) }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cl-a">{{ t("tools.column-lab.fields.areaCm2") }}</label>
          <input id="cl-a" v-model="aInput" class="hy-input cl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cl-i">{{ t("tools.column-lab.fields.gyrationMm") }}</label>
          <input id="cl-i" v-model="iInput" class="hy-input cl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cl-l">{{ t("tools.column-lab.fields.lengthM") }}</label>
          <input id="cl-l" v-model="lInput" class="hy-input cl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cl-fy">{{ t("tools.column-lab.fields.fyMpa") }}</label>
          <input id="cl-fy" v-model="fyInput" class="hy-input cl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cl-e">{{ t("tools.column-lab.fields.eGpa") }}</label>
          <input id="cl-e" v-model="eInput" class="hy-input cl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cl-n">{{ t("tools.column-lab.fields.axialKn") }}</label>
          <input id="cl-n" v-model="nInput" class="hy-input cl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cl-m">{{ t("tools.column-lab.fields.momentKnm") }}</label>
          <input id="cl-m" v-model="mInput" class="hy-input cl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cl-w">{{ t("tools.column-lab.fields.modulusCm3") }}</label>
          <input id="cl-w" v-model="wInput" class="hy-input cl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cl-beta">{{ t("tools.column-lab.fields.betaM") }}</label>
          <input id="cl-beta" v-model="betaInput" class="hy-input cl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="cl-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && curvePlot && interPlot">
        <div class="cl-layout">
          <div class="cl-main">
            <div class="cl-chart-head">
              <span class="cl-sub">{{ t("tools.column-lab.labels.chartCurves") }}</span>
              <span class="cl-legend">
                <span v-for="c in COLUMN_CURVES" :key="c">
                  <i class="cl-swatch" :style="{ background: CURVE_COLORS[c] }" />{{ t(`tools.column-lab.curves.${c}`) }}
                </span>
                <span><i class="cl-dot-legend" />{{ t("tools.column-lab.labels.legendCurrent") }}</span>
              </span>
            </div>
            <svg id="cl-svg-curves" class="cl-svg" :viewBox="`0 0 ${CURVES.W} ${CURVES.H}`" role="img" :aria-label="t('tools.column-lab.labels.chartCurves')">
              <line v-for="(tick, i) in curvePlot.yTicks" :key="`cy${i}`" :x1="CURVES.left" :y1="tick.y" :x2="CURVES.W - CURVES.right" :y2="tick.y" class="cl-grid" />
              <line v-for="(tick, i) in curvePlot.xTicks" :key="`cx${i}`" :x1="tick.x" :y1="CURVES.top" :x2="tick.x" :y2="CURVES.H - CURVES.bottom" class="cl-grid" />
              <path v-for="line in curvePlot.paths" :id="`cl-path-${line.curve}`" :key="line.curve" :d="line.d" class="cl-curve" :stroke="line.color" fill="none" />
              <line :x1="curvePlot.dotX" :y1="CURVES.top" :x2="curvePlot.dotX" :y2="CURVES.H - CURVES.bottom" class="cl-mark" />
              <circle id="cl-dot-curve" :cx="curvePlot.dotX" :cy="curvePlot.dotY" r="4.5" class="cl-dot" />
              <text v-for="(tick, i) in curvePlot.yTicks" :key="`cyl${i}`" :x="CURVES.left - 8" :y="tick.y + 4" class="cl-tick" text-anchor="end">{{ tick.v }}</text>
              <text v-for="(tick, i) in curvePlot.xTicks" :key="`cxl${i}`" :x="tick.x" :y="CURVES.H - 22" class="cl-tick" text-anchor="middle">{{ tick.v }}</text>
              <text :x="CURVES.left + curvePlot.plotW / 2" :y="CURVES.H - 5" class="cl-ax" text-anchor="middle">{{ t("tools.column-lab.labels.axisLambda") }}</text>
              <text :x="14" :y="CURVES.top + curvePlot.plotH / 2" class="cl-ax" text-anchor="middle" :transform="`rotate(-90 14 ${CURVES.top + curvePlot.plotH / 2})`">{{ t("tools.column-lab.labels.axisChi") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.column-lab.notes.curves") }}</p>

            <div class="cl-chart-head">
              <span class="cl-sub">{{ t("tools.column-lab.labels.chartInteract") }}</span>
              <span class="cl-legend">
                <span><i class="cl-swatch cl-swatch--env" />{{ t("tools.column-lab.labels.legendEnvelope") }}</span>
                <span><i class="cl-dot-legend" />{{ t("tools.column-lab.labels.legendCurrent") }}</span>
              </span>
            </div>
            <svg id="cl-svg-interact" class="cl-svg" :viewBox="`0 0 ${INTER.W} ${INTER.H}`" role="img" :aria-label="t('tools.column-lab.labels.chartInteract')">
              <line v-for="(tick, i) in interPlot.yTicks" :key="`iy${i}`" :x1="INTER.left" :y1="tick.y" :x2="INTER.W - INTER.right" :y2="tick.y" class="cl-grid" />
              <line v-for="(tick, i) in interPlot.xTicks" :key="`ix${i}`" :x1="tick.x" :y1="INTER.top" :x2="tick.x" :y2="INTER.H - INTER.bottom" class="cl-grid" />
              <path id="cl-path-interact" :d="interPlot.path" class="cl-curve" stroke="#2563eb" fill="none" />
              <line :x1="INTER.left" :y1="interPlot.dotY" :x2="interPlot.dotX" :y2="interPlot.dotY" class="cl-mark" />
              <line :x1="interPlot.dotX" :y1="interPlot.dotY" :x2="interPlot.dotX" :y2="INTER.H - INTER.bottom" class="cl-mark" />
              <circle id="cl-dot-interact" :cx="interPlot.dotX" :cy="interPlot.dotY" r="4.5" :class="view.result.passes ? 'cl-dot--ok' : 'cl-dot--bad'" />
              <text v-for="(tick, i) in interPlot.yTicks" :key="`iyl${i}`" :x="INTER.left - 8" :y="tick.y + 4" class="cl-tick" text-anchor="end">{{ fmt(tick.v, 0) }}</text>
              <text v-for="(tick, i) in interPlot.xTicks" :key="`ixl${i}`" :x="tick.x" :y="INTER.H - 22" class="cl-tick" text-anchor="middle">{{ fmt(tick.v, tick.v < 10 ? 1 : 0) }}</text>
              <text :x="INTER.left + interPlot.plotW / 2" :y="INTER.H - 5" class="cl-ax" text-anchor="middle">{{ t("tools.column-lab.labels.axisMoment") }}</text>
              <text :x="14" :y="INTER.top + interPlot.plotH / 2" class="cl-ax" text-anchor="middle" :transform="`rotate(-90 14 ${INTER.top + interPlot.plotH / 2})`">{{ t("tools.column-lab.labels.axisAxial") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.column-lab.notes.interact") }}</p>
          </div>

          <div class="cl-side">
            <h3 class="cl-sub">{{ t("tools.column-lab.labels.groupSection") }}</h3>
            <dl class="hy-kv cl-kv">
              <dt>{{ t("tools.column-lab.labels.slenderness") }}</dt>
              <dd><span id="cl-lambda" class="hy-code">{{ fmt(view.result.slenderness, 2) }}</span></dd>
              <dt>{{ t("tools.column-lab.labels.lambdaBar") }}</dt>
              <dd><span id="cl-lambdabar" class="hy-code">{{ fmt(view.result.lambdaBar, 4) }}</span></dd>
              <dt>{{ t("tools.column-lab.labels.chi") }}</dt>
              <dd><span id="cl-chi" class="hy-code">{{ fmt(view.result.chi, 5) }}</span></dd>
              <dt>{{ t("tools.column-lab.labels.nb") }}</dt>
              <dd><span id="cl-nb" class="hy-code">{{ fmt(view.result.nbKn, 2) }} kN</span></dd>
              <dt>{{ t("tools.column-lab.labels.ncr") }}</dt>
              <dd><span id="cl-ncr" class="hy-code">{{ fmt(view.result.ncrKn, 2) }} kN</span></dd>
              <dt>{{ t("tools.column-lab.labels.nex") }}</dt>
              <dd><span id="cl-nex" class="hy-code">{{ fmt(view.result.nexPrimeKn, 2) }} kN</span></dd>
            </dl>
            <h3 class="cl-sub">{{ t("tools.column-lab.labels.groupCheck") }}</h3>
            <dl class="hy-kv cl-kv">
              <dt>{{ t("tools.column-lab.labels.axialUtil") }}</dt>
              <dd><span id="cl-ax" class="hy-code">{{ fmt(view.result.axialUtil, 4) }}</span></dd>
              <dt>{{ t("tools.column-lab.labels.momentUtil") }}</dt>
              <dd><span id="cl-mo" class="hy-code">{{ Number.isFinite(view.result.momentUtil) ? fmt(view.result.momentUtil, 4) : "—" }}</span></dd>
              <dt>{{ t("tools.column-lab.labels.totalUtil") }}</dt>
              <dd><span id="cl-tot" class="hy-code">{{ Number.isFinite(view.result.totalUtil) ? fmt(view.result.totalUtil, 4) : "—" }}</span></dd>
              <dt>{{ t("tools.column-lab.labels.status") }}</dt>
              <dd>
                <span id="cl-status" class="hy-code" :class="view.result.passes ? 'cl-ok' : 'cl-bad'">
                  {{ t(view.result.passes ? "tools.column-lab.labels.pass" : "tools.column-lab.labels.fail") }}
                </span>
              </dd>
            </dl>
            <p v-if="!view.result.passes" id="cl-fail-note" class="hy-note cl-warn">{{ t("tools.column-lab.notes.fail") }}</p>
            <p class="hy-note">{{ t("tools.column-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.cl-mono {
  font-family: var(--hy-mono);
}
.cl-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.cl-main {
  flex: 1 1 460px;
  min-width: 280px;
}
.cl-side {
  flex: 0 0 240px;
  min-width: 212px;
}
.cl-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.cl-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.cl-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.cl-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.cl-curve {
  stroke-width: 2;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.cl-mark {
  stroke: #57534e;
  stroke-width: 1;
  stroke-dasharray: 4 3;
  opacity: 0.75;
}
.cl-dot {
  fill: #111827;
  stroke: #fff;
  stroke-width: 1.3;
}
.cl-dot--ok {
  fill: #059669;
  stroke: #fff;
  stroke-width: 1.3;
}
.cl-dot--bad {
  fill: #dc2626;
  stroke: #fff;
  stroke-width: 1.3;
}
.cl-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.cl-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.cl-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.cl-swatch {
  display: inline-block;
  width: 13px;
  height: 3px;
  margin-right: 4px;
  vertical-align: middle;
  border-radius: 2px;
}
.cl-swatch--env {
  background: #2563eb;
}
.cl-dot-legend {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-right: 4px;
  border-radius: 50%;
  background: #111827;
  vertical-align: middle;
}
.cl-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.cl-kv dt {
  font-size: 12.5px;
}
.cl-kv dd {
  font-size: 13px;
}
.cl-kv dt,
.cl-kv dd {
  white-space: nowrap;
}
.cl-ok {
  color: #047857;
}
.cl-bad {
  color: #b91c1c;
}
.cl-warn {
  color: #b45309;
}
</style>
