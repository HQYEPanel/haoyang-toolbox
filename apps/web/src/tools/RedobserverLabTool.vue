<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solveRedObserver, type RedObserverInput, type RedObserverResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface RoPreset {
  key: "standard" | "fastObs" | "slowObs" | "oscillator" | "unstable";
  a11: string;
  a12: string;
  a21: string;
  a22: string;
  b1: string;
  b2: string;
  k1: string;
  k2: string;
  pole: string;
  e0: string;
  r: string;
}

const PRESETS: RoPreset[] = [
  { key: "standard", a11: "0", a12: "1", a21: "-2", a22: "-3", b1: "0", b2: "1", k1: "10", k2: "4", pole: "-8", e0: "1", r: "1" },
  { key: "fastObs", a11: "0", a12: "1", a21: "-2", a22: "-3", b1: "0", b2: "1", k1: "10", k2: "4", pole: "-20", e0: "1.5", r: "1" },
  { key: "slowObs", a11: "0", a12: "1", a21: "-2", a22: "-3", b1: "0", b2: "1", k1: "10", k2: "4", pole: "-0.6", e0: "1", r: "1" },
  { key: "oscillator", a11: "0", a12: "1", a21: "-4", a22: "0", b1: "0", b2: "1", k1: "4", k2: "3", pole: "-6", e0: "1", r: "1" },
  { key: "unstable", a11: "0", a12: "1", a21: "1", a22: "0.5", b1: "0", b2: "1", k1: "6", k2: "2", pole: "-8", e0: "1", r: "1" },
];

const FIELDS = ["a11", "a12", "a21", "a22", "b1", "b2", "k1", "k2", "pole", "e0", "r"] as const;
type FieldKey = (typeof FIELDS)[number];

const form = ref<Record<FieldKey, string>>(
  Object.fromEntries(FIELDS.map((k) => [k, PRESETS[0]![k]])) as Record<FieldKey, string>,
);

function applyPreset(p: RoPreset): void {
  for (const k of FIELDS) form.value[k] = p[k];
}

