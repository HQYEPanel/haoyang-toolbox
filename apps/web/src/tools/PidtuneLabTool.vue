<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  PID_METHODS,
  solvePidTune,
  type PidMethod,
  type PidTuneInput,
  type PidTuneResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

interface PtPreset {
  key: "standard" | "delay" | "lag" | "highgain";
  method: PidMethod;
  k: string;
  tau: string;
  theta: string;
  lambda: string;
  sp: string;
}

const PRESETS: PtPreset[] = [
  { key: "standard", method: "imc", k: "1", tau: "10", theta: "2.5", lambda: "1", sp: "1" },
  { key: "delay", method: "imc", k: "1.5", tau: "5", theta: "4", lambda: "1", sp: "1" },
  { key: "lag", method: "znClosed", k: "0.8", tau: "20", theta: "1.5", lambda: "1.5", sp: "1" },
  { key: "highgain", method: "cohenCoon", k: "3", tau: "8", theta: "1.2", lambda: "0.8", sp: "2" },
];

const METHOD_COLORS: Record<PidMethod, string> = {
  znOpen: "#f59e0b",
  znClosed: "#2563eb",
  cohenCoon: "#7c3aed",
  imc: "#059669",
};

const method = ref<PidMethod>(PRESETS[0]!.method);
const kInput = ref(PRESETS[0]!.k);
const tauInput = ref(PRESETS[0]!.tau);
const thetaInput = ref(PRESETS[0]!.theta);
const lambdaInput = ref(PRESETS[0]!.lambda);
const spInput = ref(PRESETS[0]!.sp);

function applyPreset(p: PtPreset): void {
  method.value = p.method;
  kInput.value = p.k;
  tauInput.value = p.tau;
  thetaInput.value = p.theta;
  lambdaInput.value = p.lambda;
  spInput.value = p.sp;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.method === method.value &&
      p.k === kInput.value.trim() &&
      p.tau === tauInput.value.trim() &&
      p.theta === thetaInput.value.trim() &&
      p.lambda === lambdaInput.value.trim() &&
      p.sp === spInput.value.trim(),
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

function fmtOpt(value: number | null, digits = 2, suffix = ""): string {
  return value === null || !Number.isFinite(value) ? "—" : `${fmt(value, digits)}${suffix}`;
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

const view = computed<{ result: PidTuneResult | null; error: string }>(() => {
  const nums = [
    readNumber(kInput.value),
    readNumber(tauInput.value),
    readNumber(thetaInput.value),
    readNumber(lambdaInput.value),
    readNumber(spInput.value),
  ];
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.pidtune-lab.invalid") };
  try {
    const [gainK, tauS, delayS, lambdaRatio, setpoint] = nums as number[];
    const input: PidTuneInput = {
      gainK: gainK!,
      tauS: tauS!,
      delayS: delayS!,
      lambdaRatio: lambdaRatio!,
      setpoint: setpoint!,
      method: method.value,
    };
    return { result: solvePidTune(input), error: "" };
  } catch {
    return { result: null, error: t("tools.pidtune-lab.invalid") };
  }
});

const STEP = { W: 540, H: 286, left: 52, right: 16, top: 18, bottom: 42 };

const stepPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = STEP.W - STEP.left - STEP.right;
  const plotH = STEP.H - STEP.top - STEP.bottom;
  const sp = r.input.setpoint;
  let yMin = 0;
  let yMax = sp;
  for (const resp of r.responses) {
    for (let i = 0; i < resp.y.length; i += 8) {
      yMin = Math.min(yMin, resp.y[i]!);
      yMax = Math.max(yMax, resp.y[i]!);
    }
  }
  const pad = Math.max((yMax - yMin) * 0.08, 0.05 * sp);
  yMin -= pad;
  yMax += pad;
  const xOf = (time: number): number => STEP.left + (time / r.timeEndS) * plotW;
  const yOf = (value: number): number => STEP.top + ((yMax - value) / (yMax - yMin)) * plotH;
  const paths = r.responses.map((resp) => {
    let d = "";
    for (let i = 0; i < resp.tS.length; i += 4) {
      d += `${i === 0 ? "M" : "L"}${xOf(resp.tS[i]!).toFixed(2)},${yOf(resp.y[i]!).toFixed(2)}`;
    }
    return { method: resp.method, color: METHOD_COLORS[resp.method], d };
  });
  return {
    paths,
    spY: yOf(sp),
    xTicks: niceTicks(0, r.timeEndS, 4).map((v) => ({ v, x: xOf(v) })),
    yTicks: niceTicks(yMin, yMax, 4).map((v) => ({ v, y: yOf(v) })),
    plotW,
    plotH,
  };
});

