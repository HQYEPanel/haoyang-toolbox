<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  CAM_LAWS,
  camMotion,
  camProfile,
  type CamInput,
  type CamLaw,
  type CamResult,
  type CamState,
} from "@haoyang/science-tools";

const { t } = useI18n();

const law = ref<CamLaw>("harmonic");
const r0Input = ref("60");
const rrInput = ref("12");
const liftInput = ref("25");
const riseInput = ref("120");
const dwellInput = ref("60");
const retInput = ref("150");
const speedInput = ref("60");
const angleDeg = ref(60);
const playing = ref(false);
let rafId = 0;
let lastTs = 0;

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

interface CamView {
  error: string;
  input: CamInput | null;
  result: CamResult | null;
}

const view = computed<CamView>(() => {
  const r0 = readNumber(r0Input.value);
  const rr = readNumber(rrInput.value);
  const lift = readNumber(liftInput.value);
  const rise = readNumber(riseInput.value);
  const dwell = readNumber(dwellInput.value);
  const ret = readNumber(retInput.value);
  const speed = readNumber(speedInput.value);
  if ([r0, rr, lift, rise, dwell, ret, speed].some((v) => v === null)) {
    return { error: t("tools.cam-lab.invalid"), input: null, result: null };
  }
  try {
    const input: CamInput = {
      baseRadius: r0 as number,
      rollerRadius: rr as number,
      lift: lift as number,
      riseAngleDeg: rise as number,
      highDwellDeg: dwell as number,
      returnAngleDeg: ret as number,
      law: law.value,
      speedRpm: speed as number,
    };
    return { error: "", input, result: camProfile(input, 361) };
  } catch {
    return { error: t("tools.cam-lab.invalid"), input: null, result: null };
  }
});

const current = computed<CamState | null>(() => {
  const input = view.value.input;
  if (!input) return null;
  try {
    return camMotion(input, angleDeg.value);
  } catch {
    return null;
  }
});

const PROFILE = { W: 420, H: 420, cx: 210, cy: 210 };

