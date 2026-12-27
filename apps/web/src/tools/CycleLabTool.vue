<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  THERMO_CYCLES,
  solveCycle,
  type CycleInput,
  type CycleResult,
  type ThermoCycle,
} from "@haoyang/science-tools";

const { t } = useI18n();

const cycle = ref<ThermoCycle>("brayton");
const rInput = ref("9");
const rpInput = ref("10");
const rcInput = ref("2");
const tmaxInput = ref("1400");
const t1Input = ref("300");
const p1Input = ref("100");
const gammaInput = ref("1.4");
const cpInput = ref("1.005");

interface CyPreset {
  key: "brayton" | "otto" | "diesel" | "lowcomp";
  cycle: ThermoCycle;
  r: string;
  rp: string;
  rc: string;
  tmax: string;
  t1: string;
  p1: string;
  gamma: string;
  cp: string;
}

const PRESETS: CyPreset[] = [
  { key: "brayton", cycle: "brayton", r: "9", rp: "10", rc: "2", tmax: "1400", t1: "300", p1: "100", gamma: "1.4", cp: "1.005" },
  { key: "otto", cycle: "otto", r: "9", rp: "10", rc: "2", tmax: "1800", t1: "300", p1: "100", gamma: "1.4", cp: "1.005" },
  { key: "diesel", cycle: "diesel", r: "18", rp: "10", rc: "2", tmax: "1800", t1: "300", p1: "100", gamma: "1.4", cp: "1.005" },
  { key: "lowcomp", cycle: "otto", r: "6", rp: "10", rc: "2", tmax: "1500", t1: "300", p1: "100", gamma: "1.4", cp: "1.005" },
];

