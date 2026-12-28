<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solveObserver, type ObserverInput, type ObserverResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface ObPreset {
  key: "standard" | "oscillator" | "unstable" | "partial";
  a11: string;
  a12: string;
  a21: string;
  a22: string;
  b1: string;
  b2: string;
  c1: string;
  c2: string;
  p1: string;
  p2: string;
}

const PRESETS: ObPreset[] = [
  { key: "standard", a11: "0", a12: "1", a21: "-2", a22: "-3", b1: "0", b2: "1", c1: "1", c2: "0", p1: "-4", p2: "-5" },
  { key: "oscillator", a11: "0", a12: "1", a21: "-4", a22: "0", b1: "0", b2: "1", c1: "1", c2: "0", p1: "-3", p2: "-3" },
  { key: "unstable", a11: "0", a12: "1", a21: "1", a22: "0.5", b1: "0", b2: "1", c1: "1", c2: "0", p1: "-3", p2: "-4" },
  { key: "partial", a11: "0", a12: "1", a21: "-4", a22: "-1", b1: "0", b2: "1", c1: "1", c2: "1", p1: "-4", p2: "-5" },
];

const a11 = ref(PRESETS[0]!.a11);
const a12 = ref(PRESETS[0]!.a12);
const a21 = ref(PRESETS[0]!.a21);
const a22 = ref(PRESETS[0]!.a22);
const b1 = ref(PRESETS[0]!.b1);
const b2 = ref(PRESETS[0]!.b2);
const c1 = ref(PRESETS[0]!.c1);
const c2 = ref(PRESETS[0]!.c2);
const p1 = ref(PRESETS[0]!.p1);
const p2 = ref(PRESETS[0]!.p2);

function applyPreset(p: ObPreset): void {
  a11.value = p.a11;
  a12.value = p.a12;
  a21.value = p.a21;
  a22.value = p.a22;
  b1.value = p.b1;
  b2.value = p.b2;
  c1.value = p.c1;
  c2.value = p.c2;
  p1.value = p.p1;
  p2.value = p.p2;
}

