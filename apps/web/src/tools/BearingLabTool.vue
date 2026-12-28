<script setup lang="ts">
import { computed, reactive } from "vue";
import { useI18n } from "vue-i18n";
import { FOOTING_TYPES, solveBearing, type BearingInput, type BearingResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface BeForm {
  ft: "strip" | "rect";
  b: string;
  l: string;
  df: string;
  gamma: string;
  c: string;
  phi: string;
  load: string;
  fs: string;
}

const PRESETS: { key: string; form: BeForm }[] = [
  {
    key: "stripSand",
    form: { ft: "strip", b: "2", l: "3", df: "1.5", gamma: "18", c: "0", phi: "30", load: "320", fs: "3" },
  },
  {
    key: "rectClay",
    form: { ft: "rect", b: "2.5", l: "3.5", df: "1.2", gamma: "19", c: "30", phi: "12", load: "1200", fs: "2.5" },
  },
  {
    key: "square",
    form: { ft: "rect", b: "3", l: "3", df: "1.5", gamma: "18", c: "5", phi: "28", load: "1800", fs: "3" },
  },
  {
    key: "overload",
    form: { ft: "strip", b: "1.5", l: "3", df: "1", gamma: "17", c: "10", phi: "20", load: "600", fs: "3" },
  },
];

const form = reactive<BeForm>({ ...PRESETS[0]!.form });
const FORM_KEYS = Object.keys(PRESETS[0]!.form) as (keyof BeForm)[];

function applyPreset(p: { form: BeForm }): void {
  Object.assign(form, p.form);
}

const activePreset = computed(() => PRESETS.find((p) => FORM_KEYS.every((k) => p.form[k] === form[k]))?.key ?? "");

function readNumber(text: string): number | null {
  const v = text.trim();
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function fmt(value: number | null, digits = 2): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

const view = computed<{ result: BearingResult | null; error: string }>(() => {
  const nums = [
    readNumber(form.b),
    readNumber(form.l),
    readNumber(form.df),
    readNumber(form.gamma),
    readNumber(form.c),
    readNumber(form.phi),
    readNumber(form.load),
    readNumber(form.fs),
  ];
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.bearing-lab.invalid") };
  try {
    const [widthM, lengthM, depthM, gammaKnM3, cohesionKpa, frictionDeg, loadKn, factorOfSafety] = nums as number[];
    const input: BearingInput = {
      footingType: form.ft,
      widthM: widthM!,
      lengthM: lengthM!,
      depthM: depthM!,
      gammaKnM3: gammaKnM3!,
      cohesionKpa: cohesionKpa!,
      frictionDeg: frictionDeg!,
      loadKn: loadKn!,
      factorOfSafety: factorOfSafety!,
    };
    return { result: solveBearing(input), error: "" };
  } catch {
    return { result: null, error: t("tools.bearing-lab.invalid") };
  }
});

const CHART = { W: 540, H: 280, left: 50, right: 44, top: 16, bottom: 40 };
const CURVES = [
  { key: "nc", color: "#2563eb" },
  { key: "nq", color: "#dc2626" },
  { key: "ngamma", color: "#059669" },
] as const;

const plot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = CHART.W - CHART.left - CHART.right;
  const plotH = CHART.H - CHART.top - CHART.bottom;
  const yMaxVal = 300;
  const lgMax = Math.log10(yMaxVal);
  const xOf = (phi: number): number => CHART.left + (phi / 45) * plotW;
  const yOf = (v: number): number => CHART.top + (1 - Math.log10(Math.max(v, 1)) / lgMax) * plotH;
  const paths = CURVES.map((c) => ({
    key: c.key,
    color: c.color,
    d: r.curve
      .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.phiDeg).toFixed(2)},${yOf(p[c.key]).toFixed(2)}`)
      .join(" "),
  }));
  const curX = xOf(r.input.frictionDeg);
  return {
    paths,
    curX,
    curDots: [
      { color: CURVES[0].color, y: yOf(r.nc) },
      { color: CURVES[1].color, y: yOf(r.nq) },
      { color: CURVES[2].color, y: yOf(r.ngamma) },
    ],
    xTicks: [0, 15, 30, 45].map((v) => ({ v, x: xOf(v) })),
    yTicks: [1, 3, 10, 30, 100, 300].map((v) => ({ v, y: yOf(v) })),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.bearing-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`be-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.bearing-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.bearing-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="be-type">{{ t("tools.bearing-lab.fields.footingType") }}</label>
          <select id="be-type" v-model="form.ft" class="hy-input be-mono">
            <option v-for="ft in FOOTING_TYPES" :key="ft" :value="ft">{{ t(`tools.bearing-lab.types.${ft}`) }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="be-b">{{ t("tools.bearing-lab.fields.width") }}</label>
          <input id="be-b" v-model="form.b" class="hy-input be-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div v-if="form.ft === 'rect'" class="hy-field hy-field--plain">
          <label for="be-l">{{ t("tools.bearing-lab.fields.length") }}</label>
          <input id="be-l" v-model="form.l" class="hy-input be-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="be-df">{{ t("tools.bearing-lab.fields.depth") }}</label>
          <input id="be-df" v-model="form.df" class="hy-input be-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="be-gamma">{{ t("tools.bearing-lab.fields.gamma") }}</label>
          <input id="be-gamma" v-model="form.gamma" class="hy-input be-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="be-c">{{ t("tools.bearing-lab.fields.cohesion") }}</label>
          <input id="be-c" v-model="form.c" class="hy-input be-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="be-phi">{{ t("tools.bearing-lab.fields.friction") }}</label>
          <input id="be-phi" v-model="form.phi" class="hy-input be-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="be-load">{{ t("tools.bearing-lab.fields.load") }}</label>
          <input id="be-load" v-model="form.load" class="hy-input be-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="be-fs">{{ t("tools.bearing-lab.fields.fs") }}</label>
          <input id="be-fs" v-model="form.fs" class="hy-input be-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="be-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && plot">
        <div class="be-layout">
          <div class="be-main">
            <div class="be-chart-head">
              <span class="be-sub">{{ t("tools.bearing-lab.labels.chartFactors") }}</span>
              <span class="be-legend">
                <span v-for="c in CURVES" :key="c.key">
                  <i class="be-swatch" :style="{ background: c.color }" />{{ t(`tools.bearing-lab.labels.${c.key}`) }}
                </span>
              </span>
            </div>
            <svg id="be-svg-factors" class="be-svg" :viewBox="`0 0 ${CHART.W} ${CHART.H}`" role="img" :aria-label="t('tools.bearing-lab.labels.chartFactors')">
              <line v-for="(tick, i) in plot.yTicks" :key="`by${i}`" :x1="CHART.left" :y1="tick.y" :x2="CHART.W - CHART.right" :y2="tick.y" class="be-grid" />
              <line v-for="(tick, i) in plot.xTicks" :key="`bx${i}`" :x1="tick.x" :y1="CHART.top" :x2="tick.x" :y2="CHART.H - CHART.bottom" class="be-grid" />
              <path v-for="p in plot.paths" :key="p.key" :id="`be-path-${p.key}`" :d="p.d" :stroke="p.color" class="be-curve" fill="none" />
              <line :x1="plot.curX" :y1="CHART.top" :x2="plot.curX" :y2="CHART.H - CHART.bottom" class="be-mark" />
              <circle v-for="(d, i) in plot.curDots" :key="`bd${i}`" :cx="plot.curX" :cy="d.y" r="3.6" :fill="d.color" stroke="#fff" stroke-width="1" />
              <text v-for="(tick, i) in plot.yTicks" :key="`byl${i}`" :x="CHART.left - 7" :y="tick.y + 3" class="be-tick" text-anchor="end">{{ tick.v }}</text>
              <text v-for="(tick, i) in plot.xTicks" :key="`bxl${i}`" :x="tick.x" :y="CHART.H - 20" class="be-tick" text-anchor="middle">{{ tick.v }}</text>
              <text :x="CHART.left + plot.plotW / 2" :y="CHART.H - 4" class="be-ax" text-anchor="middle">{{ t("tools.bearing-lab.labels.axisFriction") }}</text>
              <text :x="13" :y="CHART.top + plot.plotH / 2" class="be-ax" text-anchor="middle" :transform="`rotate(-90 13 ${CHART.top + plot.plotH / 2})`">{{ t("tools.bearing-lab.labels.axisFactor") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.bearing-lab.notes.curve") }}</p>
          </div>

          <div class="be-side">
            <h3 class="be-sub">{{ t("tools.bearing-lab.labels.groupFactors") }}</h3>
            <dl class="hy-kv be-kv">
              <dt>{{ t("tools.bearing-lab.labels.nc") }}</dt>
              <dd><span id="be-nc" class="hy-code">{{ fmt(view.result.nc, 2) }}</span></dd>
              <dt>{{ t("tools.bearing-lab.labels.nq") }}</dt>
              <dd><span id="be-nq" class="hy-code">{{ fmt(view.result.nq, 2) }}</span></dd>
              <dt>{{ t("tools.bearing-lab.labels.ngamma") }}</dt>
              <dd><span id="be-ng" class="hy-code">{{ fmt(view.result.ngamma, 2) }}</span></dd>
              <dt>{{ t("tools.bearing-lab.labels.shapeC") }}</dt>
              <dd><span id="be-sc" class="hy-code">{{ fmt(view.result.shapeCohesion, 3) }}</span></dd>
              <dt>{{ t("tools.bearing-lab.labels.shapeG") }}</dt>
              <dd><span id="be-sg" class="hy-code">{{ fmt(view.result.shapeGamma, 3) }}</span></dd>
            </dl>
            <h3 class="be-sub">{{ t("tools.bearing-lab.labels.groupUltimate") }}</h3>
            <dl class="hy-kv be-kv">
              <dt>{{ t("tools.bearing-lab.labels.q0") }}</dt>
              <dd><span id="be-q" class="hy-code">{{ fmt(view.result.overburdenKpa, 2) }} kPa</span></dd>
              <dt>{{ t("tools.bearing-lab.labels.tc") }}</dt>
              <dd><span id="be-tc" class="hy-code">{{ fmt(view.result.termCohesionKpa, 2) }} kPa</span></dd>
              <dt>{{ t("tools.bearing-lab.labels.tq") }}</dt>
              <dd><span id="be-tq" class="hy-code">{{ fmt(view.result.termSurchargeKpa, 2) }} kPa</span></dd>
              <dt>{{ t("tools.bearing-lab.labels.tg") }}</dt>
              <dd><span id="be-tg" class="hy-code">{{ fmt(view.result.termWeightKpa, 2) }} kPa</span></dd>
              <dt>{{ t("tools.bearing-lab.labels.qu") }}</dt>
              <dd><span id="be-qu" class="hy-code">{{ fmt(view.result.qUltimateKpa, 2) }} kPa</span></dd>
              <dt>{{ t("tools.bearing-lab.labels.qa") }}</dt>
              <dd><span id="be-qa" class="hy-code">{{ fmt(view.result.qAllowableKpa, 2) }} kPa</span></dd>
            </dl>
            <h3 class="be-sub">{{ t("tools.bearing-lab.labels.groupPressure") }}</h3>
            <dl class="hy-kv be-kv">
              <dt>{{ t("tools.bearing-lab.labels.selfWeight") }}</dt>
              <dd><span id="be-sw" class="hy-code">{{ fmt(view.result.selfWeightKpa, 2) }} kPa</span></dd>
              <dt>{{ t("tools.bearing-lab.labels.base") }}</dt>
              <dd><span id="be-base" class="hy-code">{{ fmt(view.result.basePressureKpa, 2) }} kPa</span></dd>
              <dt>{{ t("tools.bearing-lab.labels.util") }}</dt>
              <dd>
                <span id="be-util" class="hy-code" :class="view.result.passes ? 'be-ok' : 'be-bad'">{{ fmt(view.result.util, 3) }}</span>
              </dd>
              <dt>{{ t("tools.bearing-lab.labels.status") }}</dt>
              <dd>
                <span id="be-pass" class="hy-code" :class="view.result.passes ? 'be-ok' : 'be-bad'">{{ t(view.result.passes ? "tools.bearing-lab.labels.passes" : "tools.bearing-lab.labels.fails") }}</span>
              </dd>
            </dl>
            <p class="hy-note">{{ t("tools.bearing-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.be-mono {
  font-family: var(--hy-mono);
}
.be-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.be-main {
  flex: 1 1 440px;
  min-width: 270px;
}
.be-side {
  flex: 0 0 246px;
  min-width: 214px;
}
.be-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 4px 0 5px;
}
.be-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 10px 0 4px;
}
.be-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.be-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.be-curve {
  stroke-width: 2;
  stroke-linejoin: round;
}
.be-mark {
  stroke: #f59e0b;
  stroke-width: 1.2;
  stroke-dasharray: 4 3;
}
.be-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.be-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.be-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.be-swatch {
  display: inline-block;
  width: 14px;
  height: 3px;
  border-radius: 2px;
  margin-right: 4px;
  vertical-align: middle;
}
.be-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.be-kv dt {
  font-size: 12.5px;
}
.be-kv dd {
  font-size: 13px;
}
.be-kv dt,
.be-kv dd {
  white-space: nowrap;
}
.be-ok {
  color: #047857;
}
.be-bad {
  color: #b91c1c;
}
</style>