function applyPreset(preset: CyPreset): void {
  cycle.value = preset.cycle;
  rInput.value = preset.r;
  rpInput.value = preset.rp;
  rcInput.value = preset.rc;
  tmaxInput.value = preset.tmax;
  t1Input.value = preset.t1;
  p1Input.value = preset.p1;
  gammaInput.value = preset.gamma;
  cpInput.value = preset.cp;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.cycle === cycle.value &&
      p.r === rInput.value.trim() &&
      p.rp === rpInput.value.trim() &&
      p.rc === rcInput.value.trim() &&
      p.tmax === tmaxInput.value.trim() &&
      p.t1 === t1Input.value.trim() &&
      p.p1 === p1Input.value.trim() &&
      p.gamma === gammaInput.value.trim() &&
      p.cp === cpInput.value.trim(),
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

interface CyView {
  error: string;
  result: CycleResult | null;
}

const view = computed<CyView>(() => {
  const nums = [
    readNumber(rInput.value),
    readNumber(rpInput.value),
    readNumber(rcInput.value),
    readNumber(tmaxInput.value),
    readNumber(t1Input.value),
    readNumber(p1Input.value),
    readNumber(gammaInput.value),
    readNumber(cpInput.value),
  ];
  if (nums.some((v) => v === null)) {
    return { error: t("tools.cycle-lab.invalid"), result: null };
  }
  const input: CycleInput = {
    cycle: cycle.value,
    compressionRatio: nums[0] as number,
    pressureRatio: nums[1] as number,
    cutoffRatio: nums[2] as number,
    maxTempK: nums[3] as number,
    t1K: nums[4] as number,
    p1K: nums[5] as number,
    gamma: nums[6] as number,
    cp: nums[7] as number,
  };
  try {
    return { error: "", result: solveCycle(input) };
  } catch {
    return { error: t("tools.cycle-lab.invalid"), result: null };
  }
});

const paramText = computed(() => {
  const r = view.value.result;
  if (!r) return "—";
  if (r.cycle === "brayton") return `rp = ${fmt(r.pressureRatio ?? 0, 2)}`;
  if (r.cycle === "diesel") {
    return `r = ${fmt(r.compressionRatio ?? 0, 2)}, rc = ${fmt(r.cutoffRatio ?? 0, 2)}`;
  }
  return `r = ${fmt(r.compressionRatio ?? 0, 2)}`;
});

const PV = { W: 560, H: 260, left: 58, right: 18, top: 16, bottom: 42 };
const TS = { W: 560, H: 260, left: 58, right: 18, top: 16, bottom: 42 };

const pvPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = PV.W - PV.left - PV.right;
  const plotH = PV.H - PV.top - PV.bottom;
  const [vMin, vMax] = r.vRange;
  const [pMin, pMax] = r.pRange;
  const xOf = (v: number): number => PV.left + ((v - vMin) / (vMax - vMin)) * plotW;
  const yOf = (p: number): number => PV.top + (1 - (p - pMin) / (pMax - pMin)) * plotH;
  const path = r.pvPath
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.vM3Kg).toFixed(2)},${yOf(p.pKpa).toFixed(2)}`)
    .join("");
  const dots = r.states.map((s) => ({ x: xOf(s.vM3Kg), y: yOf(s.pKpa), label: s.label }));
  return {
    path,
    dots,
    xTicks: niceTicks(vMin, vMax, 4).map((value) => ({ value, x: xOf(value) })),
    yTicks: niceTicks(pMin, pMax, 4).map((value) => ({ value, y: yOf(value) })),
    plotW,
    plotH,
  };
});

const tsPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = TS.W - TS.left - TS.right;
  const plotH = TS.H - TS.top - TS.bottom;
  const [sMin, sMax] = r.sRange;
  const [tMin, tMax] = r.tRange;
  const xOf = (s: number): number => TS.left + ((s - sMin) / (sMax - sMin)) * plotW;
  const yOf = (temp: number): number => TS.top + (1 - (temp - tMin) / (tMax - tMin)) * plotH;
  const path = r.tsPath
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.sKjKgK).toFixed(2)},${yOf(p.tK).toFixed(2)}`)
    .join("");
  const dots = r.states.map((s) => ({ x: xOf(s.sKjKgK), y: yOf(s.tK), label: s.label }));
  return {
    path,
    dots,
    xTicks: niceTicks(sMin, sMax, 4).map((value) => ({ value, x: xOf(value) })),
    yTicks: niceTicks(tMin, tMax, 4).map((value) => ({ value, y: yOf(value) })),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.cycle-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`cy-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.cycle-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.cycle-lab.hint") }}</p>

      <div class="cy-mode-row">
        <span class="cy-mode-title">{{ t("tools.cycle-lab.labels.cycle") }}</span>
        <button
          v-for="item in THERMO_CYCLES"
          :id="`cy-cycle-${item}`"
          :key="item"
          type="button"
          class="hy-chip hy-chip--btn"
          :class="{ 'hy-chip--active': cycle === item }"
          @click="cycle = item"
        >
          {{ t(`tools.cycle-lab.cycles.${item}`) }}
        </button>
      </div>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="cy-r">{{ t("tools.cycle-lab.fields.compressionRatio") }}</label>
          <input id="cy-r" v-model="rInput" class="hy-input cy-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :disabled="cycle === 'brayton'" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cy-rp">{{ t("tools.cycle-lab.fields.pressureRatio") }}</label>
          <input id="cy-rp" v-model="rpInput" class="hy-input cy-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :disabled="cycle !== 'brayton'" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cy-rc">{{ t("tools.cycle-lab.fields.cutoffRatio") }}</label>
          <input id="cy-rc" v-model="rcInput" class="hy-input cy-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :disabled="cycle !== 'diesel'" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cy-tmax">{{ t("tools.cycle-lab.fields.maxTempK") }}</label>
          <input id="cy-tmax" v-model="tmaxInput" class="hy-input cy-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :disabled="cycle === 'diesel'" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cy-t1">{{ t("tools.cycle-lab.fields.t1K") }}</label>
          <input id="cy-t1" v-model="t1Input" class="hy-input cy-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cy-p1">{{ t("tools.cycle-lab.fields.p1K") }}</label>
          <input id="cy-p1" v-model="p1Input" class="hy-input cy-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cy-gamma">{{ t("tools.cycle-lab.fields.gamma") }}</label>
          <input id="cy-gamma" v-model="gammaInput" class="hy-input cy-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cy-cp">{{ t("tools.cycle-lab.fields.cp") }}</label>
          <input id="cy-cp" v-model="cpInput" class="hy-input cy-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="cy-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && pvPlot && tsPlot">
        <div class="cy-layout">
          <div class="cy-main">
            <div class="cy-chart-head">
              <span class="cy-sub">{{ t("tools.cycle-lab.labels.chartPv") }}</span>
              <span class="cy-legend">
                <span><i class="cy-swatch cy-swatch--pv" />{{ t("tools.cycle-lab.labels.pvCurve") }}</span>
                <span><i class="cy-dot-legend cy-dot-legend--state" />{{ t("tools.cycle-lab.labels.statePoint") }}</span>
              </span>
            </div>
            <svg id="cy-svg-pv" class="cy-svg" :viewBox="`0 0 ${PV.W} ${PV.H}`" role="img" :aria-label="t('tools.cycle-lab.labels.chartPv')">
              <line v-for="(tick, i) in pvPlot.yTicks" :key="`py${i}`" :x1="PV.left" :y1="tick.y" :x2="PV.W - PV.right" :y2="tick.y" class="cy-grid" />
              <line v-for="(tick, i) in pvPlot.xTicks" :key="`px${i}`" :x1="tick.x" :y1="PV.top" :x2="tick.x" :y2="PV.H - PV.bottom" class="cy-grid" />
              <path id="cy-pv" :d="pvPlot.path" class="cy-curve cy-curve--pv" fill="none" />
              <g v-for="d in pvPlot.dots" :key="`pvd${d.label}`">
                <circle :id="`cy-pv-dot-${d.label}`" :cx="d.x" :cy="d.y" r="4.5" class="cy-dot cy-dot--state" />
                <text :x="d.x + 7" :y="d.y - 6" class="cy-dot-label">{{ d.label }}</text>
              </g>
              <text v-for="(tick, i) in pvPlot.yTicks" :key="`pyl${i}`" :x="PV.left - 7" :y="tick.y + 4" class="cy-tick" text-anchor="end">{{ fmt(tick.value, 0) }}</text>
              <text v-for="(tick, i) in pvPlot.xTicks" :key="`pxl${i}`" :x="tick.x" :y="PV.H - 20" class="cy-tick" text-anchor="middle">{{ fmt(tick.value, 2) }}</text>
              <text :x="PV.left + pvPlot.plotW / 2" :y="PV.H - 5" class="cy-ax" text-anchor="middle">{{ t("tools.cycle-lab.labels.axisV") }}</text>
              <text :x="13" :y="PV.top + pvPlot.plotH / 2" class="cy-ax" text-anchor="middle" :transform="`rotate(-90 13 ${PV.top + pvPlot.plotH / 2})`">{{ t("tools.cycle-lab.labels.axisP") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.cycle-lab.notes.pv") }}</p>

            <div class="cy-chart-head">
              <span class="cy-sub">{{ t("tools.cycle-lab.labels.chartTs") }}</span>
              <span class="cy-legend">
                <span><i class="cy-swatch cy-swatch--ts" />{{ t("tools.cycle-lab.labels.tsCurve") }}</span>
                <span><i class="cy-dot-legend cy-dot-legend--state" />{{ t("tools.cycle-lab.labels.statePoint") }}</span>
              </span>
            </div>
            <svg id="cy-svg-ts" class="cy-svg" :viewBox="`0 0 ${TS.W} ${TS.H}`" role="img" :aria-label="t('tools.cycle-lab.labels.chartTs')">
              <line v-for="(tick, i) in tsPlot.yTicks" :key="`ty${i}`" :x1="TS.left" :y1="tick.y" :x2="TS.W - TS.right" :y2="tick.y" class="cy-grid" />
              <line v-for="(tick, i) in tsPlot.xTicks" :key="`tx${i}`" :x1="tick.x" :y1="TS.top" :x2="tick.x" :y2="TS.H - TS.bottom" class="cy-grid" />
              <path id="cy-ts" :d="tsPlot.path" class="cy-curve cy-curve--ts" fill="none" />
              <g v-for="d in tsPlot.dots" :key="`tsd${d.label}`">
                <circle :id="`cy-ts-dot-${d.label}`" :cx="d.x" :cy="d.y" r="4.5" class="cy-dot cy-dot--state" />
                <text :x="d.x + 7" :y="d.y - 6" class="cy-dot-label">{{ d.label }}</text>
              </g>
              <text v-for="(tick, i) in tsPlot.yTicks" :key="`tyl${i}`" :x="TS.left - 7" :y="tick.y + 4" class="cy-tick" text-anchor="end">{{ fmt(tick.value, 0) }}</text>
              <text v-for="(tick, i) in tsPlot.xTicks" :key="`txl${i}`" :x="tick.x" :y="TS.H - 20" class="cy-tick" text-anchor="middle">{{ fmt(tick.value, 2) }}</text>
              <text :x="TS.left + tsPlot.plotW / 2" :y="TS.H - 5" class="cy-ax" text-anchor="middle">{{ t("tools.cycle-lab.labels.axisS") }}</text>
              <text :x="13" :y="TS.top + tsPlot.plotH / 2" class="cy-ax" text-anchor="middle" :transform="`rotate(-90 13 ${TS.top + tsPlot.plotH / 2})`">{{ t("tools.cycle-lab.labels.axisT") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.cycle-lab.notes.ts") }}</p>
          </div>

          <div class="cy-side">
            <h3 class="cy-sub">{{ t("tools.cycle-lab.labels.performanceGroup") }}</h3>
            <dl class="hy-kv cy-kv">
              <dt>{{ t("tools.cycle-lab.labels.eta") }}</dt>
              <dd><span id="cy-eta" class="hy-code">{{ fmt(view.result.efficiencyPct, 2) }}%</span></dd>
              <dt>{{ t("tools.cycle-lab.labels.wNet") }}</dt>
              <dd><span id="cy-wnet" class="hy-code">{{ fmt(view.result.wNetKjKg, 1) }} kJ/kg</span></dd>
              <dt>{{ t("tools.cycle-lab.labels.qIn") }}</dt>
              <dd><span id="cy-qin" class="hy-code">{{ fmt(view.result.qInKjKg, 1) }} kJ/kg</span></dd>
              <dt>{{ t("tools.cycle-lab.labels.qOut") }}</dt>
              <dd><span id="cy-qout" class="hy-code">{{ fmt(view.result.qOutKjKg, 1) }} kJ/kg</span></dd>
              <dt>{{ t("tools.cycle-lab.labels.wComp") }}</dt>
              <dd><span id="cy-wcomp" class="hy-code">{{ fmt(view.result.wCompKjKg, 1) }} kJ/kg</span></dd>
              <dt>{{ t("tools.cycle-lab.labels.wExpand") }}</dt>
              <dd><span id="cy-wexp" class="hy-code">{{ fmt(view.result.wExpandKjKg, 1) }} kJ/kg</span></dd>
              <dt>{{ t("tools.cycle-lab.labels.bwr") }}</dt>
              <dd><span id="cy-bwr" class="hy-code">{{ fmt(view.result.backWorkRatio, 4) }}</span></dd>
              <dt>{{ t("tools.cycle-lab.labels.ratio") }}</dt>
              <dd><span id="cy-params" class="hy-code">{{ paramText }}</span></dd>
            </dl>
            <h3 class="cy-sub">{{ t("tools.cycle-lab.labels.statesGroup") }}</h3>
            <table id="cy-states" class="cy-table">
              <thead>
                <tr>
                  <th>{{ t("tools.cycle-lab.labels.stateCol") }}</th>
                  <th>{{ t("tools.cycle-lab.labels.tempCol") }}</th>
                  <th>{{ t("tools.cycle-lab.labels.pressCol") }}</th>
                  <th>{{ t("tools.cycle-lab.labels.volCol") }}</th>
                  <th>{{ t("tools.cycle-lab.labels.entrCol") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(s, i) in view.result.states" :key="s.label" class="cy-state-row">
                  <td>{{ s.label }}</td>
                  <td :id="`cy-st-temp-${i}`" class="cy-num">{{ fmt(s.tK, 1) }}</td>
                  <td :id="`cy-st-p-${i}`" class="cy-num">{{ fmt(s.pKpa, 1) }}</td>
                  <td :id="`cy-st-v-${i}`" class="cy-num">{{ fmt(s.vM3Kg, 4) }}</td>
                  <td :id="`cy-st-s-${i}`" class="cy-num">{{ fmt(s.sKjKgK, 4) }}</td>
                </tr>
              </tbody>
            </table>
            <p class="hy-note">{{ t("tools.cycle-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.cy-mono {
  font-family: var(--hy-mono);
}
.cy-mode-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin: 0 0 10px;
}
.cy-mode-title {
  font-size: 12.5px;
  color: var(--hy-muted);
  margin-right: 2px;
}
.cy-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.cy-main {
  flex: 1 1 470px;
  min-width: 280px;
}
.cy-side {
  flex: 0 0 292px;
  min-width: 256px;
}
.cy-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.cy-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.cy-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.cy-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.cy-curve {
  stroke-width: 2.2;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.cy-curve--pv {
  stroke: #2563eb;
}
.cy-curve--ts {
  stroke: #7c3aed;
}
.cy-dot {
  stroke: var(--hy-surface);
  stroke-width: 1.3;
}
.cy-dot--state {
  fill: #dc2626;
}
.cy-dot-label {
  font-size: 10.5px;
  fill: var(--hy-text);
  font-weight: 600;
}
.cy-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.cy-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.cy-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
}
.cy-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.cy-swatch {
  width: 14px;
  height: 4px;
  border-radius: 2px;
  display: inline-block;
}
.cy-swatch--pv {
  background: #2563eb;
}
.cy-swatch--ts {
  background: #7c3aed;
}
.cy-dot-legend {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
}
.cy-dot-legend--state {
  background: #dc2626;
}
.cy-kv {
  min-width: 0;
  margin: 0 0 10px;
}
.cy-kv dt,
.cy-kv dd {
  white-space: nowrap;
}
.cy-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
  margin-bottom: 8px;
}
.cy-table th,
.cy-table td {
  text-align: left;
  padding: 3px 6px 3px 0;
  border-bottom: 1px solid var(--hy-border);
  white-space: nowrap;
}
.cy-table th {
  font-size: 11px;
  color: var(--hy-muted);
  font-weight: 600;
}
.cy-num {
  font-family: var(--hy-mono);
  text-align: right;
}
@media (max-width: 560px) {
  .cy-layout {
    flex-direction: column;
  }
  .cy-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
