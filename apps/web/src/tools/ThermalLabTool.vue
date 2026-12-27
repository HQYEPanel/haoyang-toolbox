<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solveThermal, type ThermalBoundary, type ThermalInput, type ThermalResult } from "@haoyang/science-tools";

const { t } = useI18n();

const conductivityInput = ref("400");
const densityInput = ref("8960");
const specificHeatInput = ref("385");
const thicknessInput = ref("0.1");
const initialTempInput = ref("20");
const leftTempInput = ref("200");
const rightTempInput = ref("20");
const leftBoundary = ref<ThermalBoundary>("dirichlet");
const rightBoundary = ref<ThermalBoundary>("dirichlet");
const durationInput = ref("600");
const nodesInput = ref("41");

interface ThPreset {
  key: "copper" | "insulated" | "glass" | "cooling";
  k: string;
  rho: string;
  cp: string;
  L: string;
  ti: string;
  tl: string;
  tr: string;
  lb: ThermalBoundary;
  rb: ThermalBoundary;
  time: string;
  nodes: string;
}

const PRESETS: ThPreset[] = [
  { key: "copper", k: "400", rho: "8960", cp: "385", L: "0.1", ti: "20", tl: "200", tr: "20", lb: "dirichlet", rb: "dirichlet", time: "600", nodes: "41" },
  { key: "insulated", k: "50", rho: "7850", cp: "460", L: "0.05", ti: "20", tl: "200", tr: "20", lb: "dirichlet", rb: "adiabatic", time: "1800", nodes: "41" },
  { key: "glass", k: "1", rho: "2500", cp: "840", L: "0.02", ti: "20", tl: "100", tr: "20", lb: "dirichlet", rb: "dirichlet", time: "300", nodes: "41" },
  { key: "cooling", k: "50", rho: "7850", cp: "460", L: "0.05", ti: "200", tl: "20", tr: "20", lb: "dirichlet", rb: "adiabatic", time: "50", nodes: "21" },
];

function applyPreset(preset: ThPreset): void {
  conductivityInput.value = preset.k;
  densityInput.value = preset.rho;
  specificHeatInput.value = preset.cp;
  thicknessInput.value = preset.L;
  initialTempInput.value = preset.ti;
  leftTempInput.value = preset.tl;
  rightTempInput.value = preset.tr;
  leftBoundary.value = preset.lb;
  rightBoundary.value = preset.rb;
  durationInput.value = preset.time;
  nodesInput.value = preset.nodes;
}

