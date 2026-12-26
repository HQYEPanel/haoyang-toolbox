<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  findSteadyStates,
  operatingCurves,
  simulateCstr,
  type CstrInput,
  type CstrOperatingCurves,
  type CstrSimulation,
  type CstrSteady,
} from "@haoyang/science-tools";

const { t } = useI18n();

const fields = reactive({
  tau: "10",
  t0: "350",
  ca0: "2",
  k0: "1e10",
  ea: "65",
  deltaH: "60",
  rhoCp: "4",
  h: "0.15",
  tc: "345",
  initCa: "1",
  initT: "340",
  tEnd: "40",
});

const activePreset = ref<"default" | "multi" | "">("default");

interface Preset {
  key: "default" | "multi";
  values: typeof fields;
}

const PRESETS: Preset[] = [
  {
    key: "default",
    values: {
      tau: "10",
      t0: "350",
      ca0: "2",
      k0: "1e10",
      ea: "65",
      deltaH: "60",
      rhoCp: "4",
      h: "0.15",
      tc: "345",
      initCa: "1",
      initT: "340",
      tEnd: "40",
    },
  },
  {
    key: "multi",
    values: {
      tau: "4.8",
      t0: "335.5",
      ca0: "1",
      k0: "1.446e11",
      ea: "83.5",
      deltaH: "239",
      rhoCp: "2.56",
      h: "0.039",
      tc: "324.7",
      initCa: "1",
      initT: "380",
      tEnd: "30",
    },
  },
];

function applyPreset(preset: Preset): void {
  Object.assign(fields, preset.values);
  activePreset.value = preset.key;
}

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

interface CstrView {
  error: string;
  input: CstrInput | null;
  states: CstrSteady[];
  curves: CstrOperatingCurves | null;
  sim: CstrSimulation | null;
  lo: number;
  hi: number;
  tEnd: number;
}

const view = computed<CstrView>(() => {
  const empty: CstrView = { error: t("tools.cstr-lab.invalid"), input: null, states: [], curves: null, sim: null, lo: 0, hi: 1, tEnd: 0 };
  const tau = readNumber(fields.tau);
  const t0 = readNumber(fields.t0);
  const ca0 = readNumber(fields.ca0);
  const k0 = readNumber(fields.k0);
  const ea = readNumber(fields.ea);
  const deltaH = readNumber(fields.deltaH);
  const rhoCp = readNumber(fields.rhoCp);
  const h = readNumber(fields.h);
  const tc = readNumber(fields.tc);
  const initCa = readNumber(fields.initCa);
  const initT = readNumber(fields.initT);
  const tEnd = readNumber(fields.tEnd);
  if ([tau, t0, ca0, k0, ea, deltaH, rhoCp, h, tc, initCa, initT, tEnd].some((v) => v === null)) return empty;
  try {
    const input: CstrInput = {
      tau: tau as number,
      t0: t0 as number,
      ca0: ca0 as number,
      k0: k0 as number,
      ea: ea as number,
      deltaH: deltaH as number,
      rhoCp: rhoCp as number,
      h: h as number,
      tc: tc as number,
    };
    const states = findSteadyStates(input);
    const sim = simulateCstr(input, { ca: initCa as number, temp: initT as number }, tEnd as number, 241);
    let lo: number;
    let hi: number;
    if (states.length > 0) {
      const temps = states.map((s) => s.temp);
      lo = Math.min(...temps, initT as number) - 25;
      hi = Math.max(...temps, initT as number) + 30;
    } else {
      lo = Math.min(input.t0, input.tc, initT as number) - 40;
      hi = Math.max(input.t0, input.tc, initT as number) + 80;
    }
    lo = Math.max(200, lo);
    hi = Math.min(900, hi);
    if (hi - lo < 50) {
      const mid = (hi + lo) / 2;
      lo = Math.max(200, mid - 25);
      hi = Math.min(900, mid + 25);
    }
    const curves = operatingCurves(input, 241, lo, hi);
    return { error: "", input, states, curves, sim, lo, hi, tEnd: tEnd as number };
  } catch {
    return empty;
  }
});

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

const OP = { W: 520, H: 268, left: 56, right: 16, top: 14, bottom: 42 };
const TIME = { W: 520, H: 210, left: 56, right: 16, top: 14, bottom: 42 };

