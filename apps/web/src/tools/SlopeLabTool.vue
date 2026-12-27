<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  SLOPE_MODES,
  solveInfiniteSlope,
  solveRetaining,
  type InfiniteSlopeResult,
  type RetainingResult,
  type SlopeMode,
} from "@haoyang/science-tools";

const { t } = useI18n();

interface SkPreset {
  key: "wall-standard" | "wall-clay" | "slope-dry" | "slope-seepage";
  mode: SlopeMode;
  h: string;
  gamma: string;
  phi: string;
  c: string;
  q: string;
  b: string;
  mu: string;
  gc: string;
  qa: string;
  beta: string;
  depth: string;
  gs: string;
  phis: string;
  cs: string;
  seep: boolean;
}

const PRESETS: SkPreset[] = [
  { key: "wall-standard", mode: "retaining", h: "5", gamma: "18", phi: "30", c: "0", q: "10", b: "4", mu: "0.55", gc: "24", qa: "250", beta: "30", depth: "4", gs: "18", phis: "32", cs: "8", seep: false },
  { key: "wall-clay", mode: "retaining", h: "4", gamma: "17.5", phi: "20", c: "8", q: "5", b: "2.8", mu: "0.45", gc: "24", qa: "200", beta: "30", depth: "4", gs: "18", phis: "32", cs: "8", seep: false },
  { key: "slope-dry", mode: "infinite", h: "5", gamma: "18", phi: "30", c: "0", q: "10", b: "4", mu: "0.55", gc: "24", qa: "250", beta: "30", depth: "4", gs: "18", phis: "32", cs: "8", seep: false },
  { key: "slope-seepage", mode: "infinite", h: "5", gamma: "18", phi: "30", c: "0", q: "10", b: "4", mu: "0.55", gc: "24", qa: "250", beta: "30", depth: "4", gs: "20", phis: "32", cs: "0", seep: true },
];

const mode = ref<SlopeMode>("retaining");
const hInput = ref("5");
const gammaInput = ref("18");
const phiInput = ref("30");
const cInput = ref("0");
const qInput = ref("10");
const bInput = ref("4");
const muInput = ref("0.55");
const gcInput = ref("24");
const qaInput = ref("250");
const betaInput = ref("30");
const depthInput = ref("4");
const gsInput = ref("18");
const phisInput = ref("32");
const csInput = ref("8");
const seepInput = ref(false);

