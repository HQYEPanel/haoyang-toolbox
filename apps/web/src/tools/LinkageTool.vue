<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  DEFAULT_FOURBAR,
  classifyFourBar,
  couplerCurve,
  solveFourBar,
  type Branch,
  type FourBarPosition,
  type GrashofType,
  type Point2,
} from "@haoyang/science-tools";

const { t } = useI18n();

const crankInput = ref(String(DEFAULT_FOURBAR.crank));
const couplerInput = ref(String(DEFAULT_FOURBAR.coupler));
const rockerInput = ref(String(DEFAULT_FOURBAR.rocker));
const groundInput = ref(String(DEFAULT_FOURBAR.ground));
const thetaInput = ref(String(DEFAULT_FOURBAR.theta));
const branch = ref<Branch>(DEFAULT_FOURBAR.branch);
const pxInput = ref(String(DEFAULT_FOURBAR.pointX));
const pyInput = ref(String(DEFAULT_FOURBAR.pointY));

function readNumber(text: string): number | null {
  const value = text.trim();
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function fmt(value: number, digits = 3): string {
  const fixed = value.toFixed(digits);
  return fixed === "-0.000" || fixed === "-0.00" ? (0).toFixed(digits) : fixed;
}

function pointText(p: Point2): string {
  return `(${fmt(p.x)}, ${fmt(p.y)})`;
}

interface LinkView {
  error: string;
  type: GrashofType | null;
  pos: FourBarPosition | null;
  curve: Point2[];
  rockerMin: number | null;
  rockerMax: number | null;
}

const view = computed<LinkView>(() => {
  const crank = readNumber(crankInput.value);
  const coupler = readNumber(couplerInput.value);
  const rocker = readNumber(rockerInput.value);
  const ground = readNumber(groundInput.value);
  const theta = readNumber(thetaInput.value);
  const pointX = readNumber(pxInput.value);
  const pointY = readNumber(pyInput.value);
  if ([crank, coupler, rocker, ground, theta, pointX, pointY].some((value) => value === null)) {
    return { error: t("tools.linkage.invalid"), type: null, pos: null, curve: [], rockerMin: null, rockerMax: null };
  }
  try {
    const a = crank as number;
    const b = coupler as number;
    const c = rocker as number;
    const d = ground as number;
    const type = classifyFourBar(a, b, c, d);
    const base = { crank: a, coupler: b, rocker: c, ground: d, branch: branch.value, pointX: pointX as number, pointY: pointY as number };
    const pos = solveFourBar({ ...base, theta: theta as number });
    const sampled = couplerCurve(base, 121);
    return { error: "", type, pos, curve: sampled.points, rockerMin: sampled.rockerMin, rockerMax: sampled.rockerMax };
  } catch {
    return { error: t("tools.linkage.invalid"), type: null, pos: null, curve: [], rockerMin: null, rockerMax: null };
  }
});

const sliderTheta = computed(() => {
  const value = readNumber(thetaInput.value);
  if (value === null) return 0;
  const wrapped = ((value % 360) + 360) % 360;
  return wrapped;
});

function onSlider(event: Event): void {
  const input = event.target as HTMLInputElement;
  thetaInput.value = input.value;
}

const W = 460;
const H = 340;
const PAD = 26;

const plot = computed(() => {
  const v = view.value;
  const pts: Point2[] = [];
  if (v.pos) pts.push(v.pos.A, v.pos.B, v.pos.P);
  pts.push(...v.curve);
  if (pts.length === 0) pts.push({ x: -1, y: -1 }, { x: 1, y: 1 });
  const groundLen = readNumber(groundInput.value) ?? 2.5;
  pts.push({ x: 0, y: 0 }, { x: groundLen, y: 0 });
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  const spanX = Math.max(0.5, maxX - minX);
  const spanY = Math.max(0.5, maxY - minY);
  const scale = Math.min((W - 2 * PAD) / spanX, (H - 2 * PAD) / spanY);
  const offsetX = (W - spanX * scale) / 2 - minX * scale;
  const offsetY = (H - spanY * scale) / 2 + maxY * scale;
  const toX = (x: number): number => offsetX + x * scale;
  const toY = (y: number): number => offsetY - y * scale;
  const curvePath = v.curve
    .map((p, index) => `${index === 0 ? "M" : "L"}${toX(p.x).toFixed(2)},${toY(p.y).toFixed(2)}`)
    .join("");
  const pos = v.pos;
  return {
    toX,
    toY,
    curvePath,
    o2: { x: toX(0), y: toY(0) },
    o4: { x: toX(groundLen), y: toY(0) },
    a: pos ? { x: toX(pos.A.x), y: toY(pos.A.y) } : null,
    b: pos ? { x: toX(pos.B.x), y: toY(pos.B.y) } : null,
    p: pos ? { x: toX(pos.P.x), y: toY(pos.P.y) } : null,
  };
});

const typeLabel = computed(() => {
  const type = view.value.type;
  if (!type) return "—";
  return t(`tools.linkage.types.${type}`);
});

const rockerRange = computed(() => {
  const v = view.value;
  if (v.rockerMin === null || v.rockerMax === null) return "—";
  return `${fmt(v.rockerMin, 2)} – ${fmt(v.rockerMax, 2)}`;
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.linkage.name") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.linkage.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="link-a">{{ t("tools.linkage.fields.crank") }}</label>
          <input id="link-a" v-model="crankInput" class="hy-input lk-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="link-b">{{ t("tools.linkage.fields.coupler") }}</label>
          <input id="link-b" v-model="couplerInput" class="hy-input lk-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="link-c">{{ t("tools.linkage.fields.rocker") }}</label>
          <input id="link-c" v-model="rockerInput" class="hy-input lk-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="link-d">{{ t("tools.linkage.fields.ground") }}</label>
          <input id="link-d" v-model="groundInput" class="hy-input lk-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="link-theta">{{ t("tools.linkage.fields.theta") }}</label>
          <input id="link-theta" v-model="thetaInput" class="hy-input lk-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="link-branch">{{ t("tools.linkage.fields.branch") }}</label>
          <select id="link-branch" v-model="branch" class="hy-input lk-mono">
            <option value="open">{{ t("tools.linkage.options.open") }}</option>
            <option value="crossed">{{ t("tools.linkage.options.crossed") }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="link-px">{{ t("tools.linkage.fields.px") }}</label>
          <input id="link-px" v-model="pxInput" class="hy-input lk-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="link-py">{{ t("tools.linkage.fields.py") }}</label>
          <input id="link-py" v-model="pyInput" class="hy-input lk-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <div class="lk-slider-row">
        <input
          id="link-theta-range"
          class="lk-slider"
          type="range"
          min="0"
          max="360"
          step="1"
          :value="sliderTheta"
          aria-label="theta"
          @input="onSlider"
        />
        <span class="hy-code">{{ fmt(sliderTheta, 0) }}°</span>
      </div>

      <p v-if="view.error" id="link-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else>
        <div class="lk-layout">
          <svg id="link-svg" class="lk-svg" :viewBox="`0 0 ${W} ${H}`" role="img" :aria-label="t('tools.linkage.name')">
            <path v-if="plot.curvePath" :d="plot.curvePath" class="lk-curve" fill="none" />
            <line :x1="plot.o2.x" :y1="plot.o2.y" :x2="plot.o4.x" :y2="plot.o4.y" class="lk-ground" />
            <template v-if="plot.a && plot.b && plot.p">
              <line :x1="plot.o2.x" :y1="plot.o2.y" :x2="plot.a.x" :y2="plot.a.y" class="lk-link lk-link--crank" />
              <line :x1="plot.a.x" :y1="plot.a.y" :x2="plot.b.x" :y2="plot.b.y" class="lk-link lk-link--coupler" />
              <line :x1="plot.b.x" :y1="plot.b.y" :x2="plot.o4.x" :y2="plot.o4.y" class="lk-link lk-link--rocker" />
              <line :x1="plot.a.x" :y1="plot.a.y" :x2="plot.p.x" :y2="plot.p.y" class="lk-plink" />
              <circle :cx="plot.p.x" :cy="plot.p.y" r="4.5" class="lk-point" />
            </template>
            <circle :cx="plot.o2.x" :cy="plot.o2.y" r="5" class="lk-joint" />
            <circle :cx="plot.o4.x" :cy="plot.o4.y" r="5" class="lk-joint" />
            <circle v-if="plot.a" :cx="plot.a.x" :cy="plot.a.y" r="5" class="lk-joint" />
            <circle v-if="plot.b" :cx="plot.b.x" :cy="plot.b.y" r="5" class="lk-joint" />
            <text :x="plot.o2.x" :y="plot.o2.y + 18" class="lk-label" text-anchor="middle">O2</text>
            <text :x="plot.o4.x" :y="plot.o4.y + 18" class="lk-label" text-anchor="middle">O4</text>
            <text v-if="plot.a" :x="plot.a.x + 8" :y="plot.a.y - 6" class="lk-label">A</text>
            <text v-if="plot.b" :x="plot.b.x + 8" :y="plot.b.y - 6" class="lk-label">B</text>
            <text v-if="plot.p" :x="plot.p.x + 9" :y="plot.p.y + 14" class="lk-label lk-label--p">P</text>
          </svg>

          <div class="lk-side">
            <dl class="hy-kv lk-kv">
              <dt>{{ t("tools.linkage.outputs.type") }}</dt>
              <dd><span id="link-type" class="hy-code">{{ typeLabel }}</span></dd>
              <template v-if="view.pos">
                <dt>{{ t("tools.linkage.outputs.A") }}</dt>
                <dd><span id="link-A" class="hy-code">{{ pointText(view.pos.A) }}</span></dd>
                <dt>{{ t("tools.linkage.outputs.B") }}</dt>
                <dd><span id="link-B" class="hy-code">{{ pointText(view.pos.B) }}</span></dd>
                <dt>{{ t("tools.linkage.outputs.P") }}</dt>
                <dd><span id="link-P" class="hy-code">{{ pointText(view.pos.P) }}</span></dd>
                <dt>{{ t("tools.linkage.outputs.couplerAngle") }}</dt>
                <dd><span id="link-coupler-angle" class="hy-code">{{ fmt(view.pos.couplerAngle, 2) }}</span></dd>
                <dt>{{ t("tools.linkage.outputs.rockerAngle") }}</dt>
                <dd><span id="link-rocker-angle" class="hy-code">{{ fmt(view.pos.rockerAngle, 2) }}</span></dd>
                <dt>{{ t("tools.linkage.outputs.mu") }}</dt>
                <dd><span id="link-mu" class="hy-code">{{ fmt(view.pos.transmissionAngle, 2) }}</span></dd>
              </template>
              <dt>{{ t("tools.linkage.outputs.rockerRange") }}</dt>
              <dd><span id="link-rocker-range" class="hy-code">{{ rockerRange }}</span></dd>
            </dl>
            <p v-if="!view.pos" id="link-nosol" class="hy-error" role="alert">{{ t("tools.linkage.labels.noSolution") }}</p>
            <ul class="lk-legend">
              <li><span class="lk-swatch lk-swatch--crank" />a</li>
              <li><span class="lk-swatch lk-swatch--coupler" />b</li>
              <li><span class="lk-swatch lk-swatch--rocker" />c</li>
              <li><span class="lk-swatch lk-swatch--curve" />{{ t("tools.linkage.labels.curve") }}</li>
            </ul>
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
.lk-slider-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 4px 0 10px;
}
.lk-slider {
  flex: 1 1 auto;
  max-width: 460px;
}
.lk-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: flex-start;
}
.lk-svg {
  width: 100%;
  max-width: 520px;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
}
.lk-curve {
  stroke: var(--hy-muted);
  stroke-width: 1.2;
  stroke-dasharray: 4 3;
}
.lk-ground {
  stroke: var(--hy-muted);
  stroke-width: 2;
  stroke-dasharray: 8 4;
}
.lk-link {
  stroke-width: 4.2;
  stroke-linecap: round;
}
.lk-link--crank {
  stroke: #2563eb;
}
.lk-link--coupler {
  stroke: #059669;
}
.lk-link--rocker {
  stroke: #d97706;
}
.lk-plink {
  stroke: #059669;
  stroke-width: 1.1;
  stroke-dasharray: 3 3;
}
.lk-point {
  fill: #dc2626;
  stroke: var(--hy-surface);
  stroke-width: 1.2;
}
.lk-joint {
  fill: var(--hy-surface);
  stroke: var(--hy-text);
  stroke-width: 1.6;
}
.lk-label {
  font-size: 11px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.lk-label--p {
  fill: #dc2626;
  font-weight: 700;
}
.lk-side {
  flex: 1 1 230px;
  min-width: 220px;
}
.lk-kv {
  min-width: 0;
}
.lk-legend {
  list-style: none;
  margin: 10px 0 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 12.5px;
  color: var(--hy-muted);
}
.lk-legend li {
  display: flex;
  align-items: center;
  gap: 6px;
}
.lk-swatch {
  display: inline-block;
  width: 18px;
  height: 4px;
  border-radius: 2px;
}
.lk-swatch--crank {
  background: #2563eb;
}
.lk-swatch--coupler {
  background: #059669;
}
.lk-swatch--rocker {
  background: #d97706;
}
.lk-swatch--curve {
  height: 0;
  border-top: 2px dashed var(--hy-muted);
  border-radius: 0;
}
</style>
