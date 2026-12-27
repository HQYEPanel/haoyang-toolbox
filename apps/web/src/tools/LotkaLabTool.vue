<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  solveLotka,
  type LotkaInput,
  type LotkaResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

const alphaInput = ref("1.1");
const betaInput = ref("0.4");
const gammaInput = ref("0.4");
const deltaInput = ref("0.1");
const prey0Input = ref("10");
const pred0Input = ref("5");
const durInput = ref("60");
const kInput = ref("0");

interface LkPreset {
  key: "classic" | "logistic" | "collapse" | "spike";
  alpha: string;
  beta: string;
  gamma: string;
  delta: string;
  prey0: string;
  pred0: string;
  dur: string;
  k: string;
}

const PRESETS: LkPreset[] = [
  { key: "classic", alpha: "1.1", beta: "0.4", gamma: "0.4", delta: "0.1", prey0: "10", pred0: "5", dur: "60", k: "0" },
  { key: "logistic", alpha: "0.8", beta: "0.3", gamma: "0.5", delta: "0.15", prey0: "5", pred0: "2", dur: "80", k: "20" },
  { key: "collapse", alpha: "1.0", beta: "0.5", gamma: "1.0", delta: "0.4", prey0: "2", pred0: "2", dur: "60", k: "1.5" },
  { key: "spike", alpha: "1.5", beta: "0.5", gamma: "0.5", delta: "0.1", prey0: "20", pred0: "1", dur: "60", k: "0" },
];