const activePreset = computed(() => {
  const m = PRESETS.find(
    (p) =>
      p.a11 === a11.value.trim() &&
      p.a12 === a12.value.trim() &&
      p.a21 === a21.value.trim() &&
      p.a22 === a22.value.trim() &&
      p.b1 === b1.value.trim() &&
      p.b2 === b2.value.trim() &&
      p.c1 === c1.value.trim() &&
      p.c2 === c2.value.trim() &&
      p.p1 === p1.value.trim() &&
      p.p2 === p2.value.trim(),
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

function polesText(poles: { re: number; im: number }[]): string {
  if (!poles.length) return "—";
  const sorted = [...poles].sort((a, b) => a.re - b.re || a.im - b.im);
  const seen = new Set<string>();
  const parts: string[] = [];
  for (const p of sorted) {
    const im = Math.abs(p.im);
    const key = im < 1e-6 ? p.re.toFixed(2) : `${p.re.toFixed(2)}±${im.toFixed(2)}j`;
    if (seen.has(key)) continue;
    seen.add(key);
    parts.push(key);
  }
  return parts.join(", ");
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

const view = computed<{ result: ObserverResult | null; error: string }>(() => {
  const nums = [
    readNumber(a11.value),
    readNumber(a12.value),
    readNumber(a21.value),
    readNumber(a22.value),
    readNumber(b1.value),
    readNumber(b2.value),
    readNumber(c1.value),
    readNumber(c2.value),
    readNumber(p1.value),
    readNumber(p2.value),
  ];
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.observer-lab.invalid") };
  try {
    const [va11, va12, va21, va22, vb1, vb2, vc1, vc2, vp1, vp2] = nums as number[];
    const input: ObserverInput = {
      a11: va11!,
      a12: va12!,
      a21: va21!,
      a22: va22!,
      b1: vb1!,
      b2: vb2!,
      c1: vc1!,
      c2: vc2!,
      pole1: vp1!,
      pole2: vp2!,
    };
    return { result: solveObserver(input), error: "" };
  } catch {
    return { result: null, error: t("tools.observer-lab.invalid") };
  }
});

const CH = { W: 540, H: 210, left: 48, right: 14, top: 14, bottom: 32 };

function makePlot(pick: (s: ObserverResult["series"][number]) => [number, number]) {
  return computed(() => {
    const r = view.value.result;
    if (!r) return null;
    const plotW = CH.W - CH.left - CH.right;
    const plotH = CH.H - CH.top - CH.bottom;
    let yMin = Infinity;
    let yMax = -Infinity;
    for (const s of r.series) {
      const [a, b] = pick(s);
      yMin = Math.min(yMin, a, b);
      yMax = Math.max(yMax, a, b);
    }
    const pad = Math.max((yMax - yMin) * 0.12, 0.05);
    yMin -= pad;
    yMax += pad;
    const xOf = (time: number): number => CH.left + (time / r.timeEndS) * plotW;
    const yOf = (v: number): number => CH.top + ((yMax - v) / (yMax - yMin)) * plotH;
    const path = (idx: 0 | 1): string =>
      r.series
        .filter((_, i) => i % 2 === 0)
        .map((s, i) => {
          const v = pick(s)[idx];
          return `${i === 0 ? "M" : "L"}${xOf(s.t).toFixed(2)},${yOf(v).toFixed(2)}`;
        })
        .join(" ");
    return {
      pA: path(0),
      pB: path(1),
      xTicks: niceTicks(0, r.timeEndS, 5).map((v) => ({ v, x: xOf(v) })),
      yTicks: niceTicks(yMin, yMax, 4).map((v) => ({ v, y: yOf(v) })),
      plotW,
      plotH,
      zeroY: yMin < 0 && yMax > 0 ? yOf(0) : null,
    };
  });
}

const outPlot = makePlot((s) => [s.y, s.yhat]);
const statePlot = makePlot((s) => [s.x2, s.x2hat]);
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.observer-lab.name") }}</h2>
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
            {{ t(`tools.observer-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.observer-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="ob-a11">a11</label>
          <input id="ob-a11" v-model="a11" class="hy-input ob-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ob-a12">a12</label>
          <input id="ob-a12" v-model="a12" class="hy-input ob-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ob-a21">a21</label>
          <input id="ob-a21" v-model="a21" class="hy-input ob-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ob-a22">a22</label>
          <input id="ob-a22" v-model="a22" class="hy-input ob-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ob-b1">b1</label>
          <input id="ob-b1" v-model="b1" class="hy-input ob-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ob-b2">b2</label>
          <input id="ob-b2" v-model="b2" class="hy-input ob-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ob-c1">{{ t("tools.observer-lab.fields.c1") }}</label>
          <input id="ob-c1" v-model="c1" class="hy-input ob-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ob-c2">{{ t("tools.observer-lab.fields.c2") }}</label>
          <input id="ob-c2" v-model="c2" class="hy-input ob-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ob-p1">{{ t("tools.observer-lab.fields.pole1") }}</label>
          <input id="ob-p1" v-model="p1" class="hy-input ob-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ob-p2">{{ t("tools.observer-lab.fields.pole2") }}</label>
          <input id="ob-p2" v-model="p2" class="hy-input ob-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="ob-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && outPlot && statePlot">
        <div class="ob-layout">
          <div class="ob-main">
            <div class="ob-chart-head">
              <span class="ob-sub">{{ t("tools.observer-lab.labels.chartOutput") }}</span>
              <span class="ob-legend">
                <span><i class="ob-swatch" />{{ t("tools.observer-lab.labels.legendTrue") }}</span>
                <span><i class="ob-swatch ob-swatch--est" />{{ t("tools.observer-lab.labels.legendEst") }}</span>
              </span>
            </div>
            <svg id="ob-svg-output" class="ob-svg" :viewBox="`0 0 ${CH.W} ${CH.H}`" role="img" :aria-label="t('tools.observer-lab.labels.chartOutput')">
              <line v-for="(tick, i) in outPlot.yTicks" :key="`oy${i}`" :x1="CH.left" :y1="tick.y" :x2="CH.W - CH.right" :y2="tick.y" class="ob-grid" />
              <line v-for="(tick, i) in outPlot.xTicks" :key="`ox${i}`" :x1="tick.x" :y1="CH.top" :x2="tick.x" :y2="CH.H - CH.bottom" class="ob-grid" />
              <path id="ob-path-y" :d="outPlot.pA" class="ob-curve" fill="none" />
              <path id="ob-path-yhat" :d="outPlot.pB" class="ob-curve ob-curve--est" fill="none" />
              <text v-for="(tick, i) in outPlot.yTicks" :key="`oyl${i}`" :x="CH.left - 6" :y="tick.y + 3" class="ob-tick" text-anchor="end">{{ fmt(tick.v, 2) }}</text>
              <text v-for="(tick, i) in outPlot.xTicks" :key="`oxl${i}`" :x="tick.x" :y="CH.H - 16" class="ob-tick" text-anchor="middle">{{ fmt(tick.v, 1) }}</text>
              <text :x="CH.left + outPlot.plotW / 2" :y="CH.H - 2" class="ob-ax" text-anchor="middle">{{ t("tools.observer-lab.labels.axisTime") }}</text>
              <text :x="12" :y="CH.top + outPlot.plotH / 2" class="ob-ax" text-anchor="middle" :transform="`rotate(-90 12 ${CH.top + outPlot.plotH / 2})`">{{ t("tools.observer-lab.labels.axisY") }}</text>
            </svg>

            <div class="ob-chart-head">
              <span class="ob-sub">{{ t("tools.observer-lab.labels.chartState") }}</span>
              <span class="ob-legend">
                <span><i class="ob-swatch" />{{ t("tools.observer-lab.labels.legendTrue") }}</span>
                <span><i class="ob-swatch ob-swatch--est" />{{ t("tools.observer-lab.labels.legendEst") }}</span>
              </span>
            </div>
            <svg id="ob-svg-state" class="ob-svg" :viewBox="`0 0 ${CH.W} ${CH.H}`" role="img" :aria-label="t('tools.observer-lab.labels.chartState')">
              <line v-for="(tick, i) in statePlot.yTicks" :key="`sy${i}`" :x1="CH.left" :y1="tick.y" :x2="CH.W - CH.right" :y2="tick.y" class="ob-grid" />
              <line v-for="(tick, i) in statePlot.xTicks" :key="`sx${i}`" :x1="tick.x" :y1="CH.top" :x2="tick.x" :y2="CH.H - CH.bottom" class="ob-grid" />
              <line v-if="statePlot.zeroY !== null" :x1="CH.left" :y1="statePlot.zeroY" :x2="CH.W - CH.right" :y2="statePlot.zeroY" class="ob-zero" />
              <path id="ob-path-x2" :d="statePlot.pA" class="ob-curve" fill="none" />
              <path id="ob-path-x2hat" :d="statePlot.pB" class="ob-curve ob-curve--est" fill="none" />
              <text v-for="(tick, i) in statePlot.yTicks" :key="`syl${i}`" :x="CH.left - 6" :y="tick.y + 3" class="ob-tick" text-anchor="end">{{ fmt(tick.v, 2) }}</text>
              <text v-for="(tick, i) in statePlot.xTicks" :key="`sxl${i}`" :x="tick.x" :y="CH.H - 16" class="ob-tick" text-anchor="middle">{{ fmt(tick.v, 1) }}</text>
              <text :x="CH.left + statePlot.plotW / 2" :y="CH.H - 2" class="ob-ax" text-anchor="middle">{{ t("tools.observer-lab.labels.axisTime") }}</text>
              <text :x="12" :y="CH.top + statePlot.plotH / 2" class="ob-ax" text-anchor="middle" :transform="`rotate(-90 12 ${CH.top + statePlot.plotH / 2})`">{{ t("tools.observer-lab.labels.axisX2") }}</text>
            </svg>
            <p v-if="!view.result.observable" id="ob-warn" class="hy-note ob-warn">{{ t("tools.observer-lab.notes.unobservable") }}</p>
            <p class="hy-note">{{ t("tools.observer-lab.notes.curves") }}</p>
          </div>

          <div class="ob-side">
            <h3 class="ob-sub">{{ t("tools.observer-lab.labels.groupObservability") }}</h3>
            <dl class="hy-kv ob-kv">
              <dt>{{ t("tools.observer-lab.labels.obsDet") }}</dt>
              <dd><span id="ob-det" class="hy-code">{{ fmt(view.result.observabilityDet, 3) }}</span></dd>
              <dt>{{ t("tools.observer-lab.labels.observable") }}</dt>
              <dd>
                <span id="ob-obs" class="hy-code" :class="view.result.observable ? 'ob-ok' : 'ob-bad'">{{ t(view.result.observable ? "tools.observer-lab.labels.yes" : "tools.observer-lab.labels.no") }}</span>
              </dd>
            </dl>
            <h3 class="ob-sub">{{ t("tools.observer-lab.labels.groupGain") }}</h3>
            <dl class="hy-kv ob-kv">
              <dt>l1</dt>
              <dd><span id="ob-l1" class="hy-code">{{ fmt(view.result.gainL ? view.result.gainL[0] : null, 3) }}</span></dd>
              <dt>l2</dt>
              <dd><span id="ob-l2" class="hy-code">{{ fmt(view.result.gainL ? view.result.gainL[1] : null, 3) }}</span></dd>
              <dt>{{ t("tools.observer-lab.labels.openPoles") }}</dt>
              <dd><span id="ob-op" class="hy-code">{{ polesText(view.result.openPoles) }}</span></dd>
              <dt>{{ t("tools.observer-lab.labels.observerPoles") }}</dt>
              <dd><span id="ob-cp" class="hy-code">{{ polesText(view.result.observerPoles) }}</span></dd>
              <dt>{{ t("tools.observer-lab.labels.charPoly") }}</dt>
              <dd><span id="ob-charc" class="hy-code">{{ view.result.charPoly ? view.result.charPoly.map((v) => fmt(v, 2)).join(", ") : "—" }}</span></dd>
            </dl>
            <h3 class="ob-sub">{{ t("tools.observer-lab.labels.groupError") }}</h3>
            <dl class="hy-kv ob-kv">
              <dt>{{ t("tools.observer-lab.labels.errInitial") }}</dt>
              <dd><span id="ob-e0" class="hy-code">{{ fmt(view.result.initialErrNorm, 3) }}</span></dd>
              <dt>{{ t("tools.observer-lab.labels.errFinal") }}</dt>
              <dd><span id="ob-e1" class="hy-code">{{ fmt(view.result.finalErrNorm, 4) }}</span></dd>
              <dt>{{ t("tools.observer-lab.labels.settle") }}</dt>
              <dd><span id="ob-settle" class="hy-code">{{ fmt(view.result.settleTimeS, 3) }} s</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.observer-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.ob-mono {
  font-family: var(--hy-mono);
}
.ob-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.ob-main {
  flex: 1 1 430px;
  min-width: 270px;
}
.ob-side {
  flex: 0 0 246px;
  min-width: 214px;
}
.ob-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 6px 0 4px;
}
.ob-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 10px 0 4px;
}
.ob-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.ob-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.ob-zero {
  stroke: #a8a29e;
  stroke-width: 1;
}
.ob-curve {
  stroke: #2563eb;
  stroke-width: 2;
  stroke-linejoin: round;
}
.ob-curve--est {
  stroke: #f97316;
  stroke-width: 1.8;
  stroke-dasharray: 5 3;
}
.ob-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.ob-ax {
  font-size: 10px;
  fill: var(--hy-muted);
}
.ob-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.ob-swatch {
  display: inline-block;
  width: 14px;
  height: 3px;
  background: #2563eb;
  border-radius: 2px;
  margin-right: 4px;
  vertical-align: middle;
}
.ob-swatch--est {
  background: repeating-linear-gradient(90deg, #f97316 0 4px, transparent 4px 7px);
}
.ob-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.ob-kv dt {
  font-size: 12.5px;
}
.ob-kv dd {
  font-size: 13px;
}
.ob-kv dt,
.ob-kv dd {
  white-space: nowrap;
}
.ob-ok {
  color: #047857;
}
.ob-bad {
  color: #b91c1c;
}
.ob-warn {
  color: #b45309;
}
</style>
