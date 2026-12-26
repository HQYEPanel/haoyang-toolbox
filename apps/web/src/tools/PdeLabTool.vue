<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import {
  DEFAULT_GRAY_SCOTT,
  burgersStepPeriodic,
  fieldMean,
  grayScottInit,
  grayScottStep,
  heatStepPeriodic,
  waveStepPeriodic,
} from "@haoyang/science-tools";

const { t } = useI18n();
const tab = ref<"heat" | "wave" | "burgers" | "gray">("heat");

function readNumber(text: string): number | null {
  const value = text.trim();
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function readInt(text: string): number | null {
  const value = text.trim();
  if (!/^\d+$/.test(value)) return null;
  return Number(value);
}

function fmt(value: number, digits = 4): string {
  return Number(value.toFixed(digits)).toString();
}

function gaussianProfile(n: number): number[] {
  const values: number[] = [];
  for (let i = 0; i < n; i += 1) {
    const x = i / n;
    const d = (x - 0.5) / 0.08;
    values.push(Math.exp(-d * d));
  }
  return values;
}

// ---------------- 1D models ----------------
const heatN = ref("64");
const heatR = ref("0.45");
const heatU = ref<number[]>(gaussianProfile(64));
const heatStep = ref(0);

const waveN = ref("64");
const waveC = ref("0.5");
const wavePrev = ref<number[]>(gaussianProfile(64));
const waveCurr = ref<number[]>(gaussianProfile(64));
const waveStep = ref(0);

const burgN = ref("64");
const burgCfl = ref("0.4");
const burgNu = ref("0.01");
const burgU = ref<number[]>(Array.from({ length: 64 }, (_, i) => Math.sin((2 * Math.PI * i) / 64)));
const burgStep = ref(0);
const burgRuntimeError = ref("");

function validN(text: string): number | null {
  const n = readInt(text);
  return n !== null && n >= 8 && n <= 256 ? n : null;
}

const heatError = computed(() => {
  if (validN(heatN.value) === null) return t("tools.pde.invalidN");
  const r = readNumber(heatR.value);
  if (r === null || r < 0) return t("tools.pde.invalid");
  if (r > 0.5) return t("tools.pde.unstableHeat");
  return "";
});

const waveError = computed(() => {
  if (validN(waveN.value) === null) return t("tools.pde.invalidN");
  const c = readNumber(waveC.value);
  if (c === null || c < 0) return t("tools.pde.invalid");
  if (c > 1) return t("tools.pde.unstableWave");
  return "";
});

const burgersParamError = computed(() => {
  if (validN(burgN.value) === null) return t("tools.pde.invalidN");
  const cfl = readNumber(burgCfl.value);
  const nu = readNumber(burgNu.value);
  if (cfl === null || nu === null || cfl < 0 || nu < 0) return t("tools.pde.invalid");
  if (cfl > 1) return t("tools.pde.unstableBurgers");
  return "";
});

function initHeat(): void {
  const n = validN(heatN.value);
  if (n === null) return;
  heatU.value = gaussianProfile(n);
  heatStep.value = 0;
}

function initWave(): void {
  const n = validN(waveN.value);
  if (n === null) return;
  const profile = gaussianProfile(n);
  wavePrev.value = [...profile];
  waveCurr.value = profile;
  waveStep.value = 0;
}

function initBurgers(): void {
  const n = validN(burgN.value);
  if (n === null) return;
  burgU.value = Array.from({ length: n }, (_, i) => Math.sin((2 * Math.PI * i) / n));
  burgStep.value = 0;
  burgRuntimeError.value = "";
}

function stepHeat(): boolean {
  if (heatError.value) return false;
  const r = readNumber(heatR.value);
  if (r === null) return false;
  try {
    heatU.value = heatStepPeriodic(heatU.value, r);
    heatStep.value += 1;
    return true;
  } catch {
    return false;
  }
}

function stepWave(): boolean {
  if (waveError.value) return false;
  const c = readNumber(waveC.value);
  if (c === null) return false;
  try {
    const next = waveStepPeriodic(wavePrev.value, waveCurr.value, c * c);
    wavePrev.value = waveCurr.value;
    waveCurr.value = next;
    waveStep.value += 1;
    return true;
  } catch {
    return false;
  }
}

function stepBurgers(): boolean {
  if (burgersParamError.value) return false;
  const cfl = readNumber(burgCfl.value);
  const nu = readNumber(burgNu.value);
  if (cfl === null || nu === null) return false;
  const u = burgU.value;
  const n = u.length;
  if (n < 3) return false;
  const dx = 1 / n;
  let maxAbs = 0;
  for (const value of u) maxAbs = Math.max(maxAbs, Math.abs(value));
  if (maxAbs < 1e-9) {
    burgStep.value += 1;
    return true;
  }
  const dt = (cfl * dx) / maxAbs;
  const advective = dt / (4 * dx);
  const diffusive = (nu * dt) / (dx * dx);
  try {
    burgU.value = burgersStepPeriodic(u, { advective, diffusive });
    burgStep.value += 1;
    burgRuntimeError.value = "";
    return true;
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    burgRuntimeError.value = code === "unstable" ? t("tools.pde.unstableBurgers") : t("tools.pde.invalid");
    return false;
  }
}

interface Curve {
  error: string;
  values: number[];
  step: number;
  param: string;
}

const activeCurve = computed<Curve | null>(() => {
  if (tab.value === "heat") {
    return { error: heatError.value, values: heatU.value, step: heatStep.value, param: `r = ${fmt(readNumber(heatR.value) ?? 0)}` };
  }
  if (tab.value === "wave") {
    return { error: waveError.value, values: waveCurr.value, step: waveStep.value, param: `C = ${fmt(readNumber(waveC.value) ?? 0)}` };
  }
  if (tab.value === "burgers") {
    const cfl = readNumber(burgCfl.value) ?? 0;
    const nu = readNumber(burgNu.value) ?? 0;
    return {
      error: burgersParamError.value || burgRuntimeError.value,
      values: burgU.value,
      step: burgStep.value,
      param: `CFL = ${fmt(cfl)}, ν = ${fmt(nu)}`,
    };
  }
  return null;
});

const curveGeometry = computed(() => {
  const curve = activeCurve.value;
  if (!curve || curve.error || curve.values.length === 0) return { path: "", zeroY: null as number | null };
  const W = 520;
  const H = 220;
  const padX = 24;
  const padY = 18;
  const values = curve.values;
  let minV = Math.min(...values, 0);
  let maxV = Math.max(...values, 0);
  if (maxV - minV < 1e-6) {
    maxV += 0.5;
    minV -= 0.5;
  }
  const margin = (maxV - minV) * 0.1;
  minV -= margin;
  maxV += margin;
  const mapX = (index: number): number => padX + (index / (values.length - 1)) * (W - 2 * padX);
  const mapY = (value: number): number => padY + ((maxV - value) / (maxV - minV)) * (H - 2 * padY);
  const path = values
    .map((value, index) => `${index === 0 ? "M" : "L"}${mapX(index).toFixed(2)},${mapY(value).toFixed(2)}`)
    .join("");
  const zeroY = minV <= 0 && maxV >= 0 ? mapY(0) : null;
  return { path, zeroY };
});

const curvePeak = computed(() => {
  const curve = activeCurve.value;
  if (!curve || curve.values.length === 0) return "—";
  return fmt(Math.max(...curve.values.map((value) => Math.abs(value))));
});

const curveMean = computed(() => {
  const curve = activeCurve.value;
  if (!curve || curve.values.length === 0) return "—";
  const mean = curve.values.reduce((sum, value) => sum + value, 0) / curve.values.length;
  return fmt(mean);
});

// ---------------- Gray–Scott ----------------
const GRAY_SIZE = 80;
const grayF = ref(String(DEFAULT_GRAY_SCOTT.F));
const grayK = ref(String(DEFAULT_GRAY_SCOTT.k));
const grayState = shallowRef(grayScottInit(GRAY_SIZE, GRAY_SIZE));
const grayStep = ref(0);
const grayError = ref("");
const grayCanvas = ref<HTMLCanvasElement | null>(null);

function grayParams(): { F: number; k: number } | null {
  const F = readNumber(grayF.value);
  const k = readNumber(grayK.value);
  if (F === null || k === null || F < 0 || k < 0 || F > 0.2 || k > 0.2) return null;
  return { F, k };
}

function initGray(): void {
  grayState.value = grayScottInit(GRAY_SIZE, GRAY_SIZE);
  grayStep.value = 0;
  grayError.value = "";
}

function stepGray(count: number): boolean {
  const params = grayParams();
  if (!params) {
    grayError.value = t("tools.pde.invalidGray");
    return false;
  }
  const base = { ...DEFAULT_GRAY_SCOTT, F: params.F, k: params.k };
  let { a, b } = grayState.value;
  try {
    for (let i = 0; i < count; i += 1) {
      const next = grayScottStep(a, b, GRAY_SIZE, GRAY_SIZE, base);
      a = next.a;
      b = next.b;
    }
  } catch {
    grayError.value = t("tools.pde.invalidGray");
    return false;
  }
  grayState.value = { a, b };
  grayStep.value += count;
  grayError.value = "";
  return true;
}

function drawGray(): void {
  const canvas = grayCanvas.value;
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const image = ctx.createImageData(GRAY_SIZE, GRAY_SIZE);
  const pixels = image.data;
  const { b } = grayState.value;
  for (let i = 0; i < b.length; i += 1) {
    const intensity = Math.min(1, Math.max(0, (b[i] ?? 0) / 0.35));
    pixels[i * 4] = Math.round(12 + 228 * Math.pow(intensity, 1.6));
    pixels[i * 4 + 1] = Math.round(28 + 205 * Math.pow(intensity, 0.85));
    pixels[i * 4 + 2] = Math.round(48 + 195 * intensity);
    pixels[i * 4 + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
}

watch(grayState, () => {
  if (tab.value === "gray") void nextTick(drawGray);
});

// ---------------- 播放循环 ----------------
const playing = ref(false);
let rafId: number | null = null;

function stopPlay(): void {
  playing.value = false;
  if (rafId !== null) {
    window.cancelAnimationFrame(rafId);
    rafId = null;
  }
}

function tick(): void {
  if (!playing.value) return;
  let ok = true;
  if (tab.value === "heat") ok = stepHeat();
  else if (tab.value === "wave") ok = stepWave();
  else if (tab.value === "burgers") ok = stepBurgers();
  else ok = stepGray(4);
  if (!ok) {
    stopPlay();
    return;
  }
  rafId = window.requestAnimationFrame(tick);
}

function togglePlay(): void {
  if (playing.value) {
    stopPlay();
    return;
  }
  playing.value = true;
  rafId = window.requestAnimationFrame(tick);
}

function stepOnce(): void {
  if (tab.value === "heat") stepHeat();
  else if (tab.value === "wave") stepWave();
  else if (tab.value === "burgers") stepBurgers();
  else stepGray(1);
}

function resetCurrent(): void {
  stopPlay();
  if (tab.value === "heat") initHeat();
  else if (tab.value === "wave") initWave();
  else if (tab.value === "burgers") initBurgers();
  else initGray();
}

const activeError = computed(() => {
  if (tab.value === "gray") return grayError.value;
  return activeCurve.value?.error ?? "";
});

const graySummary = computed(() => {
  const state = grayState.value;
  return { meanA: fmt(fieldMean(state.a)), meanB: fmt(fieldMean(state.b)) };
});

watch(heatN, () => {
  stopPlay();
  initHeat();
});
watch(waveN, () => {
  stopPlay();
  initWave();
});
watch(burgN, () => {
  stopPlay();
  initBurgers();
});
watch([burgCfl, burgNu], () => {
  stopPlay();
  burgRuntimeError.value = "";
});
watch([heatR, waveC], () => stopPlay());
watch(tab, () => {
  stopPlay();
  if (tab.value === "gray") void nextTick(drawGray);
});
watch([grayF, grayK], () => {
  grayError.value = "";
});

onMounted(() => {
  drawGray();
});
onBeforeUnmount(() => {
  stopPlay();
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.pde.name") }}</h2>
        <div class="hy-chips">
          <button id="pde-tab-heat" type="button" class="hy-chip hy-chip--btn" :class="{ 'hy-chip--active': tab === 'heat' }" @click="tab = 'heat'">{{ t("tools.pde.tabs.heat") }}</button>
          <button id="pde-tab-wave" type="button" class="hy-chip hy-chip--btn" :class="{ 'hy-chip--active': tab === 'wave' }" @click="tab = 'wave'">{{ t("tools.pde.tabs.wave") }}</button>
          <button id="pde-tab-burgers" type="button" class="hy-chip hy-chip--btn" :class="{ 'hy-chip--active': tab === 'burgers' }" @click="tab = 'burgers'">{{ t("tools.pde.tabs.burgers") }}</button>
          <button id="pde-tab-gray" type="button" class="hy-chip hy-chip--btn" :class="{ 'hy-chip--active': tab === 'gray' }" @click="tab = 'gray'">{{ t("tools.pde.tabs.gray") }}</button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.pde.hint") }}</p>

      <div class="hy-form-row">
        <template v-if="tab === 'heat'">
          <div class="hy-field hy-field--plain"><label for="pde-heat-n">{{ t("tools.pde.fields.n") }}</label><input id="pde-heat-n" v-model="heatN" class="hy-input pd-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="pde-heat-r">{{ t("tools.pde.fields.r") }}</label><input id="pde-heat-r" v-model="heatR" class="hy-input pd-mono" type="text" autocomplete="off" spellcheck="false" /></div>
        </template>
        <template v-else-if="tab === 'wave'">
          <div class="hy-field hy-field--plain"><label for="pde-wave-n">{{ t("tools.pde.fields.n") }}</label><input id="pde-wave-n" v-model="waveN" class="hy-input pd-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="pde-wave-c">{{ t("tools.pde.fields.courant") }}</label><input id="pde-wave-c" v-model="waveC" class="hy-input pd-mono" type="text" autocomplete="off" spellcheck="false" /></div>
        </template>
        <template v-else-if="tab === 'burgers'">
          <div class="hy-field hy-field--plain"><label for="pde-burg-n">{{ t("tools.pde.fields.n") }}</label><input id="pde-burg-n" v-model="burgN" class="hy-input pd-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="pde-burg-cfl">{{ t("tools.pde.fields.cfl") }}</label><input id="pde-burg-cfl" v-model="burgCfl" class="hy-input pd-mono" type="text" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="pde-burg-nu">{{ t("tools.pde.fields.viscosity") }}</label><input id="pde-burg-nu" v-model="burgNu" class="hy-input pd-mono" type="text" autocomplete="off" spellcheck="false" /></div>
        </template>
        <template v-else>
          <div class="hy-field hy-field--plain"><label for="pde-gray-f">F</label><input id="pde-gray-f" v-model="grayF" class="hy-input pd-mono" type="text" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="pde-gray-k">k</label><input id="pde-gray-k" v-model="grayK" class="hy-input pd-mono" type="text" autocomplete="off" spellcheck="false" /></div>
        </template>
      </div>

      <div class="pd-controls">
        <button id="pde-toggle" type="button" class="hy-btn hy-btn--primary" :disabled="Boolean(activeError)" @click="togglePlay">
          {{ playing ? t("tools.pde.pause") : t("tools.pde.play") }}
        </button>
        <button id="pde-step-once" type="button" class="hy-btn hy-btn--ghost" :disabled="Boolean(activeError)" @click="stepOnce">{{ t("tools.pde.stepOnce") }}</button>
        <button id="pde-reset" type="button" class="hy-btn hy-btn--ghost" @click="resetCurrent">{{ t("tools.pde.reset") }}</button>
      </div>
      <p v-if="activeError" id="pde-error" class="hy-error" role="alert">{{ activeError }}</p>

      <template v-if="tab !== 'gray' && activeCurve">
        <div class="pd-layout">
          <svg class="pd-svg" viewBox="0 0 520 220" role="img" :aria-label="t('tools.pde.name')">
            <line v-if="curveGeometry.zeroY !== null" x1="24" :y1="curveGeometry.zeroY" x2="496" :y2="curveGeometry.zeroY" class="pd-zero" />
            <path v-if="curveGeometry.path && !activeCurve.error" :d="curveGeometry.path" class="pd-curve" fill="none" />
          </svg>
          <dl class="hy-kv pd-kv">
            <dt>{{ t("tools.pde.outputs.step") }}</dt>
            <dd><span id="pde-step" class="hy-code">{{ activeCurve.step }}</span></dd>
            <dt>{{ t("tools.pde.outputs.n") }}</dt>
            <dd><span id="pde-n" class="hy-code">{{ activeCurve.values.length }}</span></dd>
            <dt>{{ t("tools.pde.outputs.peak") }}</dt>
            <dd><span id="pde-peak" class="hy-code">{{ curvePeak }}</span></dd>
            <dt>{{ t("tools.pde.outputs.mean") }}</dt>
            <dd><span id="pde-mean" class="hy-code">{{ curveMean }}</span></dd>
            <dt>{{ t("tools.pde.outputs.param") }}</dt>
            <dd><span id="pde-param" class="hy-code">{{ activeCurve.param }}</span></dd>
          </dl>
        </div>
      </template>

      <template v-else-if="tab === 'gray'">
        <div class="pd-layout">
          <canvas id="gray-canvas" ref="grayCanvas" class="pd-canvas" :width="GRAY_SIZE" :height="GRAY_SIZE" />
          <dl class="hy-kv pd-kv">
            <dt>{{ t("tools.pde.outputs.step") }}</dt>
            <dd><span id="gray-step" class="hy-code">{{ grayStep }}</span></dd>
            <dt>{{ t("tools.pde.outputs.meanA") }}</dt>
            <dd><span id="gray-mean-a" class="hy-code">{{ graySummary.meanA }}</span></dd>
            <dt>{{ t("tools.pde.outputs.meanB") }}</dt>
            <dd><span id="gray-mean-b" class="hy-code">{{ graySummary.meanB }}</span></dd>
            <dt>{{ t("tools.pde.outputs.grid") }}</dt>
            <dd><span id="gray-grid" class="hy-code">{{ GRAY_SIZE }}×{{ GRAY_SIZE }}</span></dd>
          </dl>
        </div>
      </template>
      <p class="hy-note">{{ t(`tools.pde.notes.${tab}`) }}</p>
    </section>
  </div>
</template>

<style scoped>
.pd-mono {
  font-family: var(--hy-mono);
}
.pd-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.pd-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: flex-start;
}
.pd-svg {
  width: 100%;
  max-width: 520px;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
}
.pd-canvas {
  width: 100%;
  max-width: 360px;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  image-rendering: pixelated;
  background: #0c1218;
}
.pd-zero {
  stroke: var(--hy-muted);
  stroke-width: 1;
  opacity: 0.4;
}
.pd-curve {
  stroke: var(--hy-accent);
  stroke-width: 2;
  stroke-linejoin: round;
}
.pd-kv {
  min-width: 220px;
}
</style>