function applyPreset(preset: LkPreset): void {
  alphaInput.value = preset.alpha;
  betaInput.value = preset.beta;
  gammaInput.value = preset.gamma;
  deltaInput.value = preset.delta;
  prey0Input.value = preset.prey0;
  pred0Input.value = preset.pred0;
  durInput.value = preset.dur;
  kInput.value = preset.k;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.alpha === alphaInput.value.trim() &&
      p.beta === betaInput.value.trim() &&
      p.gamma === gammaInput.value.trim() &&
      p.delta === deltaInput.value.trim() &&
      p.prey0 === prey0Input.value.trim() &&
      p.pred0 === pred0Input.value.trim() &&
      p.dur === durInput.value.trim() &&
      p.k === kInput.value.trim(),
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

interface LkView {
  error: string;
  result: LotkaResult | null;
}

const view = computed<LkView>(() => {
  const alpha = readNumber(alphaInput.value);
  const beta = readNumber(betaInput.value);
  const gamma = readNumber(gammaInput.value);
  const delta = readNumber(deltaInput.value);
  const prey0 = readNumber(prey0Input.value);
  const pred0 = readNumber(pred0Input.value);
  const dur = readNumber(durInput.value);
  const k = readNumber(kInput.value);
  if ([alpha, beta, gamma, delta, prey0, pred0, dur, k].some((v) => v === null)) {
    return { error: t("tools.lotka-lab.invalid"), result: null };
  }
  const input: LotkaInput = {
    alpha: alpha as number,
    beta: beta as number,
    gamma: gamma as number,
    delta: delta as number,
    prey0: prey0 as number,
    predator0: pred0 as number,
    duration: dur as number,
    carryingCapacity: k as number,
  };
  try {
    return { error: "", result: solveLotka(input) };
  } catch {
    return { error: t("tools.lotka-lab.invalid"), result: null };
  }
});

const TIME = { W: 560, H: 238, left: 58, right: 18, top: 16, bottom: 42 };
const PHASE = { W: 560, H: 262, left: 58, right: 18, top: 16, bottom: 42 };

const timePlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = TIME.W - TIME.left - TIME.right;
  const plotH = TIME.H - TIME.top - TIME.bottom;
  const xOf = (time: number): number => TIME.left + (time / r.duration) * plotW;
  const yMax = Math.max(r.maxPrey, r.maxPredator) * 1.1 || 1;
  const yOf = (value: number): number => TIME.top + (1 - value / yMax) * plotH;
  const seriesPath = (key: "prey" | "predator"): string =>
    r.points
      .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.t).toFixed(2)},${yOf(p[key]).toFixed(2)}`)
      .join("");
  return {
    preyPath: seriesPath("prey"),
    predPath: seriesPath("predator"),
    xTicks: niceTicks(0, r.duration, 4).map((value) => ({ value, x: xOf(value) })),
    yTicks: niceTicks(0, yMax, 4).map((value) => ({ value, y: yOf(value) })),
    plotW,
    plotH,
  };
});

const phasePlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = PHASE.W - PHASE.left - PHASE.right;
  const plotH = PHASE.H - PHASE.top - PHASE.bottom;
  const xMax = r.maxPrey * 1.08 || 1;
  const yMax = r.maxPredator * 1.08 || 1;
  const xOf = (value: number): number => PHASE.left + (value / xMax) * plotW;
  const yOf = (value: number): number => PHASE.top + (1 - value / yMax) * plotH;
  const path = r.points
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.prey).toFixed(2)},${yOf(p.predator).toFixed(2)}`)
    .join("");
  const first = r.points[0]!;
  const last = r.points[r.points.length - 1]!;
  let eq: { x: number; y: number } | null = null;
  if (r.equilibrium && r.equilibrium.prey <= xMax && r.equilibrium.predator <= yMax) {
    eq = { x: xOf(r.equilibrium.prey), y: yOf(r.equilibrium.predator) };
  }
  return {
    path,
    xTicks: niceTicks(0, xMax, 4).map((value) => ({ value, x: xOf(value) })),
    yTicks: niceTicks(0, yMax, 4).map((value) => ({ value, y: yOf(value) })),
    start: { x: xOf(first.prey), y: yOf(first.predator) },
    end: { x: xOf(last.prey), y: yOf(last.predator) },
    eq,
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.lotka-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`lk-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.lotka-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.lotka-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="lk-alpha">{{ t("tools.lotka-lab.fields.alpha") }}</label>
          <input id="lk-alpha" v-model="alphaInput" class="hy-input lk-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="lk-beta">{{ t("tools.lotka-lab.fields.beta") }}</label>
          <input id="lk-beta" v-model="betaInput" class="hy-input lk-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="lk-gamma">{{ t("tools.lotka-lab.fields.gamma") }}</label>
          <input id="lk-gamma" v-model="gammaInput" class="hy-input lk-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="lk-delta">{{ t("tools.lotka-lab.fields.delta") }}</label>
          <input id="lk-delta" v-model="deltaInput" class="hy-input lk-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="lk-prey0">{{ t("tools.lotka-lab.fields.prey0") }}</label>
          <input id="lk-prey0" v-model="prey0Input" class="hy-input lk-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="lk-pred0">{{ t("tools.lotka-lab.fields.predator0") }}</label>
          <input id="lk-pred0" v-model="pred0Input" class="hy-input lk-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="lk-dur">{{ t("tools.lotka-lab.fields.duration") }}</label>
          <input id="lk-dur" v-model="durInput" class="hy-input lk-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="lk-k">{{ t("tools.lotka-lab.fields.carryingCapacity") }}</label>
          <input id="lk-k" v-model="kInput" class="hy-input lk-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="lk-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && timePlot && phasePlot">
        <div class="lk-layout">
          <div class="lk-main">
            <div class="lk-chart-head">
              <span class="lk-sub">{{ t("tools.lotka-lab.labels.chartTime") }}</span>
              <span class="lk-legend">
                <span><i class="lk-swatch lk-swatch--prey" />{{ t("tools.lotka-lab.labels.preyCurve") }}</span>
                <span><i class="lk-swatch lk-swatch--pred" />{{ t("tools.lotka-lab.labels.predatorCurve") }}</span>
              </span>
            </div>
            <svg id="lk-svg-time" class="lk-svg" :viewBox="`0 0 ${TIME.W} ${TIME.H}`" role="img" :aria-label="t('tools.lotka-lab.labels.chartTime')">
              <line v-for="(tick, i) in timePlot.yTicks" :key="`ty${i}`" :x1="TIME.left" :y1="tick.y" :x2="TIME.W - TIME.right" :y2="tick.y" class="lk-grid" />
              <line v-for="(tick, i) in timePlot.xTicks" :key="`tx${i}`" :x1="tick.x" :y1="TIME.top" :x2="tick.x" :y2="TIME.H - TIME.bottom" class="lk-grid" />
              <path id="lk-pred" :d="timePlot.predPath" class="lk-curve lk-curve--pred" fill="none" />
              <path id="lk-prey" :d="timePlot.preyPath" class="lk-curve lk-curve--prey" fill="none" />
              <text v-for="(tick, i) in timePlot.yTicks" :key="`tyl${i}`" :x="TIME.left - 7" :y="tick.y + 4" class="lk-tick" text-anchor="end">{{ fmt(tick.value, 1) }}</text>
              <text v-for="(tick, i) in timePlot.xTicks" :key="`txl${i}`" :x="tick.x" :y="TIME.H - 20" class="lk-tick" text-anchor="middle">{{ fmt(tick.value, 0) }}</text>
              <text :x="TIME.left + timePlot.plotW / 2" :y="TIME.H - 5" class="lk-ax" text-anchor="middle">{{ t("tools.lotka-lab.labels.axisTime") }}</text>
              <text :x="13" :y="TIME.top + timePlot.plotH / 2" class="lk-ax" text-anchor="middle" :transform="`rotate(-90 13 ${TIME.top + timePlot.plotH / 2})`">{{ t("tools.lotka-lab.labels.axisPopulation") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.lotka-lab.notes.time") }}</p>

            <div class="lk-chart-head">
              <span class="lk-sub">{{ t("tools.lotka-lab.labels.chartPhase") }}</span>
              <span class="lk-legend">
                <span><i class="lk-swatch lk-swatch--orbit" />{{ t("tools.lotka-lab.labels.orbit") }}</span>
                <span><i class="lk-dot-legend lk-dot-legend--eq" />{{ t("tools.lotka-lab.labels.equilibrium") }}</span>
              </span>
            </div>
            <svg id="lk-svg-phase" class="lk-svg" :viewBox="`0 0 ${PHASE.W} ${PHASE.H}`" role="img" :aria-label="t('tools.lotka-lab.labels.chartPhase')">
              <line v-for="(tick, i) in phasePlot.yTicks" :key="`py${i}`" :x1="PHASE.left" :y1="tick.y" :x2="PHASE.W - PHASE.right" :y2="tick.y" class="lk-grid" />
              <line v-for="(tick, i) in phasePlot.xTicks" :key="`px${i}`" :x1="tick.x" :y1="PHASE.top" :x2="tick.x" :y2="PHASE.H - PHASE.bottom" class="lk-grid" />
              <path id="lk-orbit" :d="phasePlot.path" class="lk-curve lk-curve--orbit" fill="none" />
              <circle id="lk-start-dot" :cx="phasePlot.start.x" :cy="phasePlot.start.y" r="4.5" class="lk-pt lk-pt--start" />
              <circle :cx="phasePlot.end.x" :cy="phasePlot.end.y" r="4.5" class="lk-pt lk-pt--end" />
              <circle v-if="phasePlot.eq" id="lk-eq-dot" :cx="phasePlot.eq.x" :cy="phasePlot.eq.y" r="5" class="lk-pt lk-pt--eq" />
              <text v-for="(tick, i) in phasePlot.yTicks" :key="`pyl${i}`" :x="PHASE.left - 7" :y="tick.y + 4" class="lk-tick" text-anchor="end">{{ fmt(tick.value, 1) }}</text>
              <text v-for="(tick, i) in phasePlot.xTicks" :key="`pxl${i}`" :x="tick.x" :y="PHASE.H - 20" class="lk-tick" text-anchor="middle">{{ fmt(tick.value, 1) }}</text>
              <text :x="PHASE.left + phasePlot.plotW / 2" :y="PHASE.H - 5" class="lk-ax" text-anchor="middle">{{ t("tools.lotka-lab.labels.axisPrey") }}</text>
              <text :x="13" :y="PHASE.top + phasePlot.plotH / 2" class="lk-ax" text-anchor="middle" :transform="`rotate(-90 13 ${PHASE.top + phasePlot.plotH / 2})`">{{ t("tools.lotka-lab.labels.axisPredator") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.lotka-lab.notes.phase") }}</p>
          </div>

          <div class="lk-side">
            <p class="lk-status" :class="view.result.predatorCollapsed ? 'lk-status--collapse' : 'lk-status--coexist'">
              <span id="lk-status">{{ view.result.predatorCollapsed ? t("tools.lotka-lab.status.collapsed") : t("tools.lotka-lab.status.coexist") }}</span>
            </p>
            <h3 class="lk-sub">{{ t("tools.lotka-lab.labels.equilibriumGroup") }}</h3>
            <dl class="hy-kv lk-kv">
              <dt>{{ t("tools.lotka-lab.labels.eqPrey") }}</dt>
              <dd><span id="lk-eq-prey" class="hy-code">{{ view.result.equilibrium ? fmt(view.result.equilibrium.prey, 2) : "—" }}</span></dd>
              <dt>{{ t("tools.lotka-lab.labels.eqPredator") }}</dt>
              <dd><span id="lk-eq-pred" class="hy-code">{{ view.result.equilibrium ? fmt(view.result.equilibrium.predator, 2) : "—" }}</span></dd>
            </dl>
            <p v-if="!view.result.equilibrium" id="lk-eq-note" class="hy-note">{{ t("tools.lotka-lab.notes.noEquilibrium") }}</p>

            <h3 class="lk-sub">{{ t("tools.lotka-lab.labels.extrema") }}</h3>
            <dl class="hy-kv lk-kv">
              <dt>{{ t("tools.lotka-lab.labels.maxPrey") }}</dt>
              <dd><span id="lk-max-prey" class="hy-code">{{ fmt(view.result.maxPrey, 2) }}</span></dd>
              <dt>{{ t("tools.lotka-lab.labels.minPrey") }}</dt>
              <dd><span id="lk-min-prey" class="hy-code">{{ fmt(view.result.minPrey, 2) }}</span></dd>
              <dt>{{ t("tools.lotka-lab.labels.maxPredator") }}</dt>
              <dd><span id="lk-max-pred" class="hy-code">{{ fmt(view.result.maxPredator, 2) }}</span></dd>
              <dt>{{ t("tools.lotka-lab.labels.minPredator") }}</dt>
              <dd><span id="lk-min-pred" class="hy-code">{{ fmt(view.result.minPredator, 2) }}</span></dd>
            </dl>

            <h3 class="lk-sub">{{ t("tools.lotka-lab.labels.finalGroup") }}</h3>
            <dl class="hy-kv lk-kv">
              <dt>{{ t("tools.lotka-lab.labels.finalPrey") }}</dt>
              <dd><span id="lk-final-prey" class="hy-code">{{ fmt(view.result.finalPrey, 2) }}</span></dd>
              <dt>{{ t("tools.lotka-lab.labels.finalPredator") }}</dt>
              <dd><span id="lk-final-pred" class="hy-code">{{ fmt(view.result.finalPredator, 2) }}</span></dd>
              <dt>{{ t("tools.lotka-lab.labels.drift") }}</dt>
              <dd><span id="lk-drift" class="hy-code">{{ view.result.invariant ? `${fmt(view.result.invariant.driftPct, 4)}%` : "—" }}</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.lotka-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.lk-mono {
  font-family: var(--hy-mono);
}
.lk-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.lk-main {
  flex: 1 1 470px;
  min-width: 280px;
}
.lk-side {
  flex: 0 0 236px;
  min-width: 214px;
}
.lk-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.lk-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.lk-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.lk-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.lk-curve {
  stroke-width: 2.2;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.lk-curve--prey {
  stroke: #15803d;
}
.lk-curve--pred {
  stroke: #d97706;
}
.lk-curve--orbit {
  stroke: #2563eb;
  stroke-width: 2;
}
.lk-pt {
  stroke: var(--hy-surface);
  stroke-width: 1.3;
}
.lk-pt--start {
  fill: #15803d;
}
.lk-pt--end {
  fill: #64748b;
}
.lk-pt--eq {
  fill: #dc2626;
}
.lk-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.lk-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.lk-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
}
.lk-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.lk-swatch {
  width: 14px;
  height: 4px;
  border-radius: 2px;
  display: inline-block;
}
.lk-swatch--prey {
  background: #15803d;
}
.lk-swatch--pred {
  background: #d97706;
}
.lk-swatch--orbit {
  background: #2563eb;
}
.lk-dot-legend {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
}
.lk-dot-legend--eq {
  background: #dc2626;
}
.lk-status {
  display: inline-block;
  margin: 0 0 8px;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 12.5px;
  font-weight: 600;
}
.lk-status--coexist {
  background: color-mix(in srgb, #059669 16%, transparent);
  color: #047857;
}
.lk-status--collapse {
  background: color-mix(in srgb, #d97706 20%, transparent);
  color: #b45309;
}
.lk-kv {
  min-width: 0;
  margin: 0 0 10px;
}
.lk-kv dt,
.lk-kv dd {
  white-space: nowrap;
}
@media (max-width: 560px) {
  .lk-layout {
    flex-direction: column;
  }
  .lk-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