const opPlot = computed(() => {
  const v = view.value;
  if (!v.curves || !v.input || !v.sim) return null;
  const { curves, input, sim, lo, hi } = v;
  const plotW = OP.W - OP.left - OP.right;
  const plotH = OP.H - OP.top - OP.bottom;
  const xOf = (temp: number): number => OP.left + ((temp - lo) / (hi - lo)) * plotW;
  let yMin = Math.min(0, ...curves.heatGen, ...curves.heatRem);
  let yMax = Math.max(0.1, ...curves.heatGen, ...curves.heatRem);
  const pad = (yMax - yMin) * 0.08;
  yMin -= pad;
  yMax += pad;
  const yOf = (value: number): number => OP.top + ((yMax - value) / (yMax - yMin)) * plotH;
  const makePath = (arr: number[]): string =>
    curves.temps.map((temp, i) => `${i === 0 ? "M" : "L"}${xOf(temp).toFixed(2)},${yOf(arr[i]!).toFixed(2)}`).join("");
  const genPath = makePath(curves.heatGen);
  const remPath = makePath(curves.heatRem);
  const steadyPoints = v.states.map((s) => ({
    temp: s.temp,
    x: xOf(s.temp),
    y: yOf(input.deltaH * s.rate),
  }));
  return {
    genPath,
    remPath,
    steadyPoints,
    xTicks: niceTicks(lo, hi, 4).map((value) => ({ value, x: xOf(value) })),
    yTicks: niceTicks(yMin, yMax, 4).map((value) => ({ value, y: yOf(value) })),
    initX: xOf(Math.min(hi, Math.max(lo, sim.initial.temp))),
    plotW,
    plotH,
  };
});

