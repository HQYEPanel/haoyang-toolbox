<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  solveSpectra,
  type SpectraInput,
  type SpectraResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

interface SpPreset {
  key: "standard" | "soft" | "heavy" | "flexible";
  m1: string;
  m2: string;
  m3: string;
  k1: string;
  k2: string;
  k3: string;
  h: string;
  zeta: string;
  alpha: string;
  tg: string;
}

const PRESETS: SpPreset[] = [
  { key: "standard", m1: "300", m2: "300", m3: "200", k1: "30000", k2: "30000", k3: "30000", h: "3.3", zeta: "0.05", alpha: "0.16", tg: "0.35" },
  { key: "soft", m1: "300", m2: "300", m3: "180", k1: "12000", k2: "24000", k3: "30000", h: "3", zeta: "0.05", alpha: "0.16", tg: "0.45" },
  { key: "heavy", m1: "500", m2: "450", m3: "400", k1: "60000", k2: "60000", k3: "50000", h: "3.6", zeta: "0.08", alpha: "0.32", tg: "0.3" },
  { key: "flexible", m1: "250", m2: "250", m3: "180", k1: "12000", k2: "12000", k3: "12000", h: "3.3", zeta: "0.05", alpha: "0.16", tg: "0.65" },
];

const m1Input = ref(PRESETS[0]!.m1);
const m2Input = ref(PRESETS[0]!.m2);
const m3Input = ref(PRESETS[0]!.m3);
const k1Input = ref(PRESETS[0]!.k1);
const k2Input = ref(PRESETS[0]!.k2);
const k3Input = ref(PRESETS[0]!.k3);
const hInput = ref(PRESETS[0]!.h);
const zetaInput = ref(PRESETS[0]!.zeta);
const alphaInput = ref(PRESETS[0]!.alpha);
const tgInput = ref(PRESETS[0]!.tg);

