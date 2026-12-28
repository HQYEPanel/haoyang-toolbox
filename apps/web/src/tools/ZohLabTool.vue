<script setup lang="ts">
import { computed, reactive } from "vue";
import { useI18n } from "vue-i18n";
import { solveZoh, type ZohInput, type ZohResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface ZoForm {
  k: string;
  a: string;
  kp: string;
  ts: string;
}

const PRESETS: { key: string; form: ZoForm }[] = [
  { key: "standard", form: { k: "1", a: "1", kp: "2", ts: "0.2" } },
  { key: "coarse", form: { k: "1", a: "1", kp: "2", ts: "1.2" } },
  { key: "overdamped", form: { k: "1", a: "4", kp: "2", ts: "0.1" } },
  { key: "unstableT", form: { k: "1", a: "1", kp: "2", ts: "3" } },
];

const form = reactive<ZoForm>({ ...PRESETS[0]!.form });
const FORM_KEYS = Object.keys(PRESETS[0]!.form) as (keyof ZoForm)[];

function applyPreset(p: { form: ZoForm }): void {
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

function polesText(poles: { re: number; im: number }[]): string {
  if (!poles.length) return "—";
  const sorted = [...poles].sort((a, b) => a.re - b.re || a.im - b.im);
  const seen = new Set<string>();
  const parts: string[] = [];
  for (const p of sorted) {
    const im = Math.abs(p.im);
    const key = im < 1e-7 ? p.re.toFixed(3) : `${p.re.toFixed(3)}±${im.toFixed(3)}j`;
    if (seen.has(key)) continue;
    seen.add(key);
    parts.push(key);
  }
  return parts.join(", ");
}

const view = computed<{ result: ZohResult | null; error: string }>(() => {
  const nums = [readNumber(form.k), readNumber(form.a), readNumber(form.kp), readNumber(form.ts)];
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.zoh-lab.invalid") };
  try {
    const [plantGainK, plantA, controllerKp, sampleTimeS] = nums as number[];
    const input: ZohInput = {
      plantGainK: plantGainK!,
      plantA: plantA!,
      controllerKp: controllerKp!,
      sampleTimeS: sampleTimeS!,
    };
    return { result: solveZoh(input), error: "" };
  } catch {
    return { result: null, error: t("tools.zoh-lab.invalid") };
  }
});

const CH = { W: 540, H: 270, left: 50, right: 16, top: 16, bottom: 38 };

const plot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = CH.W - CH.left - CH.right;
  const plotH = CH.H - CH.top - CH.bottom;
  let contMax = 1;
  let contMin = 0;
  for (const s of r.series) {
    contMax = Math.max(contMax, s.yCont);
    contMin = Math.min(contMin, s.yCont);
  }
  const yMax = Math.max(1.15, contMax * 1.08);
  const yMin = Math.min(0, contMin * 1.05);
  const span = yMax - yMin || 1;
  const xOf = (time: number): number => CH.left + (time / r.timeEndS) * plotW;
  const yOf = (v: number): number => CH.top + ((yMax - Math.min(yMax, Math.max(yMin, v))) / span) * plotH;
  const series = r.series;
  let dCont = "";
  for (let i = 0; i < series.length; i += 2) {
    dCont += `${i === 0 ? "M" : "L"}${xOf(series[i]!.t).toFixed(2)},${yOf(series[i]!.yCont).toFixed(2)}`;
  }
  let dDisc = "";
  for (let i = 0; i < series.length; i += 1) {
    const x = xOf(series[i]!.t);
    const y = yOf(series[i]!.yDisc);
    if (i === 0) dDisc += `M${x.toFixed(2)},${y.toFixed(2)}`;
    else {
      const yPrev = yOf(series[i - 1]!.yDisc);
      dDisc += `L${x.toFixed(2)},${yPrev.toFixed(2)}L${x.toFixed(2)},${y.toFixed(2)}`;
    }
  }
  const xTicks: { v: number; x: number }[] = [];
  for (let i = 0; i <= 4; i += 1) xTicks.push({ v: (i * r.timeEndS) / 4, x: xOf((i * r.timeEndS) / 4) });
  const yTicks: { v: number; y: number }[] = [];
  const rawStep = span / 4;
  const pow = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((c) => c >= rawStep) ?? 10 * pow;
  for (let v = Math.ceil(yMin / step) * step; v <= yMax + 1e-9; v += step) yTicks.push({ v, y: yOf(v) });
  return {
    dCont,
    dDisc,
    spY: yOf(1),
    xTicks,
    yTicks,
    plotW,
    plotH,
  };
});

