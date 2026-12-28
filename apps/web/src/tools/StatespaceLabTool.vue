<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solveStateSpace, type StateSpaceInput, type StateSpaceResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface SsPreset {
  key: "standard" | "oscillator" | "unstable" | "servo";
  a11: string;
  a12: string;
  a21: string;
  a22: string;
  b1: string;
  b2: string;
  p1: string;
  p2: string;
}

const PRESETS: SsPreset[] = [
  { key: "standard", a11: "0", a12: "1", a21: "-2", a22: "-3", b1: "0", b2: "1", p1: "-3", p2: "-4" },
  { key: "oscillator", a11: "0", a12: "1", a21: "-4", a22: "0", b1: "0", b2: "1", p1: "-2", p2: "-4" },
  { key: "unstable", a11: "0", a12: "1", a21: "1", a22: "0.5", b1: "0", b2: "1", p1: "-2", p2: "-3" },
  { key: "servo", a11: "0", a12: "1", a21: "0", a22: "-2", b1: "0", b2: "2", p1: "-4", p2: "-5" },
];

const a11 = ref(PRESETS[0]!.a11);
const a12 = ref(PRESETS[0]!.a12);
const a21 = ref(PRESETS[0]!.a21);
const a22 = ref(PRESETS[0]!.a22);
const b1 = ref(PRESETS[0]!.b1);
const b2 = ref(PRESETS[0]!.b2);
const p1 = ref(PRESETS[0]!.p1);
const p2 = ref(PRESETS[0]!.p2);