function applyPreset(p: SpPreset): void {
  m1Input.value = p.m1;
  m2Input.value = p.m2;
  m3Input.value = p.m3;
  k1Input.value = p.k1;
  k2Input.value = p.k2;
  k3Input.value = p.k3;
  hInput.value = p.h;
  zetaInput.value = p.zeta;
  alphaInput.value = p.alpha;
  tgInput.value = p.tg;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.m1 === m1Input.value.trim() &&
      p.m2 === m2Input.value.trim() &&
      p.m3 === m3Input.value.trim() &&
      p.k1 === k1Input.value.trim() &&
      p.k2 === k2Input.value.trim() &&
      p.k3 === k3Input.value.trim() &&
      p.h === hInput.value.trim() &&
      p.zeta === zetaInput.value.trim() &&
      p.alpha === alphaInput.value.trim() &&
      p.tg === tgInput.value.trim(),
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

const view = computed<{ result: SpectraResult | null; error: string }>(() => {
  const nums = [
    readNumber(m1Input.value),
    readNumber(m2Input.value),
    readNumber(m3Input.value),
    readNumber(k1Input.value),
    readNumber(k2Input.value),
    readNumber(k3Input.value),
    readNumber(hInput.value),
    readNumber(zetaInput.value),
    readNumber(alphaInput.value),
    readNumber(tgInput.value),
  ];
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.spectra-lab.invalid") };
  try {
    const [m1T, m2T, m3T, k1KnM, k2KnM, k3KnM, storyHeightM, dampingRatio, alphaMax, tgS] = nums as number[];
    const input: SpectraInput = {
      m1T: m1T!,
      m2T: m2T!,
      m3T: m3T!,
      k1KnM: k1KnM!,
      k2KnM: k2KnM!,
      k3KnM: k3KnM!,
      storyHeightM: storyHeightM!,
      dampingRatio: dampingRatio!,
      alphaMax: alphaMax!,
      tgS: tgS!,
    };
    return { result: solveSpectra(input), error: "" };
  } catch {
    return { result: null, error: t("tools.spectra-lab.invalid") };
  }
});

const SPEC = { W: 540, H: 296, left: 58, right: 18, top: 34, bottom: 42 };
const FRAME = { W: 540, H: 286 };

const specPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = SPEC.W - SPEC.left - SPEC.right;
  const plotH = SPEC.H - SPEC.top - SPEC.bottom;
  const yMax = Math.max(r.input.alphaMax * 1.15, ...r.spectrum.map((p) => p.alpha)) * 1.05;
  const xOf = (T: number): number => SPEC.left + (T / 6) * plotW;
  const yOf = (a: number): number => SPEC.top + (1 - a / yMax) * plotH;
  const path = r.spectrum
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.periodS).toFixed(2)},${yOf(p.alpha).toFixed(2)}`)
    .join("");
  return {
    path,
    marks: r.modes.map((m, idx) => ({
      index: m.index,
      x: xOf(Math.min(6, m.periodS)),
      y: yOf(m.alpha),
      labelX: xOf(Math.min(6, m.periodS)),
      labelY: SPEC.top - (idx % 2 === 0 ? 8 : 20),
    })),
    xTicks: [0, 1, 2, 3, 4, 5, 6].map((v) => ({ v, x: xOf(v) })),
    yTicks: niceTicks(0, yMax, 4).map((v) => ({ v, y: yOf(v) })),
    plotW,
    plotH,
  };
});

const framePlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const baseY = 250;
  const roofY = 68;
  const floorGap = (baseY - roofY) / 3;
  const fx = 166;
  const half = 60;
  const floorY = (i: number): number => baseY - i * floorGap;
  const maxF = Math.max(...r.srssForcesKn, 1);
  const forces = r.srssForcesKn.map((f, idx) => {
    const i = idx + 1;
    const y = floorY(i);
    const x2 = fx - half - 10;
    const len = 14 + (f / maxF) * 34;
    const x1 = x2 - len;
    return { i, f, y, x1, x2, labelX: (x1 + x2) / 2, labelY: y - 7 };
  });
  const maxU = Math.max(...r.srssDisplacementsMm, 1e-6);
  const scale = 76 / maxU;
  const baseX = 356;
  const dispPts = r.srssDisplacementsMm.map((u, idx) => {
    const i = idx + 1;
    return { i, u, x: baseX + u * scale, y: floorY(i) };
  });
  const dispPath = `M${baseX},${baseY}` + dispPts.map((p) => `L${p.x.toFixed(2)},${p.y.toFixed(2)}`).join("");
  return {
    baseY,
    roofY,
    floorGap,
    fx,
    half,
    floors: [1, 2, 3].map((i) => ({ i, y: floorY(i) })),
    forces,
    dispPts,
    dispPath,
    baseX,
    columns: [fx - half, fx + half],
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.spectra-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`sp-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.spectra-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.spectra-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="sp-m1">{{ t("tools.spectra-lab.fields.m1T") }}</label>
          <input id="sp-m1" v-model="m1Input" class="hy-input sp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sp-m2">{{ t("tools.spectra-lab.fields.m2T") }}</label>
          <input id="sp-m2" v-model="m2Input" class="hy-input sp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sp-m3">{{ t("tools.spectra-lab.fields.m3T") }}</label>
          <input id="sp-m3" v-model="m3Input" class="hy-input sp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sp-k1">{{ t("tools.spectra-lab.fields.k1KnM") }}</label>
          <input id="sp-k1" v-model="k1Input" class="hy-input sp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sp-k2">{{ t("tools.spectra-lab.fields.k2KnM") }}</label>
          <input id="sp-k2" v-model="k2Input" class="hy-input sp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sp-k3">{{ t("tools.spectra-lab.fields.k3KnM") }}</label>
          <input id="sp-k3" v-model="k3Input" class="hy-input sp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sp-h">{{ t("tools.spectra-lab.fields.storyHeightM") }}</label>
          <input id="sp-h" v-model="hInput" class="hy-input sp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sp-zeta">{{ t("tools.spectra-lab.fields.dampingRatio") }}</label>
          <input id="sp-zeta" v-model="zetaInput" class="hy-input sp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sp-alpha">{{ t("tools.spectra-lab.fields.alphaMax") }}</label>
          <input id="sp-alpha" v-model="alphaInput" class="hy-input sp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sp-tg">{{ t("tools.spectra-lab.fields.tgS") }}</label>
          <input id="sp-tg" v-model="tgInput" class="hy-input sp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="sp-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && specPlot && framePlot">
        <div class="sp-layout">
          <div class="sp-main">
            <div class="sp-chart-head">
              <span class="sp-sub">{{ t("tools.spectra-lab.labels.chartSpectrum") }}</span>
              <span class="sp-legend">
                <span><i class="sp-swatch sp-swatch--alpha" />{{ t("tools.spectra-lab.labels.spectrumCurve") }}</span>
                <span><i class="sp-dot-legend" />{{ t("tools.spectra-lab.labels.modePoints") }}</span>
              </span>
            </div>
            <svg id="sp-svg-alpha" class="sp-svg" :viewBox="`0 0 ${SPEC.W} ${SPEC.H}`" role="img" :aria-label="t('tools.spectra-lab.labels.chartSpectrum')">
              <line v-for="(tick, i) in specPlot.yTicks" :key="`sy${i}`" :x1="SPEC.left" :y1="tick.y" :x2="SPEC.W - SPEC.right" :y2="tick.y" class="sp-grid" />
              <line v-for="(tick, i) in specPlot.xTicks" :key="`sx${i}`" :x1="tick.x" :y1="SPEC.top" :x2="tick.x" :y2="SPEC.H - SPEC.bottom" class="sp-grid" />
              <path id="sp-alpha-curve" :d="specPlot.path" class="sp-curve" fill="none" />
              <template v-for="m in specPlot.marks" :key="`mk${m.index}`">
                <line :x1="m.x" :y1="SPEC.top" :x2="m.x" :y2="m.y" class="sp-mode-line" />
                <circle :id="`sp-dot-${m.index}`" :cx="m.x" :cy="m.y" r="4.6" class="sp-dot" />
                <text :x="m.labelX" :y="m.labelY" class="sp-mode-tag" text-anchor="middle">{{ `T${m.index}` }}</text>
              </template>
              <text v-for="(tick, i) in specPlot.yTicks" :key="`syl${i}`" :x="SPEC.left - 8" :y="tick.y + 4" class="sp-tick" text-anchor="end">{{ fmt(tick.v, 3) }}</text>
              <text v-for="(tick, i) in specPlot.xTicks" :key="`sxl${i}`" :x="tick.x" :y="SPEC.H - 20" class="sp-tick" text-anchor="middle">{{ tick.v }}</text>
              <text :x="SPEC.left + specPlot.plotW / 2" :y="SPEC.H - 5" class="sp-ax" text-anchor="middle">{{ t("tools.spectra-lab.labels.axisPeriod") }}</text>
              <text :x="14" :y="SPEC.top + specPlot.plotH / 2" class="sp-ax" text-anchor="middle" :transform="`rotate(-90 14 ${SPEC.top + specPlot.plotH / 2})`">{{ t("tools.spectra-lab.labels.axisAlpha") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.spectra-lab.notes.spectrum") }}</p>

            <div class="sp-chart-head">
              <span class="sp-sub">{{ t("tools.spectra-lab.labels.chartFrame") }}</span>
              <span class="sp-legend">
                <span><i class="sp-arrow-legend" />{{ t("tools.spectra-lab.labels.lateralForce") }}</span>
                <span><i class="sp-swatch sp-swatch--disp" />{{ t("tools.spectra-lab.labels.dispCurve") }}</span>
              </span>
            </div>
            <svg id="sp-svg-frame" class="sp-svg" :viewBox="`0 0 ${FRAME.W} ${FRAME.H}`" role="img" :aria-label="t('tools.spectra-lab.labels.chartFrame')">
              <line :x1="framePlot.columns[0]!" :y1="framePlot.roofY" :x2="framePlot.columns[0]!" :y2="framePlot.baseY" class="sp-member" />
              <line :x1="framePlot.columns[1]!" :y1="framePlot.roofY" :x2="framePlot.columns[1]!" :y2="framePlot.baseY" class="sp-member" />
              <line :x1="framePlot.fx - framePlot.half - 18" :y1="framePlot.baseY" :x2="framePlot.fx + framePlot.half + 18" :y2="framePlot.baseY" class="sp-base" />
              <line :x1="framePlot.fx - framePlot.half - 26" :y1="framePlot.baseY + 10" :x2="framePlot.fx + framePlot.half + 26" :y2="framePlot.baseY + 10" class="sp-ground" />
              <template v-for="f in framePlot.floors" :key="`fl${f.i}`">
                <line :x1="framePlot.fx - framePlot.half - 12" :y1="f.y" :x2="framePlot.fx + framePlot.half + 12" :y2="f.y" class="sp-floor" />
                <text :x="framePlot.fx + framePlot.half + 18" :y="f.y + 4" class="sp-floor-tag">{{ f.i }}</text>
              </template>
              <template v-for="f in framePlot.forces" :key="`fo${f.i}`">
                <line :id="`sp-force-${f.i}`" :x1="f.x1" :y1="f.y" :x2="f.x2" :y2="f.y" class="sp-force-arrow" />
                <polygon :points="`${f.x2},${f.y} ${f.x2 - 8},${f.y - 4} ${f.x2 - 8},${f.y + 4}`" class="sp-force-head" />
                <text :x="f.labelX" :y="f.labelY" class="sp-force-label" text-anchor="middle">{{ fmt(f.f, 0) }} kN</text>
              </template>
              <line :x1="framePlot.baseX" :y1="framePlot.roofY - 6" :x2="framePlot.baseX" :y2="framePlot.baseY" class="sp-ref-line" />
              <path id="sp-disp-curve" :d="framePlot.dispPath" class="sp-disp-curve" fill="none" />
              <template v-for="p in framePlot.dispPts" :key="`dp${p.i}`">
                <circle :cx="p.x" :cy="p.y" r="4.4" class="sp-disp-dot" />
                <text :x="p.x + 7" :y="p.y + 4" class="sp-disp-label">{{ fmt(p.u, 1) }}</text>
              </template>
            </svg>
            <p class="hy-note">{{ t("tools.spectra-lab.notes.frame") }}</p>
          </div>

          <div class="sp-side">
            <template v-for="m in view.result.modes" :key="`mode${m.index}`">
              <h3 class="sp-sub">{{ t("tools.spectra-lab.labels.modeGroup", { n: m.index }) }}</h3>
              <dl class="hy-kv sp-kv">
                <dt>{{ t("tools.spectra-lab.labels.period") }}</dt>
                <dd><span :id="`sp-t${m.index}`" class="hy-code">{{ fmt(m.periodS, 3) }} s</span></dd>
                <dt>{{ t("tools.spectra-lab.labels.alpha") }}</dt>
                <dd><span :id="`sp-a${m.index}`" class="hy-code">{{ fmt(m.alpha, 5) }}</span></dd>
                <dt>{{ t("tools.spectra-lab.labels.participation") }}</dt>
                <dd><span :id="`sp-g${m.index}`" class="hy-code">{{ fmt(m.participation, 4) }}</span></dd>
                <dt>{{ t("tools.spectra-lab.labels.effMass") }}</dt>
                <dd><span :id="`sp-e${m.index}`" class="hy-code">{{ fmt(m.effectiveMassPct, 2) }}%</span></dd>
                <dt>{{ t("tools.spectra-lab.labels.shape") }}</dt>
                <dd><span :id="`sp-s${m.index}`" class="hy-code">{{ m.shape.map((v) => fmt(v, 3)).join(" / ") }}</span></dd>
              </dl>
            </template>
            <h3 class="sp-sub">{{ t("tools.spectra-lab.labels.combinedGroup") }}</h3>
            <dl class="hy-kv sp-kv">
              <dt>{{ t("tools.spectra-lab.labels.baseShear") }}</dt>
              <dd><span id="sp-vbase" class="hy-code">{{ fmt(view.result.baseShearKn, 2) }} kN</span></dd>
              <dt>{{ t("tools.spectra-lab.labels.mode1Shear") }}</dt>
              <dd><span id="sp-v1only" class="hy-code">{{ fmt(view.result.modalBaseShearsKn[0], 2) }} kN</span></dd>
              <dt>{{ t("tools.spectra-lab.labels.modalSrss") }}</dt>
              <dd><span id="sp-vmodal" class="hy-code">{{ fmt(view.result.baseShearModalSrssKn, 2) }} kN</span></dd>
              <dt>{{ t("tools.spectra-lab.labels.floorForce", { n: 1 }) }}</dt>
              <dd><span id="sp-f1" class="hy-code">{{ fmt(view.result.srssForcesKn[0], 2) }} kN</span></dd>
              <dt>{{ t("tools.spectra-lab.labels.floorForce", { n: 2 }) }}</dt>
              <dd><span id="sp-f2" class="hy-code">{{ fmt(view.result.srssForcesKn[1], 2) }} kN</span></dd>
              <dt>{{ t("tools.spectra-lab.labels.floorForce", { n: 3 }) }}</dt>
              <dd><span id="sp-f3" class="hy-code">{{ fmt(view.result.srssForcesKn[2], 2) }} kN</span></dd>
              <dt>{{ t("tools.spectra-lab.labels.floorDisp", { n: 1 }) }}</dt>
              <dd><span id="sp-u1" class="hy-code">{{ fmt(view.result.srssDisplacementsMm[0], 2) }} mm</span></dd>
              <dt>{{ t("tools.spectra-lab.labels.floorDisp", { n: 2 }) }}</dt>
              <dd><span id="sp-u2" class="hy-code">{{ fmt(view.result.srssDisplacementsMm[1], 2) }} mm</span></dd>
              <dt>{{ t("tools.spectra-lab.labels.floorDisp", { n: 3 }) }}</dt>
              <dd><span id="sp-u3" class="hy-code">{{ fmt(view.result.srssDisplacementsMm[2], 2) }} mm</span></dd>
              <dt>{{ t("tools.spectra-lab.labels.drift") }}</dt>
              <dd><span id="sp-drift" class="hy-code">{{ fmt(view.result.maxDriftMm, 2) }} mm</span></dd>
              <dt>{{ t("tools.spectra-lab.labels.driftAngle") }}</dt>
              <dd><span id="sp-angle" class="hy-code">1 / {{ Math.round(view.result.driftDenominator) }}</span></dd>
              <dt>{{ t("tools.spectra-lab.labels.moment") }}</dt>
              <dd><span id="sp-moment" class="hy-code">{{ fmt(view.result.baseMomentKnM, 1) }} kN·m</span></dd>
              <dt>{{ t("tools.spectra-lab.labels.totalWeight") }}</dt>
              <dd><span id="sp-wtot" class="hy-code">{{ fmt(view.result.totalWeightKn, 1) }} kN</span></dd>
              <dt>{{ t("tools.spectra-lab.labels.effSum") }}</dt>
              <dd><span id="sp-effsum" class="hy-code">{{ fmt(view.result.effectiveMassSumPct, 2) }}%</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.spectra-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.sp-mono {
  font-family: var(--hy-mono);
}
.sp-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.sp-main {
  flex: 1 1 460px;
  min-width: 280px;
}
.sp-side {
  flex: 0 0 262px;
  min-width: 228px;
}
.sp-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.sp-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.sp-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.sp-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.sp-curve {
  stroke: #2563eb;
  stroke-width: 2.3;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.sp-mode-line {
  stroke: #9ca3af;
  stroke-width: 1.1;
  stroke-dasharray: 3 3;
}
.sp-dot {
  fill: #dc2626;
  stroke: var(--hy-surface);
  stroke-width: 1.4;
}
.sp-mode-tag {
  font-size: 9.5px;
  fill: #b91c1c;
  font-family: var(--hy-mono);
}
.sp-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.sp-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.sp-member {
  stroke: #57534e;
  stroke-width: 3;
  stroke-linecap: round;
}
.sp-floor {
  stroke: #57534e;
  stroke-width: 2.6;
  stroke-linecap: round;
}
.sp-base {
  stroke: #44403c;
  stroke-width: 3.4;
  stroke-linecap: round;
}
.sp-ground {
  stroke: #a8a29e;
  stroke-width: 1.2;
}
.sp-floor-tag {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.sp-force-arrow {
  stroke: #dc2626;
  stroke-width: 2.2;
  stroke-linecap: round;
}
.sp-force-head {
  fill: #dc2626;
}
.sp-force-label {
  font-size: 10px;
  fill: #b91c1c;
  font-family: var(--hy-mono);
}
.sp-ref-line {
  stroke: #9ca3af;
  stroke-width: 1.1;
  stroke-dasharray: 4 4;
}
.sp-disp-curve {
  stroke: #2563eb;
  stroke-width: 2.4;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.sp-disp-dot {
  fill: #2563eb;
  stroke: var(--hy-surface);
  stroke-width: 1.3;
}
.sp-disp-label {
  font-size: 9.5px;
  fill: #1d4ed8;
  font-family: var(--hy-mono);
}
.sp-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.sp-swatch {
  display: inline-block;
  width: 12px;
  height: 3px;
  margin-right: 4px;
  vertical-align: middle;
  border-radius: 2px;
}
.sp-swatch--alpha {
  background: #2563eb;
}
.sp-swatch--disp {
  background: #2563eb;
}
.sp-dot-legend {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-right: 4px;
  border-radius: 50%;
  background: #dc2626;
  vertical-align: middle;
}
.sp-arrow-legend {
  display: inline-block;
  width: 12px;
  height: 3px;
  margin-right: 4px;
  background: #dc2626;
  vertical-align: middle;
}
.sp-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.sp-kv dt {
  font-size: 12.5px;
}
.sp-kv dd {
  font-size: 13px;
}
.sp-kv dt,
.sp-kv dd {
  white-space: nowrap;
}
</style>