const tempPlot = computed(() => {
  const v = view.value;
  if (!v.sim || !v.curves) return null;
  const pts = v.sim.points;
  const tEnd = v.tEnd || 1;
  const plotW = TIME.W - TIME.left - TIME.right;
  const plotH = TIME.H - TIME.top - TIME.bottom;
  const temps = pts.map((p) => p.temp);
  const refs = v.states.map((s) => s.temp);
  let yMin = Math.min(...temps, ...refs, v.lo);
  let yMax = Math.max(...temps, ...refs, v.hi);
  const pad = Math.max(1, (yMax - yMin) * 0.08);
  yMin -= pad;
  yMax += pad;
  const xOf = (time: number): number => TIME.left + (time / tEnd) * plotW;
  const yOf = (temp: number): number => TIME.top + ((yMax - temp) / (yMax - yMin)) * plotH;
  const path = pts.map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.time).toFixed(2)},${yOf(p.temp).toFixed(2)}`).join("");
  return {
    path,
    xTicks: niceTicks(0, tEnd, 4).map((value) => ({ value, x: xOf(value) })),
    yTicks: niceTicks(yMin, yMax, 4).map((value) => ({ value, y: yOf(value) })),
    steadyLines: refs.filter((r) => r >= yMin && r <= yMax).map((r) => ({ temp: r, y: yOf(r) })),
    initY: yOf(pts[0]!.temp),
    plotW,
    plotH,
  };
});

const convPlot = computed(() => {
  const v = view.value;
  if (!v.sim) return null;
  const pts = v.sim.points;
  const tEnd = v.tEnd || 1;
  const plotW = TIME.W - TIME.left - TIME.right;
  const plotH = TIME.H - TIME.top - TIME.bottom;
  const xOf = (time: number): number => TIME.left + (time / tEnd) * plotW;
  const yOf = (value: number): number => TIME.top + ((1.05 - value) / 1.05) * plotH;
  const path = pts.map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.time).toFixed(2)},${yOf(Math.max(0, Math.min(1.05, p.conversion))).toFixed(2)}`).join("");
  return {
    path,
    xTicks: niceTicks(0, tEnd, 4).map((value) => ({ value, x: xOf(value) })),
    yTicks: [0, 0.25, 0.5, 0.75, 1].map((value) => ({ value, y: yOf(value) })),
    steadyLines: v.states.filter((s) => s.conversion >= 0 && s.conversion <= 1.05).map((s) => ({ y: yOf(s.conversion), value: s.conversion })),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.cstr-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`cstr-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.cstr-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.cstr-lab.hint") }}</p>

      <div class="hy-form-row cs-form">
        <div class="hy-field hy-field--plain">
          <label for="cstr-tau">{{ t("tools.cstr-lab.fields.tau") }}</label>
          <input id="cstr-tau" v-model="fields.tau" class="hy-input cs-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cstr-t0">{{ t("tools.cstr-lab.fields.t0") }}</label>
          <input id="cstr-t0" v-model="fields.t0" class="hy-input cs-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cstr-ca0">{{ t("tools.cstr-lab.fields.ca0") }}</label>
          <input id="cstr-ca0" v-model="fields.ca0" class="hy-input cs-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cstr-k0">{{ t("tools.cstr-lab.fields.k0") }}</label>
          <input id="cstr-k0" v-model="fields.k0" class="hy-input cs-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cstr-ea">{{ t("tools.cstr-lab.fields.ea") }}</label>
          <input id="cstr-ea" v-model="fields.ea" class="hy-input cs-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cstr-dh">{{ t("tools.cstr-lab.fields.deltaH") }}</label>
          <input id="cstr-dh" v-model="fields.deltaH" class="hy-input cs-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cstr-rhocp">{{ t("tools.cstr-lab.fields.rhoCp") }}</label>
          <input id="cstr-rhocp" v-model="fields.rhoCp" class="hy-input cs-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cstr-h">{{ t("tools.cstr-lab.fields.h") }}</label>
          <input id="cstr-h" v-model="fields.h" class="hy-input cs-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cstr-tc">{{ t("tools.cstr-lab.fields.tc") }}</label>
          <input id="cstr-tc" v-model="fields.tc" class="hy-input cs-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cstr-initca">{{ t("tools.cstr-lab.fields.initCa") }}</label>
          <input id="cstr-initca" v-model="fields.initCa" class="hy-input cs-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cstr-initt">{{ t("tools.cstr-lab.fields.initT") }}</label>
          <input id="cstr-initt" v-model="fields.initT" class="hy-input cs-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cstr-tend">{{ t("tools.cstr-lab.fields.tEnd") }}</label>
          <input id="cstr-tend" v-model="fields.tEnd" class="hy-input cs-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="cstr-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.input && view.sim && view.curves && opPlot && tempPlot && convPlot">
        <p v-if="view.sim.diverged" id="cstr-diverged" class="hy-error" role="alert">{{ t("tools.cstr-lab.labels.diverged") }}</p>

        <div class="cs-layout">
          <div class="cs-main">
            <div class="cs-chart-head">
              <span class="cs-sub">{{ t("tools.cstr-lab.labels.operatingChart") }}</span>
              <span class="cs-legend">
                <span><i class="cs-swatch cs-swatch--gen" />{{ t("tools.cstr-lab.labels.heatGen") }}</span>
                <span><i class="cs-swatch cs-swatch--rem" />{{ t("tools.cstr-lab.labels.heatRem") }}</span>
                <span><i class="cs-swatch cs-swatch--steady" />{{ t("tools.cstr-lab.labels.steadyMark") }}</span>
              </span>
            </div>
            <svg id="cstr-svg-op" class="cs-svg" :viewBox="`0 0 ${OP.W} ${OP.H}`" role="img" :aria-label="t('tools.cstr-lab.labels.operatingChart')">
              <line v-for="(tick, i) in opPlot.yTicks" :key="`oy${i}`" :x1="OP.left" :y1="tick.y" :x2="OP.W - OP.right" :y2="tick.y" class="cs-grid" />
              <line v-for="(tick, i) in opPlot.xTicks" :key="`ox${i}`" :x1="tick.x" :y1="OP.top" :x2="tick.x" :y2="OP.H - OP.bottom" class="cs-grid" />
              <line :x1="opPlot.initX" :y1="OP.top" :x2="opPlot.initX" :y2="OP.H - OP.bottom" class="cs-initline" />
              <path :d="opPlot.genPath" class="cs-curve cs-curve--gen" fill="none" />
              <path :d="opPlot.remPath" class="cs-curve cs-curve--rem" fill="none" />
              <circle v-for="(p, i) in opPlot.steadyPoints" :key="`op${i}`" :cx="p.x" :cy="p.y" r="5" class="cs-steady-dot" />
              <text v-for="(tick, i) in opPlot.yTicks" :key="`oyl${i}`" :x="OP.left - 8" :y="tick.y + 4" class="cs-tick" text-anchor="end">{{ fmt(tick.value, 1) }}</text>
              <text v-for="(tick, i) in opPlot.xTicks" :key="`oxl${i}`" :x="tick.x" :y="OP.H - 18" class="cs-tick" text-anchor="middle">{{ fmt(tick.value, 0) }}</text>
              <text :x="OP.left + opPlot.plotW / 2" :y="OP.H - 4" class="cs-ax" text-anchor="middle">{{ t("tools.cstr-lab.labels.axisTemp") }}</text>
              <text :x="13" :y="OP.top + opPlot.plotH / 2" class="cs-ax" text-anchor="middle" :transform="`rotate(-90 13 ${OP.top + opPlot.plotH / 2})`">{{ t("tools.cstr-lab.labels.axisRate") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.cstr-lab.notes.operating") }}</p>
          </div>

          <div class="cs-side">
            <div class="cs-chart-head">
              <span class="cs-sub">{{ t("tools.cstr-lab.labels.steadyTitle") }}</span>
              <span id="cstr-steady-count" class="hy-code">{{ view.states.length }}</span>
            </div>
            <table v-if="view.states.length" class="cs-table">
              <thead>
                <tr>
                  <th>T (K)</th>
                  <th>X</th>
                  <th>CA</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(s, i) in view.states" :key="`st${i}`">
                  <td><span :id="`cstr-steady-temp-${i}`" class="hy-code">{{ fmt(s.temp, 2) }}</span></td>
                  <td><span :id="`cstr-steady-conv-${i}`" class="hy-code">{{ fmt(s.conversion, 4) }}</span></td>
                  <td><span class="hy-code">{{ fmt(s.ca, 4) }}</span></td>
                </tr>
              </tbody>
            </table>
            <p v-else id="cstr-nosteady" class="hy-note">{{ t("tools.cstr-lab.labels.noSteady") }}</p>

            <dl class="hy-kv cs-kv">
              <dt>{{ t("tools.cstr-lab.labels.finalTemp") }}</dt>
              <dd><span id="cstr-final-temp" class="hy-code">{{ fmt(view.sim.final.temp, 2) }} K</span></dd>
              <dt>{{ t("tools.cstr-lab.labels.finalConv") }}</dt>
              <dd><span id="cstr-final-conv" class="hy-code">{{ fmt(view.sim.final.conversion, 4) }}</span></dd>
              <dt>{{ t("tools.cstr-lab.labels.finalCa") }}</dt>
              <dd><span id="cstr-final-ca" class="hy-code">{{ fmt(view.sim.final.ca, 4) }} mol/L</span></dd>
              <dt>{{ t("tools.cstr-lab.labels.maxTemp") }}</dt>
              <dd><span id="cstr-max-temp" class="hy-code">{{ fmt(view.sim.maxTemp, 2) }} K</span></dd>
            </dl>
          </div>
        </div>

        <div class="cs-charts2">
          <div class="cs-card">
            <div class="cs-chart-head">
              <span class="cs-sub">{{ t("tools.cstr-lab.labels.tempChart") }}</span>
            </div>
            <svg id="cstr-svg-temp" class="cs-svg" :viewBox="`0 0 ${TIME.W} ${TIME.H}`" role="img" :aria-label="t('tools.cstr-lab.labels.tempChart')">
              <line v-for="(tick, i) in tempPlot.yTicks" :key="`ty${i}`" :x1="TIME.left" :y1="tick.y" :x2="TIME.W - TIME.right" :y2="tick.y" class="cs-grid" />
              <line v-for="(tick, i) in tempPlot.xTicks" :key="`tx${i}`" :x1="tick.x" :y1="TIME.top" :x2="tick.x" :y2="TIME.H - TIME.bottom" class="cs-grid" />
              <line v-for="(line, i) in tempPlot.steadyLines" :key="`ts${i}`" :x1="TIME.left" :y1="line.y" :x2="TIME.W - TIME.right" :y2="line.y" class="cs-steadyline" />
              <line :x1="TIME.left" :y1="tempPlot.initY" :x2="TIME.W - TIME.right" :y2="tempPlot.initY" class="cs-initline" />
              <path :d="tempPlot.path" class="cs-curve cs-curve--temp" fill="none" />
              <text v-for="(tick, i) in tempPlot.yTicks" :key="`tyl${i}`" :x="TIME.left - 8" :y="tick.y + 4" class="cs-tick" text-anchor="end">{{ fmt(tick.value, 0) }}</text>
              <text v-for="(tick, i) in tempPlot.xTicks" :key="`txl${i}`" :x="tick.x" :y="TIME.H - 18" class="cs-tick" text-anchor="middle">{{ fmt(tick.value, 1) }}</text>
              <text :x="TIME.left + tempPlot.plotW / 2" :y="TIME.H - 4" class="cs-ax" text-anchor="middle">{{ t("tools.cstr-lab.labels.axisTime") }}</text>
              <text :x="13" :y="TIME.top + tempPlot.plotH / 2" class="cs-ax" text-anchor="middle" :transform="`rotate(-90 13 ${TIME.top + tempPlot.plotH / 2})`">{{ t("tools.cstr-lab.labels.axisTempChart") }}</text>
            </svg>
          </div>

          <div class="cs-card">
            <div class="cs-chart-head">
              <span class="cs-sub">{{ t("tools.cstr-lab.labels.convChart") }}</span>
            </div>
            <svg id="cstr-svg-conv" class="cs-svg" :viewBox="`0 0 ${TIME.W} ${TIME.H}`" role="img" :aria-label="t('tools.cstr-lab.labels.convChart')">
              <line v-for="(tick, i) in convPlot.yTicks" :key="`cy${i}`" :x1="TIME.left" :y1="tick.y" :x2="TIME.W - TIME.right" :y2="tick.y" class="cs-grid" />
              <line v-for="(tick, i) in convPlot.xTicks" :key="`cx${i}`" :x1="tick.x" :y1="TIME.top" :x2="tick.x" :y2="TIME.H - TIME.bottom" class="cs-grid" />
              <line v-for="(line, i) in convPlot.steadyLines" :key="`cs${i}`" :x1="TIME.left" :y1="line.y" :x2="TIME.W - TIME.right" :y2="line.y" class="cs-steadyline" />
              <path :d="convPlot.path" class="cs-curve cs-curve--conv" fill="none" />
              <text v-for="(tick, i) in convPlot.yTicks" :key="`cyl${i}`" :x="TIME.left - 8" :y="tick.y + 4" class="cs-tick" text-anchor="end">{{ fmt(tick.value, 2) }}</text>
              <text v-for="(tick, i) in convPlot.xTicks" :key="`cxl${i}`" :x="tick.x" :y="TIME.H - 18" class="cs-tick" text-anchor="middle">{{ fmt(tick.value, 1) }}</text>
              <text :x="TIME.left + convPlot.plotW / 2" :y="TIME.H - 4" class="cs-ax" text-anchor="middle">{{ t("tools.cstr-lab.labels.axisTime") }}</text>
              <text :x="13" :y="TIME.top + convPlot.plotH / 2" class="cs-ax" text-anchor="middle" :transform="`rotate(-90 13 ${TIME.top + convPlot.plotH / 2})`">{{ t("tools.cstr-lab.labels.axisConv") }}</text>
            </svg>
          </div>
        </div>
        <p class="hy-note">{{ t("tools.cstr-lab.notes.time") }}</p>
      </template>
    </section>
  </div>
</template>

<style scoped>
.cs-mono {
  font-family: var(--hy-mono);
}
.cs-form {
  margin-bottom: 4px;
}
.cs-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.cs-main {
  flex: 1 1 460px;
  min-width: 280px;
}
.cs-side {
  flex: 0 1 230px;
  min-width: 210px;
}
.cs-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 4px 0 5px;
}
.cs-sub {
  font-size: 14px;
  font-weight: 600;
}
.cs-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.cs-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.cs-initline {
  stroke: var(--hy-muted);
  stroke-width: 1;
  stroke-dasharray: 3 3;
}
.cs-steadyline {
  stroke: #059669;
  stroke-width: 0.9;
  stroke-dasharray: 5 4;
  opacity: 0.65;
}
.cs-curve {
  stroke-width: 2;
  stroke-linejoin: round;
}
.cs-curve--gen {
  stroke: #d97706;
}
.cs-curve--rem {
  stroke: #2563eb;
}
.cs-curve--temp {
  stroke: #2563eb;
}
.cs-curve--conv {
  stroke: #059669;
}
.cs-steady-dot {
  fill: #dc2626;
  stroke: var(--hy-surface);
  stroke-width: 1.4;
}
.cs-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.cs-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.cs-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
}
.cs-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.cs-swatch {
  width: 12px;
  height: 4px;
  border-radius: 2px;
  display: inline-block;
}
.cs-swatch--gen {
  background: #d97706;
}
.cs-swatch--rem {
  background: #2563eb;
}
.cs-swatch--steady {
  background: #dc2626;
  width: 8px;
  height: 8px;
  border-radius: 50%;
}
.cs-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
  text-align: center;
  margin-bottom: 10px;
}
.cs-table th,
.cs-table td {
  padding: 4px 6px;
  border-bottom: 1px solid var(--hy-border);
}
.cs-table th {
  color: var(--hy-muted);
  font-weight: 600;
  background: var(--hy-surface-2);
}
.cs-kv {
  min-width: 0;
  margin: 0;
}
.cs-charts2 {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 14px;
  margin-top: 14px;
}
.cs-card {
  min-width: 0;
}
</style>