function applyPreset(p: SsPreset): void {
  a11.value = p.a11;
  a12.value = p.a12;
  a21.value = p.a21;
  a22.value = p.a22;
  b1.value = p.b1;
  b2.value = p.b2;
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

const view = computed<{ result: StateSpaceResult | null; error: string }>(() => {
  const nums = [
    readNumber(a11.value),
    readNumber(a12.value),
    readNumber(a21.value),
    readNumber(a22.value),
    readNumber(b1.value),
    readNumber(b2.value),
    readNumber(p1.value),
    readNumber(p2.value),
  ];
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.statespace-lab.invalid") };
  try {
    const [va11, va12, va21, va22, vb1, vb2, vp1, vp2] = nums as number[];
    const input: StateSpaceInput = {
      a11: va11!,
      a12: va12!,
      a21: va21!,
      a22: va22!,
      b1: vb1!,
      b2: vb2!,
      pole1: vp1!,
      pole2: vp2!,
    };
    return { result: solveStateSpace(input), error: "" };
  } catch {
    return { result: null, error: t("tools.statespace-lab.invalid") };
  }
});

const CHART = { W: 540, H: 260, left: 50, right: 16, top: 16, bottom: 38 };

const plot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = CHART.W - CHART.left - CHART.right;
  const plotH = CHART.H - CHART.top - CHART.bottom;
  const closed = r.stepClosed;
  let openMax = 0;
  for (const s of r.stepOpen) openMax = Math.max(openMax, s.y);
  let closedMax = 0;
  if (closed) for (const s of closed) closedMax = Math.max(closedMax, s.y);
  let yMax: number;
  if (closed && closedMax > 0) {
    const divergent = openMax > 5 * closedMax && openMax > 1;
    yMax = divergent ? Math.max(closedMax * 1.4, 0.5) : Math.max(openMax, closedMax) * 1.12;
  } else {
    yMax = Math.max(openMax * 1.08, 0.1);
  }
  let yMin = 0;
  for (const s of r.stepOpen) yMin = Math.min(yMin, s.y);
  if (closed) for (const s of closed) yMin = Math.min(yMin, s.y);
  yMin = Math.min(yMin, 0);
  const span = yMax - yMin || 1;
  const xOf = (time: number): number => CHART.left + (time / r.timeEndS) * plotW;
  const yOf = (value: number): number => CHART.top + ((yMax - Math.min(yMax, Math.max(yMin, value))) / span) * plotH;
  const pathOf = (series: { t: number; y: number }[]): string =>
    series
      .map((s, i) => `${i === 0 ? "M" : "L"}${xOf(s.t).toFixed(2)},${yOf(s.y).toFixed(2)}`)
      .join(" ");
  const yTicks: { v: number; y: number }[] = [];
  const rawStep = span / 4;
  const pow = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((c) => c >= rawStep) ?? 10 * pow;
  for (let v = Math.ceil(yMin / step) * step; v <= yMax + 1e-9; v += step) {
    yTicks.push({ v, y: yOf(v) });
  }
  const xTicks: { v: number; x: number }[] = [];
  const xStep = r.timeEndS / 4;
  for (let i = 0; i <= 4; i += 1) xTicks.push({ v: i * xStep, x: xOf(i * xStep) });
  return {
    dOpen: pathOf(r.stepOpen),
    dClosed: closed ? pathOf(closed) : "",
    xTicks,
    yTicks,
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.statespace-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`ss-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.statespace-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.statespace-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="ss-a11">{{ t("tools.statespace-lab.fields.a11") }}</label>
          <input id="ss-a11" v-model="a11" class="hy-input ss-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ss-a12">{{ t("tools.statespace-lab.fields.a12") }}</label>
          <input id="ss-a12" v-model="a12" class="hy-input ss-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ss-a21">{{ t("tools.statespace-lab.fields.a21") }}</label>
          <input id="ss-a21" v-model="a21" class="hy-input ss-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ss-a22">{{ t("tools.statespace-lab.fields.a22") }}</label>
          <input id="ss-a22" v-model="a22" class="hy-input ss-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ss-b1">{{ t("tools.statespace-lab.fields.b1") }}</label>
          <input id="ss-b1" v-model="b1" class="hy-input ss-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ss-b2">{{ t("tools.statespace-lab.fields.b2") }}</label>
          <input id="ss-b2" v-model="b2" class="hy-input ss-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ss-p1">{{ t("tools.statespace-lab.fields.pole1") }}</label>
          <input id="ss-p1" v-model="p1" class="hy-input ss-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ss-p2">{{ t("tools.statespace-lab.fields.pole2") }}</label>
          <input id="ss-p2" v-model="p2" class="hy-input ss-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="ss-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && plot">
        <div class="ss-layout">
          <div class="ss-main">
            <div class="ss-chart-head">
              <span class="ss-sub">{{ t("tools.statespace-lab.labels.chartStep") }}</span>
              <span class="ss-legend">
                <span><i class="ss-swatch ss-swatch--open" />{{ t("tools.statespace-lab.labels.legendOpen") }}</span>
                <span><i class="ss-swatch ss-swatch--closed" />{{ t("tools.statespace-lab.labels.legendClosed") }}</span>
              </span>
            </div>
            <svg id="ss-svg-step" class="ss-svg" :viewBox="`0 0 ${CHART.W} ${CHART.H}`" role="img" :aria-label="t('tools.statespace-lab.labels.chartStep')">
              <line v-for="(tick, i) in plot.yTicks" :key="`sy${i}`" :x1="CHART.left" :y1="tick.y" :x2="CHART.W - CHART.right" :y2="tick.y" class="ss-grid" />
              <line v-for="(tick, i) in plot.xTicks" :key="`sx${i}`" :x1="tick.x" :y1="CHART.top" :x2="tick.x" :y2="CHART.H - CHART.bottom" class="ss-grid" />
              <path id="ss-path-open" :d="plot.dOpen" class="ss-curve-open" fill="none" />
              <path v-if="view.result.stepClosed" id="ss-path-closed" :d="plot.dClosed" class="ss-curve-closed" fill="none" />
              <text v-for="(tick, i) in plot.yTicks" :key="`syl${i}`" :x="CHART.left - 6" :y="tick.y + 3" class="ss-tick" text-anchor="end">{{ fmt(tick.v, tick.v < 1 ? 3 : 2) }}</text>
              <text v-for="(tick, i) in plot.xTicks" :key="`sxl${i}`" :x="tick.x" :y="CHART.H - 18" class="ss-tick" text-anchor="middle">{{ fmt(tick.v, 1) }}</text>
              <text :x="CHART.left + plot.plotW / 2" :y="CHART.H - 3" class="ss-ax" text-anchor="middle">{{ t("tools.statespace-lab.labels.axisTime") }}</text>
              <text :x="13" :y="CHART.top + plot.plotH / 2" class="ss-ax" text-anchor="middle" :transform="`rotate(-90 13 ${CHART.top + plot.plotH / 2})`">{{ t("tools.statespace-lab.labels.axisY") }}</text>
            </svg>
            <p v-if="!view.result.controllable" id="ss-unctrl-note" class="hy-note ss-warn">{{ t("tools.statespace-lab.notes.uncontrollable") }}</p>
            <p class="hy-note">{{ t("tools.statespace-lab.notes.step") }}</p>
          </div>

          <div class="ss-side">
            <h3 class="ss-sub">{{ t("tools.statespace-lab.labels.groupConfig") }}</h3>
            <dl class="hy-kv ss-kv">
              <dt>{{ t("tools.statespace-lab.labels.ctrlDet") }}</dt>
              <dd><span id="ss-mcdet" class="hy-code">{{ fmt(view.result.controllabilityDet, 3) }}</span></dd>
              <dt>{{ t("tools.statespace-lab.labels.obsDet") }}</dt>
              <dd><span id="ss-obdet" class="hy-code">{{ fmt(view.result.observabilityDet, 3) }}</span></dd>
              <dt>{{ t("tools.statespace-lab.labels.controllable") }}</dt>
              <dd>
                <span id="ss-ctrl" class="hy-code" :class="view.result.controllable ? 'ss-ok' : 'ss-bad'">{{ t(view.result.controllable ? "tools.statespace-lab.labels.yes" : "tools.statespace-lab.labels.no") }}</span>
              </dd>
              <dt>{{ t("tools.statespace-lab.labels.observable") }}</dt>
              <dd>
                <span id="ss-obs" class="hy-code" :class="view.result.observable ? 'ss-ok' : 'ss-bad'">{{ t(view.result.observable ? "tools.statespace-lab.labels.yes" : "tools.statespace-lab.labels.no") }}</span>
              </dd>
            </dl>
            <h3 class="ss-sub">{{ t("tools.statespace-lab.labels.groupFeedback") }}</h3>
            <dl class="hy-kv ss-kv">
              <dt>k1</dt>
              <dd><span id="ss-k1" class="hy-code">{{ fmt(view.result.gainK ? view.result.gainK[0] : null, 3) }}</span></dd>
              <dt>k2</dt>
              <dd><span id="ss-k2" class="hy-code">{{ fmt(view.result.gainK ? view.result.gainK[1] : null, 3) }}</span></dd>
              <dt>{{ t("tools.statespace-lab.labels.openPoles") }}</dt>
              <dd><span id="ss-open-poles" class="hy-code">{{ polesText(view.result.openPoles) }}</span></dd>
              <dt>{{ t("tools.statespace-lab.labels.closedPoles") }}</dt>
              <dd><span id="ss-closed-poles" class="hy-code">{{ polesText(view.result.closedPoles) }}</span></dd>
              <dt>{{ t("tools.statespace-lab.labels.charPoly") }}</dt>
              <dd><span id="ss-charc" class="hy-code">{{ view.result.closedCharPoly ? view.result.closedCharPoly.map((v) => fmt(v, 2)).join(", ") : "—" }}</span></dd>
              <dt>{{ t("tools.statespace-lab.labels.steady") }}</dt>
              <dd><span id="ss-yss" class="hy-code">{{ fmt(view.result.steadyStateClosed, 4) }}</span></dd>
              <dt>{{ t("tools.statespace-lab.labels.status") }}</dt>
              <dd>
                <span id="ss-stable" class="hy-code" :class="view.result.stableClosed ? 'ss-ok' : 'ss-bad'">{{ t(view.result.stableClosed ? "tools.statespace-lab.labels.stable" : "tools.statespace-lab.labels.unstable") }}</span>
              </dd>
            </dl>
            <p class="hy-note">{{ t("tools.statespace-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.ss-mono {
  font-family: var(--hy-mono);
}
.ss-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.ss-main {
  flex: 1 1 430px;
  min-width: 270px;
}
.ss-side {
  flex: 0 0 250px;
  min-width: 218px;
}
.ss-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 4px 0 5px;
}
.ss-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 10px 0 4px;
}
.ss-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.ss-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.ss-curve-open {
  stroke: #94a3b8;
  stroke-width: 1.7;
  stroke-dasharray: 5 3;
}
.ss-curve-closed {
  stroke: #2563eb;
  stroke-width: 2;
  stroke-linejoin: round;
}
.ss-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.ss-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.ss-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.ss-swatch {
  display: inline-block;
  width: 15px;
  height: 3px;
  border-radius: 2px;
  margin-right: 4px;
  vertical-align: middle;
}
.ss-swatch--open {
  background: repeating-linear-gradient(90deg, #94a3b8 0 4px, transparent 4px 7px);
}
.ss-swatch--closed {
  background: #2563eb;
}
.ss-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.ss-kv dt {
  font-size: 12.5px;
}
.ss-kv dd {
  font-size: 13px;
}
.ss-kv dt,
.ss-kv dd {
  white-space: nowrap;
}
.ss-ok {
  color: #047857;
}
.ss-bad {
  color: #b91c1c;
}
.ss-warn {
  color: #b45309;
}
</style>