function applyPreset(p: SkPreset): void {
  mode.value = p.mode;
  hInput.value = p.h;
  gammaInput.value = p.gamma;
  phiInput.value = p.phi;
  cInput.value = p.c;
  qInput.value = p.q;
  bInput.value = p.b;
  muInput.value = p.mu;
  gcInput.value = p.gc;
  qaInput.value = p.qa;
  betaInput.value = p.beta;
  depthInput.value = p.depth;
  gsInput.value = p.gs;
  phisInput.value = p.phis;
  csInput.value = p.cs;
  seepInput.value = p.seep;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.mode === mode.value &&
      p.h === hInput.value.trim() &&
      p.gamma === gammaInput.value.trim() &&
      p.phi === phiInput.value.trim() &&
      p.c === cInput.value.trim() &&
      p.q === qInput.value.trim() &&
      p.b === bInput.value.trim() &&
      p.mu === muInput.value.trim() &&
      p.gc === gcInput.value.trim() &&
      p.qa === qaInput.value.trim() &&
      p.beta === betaInput.value.trim() &&
      p.depth === depthInput.value.trim() &&
      p.gs === gsInput.value.trim() &&
      p.phis === phisInput.value.trim() &&
      p.cs === csInput.value.trim() &&
      p.seep === seepInput.value,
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

function fmtOpt(value: number | null, digits = 2): string {
  return value === null ? "—" : fmt(value, digits);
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

const retaining = computed<{ result: RetainingResult | null; error: string }>(() => {
  const nums = [
    readNumber(hInput.value),
    readNumber(gammaInput.value),
    readNumber(phiInput.value),
    readNumber(cInput.value),
    readNumber(qInput.value),
    readNumber(bInput.value),
    readNumber(muInput.value),
    readNumber(gcInput.value),
    readNumber(qaInput.value),
  ];
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.slope-lab.invalid") };
  try {
    const [wallHeightM, unitWeightKnM3, frictionDeg, cohesionKpa, surchargeKpa, baseWidthM, baseFriction, concreteUnitWeightKnM3, allowableBearingKpa] = nums as number[];
    return {
      result: solveRetaining({
        wallHeightM: wallHeightM!,
        unitWeightKnM3: unitWeightKnM3!,
        frictionDeg: frictionDeg!,
        cohesionKpa: cohesionKpa!,
        surchargeKpa: surchargeKpa!,
        baseWidthM: baseWidthM!,
        baseFriction: baseFriction!,
        concreteUnitWeightKnM3: concreteUnitWeightKnM3!,
        allowableBearingKpa: allowableBearingKpa!,
      }),
      error: "",
    };
  } catch {
    return { result: null, error: t("tools.slope-lab.invalid") };
  }
});

const infinite = computed<{ result: InfiniteSlopeResult | null; error: string }>(() => {
  const nums = [
    readNumber(betaInput.value),
    readNumber(depthInput.value),
    readNumber(gsInput.value),
    readNumber(phisInput.value),
    readNumber(csInput.value),
  ];
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.slope-lab.invalid") };
  try {
    const [slopeAngleDeg, depthM, unitWeightKnM3, frictionDeg, cohesionKpa] = nums as number[];
    return {
      result: solveInfiniteSlope({
        slopeAngleDeg: slopeAngleDeg!,
        depthM: depthM!,
        unitWeightKnM3: unitWeightKnM3!,
        frictionDeg: frictionDeg!,
        cohesionKpa: cohesionKpa!,
        seepage: seepInput.value,
      }),
      error: "",
    };
  } catch {
    return { result: null, error: t("tools.slope-lab.invalid") };
  }
});

const activeError = computed(() => (mode.value === "retaining" ? retaining.value.error : infinite.value.error));

const WALL = { W: 540, H: 268, left: 62, right: 22, top: 18, bottom: 42 };
const INF = { W: 540, H: 268, left: 58, right: 22, top: 18, bottom: 42 };

const wallPlot = computed(() => {
  const r = retaining.value.result;
  if (!r) return null;
  const H = r.input.wallHeightM;
  const pMax = Math.max(1, ...r.profile.map((p) => p.pressureKpa)) * 1.12;
  const plotW = WALL.W - WALL.left - WALL.right;
  const plotH = WALL.H - WALL.top - WALL.bottom;
  const xOf = (p: number): number => WALL.left + (p / pMax) * plotW;
  const yOf = (d: number): number => WALL.top + (d / H) * plotH;
  const path = r.profile
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.pressureKpa).toFixed(2)},${yOf(p.depthM).toFixed(2)}`)
    .join("");
  const base = xOf(0);
  return {
    path,
    area: `${path}L${base.toFixed(2)},${yOf(H).toFixed(2)}L${base.toFixed(2)},${yOf(0).toFixed(2)}Z`,
    xTicks: niceTicks(0, pMax, 4).map((v) => ({ v, x: xOf(v) })),
    yTicks: [0, H * 0.25, H * 0.5, H * 0.75, H].map((v) => ({ v, y: yOf(v) })),
    baseX: base,
    groundY: yOf(0),
    armY: yOf(H - r.thrustArmM),
    plotW,
    plotH,
  };
});

const infinitePlot = computed(() => {
  const r = infinite.value.result;
  if (!r) return null;
  const xMax = Math.min(6, Math.max(1.7, r.fs * 1.3));
  const plotW = INF.W - INF.left - INF.right;
  const plotH = INF.H - INF.top - INF.bottom;
  const xOf = (fs: number): number => INF.left + (fs / xMax) * plotW;
  const yOf = (z: number): number => INF.top + (z / r.maxDepthM) * plotH;
  const shown = r.fsCurve.filter((p) => p.fs <= xMax + 1e-9);
  const path = shown
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.fs).toFixed(2)},${yOf(p.depthM).toFixed(2)}`)
    .join("");
  return {
    path,
    xTicks: niceTicks(0, xMax, 4).map((v) => ({ v, x: xOf(v) })),
    yTicks: [0, r.maxDepthM * 0.25, r.maxDepthM * 0.5, r.maxDepthM * 0.75, r.maxDepthM].map((v) => ({ v, y: yOf(v) })),
    limitX: xOf(1.3),
    unitX: xOf(1),
    curX: xOf(r.fs),
    curY: yOf(r.input.depthM),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.slope-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`slp-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.slope-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.slope-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain slp-select-field">
          <label for="slp-mode">{{ t("tools.slope-lab.fields.mode") }}</label>
          <select id="slp-mode" v-model="mode" class="hy-input slp-mono">
            <option v-for="m in SLOPE_MODES" :key="m" :value="m">{{ t(`tools.slope-lab.modes.${m}`) }}</option>
          </select>
        </div>
        <template v-if="mode === 'retaining'">
          <div class="hy-field hy-field--plain">
            <label for="slp-h">{{ t("tools.slope-lab.fields.wallHeightM") }}</label>
            <input id="slp-h" v-model="hInput" class="hy-input slp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="slp-gamma">{{ t("tools.slope-lab.fields.unitWeightKnM3") }}</label>
            <input id="slp-gamma" v-model="gammaInput" class="hy-input slp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="slp-phi">{{ t("tools.slope-lab.fields.frictionDeg") }}</label>
            <input id="slp-phi" v-model="phiInput" class="hy-input slp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="slp-c">{{ t("tools.slope-lab.fields.cohesionKpa") }}</label>
            <input id="slp-c" v-model="cInput" class="hy-input slp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="slp-q">{{ t("tools.slope-lab.fields.surchargeKpa") }}</label>
            <input id="slp-q" v-model="qInput" class="hy-input slp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="slp-b">{{ t("tools.slope-lab.fields.baseWidthM") }}</label>
            <input id="slp-b" v-model="bInput" class="hy-input slp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="slp-mu">{{ t("tools.slope-lab.fields.baseFriction") }}</label>
            <input id="slp-mu" v-model="muInput" class="hy-input slp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="slp-gc">{{ t("tools.slope-lab.fields.concreteUnitWeightKnM3") }}</label>
            <input id="slp-gc" v-model="gcInput" class="hy-input slp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="slp-qa">{{ t("tools.slope-lab.fields.allowableBearingKpa") }}</label>
            <input id="slp-qa" v-model="qaInput" class="hy-input slp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
        </template>
        <template v-else>
          <div class="hy-field hy-field--plain">
            <label for="slp-beta">{{ t("tools.slope-lab.fields.slopeAngleDeg") }}</label>
            <input id="slp-beta" v-model="betaInput" class="hy-input slp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="slp-depth">{{ t("tools.slope-lab.fields.depthM") }}</label>
            <input id="slp-depth" v-model="depthInput" class="hy-input slp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="slp-gs">{{ t("tools.slope-lab.fields.unitWeightKnM3") }}</label>
            <input id="slp-gs" v-model="gsInput" class="hy-input slp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="slp-phis">{{ t("tools.slope-lab.fields.frictionDeg") }}</label>
            <input id="slp-phis" v-model="phisInput" class="hy-input slp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="slp-cs">{{ t("tools.slope-lab.fields.cohesionKpa") }}</label>
            <input id="slp-cs" v-model="csInput" class="hy-input slp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="slp-seep">{{ t("tools.slope-lab.fields.seepage") }}</label>
            <select id="slp-seep" v-model="seepInput" class="hy-input slp-mono">
              <option :value="false">{{ t("tools.slope-lab.labels.dry") }}</option>
              <option :value="true">{{ t("tools.slope-lab.labels.seepage") }}</option>
            </select>
          </div>
        </template>
      </div>

      <p v-if="activeError" id="slp-error" class="hy-error" role="alert">{{ activeError }}</p>

      <template v-else-if="mode === 'retaining' && retaining.result && wallPlot">
        <div class="slp-layout">
          <div class="slp-main">
            <div class="slp-chart-head">
              <span class="slp-sub">{{ t("tools.slope-lab.labels.chartWall") }}</span>
              <span class="slp-legend">
                <span><i class="slp-swatch slp-swatch--pressure" />{{ t("tools.slope-lab.labels.pressureArea") }}</span>
                <span><i class="slp-swatch slp-swatch--arm" />{{ t("tools.slope-lab.labels.thrustArm") }}</span>
              </span>
            </div>
            <svg id="slp-svg-wall" class="slp-svg" :viewBox="`0 0 ${WALL.W} ${WALL.H}`" role="img" :aria-label="t('tools.slope-lab.labels.chartWall')">
              <line v-for="(tick, i) in wallPlot.yTicks" :key="`wy${i}`" :x1="WALL.left" :y1="tick.y" :x2="WALL.W - WALL.right" :y2="tick.y" class="slp-grid" />
              <line v-for="(tick, i) in wallPlot.xTicks" :key="`wx${i}`" :x1="tick.x" :y1="WALL.top" :x2="tick.x" :y2="WALL.H - WALL.bottom" class="slp-grid" />
              <path :d="wallPlot.area" class="slp-area" />
              <path id="slp-pressure-curve" :d="wallPlot.path" class="slp-curve" fill="none" />
              <line :x1="wallPlot.baseX" :y1="wallPlot.groundY - 10" :x2="WALL.W - WALL.right" :y2="wallPlot.groundY" class="slp-ground" />
              <line :x1="wallPlot.baseX" :y1="wallPlot.groundY" :x2="wallPlot.baseX" :y2="WALL.H - WALL.bottom" class="slp-wall" />
              <line :x1="wallPlot.baseX" :y1="wallPlot.armY" :x2="WALL.W - WALL.right" :y2="wallPlot.armY" class="slp-arm-line" />
              <text v-for="(tick, i) in wallPlot.yTicks" :key="`wyl${i}`" :x="WALL.left - 8" :y="tick.y + 4" class="slp-tick" text-anchor="end">{{ fmt(tick.v, 2) }}</text>
              <text v-for="(tick, i) in wallPlot.xTicks" :key="`wxl${i}`" :x="tick.x" :y="WALL.H - 20" class="slp-tick" text-anchor="middle">{{ fmt(tick.v, 1) }}</text>
              <text :x="WALL.left + wallPlot.plotW / 2" :y="WALL.H - 5" class="slp-ax" text-anchor="middle">{{ t("tools.slope-lab.labels.axisPressure") }}</text>
              <text :x="14" :y="WALL.top + wallPlot.plotH / 2" class="slp-ax" text-anchor="middle" :transform="`rotate(-90 14 ${WALL.top + wallPlot.plotH / 2})`">{{ t("tools.slope-lab.labels.axisDepth") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.slope-lab.notes.wall") }}</p>
          </div>

          <div class="slp-side">
            <p class="slp-status" :class="retaining.result.safe ? 'slp-status--ok' : 'slp-status--bad'">
              <span id="slp-status">{{ retaining.result.safe ? t("tools.slope-lab.labels.safe") : t("tools.slope-lab.labels.unsafe") }}</span>
            </p>
            <h3 class="slp-sub">{{ t("tools.slope-lab.labels.earthGroup") }}</h3>
            <dl class="hy-kv slp-kv">
              <dt>{{ t("tools.slope-lab.labels.ka") }}</dt>
              <dd><span id="slp-ka" class="hy-code">{{ fmt(retaining.result.ka, 4) }}</span></dd>
              <dt>{{ t("tools.slope-lab.labels.kp") }}</dt>
              <dd><span id="slp-kp" class="hy-code">{{ fmt(retaining.result.kp, 4) }}</span></dd>
              <dt>{{ t("tools.slope-lab.labels.tensionCrack") }}</dt>
              <dd><span id="slp-zc" class="hy-code">{{ fmt(retaining.result.tensionCrackM, 2) }} m</span></dd>
              <dt>{{ t("tools.slope-lab.labels.thrust") }}</dt>
              <dd><span id="slp-pa" class="hy-code">{{ fmt(retaining.result.activeThrustKnM, 2) }} kN/m</span></dd>
              <dt>{{ t("tools.slope-lab.labels.thrustArm") }}</dt>
              <dd><span id="slp-arm" class="hy-code">{{ fmt(retaining.result.thrustArmM, 3) }} m</span></dd>
              <dt>{{ t("tools.slope-lab.labels.overturningMoment") }}</dt>
              <dd><span id="slp-mo" class="hy-code">{{ fmt(retaining.result.overturningMomentKnMM, 1) }} kN·m/m</span></dd>
            </dl>
            <h3 class="slp-sub">{{ t("tools.slope-lab.labels.stabilityGroup") }}</h3>
            <dl class="hy-kv slp-kv">
              <dt>{{ t("tools.slope-lab.labels.wallWeight") }}</dt>
              <dd><span id="slp-w" class="hy-code">{{ fmt(retaining.result.wallWeightKnM, 1) }} kN/m</span></dd>
              <dt>{{ t("tools.slope-lab.labels.resistingMoment") }}</dt>
              <dd><span id="slp-mr" class="hy-code">{{ fmt(retaining.result.resistingMomentKnMM, 1) }} kN·m/m</span></dd>
              <dt>{{ t("tools.slope-lab.labels.fsOverturning") }}</dt>
              <dd><span id="slp-fso" class="hy-code">{{ fmtOpt(retaining.result.fsOverturning, 3) }}</span></dd>
              <dt>{{ t("tools.slope-lab.labels.fsSliding") }}</dt>
              <dd><span id="slp-fss" class="hy-code">{{ fmtOpt(retaining.result.fsSliding, 3) }}</span></dd>
              <dt>{{ t("tools.slope-lab.labels.eccentricity") }}</dt>
              <dd><span id="slp-e" class="hy-code">{{ fmt(retaining.result.eccentricityM, 3) }} m</span></dd>
              <dt>{{ t("tools.slope-lab.labels.qMax") }}</dt>
              <dd><span id="slp-qmax" class="hy-code">{{ fmt(retaining.result.qMaxKpa, 1) }} kPa</span></dd>
              <dt>{{ t("tools.slope-lab.labels.qMin") }}</dt>
              <dd><span id="slp-qmin" class="hy-code">{{ fmt(retaining.result.qMinKpa, 1) }} kPa</span></dd>
            </dl>
            <ul class="slp-checks">
              <li id="slp-ok-overturn" :class="retaining.result.overturningOk ? 'slp-ok' : 'slp-bad'">{{ t("tools.slope-lab.labels.checkOverturn") }} · {{ retaining.result.overturningOk ? t("tools.slope-lab.labels.pass") : t("tools.slope-lab.labels.fail") }}</li>
              <li id="slp-ok-slide" :class="retaining.result.slidingOk ? 'slp-ok' : 'slp-bad'">{{ t("tools.slope-lab.labels.checkSlide") }} · {{ retaining.result.slidingOk ? t("tools.slope-lab.labels.pass") : t("tools.slope-lab.labels.fail") }}</li>
              <li id="slp-ok-bearing" :class="retaining.result.bearingOk ? 'slp-ok' : 'slp-bad'">{{ t("tools.slope-lab.labels.checkBearing") }} · {{ retaining.result.bearingOk ? t("tools.slope-lab.labels.pass") : t("tools.slope-lab.labels.fail") }}</li>
            </ul>
            <p v-if="retaining.result.tensionBase" id="slp-tension" class="hy-note slp-warn">{{ t("tools.slope-lab.notes.tension") }}</p>
            <p class="hy-note">{{ t("tools.slope-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>

      <template v-else-if="mode === 'infinite' && infinite.result && infinitePlot">
        <div class="slp-layout">
          <div class="slp-main">
            <div class="slp-chart-head">
              <span class="slp-sub">{{ t("tools.slope-lab.labels.chartSlope") }}</span>
              <span class="slp-legend">
                <span><i class="slp-swatch slp-swatch--fs" />{{ t("tools.slope-lab.labels.fsCurve") }}</span>
                <span><i class="slp-swatch slp-swatch--limit" />{{ t("tools.slope-lab.labels.fsLimit") }}</span>
              </span>
            </div>
            <svg id="slp-svg-slope" class="slp-svg" :viewBox="`0 0 ${INF.W} ${INF.H}`" role="img" :aria-label="t('tools.slope-lab.labels.chartSlope')">
              <line v-for="(tick, i) in infinitePlot.yTicks" :key="`iy${i}`" :x1="INF.left" :y1="tick.y" :x2="INF.W - INF.right" :y2="tick.y" class="slp-grid" />
              <line v-for="(tick, i) in infinitePlot.xTicks" :key="`ix${i}`" :x1="tick.x" :y1="INF.top" :x2="tick.x" :y2="INF.H - INF.bottom" class="slp-grid" />
              <line :x1="infinitePlot.unitX" :y1="INF.top" :x2="infinitePlot.unitX" :y2="INF.H - INF.bottom" class="slp-unit-line" />
              <line :x1="infinitePlot.limitX" :y1="INF.top" :x2="infinitePlot.limitX" :y2="INF.H - INF.bottom" class="slp-limit-line" />
              <path id="slp-fs-curve" :d="infinitePlot.path" class="slp-curve slp-curve--fs" fill="none" />
              <circle id="slp-cur-dot" :cx="infinitePlot.curX" :cy="infinitePlot.curY" r="5" class="slp-dot" />
              <text v-for="(tick, i) in infinitePlot.yTicks" :key="`iyl${i}`" :x="INF.left - 8" :y="tick.y + 4" class="slp-tick" text-anchor="end">{{ fmt(tick.v, 1) }}</text>
              <text v-for="(tick, i) in infinitePlot.xTicks" :key="`ixl${i}`" :x="tick.x" :y="INF.H - 20" class="slp-tick" text-anchor="middle">{{ fmt(tick.v, 1) }}</text>
              <text :x="INF.left + infinitePlot.plotW / 2" :y="INF.H - 5" class="slp-ax" text-anchor="middle">{{ t("tools.slope-lab.labels.axisFs") }}</text>
              <text :x="14" :y="INF.top + infinitePlot.plotH / 2" class="slp-ax" text-anchor="middle" :transform="`rotate(-90 14 ${INF.top + infinitePlot.plotH / 2})`">{{ t("tools.slope-lab.labels.axisDepth") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.slope-lab.notes.slope") }}</p>
          </div>

          <div class="slp-side">
            <p class="slp-status" :class="infinite.result.stable ? 'slp-status--ok' : 'slp-status--bad'">
              <span id="slp-status">{{ infinite.result.stable ? t("tools.slope-lab.labels.stable") : t("tools.slope-lab.labels.unstable") }}</span>
            </p>
            <h3 class="slp-sub">{{ t("tools.slope-lab.labels.stressGroup") }}</h3>
            <dl class="hy-kv slp-kv">
              <dt>{{ t("tools.slope-lab.labels.fs") }}</dt>
              <dd><span id="slp-fs" class="hy-code">{{ fmt(infinite.result.fs, 3) }}</span></dd>
              <dt>{{ t("tools.slope-lab.labels.shearStress") }}</dt>
              <dd><span id="slp-tau" class="hy-code">{{ fmt(infinite.result.shearStressKpa, 2) }} kPa</span></dd>
              <dt>{{ t("tools.slope-lab.labels.normalStress") }}</dt>
              <dd><span id="slp-sigma" class="hy-code">{{ fmt(infinite.result.normalStressKpa, 2) }} kPa</span></dd>
              <dt>{{ t("tools.slope-lab.labels.shearStrength") }}</dt>
              <dd><span id="slp-tauf" class="hy-code">{{ fmt(infinite.result.shearStrengthKpa, 2) }} kPa</span></dd>
              <dt>{{ t("tools.slope-lab.labels.submergedUnitWeight") }}</dt>
              <dd><span id="slp-sub" class="hy-code">{{ infinite.result.gammaSubmergedKnM3 === null ? "—" : `${fmt(infinite.result.gammaSubmergedKnM3, 2)} kN/m³` }}</span></dd>
              <dt>{{ t("tools.slope-lab.labels.betaCritical") }}</dt>
              <dd><span id="slp-bcrit" class="hy-code">{{ fmt(infinite.result.betaCriticalDeg, 1) }}°</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.slope-lab.notes.slopeReadout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.slp-mono {
  font-family: var(--hy-mono);
}
.slp-select-field {
  flex: 0 0 190px;
}
.slp-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.slp-main {
  flex: 1 1 460px;
  min-width: 280px;
}
.slp-side {
  flex: 0 0 272px;
  min-width: 234px;
}
.slp-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.slp-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.slp-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.slp-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.slp-ground {
  stroke: #57534e;
  stroke-width: 2.4;
  stroke-linecap: round;
}
.slp-wall {
  stroke: #44403c;
  stroke-width: 3;
}
.slp-area {
  fill: rgba(217, 119, 6, 0.18);
}
.slp-curve {
  stroke: #d97706;
  stroke-width: 2.3;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.slp-curve--fs {
  stroke: #2563eb;
}
.slp-arm-line {
  stroke: #0f766e;
  stroke-width: 1.6;
  stroke-dasharray: 6 4;
}
.slp-unit-line {
  stroke: #9ca3af;
  stroke-width: 1.2;
  stroke-dasharray: 3 4;
}
.slp-limit-line {
  stroke: #0f766e;
  stroke-width: 1.6;
  stroke-dasharray: 6 4;
}
.slp-dot {
  fill: #dc2626;
  stroke: var(--hy-surface);
  stroke-width: 1.5;
}
.slp-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.slp-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.slp-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.slp-swatch {
  display: inline-block;
  width: 12px;
  height: 3px;
  margin-right: 4px;
  vertical-align: middle;
  border-radius: 2px;
}
.slp-swatch--pressure {
  background: #d97706;
}
.slp-swatch--arm {
  background: #0f766e;
}
.slp-swatch--fs {
  background: #2563eb;
}
.slp-swatch--limit {
  background: #0f766e;
}
.slp-status {
  display: inline-block;
  margin: 4px 0 10px;
  padding: 6px 12px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 600;
}
.slp-status--ok {
  background: rgba(22, 163, 74, 0.14);
  color: #15803d;
}
.slp-status--bad {
  background: rgba(220, 38, 38, 0.14);
  color: #b91c1c;
}
.slp-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.slp-kv dt,
.slp-kv dd {
  white-space: nowrap;
}
.slp-checks {
  list-style: none;
  padding: 0;
  margin: 8px 0;
  font-size: 12.5px;
  display: grid;
  gap: 4px;
}
.slp-ok {
  color: #15803d;
}
.slp-bad {
  color: #b91c1c;
}
.slp-warn {
  color: #b45309;
}
</style>