const profilePlot = computed(() => {
  const result = view.value.result;
  const input = view.value.input;
  const state = current.value;
  if (!result || !input || !state) return null;
  let maxAbs = input.baseRadius + input.lift + input.rollerRadius;
  for (const p of result.profile) maxAbs = Math.max(maxAbs, Math.hypot(p.x, p.y));
  const scale = (PROFILE.cx - 28) / Math.max(1, maxAbs);
  const toSx = (x: number): number => PROFILE.cx + x * scale;
  const toSy = (y: number): number => PROFILE.cy - y * scale;
  const path = result.profile
    .map((p, i) => `${i === 0 ? "M" : "L"}${toSx(p.x).toFixed(2)},${toSy(p.y).toFixed(2)}`)
    .join("") + " Z";
  const pitchPath = result.profile
    .map((p, i) => `${i === 0 ? "M" : "L"}${toSx(p.pitchX).toFixed(2)},${toSy(p.pitchY).toFixed(2)}`)
    .join("") + " Z";
  const theta = (angleDeg.value * Math.PI) / 180;
  const rollX = state.pitchRadius * Math.cos(theta);
  const rollY = state.pitchRadius * Math.sin(theta);
  const stemEnd = maxAbs + 16;
  return {
    scale,
    toSx,
    toSy,
    path,
    pitchPath,
    baseR: input.baseRadius * scale,
    rollerR: input.rollerRadius * scale,
    rollCx: toSx(rollX),
    rollCy: toSy(rollY),
    stemX: toSx(stemEnd * Math.cos(theta)),
    stemY: toSy(stemEnd * Math.sin(theta)),
    liftPx: state.s * scale,
  };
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

const MOTION = { W: 560, H: 162, left: 50, right: 14, top: 14, bottom: 38 };

interface MotionPlot {
  path: string;
  xOf: (deg: number) => number;
  yOf: (value: number) => number;
  ticks: { value: number; y: number }[];
  zeroY: number;
  phaseLines: number[];
  markerX: number;
  plotW: number;
  plotH: number;
}

function buildMotion(result: CamResult, getter: (p: CamResult["profile"][number]) => number): MotionPlot {
  const values = result.profile.map(getter);
  let minV = Math.min(...values);
  let maxV = Math.max(...values);
  if (maxV - minV < 1e-9) {
    minV -= 1;
    maxV += 1;
  }
  const pad = (maxV - minV) * 0.14;
  minV -= pad;
  maxV += pad;
  const plotW = MOTION.W - MOTION.left - MOTION.right;
  const plotH = MOTION.H - MOTION.top - MOTION.bottom;
  const xOf = (deg: number): number => MOTION.left + (deg / 360) * plotW;
  const yOf = (value: number): number => MOTION.top + ((maxV - value) / (maxV - minV)) * plotH;
  const path = result.profile
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.angleDeg).toFixed(2)},${yOf(getter(p)).toFixed(2)}`)
    .join("");
  const zeroY = yOf(0);
  const ticks = niceTicks(minV, maxV, 3).map((value) => ({ value, y: yOf(value) }));
  const phaseLines = [
    result.input.riseAngleDeg,
    result.input.riseAngleDeg + result.input.highDwellDeg,
    result.input.riseAngleDeg + result.input.highDwellDeg + result.input.returnAngleDeg,
  ].map((deg) => xOf(deg));
  return {
    path,
    xOf,
    yOf,
    ticks,
    zeroY,
    phaseLines,
    markerX: xOf(((angleDeg.value % 360) + 360) % 360),
    plotW,
    plotH,
  };
}

const motionPlots = computed(() => {
  const result = view.value.result;
  if (!result) return null;
  return {
    s: buildMotion(result, (p) => p.s),
    v: buildMotion(result, (p) => p.velocity),
    a: buildMotion(result, (p) => p.acceleration),
  };
});

const xTicks = [0, 90, 180, 270, 360];

function tick(rpm: number): void {
  if (lastTs === 0) lastTs = rpm;
  const dt = Math.min(0.05, (rpm - lastTs) / 1000);
  lastTs = rpm;
  const speed = readNumber(speedInput.value);
  if (playing.value && speed !== null && view.value.result) {
    angleDeg.value = (angleDeg.value + speed * 6 * 0.15 * dt) % 360;
  }
  rafId = requestAnimationFrame(tick);
}

onMounted(() => {
  rafId = requestAnimationFrame(tick);
});

onBeforeUnmount(() => {
  cancelAnimationFrame(rafId);
});

function onAngleInput(event: Event): void {
  const el = event.target as HTMLInputElement;
  const value = Number(el.value);
  if (Number.isFinite(value)) angleDeg.value = Math.min(360, Math.max(0, value));
}

function onAngleSlider(event: Event): void {
  const el = event.target as HTMLInputElement;
  angleDeg.value = Number(el.value);
}

function togglePlay(): void {
  playing.value = !playing.value;
}

function selectLaw(next: CamLaw): void {
  law.value = next;
}

function phaseLabel(phase: CamState["phase"]): string {
  return t(`tools.cam-lab.phases.${phase}`);
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.cam-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="item in CAM_LAWS"
            :id="`cam-law-${item}`"
            :key="item"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': law === item }"
            @click="selectLaw(item)"
          >
            {{ t(`tools.cam-lab.laws.${item}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.cam-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="cam-r0">{{ t("tools.cam-lab.fields.baseRadius") }}</label>
          <input id="cam-r0" v-model="r0Input" class="hy-input cm-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cam-rr">{{ t("tools.cam-lab.fields.rollerRadius") }}</label>
          <input id="cam-rr" v-model="rrInput" class="hy-input cm-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cam-lift">{{ t("tools.cam-lab.fields.lift") }}</label>
          <input id="cam-lift" v-model="liftInput" class="hy-input cm-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cam-rise">{{ t("tools.cam-lab.fields.riseAngle") }}</label>
          <input id="cam-rise" v-model="riseInput" class="hy-input cm-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cam-dwell">{{ t("tools.cam-lab.fields.highDwell") }}</label>
          <input id="cam-dwell" v-model="dwellInput" class="hy-input cm-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cam-return">{{ t("tools.cam-lab.fields.returnAngle") }}</label>
          <input id="cam-return" v-model="retInput" class="hy-input cm-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cam-speed">{{ t("tools.cam-lab.fields.speed") }}</label>
          <input id="cam-speed" v-model="speedInput" class="hy-input cm-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="cam-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && profilePlot && motionPlots && current">
        <div class="cm-controls">
          <button id="cam-play" type="button" class="hy-chip hy-chip--btn" :class="{ 'hy-chip--active': playing }" @click="togglePlay">
            {{ playing ? t("tools.cam-lab.labels.pause") : t("tools.cam-lab.labels.play") }}
          </button>
          <button id="cam-reset" type="button" class="hy-chip hy-chip--btn" @click="angleDeg = 0">
            {{ t("tools.cam-lab.labels.reset") }}
          </button>
          <label for="cam-angle" class="cm-angle-label">{{ t("tools.cam-lab.fields.angle") }}</label>
          <input id="cam-angle" class="hy-input cm-mono cm-angle" type="text" inputmode="decimal" :value="fmt(angleDeg, 1)" @input="onAngleInput" />
          <input
            id="cam-angle-range"
            class="cm-slider"
            type="range"
            min="0"
            max="360"
            step="1"
            :value="angleDeg"
            :aria-label="t('tools.cam-lab.fields.angle')"
            @input="onAngleSlider"
          />
          <span class="hy-code">θ = {{ fmt(angleDeg, 1) }}°</span>
        </div>

        <div class="cm-layout">
          <div class="cm-profile-card">
            <svg id="cam-svg-profile" class="cm-svg" :viewBox="`0 0 ${PROFILE.W} ${PROFILE.H}`" role="img" :aria-label="t('tools.cam-lab.labels.profile')">
              <line :x1="PROFILE.cx - 190" :y1="PROFILE.cy" :x2="PROFILE.cx + 190" :y2="PROFILE.cy" class="cm-axis" />
              <line :x1="PROFILE.cx" :y1="PROFILE.cy - 190" :x2="PROFILE.cx" :y2="PROFILE.cy + 190" class="cm-axis" />
              <circle :cx="PROFILE.cx" :cy="PROFILE.cy" :r="profilePlot.baseR" class="cm-base" />
              <path :d="profilePlot.pitchPath" class="cm-pitch" fill="none" />
              <path :d="profilePlot.path" class="cm-profile" />
              <circle :cx="PROFILE.cx" :cy="PROFILE.cy" r="4.5" class="cm-hub" />
              <line :x1="profilePlot.rollCx" :y1="profilePlot.rollCy" :x2="profilePlot.stemX" :y2="profilePlot.stemY" class="cm-stem" />
              <circle :cx="profilePlot.rollCx" :cy="profilePlot.rollCy" :r="profilePlot.rollerR" class="cm-roller" />
              <circle :cx="profilePlot.rollCx" :cy="profilePlot.rollCy" r="2.4" class="cm-rollcenter" />
            </svg>
            <ul class="cm-legend">
              <li><i class="cm-swatch cm-swatch--profile" />{{ t("tools.cam-lab.labels.profile") }}</li>
              <li><i class="cm-swatch cm-swatch--base" />{{ t("tools.cam-lab.labels.baseCircle") }}</li>
              <li><i class="cm-swatch cm-swatch--pitch" />{{ t("tools.cam-lab.labels.pitchCurve") }}</li>
              <li><i class="cm-swatch cm-swatch--roller" />{{ t("tools.cam-lab.labels.roller") }}</li>
            </ul>
            <p class="hy-note">{{ t("tools.cam-lab.notes.profile") }}</p>
          </div>

          <div class="cm-side">
            <h3 class="cm-sub">{{ t("tools.cam-lab.labels.current") }}</h3>
            <dl class="hy-kv cm-kv">
              <dt>{{ t("tools.cam-lab.labels.phase") }}</dt>
              <dd><span id="cam-phase" class="hy-code">{{ phaseLabel(current.phase) }}</span></dd>
              <dt>{{ t("tools.cam-lab.labels.displacement") }}</dt>
              <dd><span id="cam-s" class="hy-code">{{ fmt(current.s, 3) }} mm</span></dd>
              <dt>{{ t("tools.cam-lab.labels.velocity") }}</dt>
              <dd><span id="cam-v" class="hy-code">{{ fmt(current.velocity, 2) }} mm/s</span></dd>
              <dt>{{ t("tools.cam-lab.labels.acceleration") }}</dt>
              <dd><span id="cam-a" class="hy-code">{{ fmt(current.acceleration, 1) }} mm/s²</span></dd>
              <dt>{{ t("tools.cam-lab.labels.pressureAngle") }}</dt>
              <dd><span id="cam-alpha" class="hy-code">{{ fmt(current.pressureAngleDeg, 2) }}°</span></dd>
              <dt>{{ t("tools.cam-lab.labels.pitchRadius") }}</dt>
              <dd><span id="cam-pitch" class="hy-code">{{ fmt(current.pitchRadius, 2) }} mm</span></dd>
            </dl>

            <h3 class="cm-sub cm-sub--gap">{{ t("tools.cam-lab.labels.check") }}</h3>
            <dl class="hy-kv cm-kv">
              <dt>{{ t("tools.cam-lab.labels.maxPressure") }}</dt>
              <dd><span id="cam-maxalpha" class="hy-code">{{ fmt(view.result.maxPressureAngleDeg, 2) }}°（{{ fmt(view.result.maxPressureAngleAtDeg, 1) }}°）</span></dd>
              <dt>{{ t("tools.cam-lab.labels.minCurvature") }}</dt>
              <dd><span id="cam-minrho" class="hy-code">{{ fmt(view.result.minCurvatureRadius, 2) }} mm</span></dd>
              <dt>{{ t("tools.cam-lab.labels.lowDwell") }}</dt>
              <dd><span class="hy-code">{{ fmt(view.result.lowDwellDeg, 1) }}°</span></dd>
            </dl>
            <p id="cam-undercut" class="cm-badge" :class="view.result.undercut ? 'cm-badge--bad' : 'cm-badge--ok'">
              {{ view.result.undercut ? t("tools.cam-lab.labels.undercutWarn") : t("tools.cam-lab.labels.undercutOk") }}
            </p>
            <p id="cam-pressure" class="cm-badge" :class="view.result.pressureWarn ? 'cm-badge--bad' : 'cm-badge--ok'">
              {{ view.result.pressureWarn ? t("tools.cam-lab.labels.pressureWarn") : t("tools.cam-lab.labels.pressureOk") }}
            </p>
          </div>
        </div>

        <div class="cm-charts">
          <div class="cm-card">
            <h3 class="cm-sub">{{ t("tools.cam-lab.labels.displacementChart") }}</h3>
            <svg id="cam-svg-s" class="cm-small-svg" :viewBox="`0 0 ${MOTION.W} ${MOTION.H}`" role="img" :aria-label="t('tools.cam-lab.labels.displacementChart')">
              <line v-for="(tick, i) in motionPlots.s.ticks" :key="`sy${i}`" :x1="MOTION.left" :y1="tick.y" :x2="MOTION.W - MOTION.right" :y2="tick.y" class="cm-grid" />
              <line v-for="deg in xTicks" :key="`sx${deg}`" :x1="motionPlots.s.xOf(deg)" :y1="MOTION.top" :x2="motionPlots.s.xOf(deg)" :y2="MOTION.H - MOTION.bottom" class="cm-grid" />
              <line v-for="(x, i) in motionPlots.s.phaseLines" :key="`sp${i}`" :x1="x" :y1="MOTION.top" :x2="x" :y2="MOTION.H - MOTION.bottom" class="cm-phaseline" />
              <line :x1="motionPlots.s.markerX" :y1="MOTION.top" :x2="motionPlots.s.markerX" :y2="MOTION.H - MOTION.bottom" class="cm-markerline" />
              <path :d="motionPlots.s.path" class="cm-curve cm-curve--s" fill="none" />
              <text v-for="(tick, i) in motionPlots.s.ticks" :key="`syl${i}`" :x="MOTION.left - 8" :y="tick.y + 4" class="cm-tick" text-anchor="end">{{ fmt(tick.value, 1) }}</text>
              <text v-for="deg in xTicks" :key="`sxl${deg}`" :x="motionPlots.s.xOf(deg)" :y="MOTION.H - 37" class="cm-tick" text-anchor="middle">{{ deg }}°</text>
              <text :x="MOTION.left + motionPlots.s.plotW / 2" :y="MOTION.H - 3" class="cm-ax" text-anchor="middle">{{ t("tools.cam-lab.labels.axisAngle") }}</text>
            </svg>
          </div>
          <div class="cm-card">
            <h3 class="cm-sub">{{ t("tools.cam-lab.labels.velocityChart") }}</h3>
            <svg id="cam-svg-v" class="cm-small-svg" :viewBox="`0 0 ${MOTION.W} ${MOTION.H}`" role="img" :aria-label="t('tools.cam-lab.labels.velocityChart')">
              <line v-for="(tick, i) in motionPlots.v.ticks" :key="`vy${i}`" :x1="MOTION.left" :y1="tick.y" :x2="MOTION.W - MOTION.right" :y2="tick.y" class="cm-grid" />
              <line v-for="deg in xTicks" :key="`vx${deg}`" :x1="motionPlots.v.xOf(deg)" :y1="MOTION.top" :x2="motionPlots.v.xOf(deg)" :y2="MOTION.H - MOTION.bottom" class="cm-grid" />
              <line :x1="MOTION.left" :y1="motionPlots.v.zeroY" :x2="MOTION.W - MOTION.right" :y2="motionPlots.v.zeroY" class="cm-zero" />
              <line v-for="(x, i) in motionPlots.v.phaseLines" :key="`vp${i}`" :x1="x" :y1="MOTION.top" :x2="x" :y2="MOTION.H - MOTION.bottom" class="cm-phaseline" />
              <line :x1="motionPlots.v.markerX" :y1="MOTION.top" :x2="motionPlots.v.markerX" :y2="MOTION.H - MOTION.bottom" class="cm-markerline" />
              <path :d="motionPlots.v.path" class="cm-curve cm-curve--v" fill="none" />
              <text v-for="(tick, i) in motionPlots.v.ticks" :key="`vyl${i}`" :x="MOTION.left - 8" :y="tick.y + 4" class="cm-tick" text-anchor="end">{{ fmt(tick.value, 0) }}</text>
              <text v-for="deg in xTicks" :key="`vxl${deg}`" :x="motionPlots.v.xOf(deg)" :y="MOTION.H - 37" class="cm-tick" text-anchor="middle">{{ deg }}°</text>
              <text :x="MOTION.left + motionPlots.v.plotW / 2" :y="MOTION.H - 3" class="cm-ax" text-anchor="middle">{{ t("tools.cam-lab.labels.axisAngle") }}</text>
              <text :x="MOTION.left" :y="11" class="cm-ax">v (mm/s)</text>
            </svg>
          </div>
          <div class="cm-card">
            <h3 class="cm-sub">{{ t("tools.cam-lab.labels.accelerationChart") }}</h3>
            <svg id="cam-svg-a" class="cm-small-svg" :viewBox="`0 0 ${MOTION.W} ${MOTION.H}`" role="img" :aria-label="t('tools.cam-lab.labels.accelerationChart')">
              <line v-for="(tick, i) in motionPlots.a.ticks" :key="`ay${i}`" :x1="MOTION.left" :y1="tick.y" :x2="MOTION.W - MOTION.right" :y2="tick.y" class="cm-grid" />
              <line v-for="deg in xTicks" :key="`ax${deg}`" :x1="motionPlots.a.xOf(deg)" :y1="MOTION.top" :x2="motionPlots.a.xOf(deg)" :y2="MOTION.H - MOTION.bottom" class="cm-grid" />
              <line :x1="MOTION.left" :y1="motionPlots.a.zeroY" :x2="MOTION.W - MOTION.right" :y2="motionPlots.a.zeroY" class="cm-zero" />
              <line v-for="(x, i) in motionPlots.a.phaseLines" :key="`ap${i}`" :x1="x" :y1="MOTION.top" :x2="x" :y2="MOTION.H - MOTION.bottom" class="cm-phaseline" />
              <line :x1="motionPlots.a.markerX" :y1="MOTION.top" :x2="motionPlots.a.markerX" :y2="MOTION.H - MOTION.bottom" class="cm-markerline" />
              <path :d="motionPlots.a.path" class="cm-curve cm-curve--a" fill="none" />
              <text v-for="(tick, i) in motionPlots.a.ticks" :key="`ayl${i}`" :x="MOTION.left - 8" :y="tick.y + 4" class="cm-tick" text-anchor="end">{{ fmt(tick.value, 0) }}</text>
              <text v-for="deg in xTicks" :key="`axl${deg}`" :x="motionPlots.a.xOf(deg)" :y="MOTION.H - 37" class="cm-tick" text-anchor="middle">{{ deg }}°</text>
              <text :x="MOTION.left + motionPlots.a.plotW / 2" :y="MOTION.H - 3" class="cm-ax" text-anchor="middle">{{ t("tools.cam-lab.labels.axisAngle") }}</text>
              <text :x="MOTION.left" :y="11" class="cm-ax">a (mm/s²)</text>
            </svg>
          </div>
        </div>
        <p class="hy-note">{{ t("tools.cam-lab.notes.motion") }}</p>
      </template>
    </section>
  </div>
</template>

<style scoped>
.cm-mono {
  font-family: var(--hy-mono);
}
.cm-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 4px 0 10px;
}
.cm-angle-label {
  font-size: 13px;
  color: var(--hy-muted);
  margin-left: 6px;
}
.cm-angle {
  width: 78px;
}
.cm-slider {
  flex: 1 1 180px;
  max-width: 380px;
}
.cm-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.cm-profile-card {
  flex: 1 1 360px;
  min-width: 280px;
}
.cm-svg {
  width: 100%;
  max-width: 420px;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.cm-axis {
  stroke: var(--hy-border);
  stroke-width: 1;
  stroke-dasharray: 4 4;
}
.cm-base {
  fill: none;
  stroke: #64748b;
  stroke-width: 1.1;
  stroke-dasharray: 5 4;
}
.cm-pitch {
  stroke: #059669;
  stroke-width: 1.1;
  stroke-dasharray: 5 4;
  opacity: 0.65;
}
.cm-profile {
  fill: rgba(37, 99, 235, 0.1);
  stroke: #2563eb;
  stroke-width: 2;
  stroke-linejoin: round;
}
.cm-hub {
  fill: var(--hy-surface);
  stroke: var(--hy-text);
  stroke-width: 1.6;
}
.cm-stem {
  stroke: #334155;
  stroke-width: 2.2;
}
.cm-roller {
  fill: rgba(253, 230, 138, 0.75);
  stroke: #d97706;
  stroke-width: 2;
}
.cm-rollcenter {
  fill: #b45309;
}
.cm-legend {
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  padding: 0;
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--hy-muted);
}
.cm-legend li {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.cm-swatch {
  width: 14px;
  height: 4px;
  border-radius: 2px;
  display: inline-block;
}
.cm-swatch--profile {
  background: #2563eb;
}
.cm-swatch--base {
  height: 0;
  border-top: 2px dashed #64748b;
}
.cm-swatch--pitch {
  height: 0;
  border-top: 2px dashed #059669;
}
.cm-swatch--roller {
  width: 11px;
  height: 11px;
  border-radius: 50%;
  background: #fde68a;
  border: 1.5px solid #d97706;
}
.cm-side {
  flex: 0 0 280px;
  min-width: 240px;
}
.cm-sub {
  font-size: 13.5px;
  font-weight: 600;
  margin: 0 0 5px;
}
.cm-sub--gap {
  margin-top: 10px;
}
.cm-kv {
  min-width: 0;
  margin: 0 0 6px;
}
.cm-kv dt,
.cm-kv dd {
  white-space: nowrap;
}
.cm-badge {
  font-size: 12.5px;
  padding: 4px 10px;
  border-radius: 8px;
  margin: 5px 0 0;
  border: 1px solid var(--hy-border);
}
.cm-badge--ok {
  color: #047857;
  border-color: #059669;
  background: rgba(5, 150, 105, 0.08);
}
.cm-badge--bad {
  color: #b91c1c;
  border-color: #dc2626;
  background: rgba(220, 38, 38, 0.08);
}
.cm-charts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 12px;
  margin-top: 14px;
}
.cm-card {
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  padding: 10px 12px;
  min-width: 0;
}
.cm-small-svg {
  width: 100%;
  height: auto;
  display: block;
}
.cm-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.cm-zero {
  stroke: var(--hy-muted);
  stroke-width: 1;
  stroke-dasharray: 4 3;
}
.cm-phaseline {
  stroke: #94a3b8;
  stroke-width: 0.9;
  stroke-dasharray: 3 3;
}
.cm-markerline {
  stroke: #dc2626;
  stroke-width: 1.1;
}
.cm-curve {
  stroke-width: 2;
  stroke-linejoin: round;
}
.cm-curve--s {
  stroke: #2563eb;
}
.cm-curve--v {
  stroke: #059669;
}
.cm-curve--a {
  stroke: #d97706;
}
.cm-tick {
  font-size: 9.5px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.cm-ax {
  font-size: 10px;
  fill: var(--hy-muted);
}
@media (max-width: 560px) {
  .cm-layout {
    flex-direction: column;
  }
  .cm-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