const CTRL = { W: 540, H: 250, left: 52, right: 16, top: 18, bottom: 42 };

const ctrlPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const resp = r.responses.find((x) => x.method === r.selected.method) ?? r.responses[0]!;
  const plotW = CTRL.W - CTRL.left - CTRL.right;
  const plotH = CTRL.H - CTRL.top - CTRL.bottom;
  let uMin = 0;
  let uMax = 0;
  for (let i = 0; i < resp.u.length; i += 8) {
    uMin = Math.min(uMin, resp.u[i]!);
    uMax = Math.max(uMax, resp.u[i]!);
  }
  const pad = Math.max((uMax - uMin) * 0.08, 1e-6);
  uMin -= pad;
  uMax += pad;
  const xOf = (time: number): number => CTRL.left + (time / r.timeEndS) * plotW;
  const yOf = (value: number): number => CTRL.top + ((uMax - value) / (uMax - uMin)) * plotH;
  let d = "";
  for (let i = 0; i < resp.u.length; i += 4) {
    d += `${i === 0 ? "M" : "L"}${xOf(resp.tS[i]!).toFixed(2)},${yOf(resp.u[i]!).toFixed(2)}`;
  }
  return {
    d,
    zeroY: yOf(0),
    color: METHOD_COLORS[resp.method],
    xTicks: niceTicks(0, r.timeEndS, 4).map((v) => ({ v, x: xOf(v) })),
    yTicks: niceTicks(uMin, uMax, 4).map((v) => ({ v, y: yOf(v) })),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.pidtune-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`pt-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.pidtune-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.pidtune-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="pt-method">{{ t("tools.pidtune-lab.fields.method") }}</label>
          <select id="pt-method" v-model="method" class="hy-input pt-mono">
            <option v-for="m in PID_METHODS" :key="m" :value="m">
              {{ t(`tools.pidtune-lab.methods.${m}`) }}
            </option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pt-k">{{ t("tools.pidtune-lab.fields.gainK") }}</label>
          <input id="pt-k" v-model="kInput" class="hy-input pt-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pt-tau">{{ t("tools.pidtune-lab.fields.tauS") }}</label>
          <input id="pt-tau" v-model="tauInput" class="hy-input pt-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pt-theta">{{ t("tools.pidtune-lab.fields.delayS") }}</label>
          <input id="pt-theta" v-model="thetaInput" class="hy-input pt-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pt-lambda">{{ t("tools.pidtune-lab.fields.lambdaRatio") }}</label>
          <input id="pt-lambda" v-model="lambdaInput" class="hy-input pt-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pt-sp">{{ t("tools.pidtune-lab.fields.setpoint") }}</label>
          <input id="pt-sp" v-model="spInput" class="hy-input pt-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="pt-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && stepPlot && ctrlPlot">
        <div class="pt-layout">
          <div class="pt-main">
            <div class="pt-chart-head">
              <span class="pt-sub">{{ t("tools.pidtune-lab.labels.chartStep") }}</span>
              <span class="pt-legend">
                <span v-for="m in PID_METHODS" :key="m">
                  <i class="pt-swatch" :style="{ background: METHOD_COLORS[m] }" />{{ t(`tools.pidtune-lab.methods.${m}`) }}
                </span>
              </span>
            </div>
            <svg id="pt-svg-step" class="pt-svg" :viewBox="`0 0 ${STEP.W} ${STEP.H}`" role="img" :aria-label="t('tools.pidtune-lab.labels.chartStep')">
              <line v-for="(tick, i) in stepPlot.yTicks" :key="`sy${i}`" :x1="STEP.left" :y1="tick.y" :x2="STEP.W - STEP.right" :y2="tick.y" class="pt-grid" />
              <line v-for="(tick, i) in stepPlot.xTicks" :key="`sx${i}`" :x1="tick.x" :y1="STEP.top" :x2="tick.x" :y2="STEP.H - STEP.bottom" class="pt-grid" />
              <line :x1="STEP.left" :y1="stepPlot.spY" :x2="STEP.W - STEP.right" :y2="stepPlot.spY" class="pt-sp" />
              <path v-for="line in stepPlot.paths" :id="`pt-path-${line.method}`" :key="line.method" :d="line.d" class="pt-curve" :stroke="line.color" fill="none" />
              <text v-for="(tick, i) in stepPlot.yTicks" :key="`syl${i}`" :x="STEP.left - 8" :y="tick.y + 4" class="pt-tick" text-anchor="end">{{ fmt(tick.v, tick.v < 10 ? 2 : 1) }}</text>
              <text v-for="(tick, i) in stepPlot.xTicks" :key="`sxl${i}`" :x="tick.x" :y="STEP.H - 22" class="pt-tick" text-anchor="middle">{{ fmt(tick.v, 0) }}</text>
              <text :x="STEP.left + stepPlot.plotW / 2" :y="STEP.H - 5" class="pt-ax" text-anchor="middle">{{ t("tools.pidtune-lab.labels.axisTime") }}</text>
              <text :x="14" :y="STEP.top + stepPlot.plotH / 2" class="pt-ax" text-anchor="middle" :transform="`rotate(-90 14 ${STEP.top + stepPlot.plotH / 2})`">{{ t("tools.pidtune-lab.labels.axisY") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.pidtune-lab.notes.step") }}</p>

            <div class="pt-chart-head">
              <span class="pt-sub">{{ t("tools.pidtune-lab.labels.chartControl") }}</span>
              <span class="pt-legend">
                <span><i class="pt-swatch" :style="{ background: METHOD_COLORS[view.result.selected.method] }" />{{ t(`tools.pidtune-lab.methods.${view.result.selected.method}`) }}</span>
              </span>
            </div>
            <svg id="pt-svg-u" class="pt-svg" :viewBox="`0 0 ${CTRL.W} ${CTRL.H}`" role="img" :aria-label="t('tools.pidtune-lab.labels.chartControl')">
              <line v-for="(tick, i) in ctrlPlot.yTicks" :key="`uy${i}`" :x1="CTRL.left" :y1="tick.y" :x2="CTRL.W - CTRL.right" :y2="tick.y" class="pt-grid" />
              <line v-for="(tick, i) in ctrlPlot.xTicks" :key="`ux${i}`" :x1="tick.x" :y1="CTRL.top" :x2="tick.x" :y2="CTRL.H - CTRL.bottom" class="pt-grid" />
              <line :x1="CTRL.left" :y1="ctrlPlot.zeroY" :x2="CTRL.W - CTRL.right" :y2="ctrlPlot.zeroY" class="pt-zero" />
              <path id="pt-path-u" :d="ctrlPlot.d" class="pt-curve" :stroke="ctrlPlot.color" fill="none" />
              <text v-for="(tick, i) in ctrlPlot.yTicks" :key="`uyl${i}`" :x="CTRL.left - 8" :y="tick.y + 4" class="pt-tick" text-anchor="end">{{ fmt(tick.v, tick.v < 10 ? 2 : 0) }}</text>
              <text v-for="(tick, i) in ctrlPlot.xTicks" :key="`uxl${i}`" :x="tick.x" :y="CTRL.H - 22" class="pt-tick" text-anchor="middle">{{ fmt(tick.v, 0) }}</text>
              <text :x="CTRL.left + ctrlPlot.plotW / 2" :y="CTRL.H - 5" class="pt-ax" text-anchor="middle">{{ t("tools.pidtune-lab.labels.axisTime") }}</text>
              <text :x="14" :y="CTRL.top + ctrlPlot.plotH / 2" class="pt-ax" text-anchor="middle" :transform="`rotate(-90 14 ${CTRL.top + ctrlPlot.plotH / 2})`">{{ t("tools.pidtune-lab.labels.axisU") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.pidtune-lab.notes.control") }}</p>

            <h3 class="pt-sub">{{ t("tools.pidtune-lab.labels.tableTitle") }}</h3>
            <div class="pt-table-wrap">
              <table class="pt-table">
                <thead>
                  <tr>
                    <th>{{ t("tools.pidtune-lab.labels.colMethod") }}</th>
                    <th>{{ t("tools.pidtune-lab.labels.colKp") }}</th>
                    <th>{{ t("tools.pidtune-lab.labels.colTi") }}</th>
                    <th>{{ t("tools.pidtune-lab.labels.colTd") }}</th>
                    <th>{{ t("tools.pidtune-lab.labels.colOs") }}</th>
                    <th>{{ t("tools.pidtune-lab.labels.colTs") }}</th>
                    <th>{{ t("tools.pidtune-lab.labels.colIae") }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="m in view.result.methods" :key="m.method" :class="{ 'pt-row--sel': m.method === view.result.selected.method }">
                    <td>{{ t(`tools.pidtune-lab.methods.${m.method}`) }}</td>
                    <td><span :id="`pt-${m.method}-kp`">{{ fmt(m.kp, 3) }}</span></td>
                    <td><span :id="`pt-${m.method}-ti`">{{ fmt(m.ti, 3) }}</span></td>
                    <td><span :id="`pt-${m.method}-td`">{{ fmt(m.td, 3) }}</span></td>
                    <td><span :id="`pt-${m.method}-os`">{{ fmtOpt(m.overshootPct, 2) }}</span></td>
                    <td><span :id="`pt-${m.method}-ts`">{{ fmtOpt(m.settlingTimeS, 2) }}</span></td>
                    <td><span :id="`pt-${m.method}-iae`">{{ fmtOpt(m.iae, 3) }}</span></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p class="hy-note">{{ t("tools.pidtune-lab.notes.readout") }}</p>
          </div>

          <div class="pt-side">
            <h3 class="pt-sub">{{ t("tools.pidtune-lab.labels.groupGains") }}</h3>
            <dl class="hy-kv pt-kv">
              <dt>{{ t("tools.pidtune-lab.labels.kp") }}</dt>
              <dd><span id="pt-kp" class="hy-code">{{ fmt(view.result.selected.kp, 3) }}</span></dd>
              <dt>{{ t("tools.pidtune-lab.labels.ti") }}</dt>
              <dd><span id="pt-ti" class="hy-code">{{ fmt(view.result.selected.ti, 3) }} s</span></dd>
              <dt>{{ t("tools.pidtune-lab.labels.td") }}</dt>
              <dd><span id="pt-td" class="hy-code">{{ fmt(view.result.selected.td, 3) }} s</span></dd>
            </dl>
            <h3 class="pt-sub">{{ t("tools.pidtune-lab.labels.groupMetrics") }}</h3>
            <dl class="hy-kv pt-kv">
              <dt>{{ t("tools.pidtune-lab.labels.overshoot") }}</dt>
              <dd><span id="pt-os" class="hy-code">{{ fmtOpt(view.result.selected.overshootPct, 2, "%") }}</span></dd>
              <dt>{{ t("tools.pidtune-lab.labels.riseTime") }}</dt>
              <dd><span id="pt-tr" class="hy-code">{{ fmtOpt(view.result.selected.riseTimeS, 3, " s") }}</span></dd>
              <dt>{{ t("tools.pidtune-lab.labels.settlingTime") }}</dt>
              <dd><span id="pt-ts" class="hy-code">{{ fmtOpt(view.result.selected.settlingTimeS, 2, " s") }}</span></dd>
              <dt>{{ t("tools.pidtune-lab.labels.iae") }}</dt>
              <dd><span id="pt-iae" class="hy-code">{{ fmtOpt(view.result.selected.iae, 3) }}</span></dd>
              <dt>{{ t("tools.pidtune-lab.labels.ise") }}</dt>
              <dd><span id="pt-ise" class="hy-code">{{ fmtOpt(view.result.selected.ise, 3) }}</span></dd>
              <dt>{{ t("tools.pidtune-lab.labels.peakU") }}</dt>
              <dd><span id="pt-peak-u" class="hy-code">{{ fmtOpt(view.result.selected.peakU, 3) }}</span></dd>
              <dt>{{ t("tools.pidtune-lab.labels.status") }}</dt>
              <dd>
                <span id="pt-stable" class="hy-code" :class="view.result.selected.stable ? 'pt-ok' : 'pt-bad'">
                  {{ t(view.result.selected.stable ? "tools.pidtune-lab.labels.stable" : "tools.pidtune-lab.labels.unstable") }}
                </span>
              </dd>
            </dl>
            <h3 class="pt-sub">{{ t("tools.pidtune-lab.labels.groupPlant") }}</h3>
            <dl class="hy-kv pt-kv">
              <dt>{{ t("tools.pidtune-lab.labels.thetaRatio") }}</dt>
              <dd><span id="pt-ratio" class="hy-code">{{ fmt(view.result.thetaRatio, 3) }}</span></dd>
              <dt>{{ t("tools.pidtune-lab.labels.ku") }}</dt>
              <dd><span id="pt-ku" class="hy-code">{{ fmt(view.result.ku, 3) }}</span></dd>
              <dt>{{ t("tools.pidtune-lab.labels.tu") }}</dt>
              <dd><span id="pt-tu" class="hy-code">{{ fmt(view.result.tuS, 3) }} s</span></dd>
            </dl>
            <p class="hy-note">{{ t(`tools.pidtune-lab.notes.${view.result.selected.method}`) }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.pt-mono {
  font-family: var(--hy-mono);
}
.pt-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.pt-main {
  flex: 1 1 460px;
  min-width: 280px;
}
.pt-side {
  flex: 0 0 248px;
  min-width: 216px;
}
.pt-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.pt-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 10px 0 4px;
}
.pt-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.pt-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.pt-sp {
  stroke: #57534e;
  stroke-width: 1.2;
  stroke-dasharray: 6 4;
}
.pt-zero {
  stroke: #57534e;
  stroke-width: 1;
  opacity: 0.7;
}
.pt-curve {
  stroke-width: 1.9;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.pt-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.pt-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.pt-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.pt-swatch {
  display: inline-block;
  width: 13px;
  height: 3px;
  margin-right: 4px;
  vertical-align: middle;
  border-radius: 2px;
}
.pt-table-wrap {
  overflow-x: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
}
.pt-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
}
.pt-table th,
.pt-table td {
  padding: 5px 8px;
  text-align: right;
  border-bottom: 1px solid var(--hy-border);
  white-space: nowrap;
}
.pt-table th:first-child,
.pt-table td:first-child {
  text-align: left;
}
.pt-table th {
  color: var(--hy-muted);
  font-weight: 600;
  background: var(--hy-surface-2);
}
.pt-table tbody td:nth-child(n + 2) {
  font-family: var(--hy-mono);
}
.pt-table tr:last-child td {
  border-bottom: 0;
}
.pt-row--sel td {
  background: var(--hy-accent-soft);
}
.pt-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.pt-kv dt {
  font-size: 12.5px;
}
.pt-kv dd {
  font-size: 13px;
}
.pt-kv dt,
.pt-kv dd {
  white-space: nowrap;
}
.pt-ok {
  color: #047857;
}
.pt-bad {
  color: #b91c1c;
}
</style>
