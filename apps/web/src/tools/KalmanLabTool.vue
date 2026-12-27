<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  solveKalman,
  type KalmanInput,
  type KalmanResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

interface KlPreset {
  key: "standard" | "maneuver" | "noisy" | "lowq";
  p0: string;
  v0: string;
  accel: string;
  dt: string;
  steps: string;
  q: string;
  r: string;
  seed: string;
}

const PRESETS: KlPreset[] = [
  { key: "standard", p0: "0", v0: "10", accel: "0", dt: "1", steps: "60", q: "0.5", r: "5", seed: "42" },
  { key: "maneuver", p0: "0", v0: "5", accel: "2", dt: "1", steps: "90", q: "1", r: "4", seed: "7" },
  { key: "noisy", p0: "0", v0: "10", accel: "0", dt: "1", steps: "80", q: "0.2", r: "15", seed: "11" },
  { key: "lowq", p0: "0", v0: "8", accel: "1", dt: "0.5", steps: "120", q: "0.1", r: "6", seed: "5" },
];

const p0Input = ref(PRESETS[0]!.p0);
const v0Input = ref(PRESETS[0]!.v0);
const accelInput = ref(PRESETS[0]!.accel);
const dtInput = ref(PRESETS[0]!.dt);
const stepsInput = ref(PRESETS[0]!.steps);
const qInput = ref(PRESETS[0]!.q);
const rInput = ref(PRESETS[0]!.r);
const seedInput = ref(PRESETS[0]!.seed);

function applyPreset(p: KlPreset): void {
  p0Input.value = p.p0;
  v0Input.value = p.v0;
  accelInput.value = p.accel;
  dtInput.value = p.dt;
  stepsInput.value = p.steps;
  qInput.value = p.q;
  rInput.value = p.r;
  seedInput.value = p.seed;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.p0 === p0Input.value.trim() &&
      p.v0 === v0Input.value.trim() &&
      p.accel === accelInput.value.trim() &&
      p.dt === dtInput.value.trim() &&
      p.steps === stepsInput.value.trim() &&
      p.q === qInput.value.trim() &&
      p.r === rInput.value.trim() &&
      p.seed === seedInput.value.trim(),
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

const view = computed<{ result: KalmanResult | null; error: string }>(() => {
  const nums = [
    readNumber(p0Input.value),
    readNumber(v0Input.value),
    readNumber(accelInput.value),
    readNumber(dtInput.value),
    readNumber(stepsInput.value),
    readNumber(qInput.value),
    readNumber(rInput.value),
    readNumber(seedInput.value),
  ];
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.kalman-lab.invalid") };
  try {
    const [p0M, v0Ms, accelMs2, dtS, steps, processStdM, measStdM, seed] = nums as number[];
    const input: KalmanInput = {
      p0M: p0M!,
      v0Ms: v0Ms!,
      accelMs2: accelMs2!,
      dtS: dtS!,
      steps: steps!,
      processStdM: processStdM!,
      measStdM: measStdM!,
      seed: seed!,
    };
    return { result: solveKalman(input), error: "" };
  } catch {
    return { result: null, error: t("tools.kalman-lab.invalid") };
  }
});

const POS = { W: 540, H: 296, left: 58, right: 18, top: 18, bottom: 42 };
const VEL = { W: 540, H: 250, left: 58, right: 18, top: 18, bottom: 42 };

const posPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = POS.W - POS.left - POS.right;
  const plotH = POS.H - POS.top - POS.bottom;
  let lo = Infinity;
  let hi = -Infinity;
  for (const p of r.points) {
    lo = Math.min(lo, p.truePosM, p.measPosM, p.estPosM);
    hi = Math.max(hi, p.truePosM, p.measPosM, p.estPosM);
  }
  const pad = Math.max(1, (hi - lo) * 0.08);
  lo -= pad;
  hi += pad;
  const tMax = r.points[r.points.length - 1]!.tS;
  const xOf = (tS: number): number => POS.left + (tS / tMax) * plotW;
  const yOf = (v: number): number => POS.top + ((hi - v) / (hi - lo)) * plotH;
  return {
    truthPath: r.points.map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.tS).toFixed(2)},${yOf(p.truePosM).toFixed(2)}`).join(""),
    estPath: r.points.map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.tS).toFixed(2)},${yOf(p.estPosM).toFixed(2)}`).join(""),
    measDots: r.points.map((p) => ({ step: p.step, x: xOf(p.tS), y: yOf(p.measPosM) })),
    xTicks: niceTicks(0, tMax, 4).map((v) => ({ v, x: xOf(v) })),
    yTicks: niceTicks(lo, hi, 4).map((v) => ({ v, y: yOf(v) })),
    plotW,
    plotH,
  };
});

const velPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = VEL.W - VEL.left - VEL.right;
  const plotH = VEL.H - VEL.top - VEL.bottom;
  let lo = Infinity;
  let hi = -Infinity;
  for (const p of r.points) {
    lo = Math.min(lo, p.trueVelMs, p.estVelMs);
    hi = Math.max(hi, p.trueVelMs, p.estVelMs);
  }
  const pad = Math.max(0.5, (hi - lo) * 0.1);
  lo -= pad;
  hi += pad;
  const tMax = r.points[r.points.length - 1]!.tS;
  const xOf = (tS: number): number => VEL.left + (tS / tMax) * plotW;
  const yOf = (v: number): number => VEL.top + ((hi - v) / (hi - lo)) * plotH;
  return {
    truthPath: r.points.map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.tS).toFixed(2)},${yOf(p.trueVelMs).toFixed(2)}`).join(""),
    estPath: r.points.map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.tS).toFixed(2)},${yOf(p.estVelMs).toFixed(2)}`).join(""),
    xTicks: niceTicks(0, tMax, 4).map((v) => ({ v, x: xOf(v) })),
    yTicks: niceTicks(lo, hi, 4).map((v) => ({ v, y: yOf(v) })),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.kalman-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`kl-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.kalman-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.kalman-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="kl-p0">{{ t("tools.kalman-lab.fields.p0M") }}</label>
          <input id="kl-p0" v-model="p0Input" class="hy-input kl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="kl-v0">{{ t("tools.kalman-lab.fields.v0Ms") }}</label>
          <input id="kl-v0" v-model="v0Input" class="hy-input kl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="kl-accel">{{ t("tools.kalman-lab.fields.accelMs2") }}</label>
          <input id="kl-accel" v-model="accelInput" class="hy-input kl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="kl-dt">{{ t("tools.kalman-lab.fields.dtS") }}</label>
          <input id="kl-dt" v-model="dtInput" class="hy-input kl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="kl-steps">{{ t("tools.kalman-lab.fields.steps") }}</label>
          <input id="kl-steps" v-model="stepsInput" class="hy-input kl-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="kl-q">{{ t("tools.kalman-lab.fields.processStdM") }}</label>
          <input id="kl-q" v-model="qInput" class="hy-input kl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="kl-r">{{ t("tools.kalman-lab.fields.measStdM") }}</label>
          <input id="kl-r" v-model="rInput" class="hy-input kl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="kl-seed">{{ t("tools.kalman-lab.fields.seed") }}</label>
          <input id="kl-seed" v-model="seedInput" class="hy-input kl-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="kl-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && posPlot && velPlot">
        <div class="kl-layout">
          <div class="kl-main">
            <div class="kl-chart-head">
              <span class="kl-sub">{{ t("tools.kalman-lab.labels.chartPos") }}</span>
              <span class="kl-legend">
                <span><i class="kl-swatch kl-swatch--truth" />{{ t("tools.kalman-lab.labels.truth") }}</span>
                <span><i class="kl-point-legend" />{{ t("tools.kalman-lab.labels.measurement") }}</span>
                <span><i class="kl-swatch kl-swatch--est" />{{ t("tools.kalman-lab.labels.estimate") }}</span>
              </span>
            </div>
            <svg id="kl-svg-pos" class="kl-svg" :viewBox="`0 0 ${POS.W} ${POS.H}`" role="img" :aria-label="t('tools.kalman-lab.labels.chartPos')">
              <line v-for="(tick, i) in posPlot.yTicks" :key="`py${i}`" :x1="POS.left" :y1="tick.y" :x2="POS.W - POS.right" :y2="tick.y" class="kl-grid" />
              <line v-for="(tick, i) in posPlot.xTicks" :key="`px${i}`" :x1="tick.x" :y1="POS.top" :x2="tick.x" :y2="POS.H - POS.bottom" class="kl-grid" />
              <path id="kl-pos-truth" :d="posPlot.truthPath" class="kl-curve kl-curve--truth" fill="none" />
              <circle v-for="d in posPlot.measDots" :key="`m${d.step}`" :cx="d.x" :cy="d.y" r="2" class="kl-meas-dot" />
              <path id="kl-pos-est" :d="posPlot.estPath" class="kl-curve kl-curve--est" fill="none" />
              <text v-for="(tick, i) in posPlot.yTicks" :key="`pyl${i}`" :x="POS.left - 8" :y="tick.y + 4" class="kl-tick" text-anchor="end">{{ fmt(tick.v, 0) }}</text>
              <text v-for="(tick, i) in posPlot.xTicks" :key="`pxl${i}`" :x="tick.x" :y="POS.H - 20" class="kl-tick" text-anchor="middle">{{ fmt(tick.v, 0) }}</text>
              <text :x="POS.left + posPlot.plotW / 2" :y="POS.H - 5" class="kl-ax" text-anchor="middle">{{ t("tools.kalman-lab.labels.axisTime") }}</text>
              <text :x="14" :y="POS.top + posPlot.plotH / 2" class="kl-ax" text-anchor="middle" :transform="`rotate(-90 14 ${POS.top + posPlot.plotH / 2})`">{{ t("tools.kalman-lab.labels.axisPos") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.kalman-lab.notes.pos") }}</p>

            <div class="kl-chart-head">
              <span class="kl-sub">{{ t("tools.kalman-lab.labels.chartVel") }}</span>
              <span class="kl-legend">
                <span><i class="kl-swatch kl-swatch--truth" />{{ t("tools.kalman-lab.labels.velTruth") }}</span>
                <span><i class="kl-swatch kl-swatch--vest" />{{ t("tools.kalman-lab.labels.velEst") }}</span>
              </span>
            </div>
            <svg id="kl-svg-vel" class="kl-svg" :viewBox="`0 0 ${VEL.W} ${VEL.H}`" role="img" :aria-label="t('tools.kalman-lab.labels.chartVel')">
              <line v-for="(tick, i) in velPlot.yTicks" :key="`vy${i}`" :x1="VEL.left" :y1="tick.y" :x2="VEL.W - VEL.right" :y2="tick.y" class="kl-grid" />
              <line v-for="(tick, i) in velPlot.xTicks" :key="`vx${i}`" :x1="tick.x" :y1="VEL.top" :x2="tick.x" :y2="VEL.H - VEL.bottom" class="kl-grid" />
              <path id="kl-vel-truth" :d="velPlot.truthPath" class="kl-curve kl-curve--truth" fill="none" />
              <path id="kl-vel-est" :d="velPlot.estPath" class="kl-curve kl-curve--vest" fill="none" />
              <text v-for="(tick, i) in velPlot.yTicks" :key="`vyl${i}`" :x="VEL.left - 8" :y="tick.y + 4" class="kl-tick" text-anchor="end">{{ fmt(tick.v, 1) }}</text>
              <text v-for="(tick, i) in velPlot.xTicks" :key="`vxl${i}`" :x="tick.x" :y="VEL.H - 20" class="kl-tick" text-anchor="middle">{{ fmt(tick.v, 0) }}</text>
              <text :x="VEL.left + velPlot.plotW / 2" :y="VEL.H - 5" class="kl-ax" text-anchor="middle">{{ t("tools.kalman-lab.labels.axisTime") }}</text>
              <text :x="14" :y="VEL.top + velPlot.plotH / 2" class="kl-ax" text-anchor="middle" :transform="`rotate(-90 14 ${VEL.top + velPlot.plotH / 2})`">{{ t("tools.kalman-lab.labels.axisVel") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.kalman-lab.notes.vel") }}</p>
          </div>

          <div class="kl-side">
            <h3 class="kl-sub">{{ t("tools.kalman-lab.labels.errGroup") }}</h3>
            <dl class="hy-kv kl-kv">
              <dt>{{ t("tools.kalman-lab.labels.rmseMeas") }}</dt>
              <dd><span id="kl-rmse-m" class="hy-code">{{ fmt(view.result.rmseMeasM, 3) }} m</span></dd>
              <dt>{{ t("tools.kalman-lab.labels.rmseEst") }}</dt>
              <dd><span id="kl-rmse-f" class="hy-code">{{ fmt(view.result.rmseEstM, 3) }} m</span></dd>
              <dt>{{ t("tools.kalman-lab.labels.rmseVel") }}</dt>
              <dd><span id="kl-rmse-v" class="hy-code">{{ fmt(view.result.rmseVelMs, 3) }} m/s</span></dd>
              <dt>{{ t("tools.kalman-lab.labels.improvement") }}</dt>
              <dd><span id="kl-improve" class="hy-code">{{ fmt(view.result.improvementPct, 2) }}%</span></dd>
              <dt>{{ t("tools.kalman-lab.labels.avgNis") }}</dt>
              <dd><span id="kl-nis" class="hy-code">{{ fmt(view.result.avgNis, 3) }}</span></dd>
            </dl>
            <h3 class="kl-sub">{{ t("tools.kalman-lab.labels.gainGroup") }}</h3>
            <dl class="hy-kv kl-kv">
              <dt>{{ t("tools.kalman-lab.labels.finalGain") }}</dt>
              <dd><span id="kl-gain" class="hy-code">{{ fmt(view.result.finalGainPos, 4) }}</span></dd>
              <dt>{{ t("tools.kalman-lab.labels.steadyGain") }}</dt>
              <dd><span id="kl-steady-gain" class="hy-code">{{ fmt(view.result.steadyGainPos, 4) }}</span></dd>
              <dt>{{ t("tools.kalman-lab.labels.stdPos") }}</dt>
              <dd><span id="kl-std" class="hy-code">{{ fmt(view.result.finalStdPosM, 3) }} m</span></dd>
              <dt>{{ t("tools.kalman-lab.labels.steadyStd") }}</dt>
              <dd><span id="kl-steady-std" class="hy-code">{{ fmt(view.result.steadyStdPosM, 3) }} m</span></dd>
            </dl>
            <h3 class="kl-sub">{{ t("tools.kalman-lab.labels.stateGroup") }}</h3>
            <dl class="hy-kv kl-kv">
              <dt>{{ t("tools.kalman-lab.labels.finalPos") }}</dt>
              <dd><span id="kl-final-pos" class="hy-code">{{ fmt(view.result.finalPosM, 2) }} m</span></dd>
              <dt>{{ t("tools.kalman-lab.labels.finalVel") }}</dt>
              <dd><span id="kl-final-vel" class="hy-code">{{ fmt(view.result.finalVelMs, 3) }} m/s</span></dd>
              <dt>{{ t("tools.kalman-lab.labels.samples") }}</dt>
              <dd><span id="kl-samples" class="hy-code">{{ view.result.sampleCount }}</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.kalman-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.kl-mono {
  font-family: var(--hy-mono);
}
.kl-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.kl-main {
  flex: 1 1 460px;
  min-width: 280px;
}
.kl-side {
  flex: 0 0 248px;
  min-width: 216px;
}
.kl-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.kl-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.kl-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.kl-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.kl-curve {
  stroke-width: 2.1;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.kl-curve--truth {
  stroke: #57534e;
  stroke-width: 1.8;
}
.kl-curve--est {
  stroke: #2563eb;
}
.kl-curve--vest {
  stroke: #7c3aed;
}
.kl-meas-dot {
  fill: #d97706;
  opacity: 0.75;
}
.kl-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.kl-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.kl-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.kl-swatch {
  display: inline-block;
  width: 12px;
  height: 3px;
  margin-right: 4px;
  vertical-align: middle;
  border-radius: 2px;
}
.kl-swatch--truth {
  background: #57534e;
}
.kl-swatch--est {
  background: #2563eb;
}
.kl-swatch--vest {
  background: #7c3aed;
}
.kl-point-legend {
  display: inline-block;
  width: 7px;
  height: 7px;
  margin-right: 4px;
  border-radius: 50%;
  background: #d97706;
  vertical-align: middle;
}
.kl-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.kl-kv dt {
  font-size: 12.5px;
}
.kl-kv dd {
  font-size: 13px;
}
.kl-kv dt,
.kl-kv dd {
  white-space: nowrap;
}
</style>