const activePreset = computed(() => {
  const m = PRESETS.find(
    (p) =>
      p.k === conductivityInput.value.trim() &&
      p.rho === densityInput.value.trim() &&
      p.cp === specificHeatInput.value.trim() &&
      p.L === thicknessInput.value.trim() &&
      p.ti === initialTempInput.value.trim() &&
      p.tl === leftTempInput.value.trim() &&
      p.tr === rightTempInput.value.trim() &&
      p.lb === leftBoundary.value &&
      p.rb === rightBoundary.value &&
      p.time === durationInput.value.trim() &&
      p.nodes === nodesInput.value.trim(),
  );
  return m?.key ?? "";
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

interface ThView {
  error: string;
  result: ThermalResult | null;
}

const view = computed<ThView>(() => {
  const k = readNumber(conductivityInput.value);
  const rho = readNumber(densityInput.value);
  const cp = readNumber(specificHeatInput.value);
  const L = readNumber(thicknessInput.value);
  const ti = readNumber(initialTempInput.value);
  const tl = readNumber(leftTempInput.value);
  const tr = readNumber(rightTempInput.value);
  const time = readNumber(durationInput.value);
  const nodes = readNumber(nodesInput.value);
  if ([k, rho, cp, L, ti, tl, tr, time, nodes].some((v) => v === null)) {
    return { error: t("tools.thermal-lab.invalid"), result: null };
  }
  const input: ThermalInput = {
    conductivity: k as number,
    density: rho as number,
    specificHeat: cp as number,
    thickness: L as number,
    initialTemp: ti as number,
    leftTemp: tl as number,
    rightTemp: tr as number,
    leftBoundary: leftBoundary.value,
    rightBoundary: rightBoundary.value,
    duration: time as number,
    nodes: nodes as number,
  };
  try {
    return { error: "", result: solveThermal(input) };
  } catch {
    return { error: t("tools.thermal-lab.invalid"), result: null };
  }
});

const CH = { W: 560, H: 300, left: 56, right: 18, top: 16, bottom: 42 };
const BLUES = ["#93c5fd", "#60a5fa", "#3b82f6", "#2563eb", "#1d4ed8"];

const plot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const count = r.final.profile.length;
  const L = r.dx * (count - 1);
  let lo = Infinity;
  let hi = -Infinity;
  for (const snap of r.snapshots) {
    for (const pt of snap.profile) {
      lo = Math.min(lo, pt.temp);
      hi = Math.max(hi, pt.temp);
    }
  }
  if (hi - lo < 1e-6) {
    lo -= 1;
    hi += 1;
  }
  const pad = (hi - lo) * 0.1;
  lo -= pad;
  hi += pad;
  const plotW = CH.W - CH.left - CH.right;
  const plotH = CH.H - CH.top - CH.bottom;
  const xOf = (x: number): number => CH.left + (x / L) * plotW;
  const yOf = (temp: number): number => CH.top + ((hi - temp) / (hi - lo)) * plotH;
  const pathOf = (pts: { x: number; temp: number }[]): string =>
    pts.map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.x).toFixed(2)},${yOf(p.temp).toFixed(2)}`).join("");
  const n = r.snapshots.length;
  const chosen: number[] = [];
  for (let k = 0; k <= 5; k += 1) {
    const idx = Math.round((k * (n - 1)) / 5);
    if (!chosen.includes(idx)) chosen.push(idx);
  }
  let blueIdx = 0;
  const curves = chosen.map((idx) => {
    const isFinal = idx === n - 1;
    const color = isFinal ? "#dc2626" : BLUES[blueIdx++ % BLUES.length]!;
    return {
      idx,
      color,
      isFinal,
      d: pathOf(r.snapshots[idx]!.profile),
    };
  });
  return {
    curves,
    steady: pathOf(r.steady),
    xTicks: [0, 0.25, 0.5, 0.75, 1].map((f) => ({ value: f * L, x: xOf(f * L) })),
    yTicks: niceTicks(lo, hi, 4).map((value) => ({ value, y: yOf(value) })),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.thermal-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`th-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.thermal-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.thermal-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="th-k">{{ t("tools.thermal-lab.fields.conductivity") }}</label>
          <input id="th-k" v-model="conductivityInput" class="hy-input th-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="th-rho">{{ t("tools.thermal-lab.fields.density") }}</label>
          <input id="th-rho" v-model="densityInput" class="hy-input th-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="th-cp">{{ t("tools.thermal-lab.fields.specificHeat") }}</label>
          <input id="th-cp" v-model="specificHeatInput" class="hy-input th-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="th-L">{{ t("tools.thermal-lab.fields.thickness") }}</label>
          <input id="th-L" v-model="thicknessInput" class="hy-input th-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="th-ti">{{ t("tools.thermal-lab.fields.initialTemp") }}</label>
          <input id="th-ti" v-model="initialTempInput" class="hy-input th-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="th-tl">{{ t("tools.thermal-lab.fields.leftTemp") }}</label>
          <input id="th-tl" v-model="leftTempInput" class="hy-input th-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="th-lb">{{ t("tools.thermal-lab.fields.leftBoundary") }}</label>
          <select id="th-lb" v-model="leftBoundary" class="hy-input th-mono">
            <option value="dirichlet">{{ t("tools.thermal-lab.boundaries.dirichlet") }}</option>
            <option value="adiabatic">{{ t("tools.thermal-lab.boundaries.adiabatic") }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="th-tr">{{ t("tools.thermal-lab.fields.rightTemp") }}</label>
          <input id="th-tr" v-model="rightTempInput" class="hy-input th-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :disabled="rightBoundary === 'adiabatic'" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="th-rb">{{ t("tools.thermal-lab.fields.rightBoundary") }}</label>
          <select id="th-rb" v-model="rightBoundary" class="hy-input th-mono">
            <option value="dirichlet">{{ t("tools.thermal-lab.boundaries.dirichlet") }}</option>
            <option value="adiabatic">{{ t("tools.thermal-lab.boundaries.adiabatic") }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="th-time">{{ t("tools.thermal-lab.fields.duration") }}</label>
          <input id="th-time" v-model="durationInput" class="hy-input th-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="th-nodes">{{ t("tools.thermal-lab.fields.nodes") }}</label>
          <input id="th-nodes" v-model="nodesInput" class="hy-input th-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="th-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && plot">
        <div class="th-layout">
          <div class="th-main">
            <div class="th-chart-head">
              <span class="th-sub">{{ t("tools.thermal-lab.labels.chart") }}</span>
              <span class="th-legend">
                <span><i class="th-swatch th-swatch--mid" />{{ t("tools.thermal-lab.labels.midTimes") }}</span>
                <span><i class="th-swatch th-swatch--final" />{{ t("tools.thermal-lab.labels.finalCurve") }}</span>
                <span><i class="th-swatch th-swatch--steady" />{{ t("tools.thermal-lab.labels.steady") }}</span>
              </span>
            </div>
            <svg id="th-svg" class="th-svg" :viewBox="`0 0 ${CH.W} ${CH.H}`" role="img" :aria-label="t('tools.thermal-lab.labels.chart')">
              <line v-for="(tick, i) in plot.yTicks" :key="`ty${i}`" :x1="CH.left" :y1="tick.y" :x2="CH.W - CH.right" :y2="tick.y" class="th-grid" />
              <line v-for="(tick, i) in plot.xTicks" :key="`tx${i}`" :x1="tick.x" :y1="CH.top" :x2="tick.x" :y2="CH.H - CH.bottom" class="th-grid" />
              <path :d="plot.steady" class="th-curve th-curve--steady" fill="none" />
              <template v-for="c in plot.curves" :key="c.idx">
                <path :d="c.d" class="th-curve" :class="c.isFinal ? 'th-curve--final' : 'th-curve--mid'" fill="none" :stroke="c.color" />
              </template>
              <text v-for="(tick, i) in plot.yTicks" :key="`tyl${i}`" :x="CH.left - 7" :y="tick.y + 4" class="th-tick" text-anchor="end">{{ fmt(tick.value, 0) }}</text>
              <text v-for="(tick, i) in plot.xTicks" :key="`txl${i}`" :x="tick.x" :y="CH.H - 20" class="th-tick" text-anchor="middle">{{ fmt(tick.value, 3) }}</text>
              <text :x="CH.left + plot.plotW / 2" :y="CH.H - 5" class="th-ax" text-anchor="middle">{{ t("tools.thermal-lab.labels.axisX") }}</text>
              <text :x="13" :y="CH.top + plot.plotH / 2" class="th-ax" text-anchor="middle" :transform="`rotate(-90 13 ${CH.top + plot.plotH / 2})`">{{ t("tools.thermal-lab.labels.axisTemp") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.thermal-lab.notes.chart") }}</p>
          </div>

          <div class="th-side">
            <h3 class="th-sub">{{ t("tools.thermal-lab.labels.readouts") }}</h3>
            <dl class="hy-kv th-kv">
              <dt>{{ t("tools.thermal-lab.labels.alpha") }}</dt>
              <dd><span id="th-alpha" class="hy-code">{{ view.result.alpha.toExponential(3) }} m²/s</span></dd>
              <dt>{{ t("tools.thermal-lab.labels.fourier") }}</dt>
              <dd><span id="th-fo" class="hy-code">{{ fmt(view.result.fourier, 3) }}</span></dd>
              <dt>{{ t("tools.thermal-lab.labels.gridFourier") }}</dt>
              <dd><span id="th-gfo" class="hy-code">{{ fmt(view.result.gridFourier, 3) }}</span></dd>
              <dt>{{ t("tools.thermal-lab.labels.steps") }}</dt>
              <dd><span id="th-steps" class="hy-code">{{ view.result.steps }}</span></dd>
              <dt>{{ t("tools.thermal-lab.labels.dx") }}</dt>
              <dd><span id="th-dx" class="hy-code">{{ fmt(view.result.dx * 1000, 3) }} mm</span></dd>
              <dt>{{ t("tools.thermal-lab.labels.centerTemp") }}</dt>
              <dd><span id="th-center" class="hy-code">{{ fmt(view.result.final.centerTemp, 2) }} °C</span></dd>
              <dt>{{ t("tools.thermal-lab.labels.minTemp") }}</dt>
              <dd><span id="th-min" class="hy-code">{{ fmt(view.result.final.minTemp, 2) }} °C</span></dd>
              <dt>{{ t("tools.thermal-lab.labels.maxTemp") }}</dt>
              <dd><span id="th-max" class="hy-code">{{ fmt(view.result.final.maxTemp, 2) }} °C</span></dd>
              <dt>{{ t("tools.thermal-lab.labels.fluxLeft") }}</dt>
              <dd><span id="th-fl" class="hy-code">{{ fmt(view.result.fluxLeft, 1) }} W/m²</span></dd>
              <dt>{{ t("tools.thermal-lab.labels.fluxRight") }}</dt>
              <dd><span id="th-fr" class="hy-code">{{ fmt(view.result.fluxRight, 1) }} W/m²</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.thermal-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.th-mono {
  font-family: var(--hy-mono);
}
.th-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.th-main {
  flex: 1 1 470px;
  min-width: 280px;
}
.th-side {
  flex: 0 0 246px;
  min-width: 220px;
}
.th-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 6px 0 5px;
}
.th-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.th-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.th-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.th-curve {
  stroke-width: 2;
  stroke-linejoin: round;
}
.th-curve--mid {
  stroke-width: 1.4;
  opacity: 0.85;
}
.th-curve--final {
  stroke: #dc2626;
  stroke-width: 2.4;
}
.th-curve--steady {
  stroke: #9ca3af;
  stroke-width: 1.4;
  stroke-dasharray: 6 4;
}
.th-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.th-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.th-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
}
.th-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.th-swatch {
  width: 14px;
  height: 4px;
  border-radius: 2px;
  display: inline-block;
}
.th-swatch--mid {
  background: #3b82f6;
}
.th-swatch--final {
  background: #dc2626;
}
.th-swatch--steady {
  background: #9ca3af;
}
.th-kv {
  min-width: 0;
  margin: 0 0 6px;
}
.th-kv dt,
.th-kv dd {
  white-space: nowrap;
}
@media (max-width: 560px) {
  .th-layout {
    flex-direction: column;
  }
  .th-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
