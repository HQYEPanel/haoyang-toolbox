<script setup lang="ts">
import { computed, reactive } from "vue";
import { useI18n } from "vue-i18n";
import { solveEccolumn, type EccolumnInput, type EccolumnResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface EcForm {
  b: string;
  h: string;
  a: string;
  as: string;
  fc: string;
  fy: string;
  n: string;
  m: string;
}

const PRESETS: { key: string; form: EcForm }[] = [
  { key: "standard", form: { b: "300", h: "500", a: "40", as: "1256", fc: "14.3", fy: "360", n: "1200", m: "250" } },
  { key: "lowN", form: { b: "300", h: "500", a: "40", as: "1256", fc: "14.3", fy: "360", n: "300", m: "200" } },
  { key: "highN", form: { b: "300", h: "500", a: "40", as: "1256", fc: "14.3", fy: "360", n: "2600", m: "70" } },
  { key: "over", form: { b: "300", h: "500", a: "40", as: "1256", fc: "14.3", fy: "360", n: "1200", m: "450" } },
];

const form = reactive<EcForm>({ ...PRESETS[0]!.form });
const FORM_KEYS = Object.keys(PRESETS[0]!.form) as (keyof EcForm)[];

function applyPreset(p: { form: EcForm }): void {
  Object.assign(form, p.form);
}

const activePreset = computed(() => PRESETS.find((p) => FORM_KEYS.every((k) => p.form[k] === form[k]))?.key ?? "");

function readNumber(text: string): number | null {
  const v = text.trim();
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function fmt(value: number | null, digits = 1): string {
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

const view = computed<{ result: EccolumnResult | null; error: string }>(() => {
  const nums = [
    readNumber(form.b),
    readNumber(form.h),
    readNumber(form.a),
    readNumber(form.as),
    readNumber(form.fc),
    readNumber(form.fy),
    readNumber(form.n),
    readNumber(form.m),
  ];
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.eccolumn-lab.invalid") };
  try {
    const [widthMm, heightMm, coverMm, steelAreaMm2, concreteFcMpa, steelFyMpa, axialKn, momentKnm] = nums as number[];
    const input: EccolumnInput = {
      widthMm: widthMm!,
      heightMm: heightMm!,
      coverMm: coverMm!,
      steelAreaMm2: steelAreaMm2!,
      concreteFcMpa: concreteFcMpa!,
      steelFyMpa: steelFyMpa!,
      axialKn: axialKn!,
      momentKnm: momentKnm!,
    };
    return { result: solveEccolumn(input), error: "" };
  } catch {
    return { result: null, error: t("tools.eccolumn-lab.invalid") };
  }
});

const CH = { W: 540, H: 300, left: 56, right: 18, top: 16, bottom: 42 };

const plot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = CH.W - CH.left - CH.right;
  const plotH = CH.H - CH.top - CH.bottom;
  const posCurve = r.curve.filter((p) => p.nKn >= 0);
  let xMax = Math.max(r.maxMomentKnm, r.input.momentKnm) * 1.08;
  if (xMax <= 0) xMax = 100;
  const yMax = Math.max(r.pureCompressionKn, r.nMaxKn) * 1.05;
  const xOf = (m: number): number => CH.left + (m / xMax) * plotW;
  const yOf = (n: number): number => CH.top + ((yMax - n) / yMax) * plotH;
  const d = posCurve
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.mKnm).toFixed(2)},${yOf(p.nKn).toFixed(2)}`)
    .join(" ");
  const design = {
    x: xOf(r.input.momentKnm),
    y: yOf(Math.min(yMax, Math.max(0, r.input.axialKn))),
    inRange: r.input.momentKnm <= xMax && r.input.axialKn <= yMax,
  };
  return {
    d,
    design,
    xTicks: niceTicks(0, xMax, 5).map((v) => ({ v, x: xOf(v) })),
    yTicks: niceTicks(0, yMax, 5).map((v) => ({ v, y: yOf(v) })),
    plotW,
    plotH,
    zeroY: yOf(0),
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.eccolumn-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`ec-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.eccolumn-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.eccolumn-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="ec-b">{{ t("tools.eccolumn-lab.fields.width") }}</label>
          <input id="ec-b" v-model="form.b" class="hy-input ec-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ec-h">{{ t("tools.eccolumn-lab.fields.height") }}</label>
          <input id="ec-h" v-model="form.h" class="hy-input ec-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ec-a">{{ t("tools.eccolumn-lab.fields.cover") }}</label>
          <input id="ec-a" v-model="form.a" class="hy-input ec-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ec-as">{{ t("tools.eccolumn-lab.fields.steelArea") }}</label>
          <input id="ec-as" v-model="form.as" class="hy-input ec-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ec-fc">{{ t("tools.eccolumn-lab.fields.fc") }}</label>
          <input id="ec-fc" v-model="form.fc" class="hy-input ec-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ec-fy">{{ t("tools.eccolumn-lab.fields.fy") }}</label>
          <input id="ec-fy" v-model="form.fy" class="hy-input ec-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ec-n">{{ t("tools.eccolumn-lab.fields.axial") }}</label>
          <input id="ec-n" v-model="form.n" class="hy-input ec-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ec-m">{{ t("tools.eccolumn-lab.fields.moment") }}</label>
          <input id="ec-m" v-model="form.m" class="hy-input ec-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="ec-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && plot">
        <div class="ec-layout">
          <div class="ec-main">
            <div class="ec-chart-head">
              <span class="ec-sub">{{ t("tools.eccolumn-lab.labels.chart") }}</span>
              <span class="ec-legend">
                <span><i class="ec-swatch" />{{ t("tools.eccolumn-lab.labels.legendCurve") }}</span>
                <span><i class="ec-dot" />{{ t("tools.eccolumn-lab.labels.legendPoint") }}</span>
              </span>
            </div>
            <svg id="ec-svg-nm" class="ec-svg" :viewBox="`0 0 ${CH.W} ${CH.H}`" role="img" :aria-label="t('tools.eccolumn-lab.labels.chart')">
              <line v-for="(tick, i) in plot.yTicks" :key="`ey${i}`" :x1="CH.left" :y1="tick.y" :x2="CH.W - CH.right" :y2="tick.y" class="ec-grid" />
              <line v-for="(tick, i) in plot.xTicks" :key="`ex${i}`" :x1="tick.x" :y1="CH.top" :x2="tick.x" :y2="CH.H - CH.bottom" class="ec-grid" />
              <path id="ec-path-envelope" :d="plot.d" class="ec-curve" fill="none" />
              <template v-if="plot.design.inRange">
                <line :x1="plot.design.x" :y1="plot.design.y" :x2="plot.design.x" :y2="plot.zeroY" class="ec-guide" />
                <line :x1="CH.left" :y1="plot.design.y" :x2="plot.design.x" :y2="plot.design.y" class="ec-guide" />
                <circle :cx="plot.design.x" :cy="plot.design.y" r="4.6" class="ec-point" :class="view.result.passes ? 'ec-point--ok' : 'ec-point--bad'" />
              </template>
              <text v-for="(tick, i) in plot.yTicks" :key="`eyl${i}`" :x="CH.left - 7" :y="tick.y + 3" class="ec-tick" text-anchor="end">{{ fmt(tick.v, 0) }}</text>
              <text v-for="(tick, i) in plot.xTicks" :key="`exl${i}`" :x="tick.x" :y="CH.H - 22" class="ec-tick" text-anchor="middle">{{ fmt(tick.v, 0) }}</text>
              <text :x="CH.left + plot.plotW / 2" :y="CH.H - 4" class="ec-ax" text-anchor="middle">{{ t("tools.eccolumn-lab.labels.axisM") }}</text>
              <text :x="13" :y="CH.top + plot.plotH / 2" class="ec-ax" text-anchor="middle" :transform="`rotate(-90 13 ${CH.top + plot.plotH / 2})`">{{ t("tools.eccolumn-lab.labels.axisN") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.eccolumn-lab.notes.curve") }}</p>
          </div>

          <div class="ec-side">
            <h3 class="ec-sub">{{ t("tools.eccolumn-lab.labels.groupSection") }}</h3>
            <dl class="hy-kv ec-kv">
              <dt>{{ t("tools.eccolumn-lab.labels.steelRatio") }}</dt>
              <dd><span id="ec-rho" class="hy-code">{{ fmt(view.result.steelRatioPct, 2) }}%</span></dd>
              <dt>{{ t("tools.eccolumn-lab.labels.n0") }}</dt>
              <dd><span id="ec-n0" class="hy-code">{{ fmt(view.result.pureCompressionKn, 1) }} kN</span></dd>
              <dt>{{ t("tools.eccolumn-lab.labels.m0") }}</dt>
              <dd><span id="ec-m0" class="hy-code">{{ fmt(view.result.pureBendingMomentKnm, 1) }} kN·m</span></dd>
              <dt>{{ t("tools.eccolumn-lab.labels.maxM") }}</dt>
              <dd><span id="ec-maxm" class="hy-code">{{ fmt(view.result.maxMomentKnm, 1) }} kN·m</span></dd>
              <dt>{{ t("tools.eccolumn-lab.labels.nRange") }}</dt>
              <dd><span id="ec-nrange" class="hy-code">{{ fmt(view.result.nMinKn, 0) }} ~ {{ fmt(view.result.nMaxKn, 0) }}</span></dd>
            </dl>
            <h3 class="ec-sub">{{ t("tools.eccolumn-lab.labels.groupCheck") }}</h3>
            <dl class="hy-kv ec-kv">
              <dt>{{ t("tools.eccolumn-lab.labels.capacity") }}</dt>
              <dd><span id="ec-cap" class="hy-code">{{ fmt(view.result.momentCapacityKnm, 1) }} kN·m</span></dd>
              <dt>{{ t("tools.eccolumn-lab.labels.util") }}</dt>
              <dd>
                <span id="ec-util" class="hy-code" :class="view.result.passes ? 'ec-ok' : 'ec-bad'">{{ fmt(view.result.util, 3) }}</span>
              </dd>
              <dt>{{ t("tools.eccolumn-lab.labels.status") }}</dt>
              <dd>
                <span id="ec-pass" class="hy-code" :class="view.result.passes ? 'ec-ok' : 'ec-bad'">{{ t(view.result.passes ? "tools.eccolumn-lab.labels.passes" : "tools.eccolumn-lab.labels.fails") }}</span>
              </dd>
            </dl>
            <p v-if="view.result.outsideCurve" id="ec-out-note" class="hy-note ec-bad">{{ t("tools.eccolumn-lab.notes.outside") }}</p>
            <p class="hy-note">{{ t("tools.eccolumn-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.ec-mono {
  font-family: var(--hy-mono);
}
.ec-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.ec-main {
  flex: 1 1 420px;
  min-width: 270px;
}
.ec-side {
  flex: 0 0 250px;
  min-width: 216px;
}
.ec-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 4px 0 5px;
}
.ec-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 10px 0 4px;
}
.ec-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.ec-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.ec-curve {
  stroke: #2563eb;
  stroke-width: 2.2;
  stroke-linejoin: round;
}
.ec-guide {
  stroke: #a8a29e;
  stroke-width: 1;
  stroke-dasharray: 4 3;
}
.ec-point {
  stroke: #ffffff;
  stroke-width: 1.4;
}
.ec-point--ok {
  fill: #059669;
}
.ec-point--bad {
  fill: #dc2626;
}
.ec-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.ec-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.ec-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.ec-swatch {
  display: inline-block;
  width: 14px;
  height: 3px;
  background: #2563eb;
  border-radius: 2px;
  margin-right: 4px;
  vertical-align: middle;
}
.ec-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #059669;
  margin-right: 4px;
  vertical-align: middle;
}
.ec-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.ec-kv dt {
  font-size: 12.5px;
}
.ec-kv dd {
  font-size: 13px;
}
.ec-kv dt,
.ec-kv dd {
  white-space: nowrap;
}
.ec-ok {
  color: #047857;
}
.ec-bad {
  color: #b91c1c;
}
</style>