const matrixText = computed(() => {
  const r = view.value.result;
  if (!r) return { ad: "", bd: "" };
  return {
    ad: `[${fmt(r.ad[0][0], 3)}, ${fmt(r.ad[0][1], 3)}; ${fmt(r.ad[1][0], 3)}, ${fmt(r.ad[1][1], 3)}]`,
    bd: `[${fmt(r.bd[0], 4)}, ${fmt(r.bd[1], 4)}]`,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.zoh-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`zo-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.zoh-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.zoh-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="zo-k">{{ t("tools.zoh-lab.fields.plantGainK") }}</label>
          <input id="zo-k" v-model="form.k" class="hy-input zo-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="zo-a">{{ t("tools.zoh-lab.fields.plantA") }}</label>
          <input id="zo-a" v-model="form.a" class="hy-input zo-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="zo-kp">{{ t("tools.zoh-lab.fields.controllerKp") }}</label>
          <input id="zo-kp" v-model="form.kp" class="hy-input zo-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="zo-t">{{ t("tools.zoh-lab.fields.sampleTime") }}</label>
          <input id="zo-t" v-model="form.ts" class="hy-input zo-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="zo-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && plot">
        <div class="zo-layout">
          <div class="zo-main">
            <div class="zo-chart-head">
              <span class="zo-sub">{{ t("tools.zoh-lab.labels.chartStep") }}</span>
              <span class="zo-legend">
                <span><i class="zo-swatch" />{{ t("tools.zoh-lab.labels.legendCont") }}</span>
                <span><i class="zo-swatch zo-swatch--disc" />{{ t("tools.zoh-lab.labels.legendDisc") }}</span>
              </span>
            </div>
            <svg id="zo-svg-step" class="zo-svg" :viewBox="`0 0 ${CH.W} ${CH.H}`" role="img" :aria-label="t('tools.zoh-lab.labels.chartStep')">
              <line v-for="(tick, i) in plot.yTicks" :key="`zy${i}`" :x1="CH.left" :y1="tick.y" :x2="CH.W - CH.right" :y2="tick.y" class="zo-grid" />
              <line v-for="(tick, i) in plot.xTicks" :key="`zx${i}`" :x1="tick.x" :y1="CH.top" :x2="tick.x" :y2="CH.H - CH.bottom" class="zo-grid" />
              <line :x1="CH.left" :y1="plot.spY" :x2="CH.W - CH.right" :y2="plot.spY" class="zo-sp" />
              <path id="zo-path-cont" :d="plot.dCont" class="zo-curve" fill="none" />
              <path id="zo-path-disc" :d="plot.dDisc" class="zo-curve-disc" fill="none" />
              <text v-for="(tick, i) in plot.yTicks" :key="`zyl${i}`" :x="CH.left - 6" :y="tick.y + 3" class="zo-tick" text-anchor="end">{{ fmt(tick.v, 2) }}</text>
              <text v-for="(tick, i) in plot.xTicks" :key="`zxl${i}`" :x="tick.x" :y="CH.H - 18" class="zo-tick" text-anchor="middle">{{ fmt(tick.v, 1) }}</text>
              <text :x="CH.left + plot.plotW / 2" :y="CH.H - 3" class="zo-ax" text-anchor="middle">{{ t("tools.zoh-lab.labels.axisTime") }}</text>
              <text :x="12" :y="CH.top + plot.plotH / 2" class="zo-ax" text-anchor="middle" :transform="`rotate(-90 12 ${CH.top + plot.plotH / 2})`">{{ t("tools.zoh-lab.labels.axisY") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.zoh-lab.notes.curve") }}</p>
          </div>

          <div class="zo-side">
            <h3 class="zo-sub">{{ t("tools.zoh-lab.labels.groupCont") }}</h3>
            <dl class="hy-kv zo-kv">
              <dt>{{ t("tools.zoh-lab.labels.contPoles") }}</dt>
              <dd><span id="zo-ctp" class="hy-code">{{ polesText(view.result.contPoles) }}</span></dd>
              <dt>{{ t("tools.zoh-lab.labels.overshoot") }}</dt>
              <dd><span id="zo-os" class="hy-code">{{ fmt(view.result.contOvershootPct, 2) }}%</span></dd>
              <dt>{{ t("tools.zoh-lab.labels.settling") }}</dt>
              <dd><span id="zo-ts" class="hy-code">{{ fmt(view.result.contSettlingS, 3) }} s</span></dd>
              <dt>{{ t("tools.zoh-lab.labels.steady") }}</dt>
              <dd><span id="zo-ss" class="hy-code">{{ fmt(view.result.steadyState, 2) }}</span></dd>
            </dl>
            <h3 class="zo-sub">{{ t("tools.zoh-lab.labels.groupDisc") }}</h3>
            <dl class="hy-kv zo-kv">
              <dt>{{ t("tools.zoh-lab.labels.discPoles") }}</dt>
              <dd><span id="zo-dpoles" class="hy-code">{{ polesText(view.result.discPoles) }}</span></dd>
              <dt>{{ t("tools.zoh-lab.labels.maxMag") }}</dt>
              <dd><span id="zo-dmag" class="hy-code">{{ fmt(view.result.maxPoleMag, 4) }}</span></dd>
              <dt>{{ t("tools.zoh-lab.labels.discStable") }}</dt>
              <dd>
                <span id="zo-dstable" class="hy-code" :class="view.result.discStable ? 'zo-ok' : 'zo-bad'">{{ t(view.result.discStable ? "tools.zoh-lab.labels.yes" : "tools.zoh-lab.labels.no") }}</span>
              </dd>
              <dt>{{ t("tools.zoh-lab.labels.criticalT") }}</dt>
              <dd><span id="zo-crit" class="hy-code">{{ fmt(view.result.criticalSampleTimeS, 3) }} s</span></dd>
            </dl>
            <h3 class="zo-sub">{{ t("tools.zoh-lab.labels.groupMatrix") }}</h3>
            <dl class="hy-kv zo-kv">
              <dt>Ad</dt>
              <dd><span id="zo-ad" class="hy-code zo-wrap">{{ matrixText.ad }}</span></dd>
              <dt>Bd</dt>
              <dd><span id="zo-bd" class="hy-code">{{ matrixText.bd }}</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.zoh-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.zo-mono {
  font-family: var(--hy-mono);
}
.zo-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.zo-main {
  flex: 1 1 430px;
  min-width: 270px;
}
.zo-side {
  flex: 0 0 252px;
  min-width: 218px;
}
.zo-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 6px 0 4px;
}
.zo-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 10px 0 4px;
}
.zo-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.zo-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.zo-sp {
  stroke: #57534e;
  stroke-width: 1.1;
  stroke-dasharray: 6 4;
}
.zo-curve {
  stroke: #2563eb;
  stroke-width: 2;
  stroke-linejoin: round;
}
.zo-curve-disc {
  stroke: #059669;
  stroke-width: 1.6;
  stroke-linejoin: round;
}
.zo-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.zo-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.zo-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.zo-swatch {
  display: inline-block;
  width: 14px;
  height: 3px;
  background: #2563eb;
  border-radius: 2px;
  margin-right: 4px;
  vertical-align: middle;
}
.zo-swatch--disc {
  background: #059669;
  height: 2px;
}
.zo-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.zo-kv dt {
  font-size: 12.5px;
}
.zo-kv dd {
  font-size: 13px;
}
.zo-kv dt,
.zo-kv dd {
  white-space: nowrap;
}
.zo-wrap {
  white-space: normal !important;
  word-break: break-all;
}
.zo-ok {
  color: #047857;
}
.zo-bad {
  color: #b91c1c;
}
</style>
