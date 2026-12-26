<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  solveBeam,
  type BeamLabInput,
  type BeamLabResult,
  type BeamLabSupport,
} from "@haoyang/science-tools";

const { t } = useI18n();

const support = ref<BeamLabSupport>("simply-supported");
const lengthInput = ref("6");
const eiInput = ref("20000");
const pInput = ref("20");
const aInput = ref("3");
const wInput = ref("5");

interface BeamPreset {
  key: "ss-both" | "ss-point" | "cant-tip" | "cant-udl";
  support: BeamLabSupport;
  length: string;
  ei: string;
  pointLoad: string;
  pointPosition: string;
  udl: string;
}

const PRESETS: BeamPreset[] = [
  { key: "ss-both", support: "simply-supported", length: "6", ei: "20000", pointLoad: "20", pointPosition: "3", udl: "5" },
  { key: "ss-point", support: "simply-supported", length: "6", ei: "20000", pointLoad: "20", pointPosition: "3", udl: "0" },
  { key: "cant-tip", support: "cantilever", length: "6", ei: "20000", pointLoad: "20", pointPosition: "6", udl: "0" },
  { key: "cant-udl", support: "cantilever", length: "6", ei: "20000", pointLoad: "20", pointPosition: "6", udl: "5" },
];

function applyPreset(preset: BeamPreset): void {
  support.value = preset.support;
  lengthInput.value = preset.length;
  eiInput.value = preset.ei;
  pInput.value = preset.pointLoad;
  aInput.value = preset.pointPosition;
  wInput.value = preset.udl;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.support === support.value &&
      p.length === lengthInput.value.trim() &&
      p.ei === eiInput.value.trim() &&
      p.pointLoad === pInput.value.trim() &&
      p.pointPosition === aInput.value.trim() &&
      p.udl === wInput.value.trim(),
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

const view = computed<{ error: string; result: BeamLabResult | null }>(() => {
  const length = readNumber(lengthInput.value);
  const ei = readNumber(eiInput.value);
  const pointLoad = readNumber(pInput.value);
  const pointPosition = readNumber(aInput.value);
  const udl = readNumber(wInput.value);
  if ([length, ei, pointLoad, pointPosition, udl].some((v) => v === null)) {
    return { error: t("tools.beam-lab.invalid"), result: null };
  }
  try {
    const input: BeamLabInput = {
      support: support.value,
      length: length as number,
      ei: ei as number,
      pointLoad: pointLoad as number,
      pointPosition: pointPosition as number,
      udl: udl as number,
    };
    return { error: "", result: solveBeam(input) };
  } catch {
    return { error: t("tools.beam-lab.invalid"), result: null };
  }
});

const BEAM = { W: 560, H: 164, left: 46, right: 20, yBeam: 92 };
const DIAG = { W: 560, H: 152, left: 46, right: 20, top: 16, bottom: 28 };

const charts = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const beamPlotW = BEAM.W - BEAM.left - BEAM.right;
  const xOf = (x: number): number => BEAM.left + (x / r.length) * beamPlotW;

  const maxDefl = Math.max(1e-9, Math.abs(r.maxDeflectionMm.value));
  const deflAmp = Math.min(34, Math.max(10, maxDefl * 4));
  const deflY = (mm: number): number => BEAM.yBeam + 4 + (mm / maxDefl) * deflAmp;
  const deflPath = r.points
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.x).toFixed(2)},${deflY(p.deflectionMm).toFixed(2)}`)
    .join("");

  const xDiag = (x: number): number => DIAG.left + (x / r.length) * (DIAG.W - DIAG.left - DIAG.right);
  const plotH = DIAG.H - DIAG.top - DIAG.bottom;

  const buildDiagram = (getter: (p: BeamLabResult["points"][number]) => number) => {
    const values = r.points.map(getter);
    let minV = Math.min(0, ...values);
    let maxV = Math.max(0, ...values);
    if (maxV - minV < 1e-9) {
      minV = -1;
      maxV = 1;
    }
    const pad = (maxV - minV) * 0.12;
    const lo = minV < 0 ? minV - pad : 0;
    const hi = maxV > 0 ? maxV + pad : 0;
    const span = hi - lo || 1;
    const yOf = (v: number): number => DIAG.top + ((hi - v) / span) * plotH;
    const line = r.points
      .map((p, i) => `${i === 0 ? "M" : "L"}${xDiag(p.x).toFixed(2)},${yOf(getter(p)).toFixed(2)}`)
      .join("");
    const firstX = xDiag(r.points[0]!.x);
    const lastX = xDiag(r.points[r.points.length - 1]!.x);
    const zeroY = yOf(0);
    const fill = `${line} L${lastX.toFixed(2)},${zeroY.toFixed(2)} L${firstX.toFixed(2)},${zeroY.toFixed(2)} Z`;
    return {
      line,
      fill,
      zeroY,
      ticks: [hi, (hi + lo) / 2, lo].map((value) => ({ value, y: yOf(value) })),
    };
  };

  const shear = buildDiagram((p) => p.shear);
  const moment = buildDiagram((p) => p.moment);

  const udlArrows: { key: number; x: number; y1: number; y2: number }[] = [];
  if (r.udl > 0) {
    const count = 13;
    for (let i = 0; i < count; i += 1) {
      const x = BEAM.left + 6 + ((beamPlotW - 12) * i) / (count - 1);
      udlArrows.push({ key: i, x, y1: BEAM.yBeam - 38, y2: BEAM.yBeam - 7 });
    }
  }

  const pointX = xOf(r.pointPosition);
  const pointLabelEnd = pointX > BEAM.W - BEAM.right - 64;
  return {
    xOf,
    xDiag,
    deflPath,
    deflAmp,
    shear,
    moment,
    udlArrows,
    pointX,
    pointLabelX: pointLabelEnd ? pointX - 8 : pointX + 8,
    pointLabelAnchor: pointLabelEnd ? "end" : "start",
    xTicks: [0, r.length / 2, r.length].map((value) => ({ value, x: xOf(value) })),
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.beam-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`beam-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.beam-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.beam-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="beam-support">{{ t("tools.beam-lab.fields.support") }}</label>
          <select id="beam-support" v-model="support" class="hy-input bm-mono">
            <option value="simply-supported">{{ t("tools.beam-lab.supports.simply-supported") }}</option>
            <option value="cantilever">{{ t("tools.beam-lab.supports.cantilever") }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="beam-L">{{ t("tools.beam-lab.fields.length") }}</label>
          <input id="beam-L" v-model="lengthInput" class="hy-input bm-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="beam-ei">{{ t("tools.beam-lab.fields.ei") }}</label>
          <input id="beam-ei" v-model="eiInput" class="hy-input bm-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="beam-p">{{ t("tools.beam-lab.fields.pointLoad") }}</label>
          <input id="beam-p" v-model="pInput" class="hy-input bm-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="beam-a">{{ t("tools.beam-lab.fields.pointPosition") }}</label>
          <input id="beam-a" v-model="aInput" class="hy-input bm-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="beam-w">{{ t("tools.beam-lab.fields.udl") }}</label>
          <input id="beam-w" v-model="wInput" class="hy-input bm-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="beam-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && charts">
        <div class="bm-layout">
          <div class="bm-main">
            <div class="bm-card">
              <h3 class="bm-sub">{{ t("tools.beam-lab.labels.beamDiagram") }}</h3>
              <svg id="beam-svg" class="bm-svg" :viewBox="`0 0 ${BEAM.W} ${BEAM.H}`" role="img" :aria-label="t('tools.beam-lab.labels.beamDiagram')">
                <defs>
                  <marker id="bm-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                    <path d="M0,0 L10,5 L0,10 z" class="bm-arrowhead" />
                  </marker>
                </defs>
                <line :x1="BEAM.left" :y1="BEAM.yBeam" :x2="BEAM.W - BEAM.right" :y2="BEAM.yBeam" class="bm-beam" />
                <template v-if="view.result.support === 'simply-supported'">
                  <polygon :points="`${BEAM.left},${BEAM.yBeam + 5} ${BEAM.left - 11},${BEAM.yBeam + 21} ${BEAM.left + 11},${BEAM.yBeam + 21}`" class="bm-support" />
                  <line :x1="BEAM.left - 16" :y1="BEAM.yBeam + 21" :x2="BEAM.left + 16" :y2="BEAM.yBeam + 21" class="bm-ground" />
                  <polygon :points="`${charts.xOf(view.result.length)},${BEAM.yBeam + 5} ${charts.xOf(view.result.length) - 10},${BEAM.yBeam + 18} ${charts.xOf(view.result.length) + 10},${BEAM.yBeam + 18}`" class="bm-support" />
                  <circle :cx="charts.xOf(view.result.length) - 5" :cy="BEAM.yBeam + 23" r="3" class="bm-roller" />
                  <circle :cx="charts.xOf(view.result.length) + 5" :cy="BEAM.yBeam + 23" r="3" class="bm-roller" />
                  <line :x1="charts.xOf(view.result.length) - 16" :y1="BEAM.yBeam + 27" :x2="charts.xOf(view.result.length) + 16" :y2="BEAM.yBeam + 27" class="bm-ground" />
                </template>
                <template v-else>
                  <line :x1="BEAM.left" :y1="BEAM.yBeam - 30" :x2="BEAM.left" :y2="BEAM.yBeam + 24" class="bm-ground" />
                  <line v-for="i in 6" :key="`h${i}`" :x1="BEAM.left - 10" :y1="BEAM.yBeam - 28 + (i - 1) * 10" :x2="BEAM.left" :y2="BEAM.yBeam - 20 + (i - 1) * 10" class="bm-hatch" />
                </template>

                <template v-if="view.result.udl > 0">
                  <line :x1="BEAM.left + 6" :y1="BEAM.yBeam - 38" :x2="BEAM.W - BEAM.right - 6" :y2="BEAM.yBeam - 38" class="bm-udl-line" />
                  <line v-for="arr in charts.udlArrows" :key="`ua${arr.key}`" :x1="arr.x" :y1="arr.y1" :x2="arr.x" :y2="arr.y2" class="bm-load-line" marker-end="url(#bm-arrow)" />
                  <text :x="BEAM.left + 10" :y="BEAM.yBeam - 44" class="bm-load-text">{{ fmt(view.result.udl, 2) }} kN/m</text>
                </template>

                <template v-if="view.result.pointLoad > 0">
                  <line :x1="charts.pointX" :y1="BEAM.yBeam - 50" :x2="charts.pointX" :y2="BEAM.yBeam - 7" class="bm-load-line bm-load-line--point" marker-end="url(#bm-arrow)" />
                  <text :x="charts.pointLabelX" :y="BEAM.yBeam - 48" class="bm-load-text bm-load-text--point" :text-anchor="charts.pointLabelAnchor">
                    {{ fmt(view.result.pointLoad, 2) }} kN
                  </text>
                </template>

                <path :d="charts.deflPath" class="bm-defl" fill="none" />
                <text :x="BEAM.left" :y="BEAM.yBeam + 50" class="bm-defl-label">
                  {{ t("tools.beam-lab.labels.deflectionCurve") }}
                </text>

                <text v-for="tick in charts.xTicks" :key="`xt${tick.value}`" :x="tick.x" :y="BEAM.H - 8" class="bm-tick" text-anchor="middle">
                  {{ fmt(tick.value, 2) }} m
                </text>
              </svg>
            </div>

            <div class="bm-card">
              <h3 class="bm-sub">{{ t("tools.beam-lab.labels.shearDiagram") }}（kN）</h3>
              <svg id="beam-shear-svg" class="bm-svg bm-svg--short" :viewBox="`0 0 ${DIAG.W} ${DIAG.H}`" role="img" :aria-label="t('tools.beam-lab.labels.shearDiagram')">
                <line v-for="(tick, i) in charts.shear.ticks" :key="`sy${i}`" :x1="DIAG.left" :y1="tick.y" :x2="DIAG.W - DIAG.right" :y2="tick.y" class="bm-grid" />
                <path :d="charts.shear.fill" class="bm-fill bm-fill--shear" />
                <line :x1="DIAG.left" :y1="charts.shear.zeroY" :x2="DIAG.W - DIAG.right" :y2="charts.shear.zeroY" class="bm-zero" />
                <path :d="charts.shear.line" class="bm-diag bm-diag--shear" fill="none" />
                <text v-for="(tick, i) in charts.shear.ticks" :key="`syl${i}`" :x="DIAG.left - 8" :y="tick.y + 4" class="bm-tick" text-anchor="end">{{ fmt(tick.value, 1) }}</text>
                <text :x="DIAG.left" :y="12" class="bm-axis-label">V (kN)</text>
              </svg>
            </div>

            <div class="bm-card">
              <h3 class="bm-sub">{{ t("tools.beam-lab.labels.momentDiagram") }}（kN·m）</h3>
              <svg id="beam-moment-svg" class="bm-svg bm-svg--short" :viewBox="`0 0 ${DIAG.W} ${DIAG.H}`" role="img" :aria-label="t('tools.beam-lab.labels.momentDiagram')">
                <line v-for="(tick, i) in charts.moment.ticks" :key="`my${i}`" :x1="DIAG.left" :y1="tick.y" :x2="DIAG.W - DIAG.right" :y2="tick.y" class="bm-grid" />
                <path :d="charts.moment.fill" class="bm-fill bm-fill--moment" />
                <line :x1="DIAG.left" :y1="charts.moment.zeroY" :x2="DIAG.W - DIAG.right" :y2="charts.moment.zeroY" class="bm-zero" />
                <path :d="charts.moment.line" class="bm-diag bm-diag--moment" fill="none" />
                <text v-for="(tick, i) in charts.moment.ticks" :key="`myl${i}`" :x="DIAG.left - 8" :y="tick.y + 4" class="bm-tick" text-anchor="end">{{ fmt(tick.value, 1) }}</text>
                <text :x="DIAG.left" :y="12" class="bm-axis-label">M (kN·m)</text>
              </svg>
            </div>
          </div>

          <div class="bm-side">
            <h3 class="bm-sub">{{ t("tools.beam-lab.labels.results") }}</h3>
            <dl class="hy-kv bm-kv">
              <dt>{{ t("tools.beam-lab.labels.leftReaction") }}</dt>
              <dd><span id="beam-ra" class="hy-code">{{ fmt(view.result.reactions.leftForce, 3) }} kN</span></dd>
              <dt>{{ t("tools.beam-lab.labels.rightReaction") }}</dt>
              <dd><span id="beam-rb" class="hy-code">{{ fmt(view.result.reactions.rightForce, 3) }} kN</span></dd>
              <dt>{{ t("tools.beam-lab.labels.fixedMoment") }}</dt>
              <dd><span id="beam-fixed-moment" class="hy-code">{{ fmt(view.result.reactions.leftMoment, 2) }} kN·m</span></dd>
              <dt>{{ t("tools.beam-lab.labels.maxShear") }}</dt>
              <dd><span id="beam-vmax" class="hy-code">{{ fmt(view.result.maxShear.value, 2) }} kN</span></dd>
              <dt>{{ t("tools.beam-lab.labels.maxShearPos") }}</dt>
              <dd><span class="hy-code">{{ fmt(view.result.maxShear.x, 3) }} m</span></dd>
              <dt>{{ t("tools.beam-lab.labels.maxMoment") }}</dt>
              <dd><span id="beam-mmax" class="hy-code">{{ fmt(view.result.maxMoment.value, 2) }} kN·m</span></dd>
              <dt>{{ t("tools.beam-lab.labels.maxMomentPos") }}</dt>
              <dd><span class="hy-code">{{ fmt(view.result.maxMoment.x, 3) }} m</span></dd>
              <dt>{{ t("tools.beam-lab.labels.maxDeflection") }}</dt>
              <dd><span id="beam-defmax" class="hy-code">{{ fmt(view.result.maxDeflectionMm.value, 3) }} mm</span></dd>
              <dt>{{ t("tools.beam-lab.labels.maxDeflectionPos") }}</dt>
              <dd><span id="beam-defx" class="hy-code">{{ fmt(view.result.maxDeflectionMm.x, 3) }} m</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.beam-lab.notes.sign") }}</p>
            <p class="hy-note">{{ t("tools.beam-lab.notes.deform") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.bm-mono {
  font-family: var(--hy-mono);
}
.bm-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.bm-main {
  flex: 1 1 440px;
  min-width: 280px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.bm-side {
  flex: 0 0 264px;
  min-width: 236px;
}
.bm-card {
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  padding: 10px 12px;
  min-width: 0;
}
.bm-sub {
  font-size: 13.5px;
  font-weight: 600;
  margin: 0 0 4px;
}
.bm-svg {
  width: 100%;
  height: auto;
  display: block;
}
.bm-beam {
  stroke: #334155;
  stroke-width: 4.5;
  stroke-linecap: round;
}
.bm-support {
  fill: var(--hy-surface);
  stroke: #334155;
  stroke-width: 1.5;
}
.bm-roller {
  fill: var(--hy-surface);
  stroke: #334155;
  stroke-width: 1.3;
}
.bm-ground {
  stroke: #334155;
  stroke-width: 1.6;
}
.bm-hatch {
  stroke: #64748b;
  stroke-width: 1.2;
}
.bm-load-line {
  stroke: #d97706;
  stroke-width: 1.6;
}
.bm-load-line--point {
  stroke-width: 2;
}
.bm-arrowhead {
  fill: #d97706;
}
.bm-udl-line {
  stroke: #d97706;
  stroke-width: 1.6;
}
.bm-load-text {
  font-size: 10.5px;
  fill: #b45309;
  font-family: var(--hy-mono);
  font-weight: 700;
}
.bm-defl {
  stroke: #059669;
  stroke-width: 1.8;
  stroke-dasharray: 5 3;
}
.bm-defl-label {
  font-size: 10px;
  fill: #059669;
  font-family: var(--hy-mono);
}
.bm-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.bm-axis-label {
  font-size: 10.5px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.bm-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.bm-zero {
  stroke: var(--hy-muted);
  stroke-width: 1;
  stroke-dasharray: 4 3;
}
.bm-diag {
  stroke-width: 2;
  stroke-linejoin: round;
}
.bm-diag--shear {
  stroke: #2563eb;
}
.bm-diag--moment {
  stroke: #d97706;
}
.bm-fill--shear {
  fill: rgba(37, 99, 235, 0.13);
}
.bm-fill--moment {
  fill: rgba(217, 119, 6, 0.15);
}
.bm-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.bm-kv dt,
.bm-kv dd {
  white-space: nowrap;
}
@media (max-width: 560px) {
  .bm-layout {
    flex-direction: column;
  }
  .bm-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
