<script setup lang="ts">
import { computed, reactive } from "vue";
import { useI18n } from "vue-i18n";
import { solveNozzle, type NozzleInput, type NozzleRegime, type NozzleResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface NoForm {
  gamma: string;
  r: string;
  p0: string;
  t0: string;
  astar: string;
  ar: string;
  pb: string;
}

const PRESETS: { key: string; form: NoForm }[] = [
  { key: "designAir", form: { gamma: "1.4", r: "287", p0: "500", t0: "300", astar: "10", ar: "2.5", pb: "25" } },
  { key: "subAir", form: { gamma: "1.4", r: "287", p0: "500", t0: "300", astar: "10", ar: "2.5", pb: "490" } },
  { key: "chokeAir", form: { gamma: "1.4", r: "287", p0: "300", t0: "300", astar: "5", ar: "1", pb: "120" } },
  { key: "helium", form: { gamma: "1.667", r: "2077", p0: "1000", t0: "400", astar: "5", ar: "4", pb: "10" } },
];

const form = reactive<NoForm>({ ...PRESETS[0]!.form });
const FORM_KEYS = Object.keys(PRESETS[0]!.form) as (keyof NoForm)[];

function applyPreset(p: { form: NoForm }): void {
  Object.assign(form, p.form);
}

const activePreset = computed(() => PRESETS.find((p) => FORM_KEYS.every((k) => p.form[k] === form[k]))?.key ?? "");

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

const view = computed<{ result: NozzleResult | null; error: string }>(() => {
  const nums = [
    readNumber(form.gamma),
    readNumber(form.r),
    readNumber(form.p0),
    readNumber(form.t0),
    readNumber(form.astar),
    readNumber(form.ar),
    readNumber(form.pb),
  ];
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.nozzle-lab.invalid") };
  try {
    const [gamma, gasConstant, stagnationPressureKpa, stagnationTempK, throatAreaCm2, areaRatio, backPressureKpa] =
      nums as number[];
    const input: NozzleInput = {
      gamma: gamma!,
      gasConstant: gasConstant!,
      stagnationPressureKpa: stagnationPressureKpa!,
      stagnationTempK: stagnationTempK!,
      throatAreaCm2: throatAreaCm2!,
      areaRatio: areaRatio!,
      backPressureKpa: backPressureKpa!,
    };
    return { result: solveNozzle(input), error: "" };
  } catch {
    return { result: null, error: t("tools.nozzle-lab.invalid") };
  }
});

const REGIME_KEYS: Record<NozzleRegime, string> = {
  subsonic: "regSubsonic",
  choked: "regChoked",
  design: "regDesign",
  over: "regOver",
};

const CHART = { W: 540, H: 280, left: 56, right: 16, top: 16, bottom: 40 };

const plot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = CHART.W - CHART.left - CHART.right;
  const plotH = CHART.H - CHART.top - CHART.bottom;
  const yMax = r.chokedMassFlowKgS * 1.12;
  const xOf = (pr: number): number => CHART.left + pr * plotW;
  const yOf = (mdot: number): number => CHART.top + ((yMax - mdot) / yMax) * plotH;
  const d = r.curve.map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.pr).toFixed(2)},${yOf(p.mdot).toFixed(2)}`).join(" ");
  const curPr = r.input.backPressureKpa / r.input.stagnationPressureKpa;
  const yTicks: { v: number; y: number }[] = [];
  const rawStep = yMax / 4;
  const pow = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((c) => c >= rawStep) ?? 10 * pow;
  for (let v = 0; v <= yMax + 1e-9; v += step) yTicks.push({ v, y: yOf(v) });
  return {
    d,
    curX: xOf(curPr),
    curY: yOf(r.massFlowKgS),
    plateauY: yOf(r.chokedMassFlowKgS),
    xTicks: [0, 0.25, 0.5, 0.75, 1].map((v) => ({ v, x: xOf(v) })),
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
        <h2>{{ t("tools.nozzle-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`no-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.nozzle-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.nozzle-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="no-g">{{ t("tools.nozzle-lab.fields.gamma") }}</label>
          <input id="no-g" v-model="form.gamma" class="hy-input no-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="no-r">{{ t("tools.nozzle-lab.fields.gasConstant") }}</label>
          <input id="no-r" v-model="form.r" class="hy-input no-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="no-p0">{{ t("tools.nozzle-lab.fields.p0") }}</label>
          <input id="no-p0" v-model="form.p0" class="hy-input no-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="no-t0">{{ t("tools.nozzle-lab.fields.t0") }}</label>
          <input id="no-t0" v-model="form.t0" class="hy-input no-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="no-throat">{{ t("tools.nozzle-lab.fields.throatArea") }}</label>
          <input id="no-throat" v-model="form.astar" class="hy-input no-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="no-ar">{{ t("tools.nozzle-lab.fields.areaRatio") }}</label>
          <input id="no-ar" v-model="form.ar" class="hy-input no-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="no-pb">{{ t("tools.nozzle-lab.fields.backPressure") }}</label>
          <input id="no-pb" v-model="form.pb" class="hy-input no-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="no-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && plot">
        <div class="no-layout">
          <div class="no-main">
            <div class="no-chart-head">
              <span class="no-sub">{{ t("tools.nozzle-lab.labels.chartFlow") }}</span>
              <span class="no-legend">
                <span><i class="no-swatch" />{{ t("tools.nozzle-lab.labels.legendCurve") }}</span>
                <span><i class="no-dot" />{{ t("tools.nozzle-lab.labels.legendPoint") }}</span>
              </span>
            </div>
            <svg id="no-svg-flow" class="no-svg" :viewBox="`0 0 ${CHART.W} ${CHART.H}`" role="img" :aria-label="t('tools.nozzle-lab.labels.chartFlow')">
              <line v-for="(tick, i) in plot.yTicks" :key="`ny${i}`" :x1="CHART.left" :y1="tick.y" :x2="CHART.W - CHART.right" :y2="tick.y" class="no-grid" />
              <line v-for="(tick, i) in plot.xTicks" :key="`nx${i}`" :x1="tick.x" :y1="CHART.top" :x2="tick.x" :y2="CHART.H - CHART.bottom" class="no-grid" />
              <line :x1="CHART.left" :y1="plot.plateauY" :x2="CHART.W - CHART.right" :y2="plot.plateauY" class="no-plateau" />
              <path id="no-path-flow" :d="plot.d" class="no-curve" fill="none" />
              <line :x1="plot.curX" :y1="CHART.top" :x2="plot.curX" :y2="CHART.H - CHART.bottom" class="no-mark" />
              <circle :cx="plot.curX" :cy="plot.curY" r="4.2" class="no-cur" />
              <text v-for="(tick, i) in plot.yTicks" :key="`nyl${i}`" :x="CHART.left - 7" :y="tick.y + 3" class="no-tick" text-anchor="end">{{ fmt(tick.v, tick.v < 0.1 ? 3 : 2) }}</text>
              <text v-for="(tick, i) in plot.xTicks" :key="`nxl${i}`" :x="tick.x" :y="CHART.H - 20" class="no-tick" text-anchor="middle">{{ tick.v }}</text>
              <text :x="CHART.left + plot.plotW / 2" :y="CHART.H - 4" class="no-ax" text-anchor="middle">{{ t("tools.nozzle-lab.labels.axisPr") }}</text>
              <text :x="14" :y="CHART.top + plot.plotH / 2" class="no-ax" text-anchor="middle" :transform="`rotate(-90 14 ${CHART.top + plot.plotH / 2})`">{{ t("tools.nozzle-lab.labels.axisMdot") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.nozzle-lab.notes.curve") }}</p>
          </div>

          <div class="no-side">
            <h3 class="no-sub">{{ t("tools.nozzle-lab.labels.groupCritical") }}</h3>
            <dl class="hy-kv no-kv">
              <dt>{{ t("tools.nozzle-lab.labels.pcrit") }}</dt>
              <dd><span id="no-pcrit" class="hy-code">{{ fmt(view.result.criticalRatio, 4) }}</span></dd>
              <dt>{{ t("tools.nozzle-lab.labels.tstar") }}</dt>
              <dd><span id="no-tstar" class="hy-code">{{ fmt(view.result.criticalTempK, 2) }} K</span></dd>
              <dt>{{ t("tools.nozzle-lab.labels.rhostar") }}</dt>
              <dd><span id="no-rhostar" class="hy-code">{{ fmt(view.result.criticalDensity, 4) }} kg/m³</span></dd>
              <dt>a*</dt>
              <dd><span id="no-astar" class="hy-code">{{ fmt(view.result.criticalVelocityMS, 1) }} m/s</span></dd>
              <dt>{{ t("tools.nozzle-lab.labels.mchoke") }}</dt>
              <dd><span id="no-mchoke" class="hy-code">{{ fmt(view.result.chokedMassFlowKgS, 4) }} kg/s</span></dd>
            </dl>
            <h3 class="no-sub">{{ t("tools.nozzle-lab.labels.groupArea") }}</h3>
            <dl class="hy-kv no-kv">
              <dt>{{ t("tools.nozzle-lab.labels.exitArea") }}</dt>
              <dd><span id="no-ae" class="hy-code">{{ fmt(view.result.exitAreaCm2, 2) }} cm²</span></dd>
              <dt>{{ t("tools.nozzle-lab.labels.mSub") }}</dt>
              <dd><span id="no-msub" class="hy-code">{{ fmt(view.result.machSub, 3) }}</span></dd>
              <dt>{{ t("tools.nozzle-lab.labels.mSup") }}</dt>
              <dd><span id="no-msup" class="hy-code">{{ fmt(view.result.machSup, 3) }}</span></dd>
            </dl>
            <h3 class="no-sub">{{ t("tools.nozzle-lab.labels.groupExit") }}</h3>
            <dl class="hy-kv no-kv">
              <dt>{{ t("tools.nozzle-lab.labels.backRatio") }}</dt>
              <dd><span id="no-pr" class="hy-code">{{ fmt(view.result.input.backPressureKpa / view.result.input.stagnationPressureKpa, 4) }}</span></dd>
              <dt>{{ t("tools.nozzle-lab.labels.exitMach") }}</dt>
              <dd><span id="no-me" class="hy-code">{{ fmt(view.result.exitMach, 3) }}</span></dd>
              <dt>{{ t("tools.nozzle-lab.labels.exitPressure") }}</dt>
              <dd><span id="no-pe" class="hy-code">{{ fmt(view.result.exitPressureKpa, 2) }} kPa</span></dd>
              <dt>{{ t("tools.nozzle-lab.labels.exitTemp") }}</dt>
              <dd><span id="no-te" class="hy-code">{{ fmt(view.result.exitTempK, 2) }} K</span></dd>
              <dt>{{ t("tools.nozzle-lab.labels.exitVelocity") }}</dt>
              <dd><span id="no-ve" class="hy-code">{{ fmt(view.result.exitVelocityMS, 1) }} m/s</span></dd>
              <dt>{{ t("tools.nozzle-lab.labels.exitDensity") }}</dt>
              <dd><span id="no-rhoe" class="hy-code">{{ fmt(view.result.exitDensity, 4) }} kg/m³</span></dd>
              <dt>{{ t("tools.nozzle-lab.labels.mdot") }}</dt>
              <dd><span id="no-mdot" class="hy-code">{{ fmt(view.result.massFlowKgS, 4) }} kg/s</span></dd>
              <dt>{{ t("tools.nozzle-lab.labels.regime") }}</dt>
              <dd>
                <span id="no-regime" class="hy-code" :class="view.result.regime === 'design' || view.result.regime === 'choked' ? 'no-ok' : 'no-warn'">
                  {{ t(`tools.nozzle-lab.labels.${REGIME_KEYS[view.result.regime]}`) }}
                </span>
              </dd>
            </dl>
            <p class="hy-note">{{ t("tools.nozzle-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.no-mono {
  font-family: var(--hy-mono);
}
.no-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.no-main {
  flex: 1 1 430px;
  min-width: 270px;
}
.no-side {
  flex: 0 0 256px;
  min-width: 222px;
}
.no-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 4px 0 5px;
}
.no-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 10px 0 4px;
}
.no-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.no-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.no-plateau {
  stroke: #059669;
  stroke-width: 1.1;
  stroke-dasharray: 5 4;
}
.no-curve {
  stroke: #2563eb;
  stroke-width: 2;
  stroke-linejoin: round;
}
.no-mark {
  stroke: #f59e0b;
  stroke-width: 1.2;
  stroke-dasharray: 4 3;
}
.no-cur {
  fill: #f59e0b;
  stroke: #92400e;
  stroke-width: 1.2;
}
.no-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.no-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.no-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.no-swatch {
  display: inline-block;
  width: 14px;
  height: 3px;
  background: #2563eb;
  border-radius: 2px;
  margin-right: 4px;
  vertical-align: middle;
}
.no-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #f59e0b;
  border: 1px solid #92400e;
  margin-right: 4px;
  vertical-align: middle;
  box-sizing: border-box;
}
.no-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.no-kv dt {
  font-size: 12.5px;
}
.no-kv dd {
  font-size: 13px;
}
.no-kv dt,
.no-kv dd {
  white-space: nowrap;
}
.no-ok {
  color: #047857;
}
.no-warn {
  color: #b45309;
}
</style>