const activePreset = computed(() => {
  const hit = PRESETS.find((p) => FIELDS.every((k) => form.value[k].trim() === p[k]));
  return hit?.key ?? "";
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
  const parts: string[] = [];
  const seen = new Set<string>();
  for (const p of [...poles].sort((a, b) => a.re - b.re || a.im - b.im)) {
    const im = Math.abs(p.im);
    const key = im < 1e-6 ? p.re.toFixed(2) : `${p.re.toFixed(2)}±${im.toFixed(2)}j`;
    if (seen.has(key)) continue;
    seen.add(key);
    parts.push(key);
  }
  return parts.join(", ");
}

const view = computed<{ result: RedObserverResult | null; error: string }>(() => {
  const nums = FIELDS.map((k) => readNumber(form.value[k]));
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.redobserver-lab.invalid") };
  const [va11, va12, va21, va22, vb1, vb2, vk1, vk2, vp, ve0, vr] = nums as number[];
  try {
    const input: RedObserverInput = {
      a11: va11!,
      a12: va12!,
      a21: va21!,
      a22: va22!,
      b1: vb1!,
      b2: vb2!,
      k1: vk1!,
      k2: vk2!,
      observerPole: vp!,
      initialError: ve0!,
      setpoint: vr!,
    };
    return { result: solveRedObserver(input), error: "" };
  } catch {
    return { result: null, error: t("tools.redobserver-lab.invalid") };
  }
});

const CH = { W: 540, H: 250, left: 50, right: 16, top: 14, bottom: 34 };

const chart = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = CH.W - CH.left - CH.right;
  const plotH = CH.H - CH.top - CH.bottom;
  let yMin = Infinity;
  let yMax = -Infinity;
  for (const s of r.series) {
    yMin = Math.min(yMin, s.yFull, s.yObs);
    yMax = Math.max(yMax, s.yFull, s.yObs);
  }
  const pad = Math.max((yMax - yMin) * 0.12, 0.01);
  yMin -= pad;
  yMax += pad;
  const xOf = (time: number): number => CH.left + (time / r.timeEndS) * plotW;
  const yOf = (v: number): number => CH.top + ((yMax - v) / (yMax - yMin)) * plotH;
  const build = (pick: (s: RedObserverResult["series"][number]) => number): string =>
    r.series
      .filter((_, i) => i % 2 === 0)
      .map((s, i) => `${i === 0 ? "M" : "L"}${xOf(s.t).toFixed(2)},${yOf(pick(s)).toFixed(2)}`)
      .join(" ");
  return {
    full: build((s) => s.yFull),
    obs: build((s) => s.yObs),
    plotW,
    plotH,
    zeroY: yMin < 0 && yMax > 0 ? yOf(0) : null,
    yTicks: niceTicks(yMin, yMax).map((v) => ({ v, y: yOf(v) })),
    xTicks: niceTicks(0, r.timeEndS).map((v) => ({ v, x: xOf(v) })),
  };
});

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
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.redobserver-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`ro-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.redobserver-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.redobserver-lab.hint") }}</p>

      <div class="hy-form-row">
        <div v-for="k in ['a11', 'a12', 'a21', 'a22', 'b1', 'b2']" :key="k" class="hy-field hy-field--plain">
          <label :for="`ro-${k}`">{{ k }}</label>
          <input :id="`ro-${k}`" v-model="form[k as FieldKey]" class="hy-input ro-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ro-k1">{{ t("tools.redobserver-lab.fields.k1") }}</label>
          <input id="ro-k1" v-model="form.k1" class="hy-input ro-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ro-k2">{{ t("tools.redobserver-lab.fields.k2") }}</label>
          <input id="ro-k2" v-model="form.k2" class="hy-input ro-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ro-pole">{{ t("tools.redobserver-lab.fields.pole") }}</label>
          <input id="ro-pole" v-model="form.pole" class="hy-input ro-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ro-e0">{{ t("tools.redobserver-lab.fields.e0") }}</label>
          <input id="ro-e0" v-model="form.e0" class="hy-input ro-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ro-r">{{ t("tools.redobserver-lab.fields.r") }}</label>
          <input id="ro-r" v-model="form.r" class="hy-input ro-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="ro-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && chart">
        <div class="ro-layout">
          <div class="ro-main">
            <div class="ro-chart-head">
              <span class="ro-sub">{{ t("tools.redobserver-lab.labels.chart") }}</span>
              <span class="ro-legend">
                <span><i class="ro-swatch" />{{ t("tools.redobserver-lab.labels.legendFull") }}</span>
                <span><i class="ro-swatch ro-swatch--obs" />{{ t("tools.redobserver-lab.labels.legendObs") }}</span>
              </span>
            </div>
            <svg id="ro-svg-y" class="ro-svg" :viewBox="`0 0 ${CH.W} ${CH.H}`" role="img" :aria-label="t('tools.redobserver-lab.labels.chart')">
              <line v-for="(tick, i) in chart.yTicks" :key="`ry${i}`" :x1="CH.left" :y1="tick.y" :x2="CH.W - CH.right" :y2="tick.y" class="ro-grid" />
              <line v-for="(tick, i) in chart.xTicks" :key="`rx${i}`" :x1="tick.x" :y1="CH.top" :x2="tick.x" :y2="CH.H - CH.bottom" class="ro-grid" />
              <line v-if="chart.zeroY !== null" :x1="CH.left" :y1="chart.zeroY" :x2="CH.W - CH.right" :y2="chart.zeroY" class="ro-zero" />
              <path id="ro-path-full" :d="chart.full" class="ro-curve" fill="none" />
              <path id="ro-path-obs" :d="chart.obs" class="ro-curve ro-curve--obs" fill="none" />
              <text v-for="(tick, i) in chart.yTicks" :key="`ryl${i}`" :x="CH.left - 6" :y="tick.y + 3" class="ro-tick" text-anchor="end">{{ fmt(tick.v, 3) }}</text>
              <text v-for="(tick, i) in chart.xTicks" :key="`rxl${i}`" :x="tick.x" :y="CH.H - 16" class="ro-tick" text-anchor="middle">{{ fmt(tick.v, 1) }}</text>
              <text :x="CH.left + chart.plotW / 2" :y="CH.H - 2" class="ro-ax" text-anchor="middle">{{ t("tools.redobserver-lab.labels.axisTime") }}</text>
              <text :x="12" :y="CH.top + chart.plotH / 2" class="ro-ax" text-anchor="middle" :transform="`rotate(-90 12 ${CH.top + chart.plotH / 2})`">{{ t("tools.redobserver-lab.labels.axisY") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.redobserver-lab.notes.curves") }}</p>
          </div>

          <div class="ro-side">
            <h3 class="ro-sub">{{ t("tools.redobserver-lab.labels.groupObserver") }}</h3>
            <dl class="hy-kv ro-kv">
              <dt>{{ t("tools.redobserver-lab.labels.obsDet") }}</dt>
              <dd><span id="ro-detobs" class="hy-code">{{ fmt(view.result.observabilityDet, 3) }}</span></dd>
              <dt>{{ t("tools.redobserver-lab.labels.gainL") }}</dt>
              <dd><span id="ro-l" class="hy-code">{{ fmt(view.result.observerGainL, 4) }}</span></dd>
              <dt>{{ t("tools.redobserver-lab.labels.observerPole") }}</dt>
              <dd><span id="ro-poleout" class="hy-code">{{ fmt(view.result.observerPole, 2) }}</span></dd>
            </dl>
            <h3 class="ro-sub">{{ t("tools.redobserver-lab.labels.groupClosed") }}</h3>
            <dl class="hy-kv ro-kv">
              <dt>{{ t("tools.redobserver-lab.labels.closedPoles") }}</dt>
              <dd><span id="ro-poles" class="hy-code">{{ polesText(view.result.closedLoopPoles) }}</span></dd>
              <dt>{{ t("tools.redobserver-lab.labels.stable") }}</dt>
              <dd>
                <span id="ro-stable" class="hy-code" :class="view.result.closedLoopStable ? 'ro-ok' : 'ro-bad'">{{ t(view.result.closedLoopStable ? "tools.redobserver-lab.labels.yes" : "tools.redobserver-lab.labels.no") }}</span>
              </dd>
              <dt>{{ t("tools.redobserver-lab.labels.steady") }}</dt>
              <dd><span id="ro-yss" class="hy-code">{{ fmt(view.result.ySteady, 4) }}</span></dd>
            </dl>
            <h3 class="ro-sub">{{ t("tools.redobserver-lab.labels.groupStep") }}</h3>
            <dl class="hy-kv ro-kv">
              <dt>{{ t("tools.redobserver-lab.labels.osFull") }}</dt>
              <dd><span id="ro-os-full" class="hy-code">{{ fmt(view.result.fullOvershootPct, 2) }} %</span></dd>
              <dt>{{ t("tools.redobserver-lab.labels.osObs") }}</dt>
              <dd><span id="ro-os-obs" class="hy-code">{{ fmt(view.result.obsOvershootPct, 2) }} %</span></dd>
              <dt>{{ t("tools.redobserver-lab.labels.tsFull") }}</dt>
              <dd><span id="ro-ts-full" class="hy-code">{{ fmt(view.result.fullSettlingS, 3) }} s</span></dd>
              <dt>{{ t("tools.redobserver-lab.labels.tsObs") }}</dt>
              <dd><span id="ro-ts-obs" class="hy-code">{{ fmt(view.result.obsSettlingS, 3) }} s</span></dd>
            </dl>
            <h3 class="ro-sub">{{ t("tools.redobserver-lab.labels.groupError") }}</h3>
            <dl class="hy-kv ro-kv">
              <dt>{{ t("tools.redobserver-lab.labels.errInitial") }}</dt>
              <dd><span id="ro-einit" class="hy-code">{{ fmt(view.result.initialError, 3) }}</span></dd>
              <dt>{{ t("tools.redobserver-lab.labels.errFinal") }}</dt>
              <dd><span id="ro-efinal" class="hy-code">{{ fmt(view.result.finalError, 6) }}</span></dd>
              <dt>{{ t("tools.redobserver-lab.labels.errSettle") }}</dt>
              <dd><span id="ro-esettle" class="hy-code">{{ view.result.errorSettleS === null ? "—" : `${fmt(view.result.errorSettleS, 3)} s` }}</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.redobserver-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.ro-mono {
  font-family: var(--hy-mono);
}
.ro-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.ro-main {
  flex: 1 1 420px;
  min-width: 270px;
}
.ro-side {
  flex: 0 0 248px;
  min-width: 214px;
}
.ro-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 6px 0 4px;
}
.ro-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 10px 0 4px;
}
.ro-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.ro-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.ro-zero {
  stroke: #a8a29e;
  stroke-width: 1;
}
.ro-curve {
  stroke: #2563eb;
  stroke-width: 2;
  stroke-linejoin: round;
}
.ro-curve--obs {
  stroke: #f97316;
  stroke-width: 1.8;
  stroke-dasharray: 5 3;
}
.ro-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.ro-ax {
  font-size: 10px;
  fill: var(--hy-muted);
}
.ro-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.ro-swatch {
  display: inline-block;
  width: 14px;
  height: 3px;
  background: #2563eb;
  border-radius: 2px;
  margin-right: 4px;
  vertical-align: middle;
}
.ro-swatch--obs {
  background: repeating-linear-gradient(90deg, #f97316 0 4px, transparent 4px 7px);
}
.ro-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.ro-kv dt {
  font-size: 12.5px;
}
.ro-kv dd {
  font-size: 13px;
}
.ro-kv dt,
.ro-kv dd {
  white-space: nowrap;
}
.ro-ok {
  color: #047857;
}
.ro-bad {
  color: #b91c1c;
}
</style>
