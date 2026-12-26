<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  binaryBinodal,
  binaryRegularSolution,
  binarySpinodal,
  chiParameter,
  criticalTemperature,
  ternaryRegularSolution,
} from "@haoyang/science-tools";

const { t } = useI18n();
const tab = ref<"binary" | "ternary">("binary");

function readNumber(text: string): number | null {
  const value = text.trim();
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function fmt(value: number, digits = 4): string {
  return Number(value.toFixed(digits)).toString();
}

// ---------------- 二元 ----------------
const omegaInput = ref("8000");
const tempInput = ref("300");

const G_X0 = 40;
const G_X1 = 420;
const G_TOP = 16;
const G_BOTTOM = 212;
const gPx = (x: number): number => G_X0 + x * (G_X1 - G_X0);

interface BinaryView {
  error: string;
  chiText: string;
  tcText: string;
  sp1: string;
  sp2: string;
  b1: string;
  b2: string;
  statusKey: string;
  gPath: string;
  shade: { x: number; y: number; w: number; h: number } | null;
  tangent: { x1: number; y1: number; x2: number; y2: number } | null;
  binodalDots: Array<{ x: number; y: number }>;
  spinodalDots: Array<{ x: number; y: number }>;
  txPaths: string[];
  currentTY: number | null;
}

const binaryView = computed<BinaryView>(() => {
  const empty: BinaryView = {
    error: "",
    chiText: "—",
    tcText: "—",
    sp1: "—",
    sp2: "—",
    b1: "—",
    b2: "—",
    statusKey: "",
    gPath: "",
    shade: null,
    tangent: null,
    binodalDots: [],
    spinodalDots: [],
    txPaths: [],
    currentTY: null,
  };
  const omega = readNumber(omegaInput.value);
  const temperature = readNumber(tempInput.value);
  if (omega === null || temperature === null || omega < 0 || temperature <= 0) {
    return { ...empty, error: t("tools.phase.invalid") };
  }
  let chi: number;
  let spinodal: [number, number] | null;
  let binodal: [number, number] | null;
  try {
    chi = chiParameter(omega, temperature);
    spinodal = binarySpinodal(chi);
    binodal = binaryBinodal(chi);
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    return { ...empty, error: code === "toolarge" ? t("tools.phase.tooLarge") : t("tools.phase.invalid") };
  }
  const tc = criticalTemperature(omega);
  // G(x)/RT 曲线
  const xs: number[] = [];
  const gs: number[] = [];
  for (let i = 1; i <= 99; i += 1) {
    const x = i / 100;
    xs.push(x);
    gs.push(binaryRegularSolution(x, chi).g);
  }
  let lo = Math.min(...gs);
  let hi = Math.max(...gs);
  if (hi - lo < 1e-9) {
    hi += 0.5;
    lo -= 0.5;
  }
  const margin = (hi - lo) * 0.1;
  lo -= margin;
  hi += margin;
  const py = (g: number): number => G_BOTTOM - ((g - lo) / (hi - lo)) * (G_BOTTOM - G_TOP);
  const gPath = xs
    .map((x, index) => `${index === 0 ? "M" : "L"}${gPx(x).toFixed(2)},${py(gs[index] ?? 0).toFixed(2)}`)
    .join("");
  const gAt = (x: number): number => binaryRegularSolution(x, chi).g;
  const shade = spinodal
    ? {
        x: gPx(spinodal[0]),
        y: G_TOP,
        w: gPx(spinodal[1]) - gPx(spinodal[0]),
        h: G_BOTTOM - G_TOP,
      }
    : null;
  const tangent = binodal
    ? {
        x1: gPx(binodal[0]),
        y1: py(gAt(binodal[0])),
        x2: gPx(binodal[1]),
        y2: py(gAt(binodal[1])),
      }
    : null;
  const binodalDots = binodal
    ? [
        { x: gPx(binodal[0]), y: py(gAt(binodal[0])) },
        { x: gPx(binodal[1]), y: py(gAt(binodal[1])) },
      ]
    : [];
  const spinodalDots = spinodal
    ? [
        { x: gPx(spinodal[0]), y: py(gAt(spinodal[0])) },
        { x: gPx(spinodal[1]), y: py(gAt(spinodal[1])) },
      ]
    : [];

  // T–x 相图（旋节线与双节线随温度变化）
  const txPaths: string[] = [];
  let currentTY: number | null = null;
  if (omega > 0) {
    const tMin = 0.5 * tc;
    const tMax = 1.3 * tc;
    const T_TOP = 16;
    const T_BOTTOM = 212;
    const tPy = (value: number): number => T_BOTTOM - ((value - tMin) / (tMax - tMin)) * (T_BOTTOM - T_TOP);
    const samples = 56;
    const curves: Array<{ xs: number[]; ys: number[] }> = [
      { xs: [], ys: [] },
      { xs: [], ys: [] },
      { xs: [], ys: [] },
      { xs: [], ys: [] },
    ];
    for (let i = 0; i <= samples; i += 1) {
      const temp = tMin + ((tMax - tMin) * i) / samples;
      const chiT = omega / (8.314462618 * temp);
      const sp = binarySpinodal(chiT);
      const bn = binaryBinodal(chiT);
      const y = tPy(temp);
      if (sp) {
        curves[0]!.xs.push(gPx(sp[0]));
        curves[0]!.ys.push(y);
        curves[1]!.xs.push(gPx(sp[1]));
        curves[1]!.ys.push(y);
      }
      if (bn) {
        curves[2]!.xs.push(gPx(bn[0]));
        curves[2]!.ys.push(y);
        curves[3]!.xs.push(gPx(bn[1]));
        curves[3]!.ys.push(y);
      }
    }
    for (const curve of curves) {
      if (curve.xs.length > 1) {
        txPaths.push(curve.xs.map((x, index) => `${index === 0 ? "M" : "L"}${x.toFixed(2)},${(curve.ys[index] ?? 0).toFixed(2)}`).join(""));
      }
    }
    if (temperature >= tMin && temperature <= tMax) currentTY = tPy(temperature);
  }

  return {
    error: "",
    chiText: fmt(chi, 4),
    tcText: fmt(tc, 2),
    sp1: spinodal ? fmt(spinodal[0], 4) : "—",
    sp2: spinodal ? fmt(spinodal[1], 4) : "—",
    b1: binodal ? fmt(binodal[0], 4) : "—",
    b2: binodal ? fmt(binodal[1], 4) : "—",
    statusKey: binodal ? "twoPhase" : "singlePhase",
    gPath,
    shade,
    tangent,
    binodalDots,
    spinodalDots,
    txPaths,
    currentTY,
  };
});

// ---------------- 三元 ----------------
const tOmega = ref("8000");
const tTemp = ref("300");
const tx1Input = ref("0.33");
const tx2Input = ref("0.33");

const TRI_A = { x: 210, y: 26 };
const TRI_B = { x: 40, y: 320 };
const TRI_C = { x: 380, y: 320 };
function triMap(x1: number, x2: number, x3: number): { x: number; y: number } {
  return {
    x: x1 * TRI_A.x + x2 * TRI_B.x + x3 * TRI_C.x,
    y: x1 * TRI_A.y + x2 * TRI_B.y + x3 * TRI_C.y,
  };
}

const gridLines = (() => {
  const lines: Array<{ key: string; x1: number; y1: number; x2: number; y2: number }> = [];
  for (const fraction of [0.25, 0.5, 0.75]) {
    const a = triMap(fraction, 0, 1 - fraction);
    const b = triMap(fraction, 1 - fraction, 0);
    lines.push({ key: `x1-${fraction}`, x1: a.x, y1: a.y, x2: b.x, y2: b.y });
    const c = triMap(0, fraction, 1 - fraction);
    const d = triMap(1 - fraction, fraction, 0);
    lines.push({ key: `x2-${fraction}`, x1: c.x, y1: c.y, x2: d.x, y2: d.y });
    const e = triMap(0, 1 - fraction, fraction);
    const f = triMap(1 - fraction, 0, fraction);
    lines.push({ key: `x3-${fraction}`, x1: e.x, y1: e.y, x2: f.x, y2: f.y });
  }
  return lines;
})();

interface TernaryView {
  error: string;
  chiText: string;
  x3Text: string;
  gText: string;
  h11: string;
  h12: string;
  h22: string;
  det: string;
  statusKey: string;
  dots: Array<{ key: string; cx: number; cy: number; stable: boolean }>;
  marker: { x: number; y: number } | null;
}

const ternaryView = computed<TernaryView>(() => {
  const empty: TernaryView = {
    error: "",
    chiText: "—",
    x3Text: "—",
    gText: "—",
    h11: "—",
    h12: "—",
    h22: "—",
    det: "—",
    statusKey: "",
    dots: [],
    marker: null,
  };
  const omega = readNumber(tOmega.value);
  const temperature = readNumber(tTemp.value);
  const x1 = readNumber(tx1Input.value);
  const x2 = readNumber(tx2Input.value);
  if (omega === null || temperature === null || x1 === null || x2 === null || omega < 0 || temperature <= 0) {
    return { ...empty, error: t("tools.phase.invalidTernary") };
  }
  let chi: number;
  try {
    chi = chiParameter(omega, temperature);
  } catch {
    return { ...empty, error: t("tools.phase.invalidTernary") };
  }
  let state;
  try {
    state = ternaryRegularSolution(x1, x2, chi);
  } catch {
    return { ...empty, error: t("tools.phase.invalidTernary") };
  }
  const dots: Array<{ key: string; cx: number; cy: number; stable: boolean }> = [];
  const steps = 20;
  for (let i = 1; i < steps; i += 1) {
    for (let j = 1; i + j < steps; j += 1) {
      const xi = i / steps;
      const xj = j / steps;
      const point = triMap(xi, xj, 1 - xi - xj);
      let stable = false;
      try {
        stable = ternaryRegularSolution(xi, xj, chi).stable;
      } catch {
        stable = false;
      }
      dots.push({ key: `${i}-${j}`, cx: point.x, cy: point.y, stable });
    }
  }
  const marker = triMap(state.x1, state.x2, state.x3);
  return {
    error: "",
    chiText: fmt(chi, 4),
    x3Text: fmt(state.x3, 4),
    gText: fmt(state.g, 4),
    h11: fmt(state.h11, 4),
    h12: fmt(state.h12, 4),
    h22: fmt(state.h22, 4),
    det: fmt(state.det, 4),
    statusKey: state.stable ? "ternaryStable" : "ternaryUnstable",
    dots,
    marker,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.phase.name") }}</h2>
        <div class="hy-chips">
          <button id="phase-tab-binary" type="button" class="hy-chip hy-chip--btn" :class="{ 'hy-chip--active': tab === 'binary' }" @click="tab = 'binary'">{{ t("tools.phase.tabs.binary") }}</button>
          <button id="phase-tab-ternary" type="button" class="hy-chip hy-chip--btn" :class="{ 'hy-chip--active': tab === 'ternary' }" @click="tab = 'ternary'">{{ t("tools.phase.tabs.ternary") }}</button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.phase.hint") }}</p>

      <template v-if="tab === 'binary'">
        <div class="hy-form-row">
          <div class="hy-field hy-field--plain"><label for="phase-omega">Ω（J/mol）</label><input id="phase-omega" v-model="omegaInput" class="hy-input ph-mono" type="text" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="phase-temp">T（K）</label><input id="phase-temp" v-model="tempInput" class="hy-input ph-mono" type="text" autocomplete="off" spellcheck="false" /></div>
        </div>
        <p v-if="binaryView.error" id="phase-error" class="hy-error" role="alert">{{ binaryView.error }}</p>
        <template v-else>
          <div class="ph-layout">
            <figure class="ph-figure">
              <svg class="ph-svg" viewBox="0 0 440 230" role="img" :aria-label="t('tools.phase.tabs.binary')">
                <rect v-if="binaryView.shade" :x="binaryView.shade.x" :y="binaryView.shade.y" :width="binaryView.shade.w" :height="binaryView.shade.h" class="ph-shade" />
                <path v-if="binaryView.gPath" :d="binaryView.gPath" class="ph-curve" fill="none" />
                <line v-if="binaryView.tangent" :x1="binaryView.tangent.x1" :y1="binaryView.tangent.y1" :x2="binaryView.tangent.x2" :y2="binaryView.tangent.y2" class="ph-tangent" />
                <circle v-for="(dot, index) in binaryView.binodalDots" :key="`b${index}`" :cx="dot.x" :cy="dot.y" r="4.5" class="ph-binodal" />
                <circle v-for="(dot, index) in binaryView.spinodalDots" :key="`s${index}`" :cx="dot.x" :cy="dot.y" r="3.5" class="ph-spinodal" />
              </svg>
              <figcaption class="hy-note">{{ t("tools.phase.gCaption") }}</figcaption>
            </figure>
            <figure class="ph-figure">
              <svg class="ph-svg" viewBox="0 0 440 230" role="img" :aria-label="t('tools.phase.tCaption')">
                <path v-for="(d, index) in binaryView.txPaths" :key="index" :d="d" :class="index < 2 ? 'ph-spinodal-line' : 'ph-binodal-line'" fill="none" />
                <line v-if="binaryView.currentTY !== null" x1="40" :y1="binaryView.currentTY" x2="420" :y2="binaryView.currentTY" class="ph-current" />
              </svg>
              <figcaption class="hy-note">{{ t("tools.phase.tCaption") }}</figcaption>
            </figure>
          </div>
          <dl id="phase-binary-out" class="hy-kv ph-kv">
            <dt>χ = Ω/(RT)</dt>
            <dd><span id="phase-chi" class="hy-code">{{ binaryView.chiText }}</span></dd>
            <dt>{{ t("tools.phase.outputs.tc") }}</dt>
            <dd><span id="phase-tc" class="hy-code">{{ binaryView.tcText }}</span> K</dd>
            <dt>{{ t("tools.phase.outputs.spinodal") }}</dt>
            <dd><span id="phase-sp1" class="hy-code">{{ binaryView.sp1 }}</span> <span id="phase-sp2" class="hy-code">{{ binaryView.sp2 }}</span></dd>
            <dt>{{ t("tools.phase.outputs.binodal") }}</dt>
            <dd><span id="phase-b1" class="hy-code">{{ binaryView.b1 }}</span> <span id="phase-b2" class="hy-code">{{ binaryView.b2 }}</span></dd>
            <dt>{{ t("tools.phase.outputs.status") }}</dt>
            <dd>
              <span id="phase-status" class="ph-badge" :class="binaryView.statusKey === 'twoPhase' ? 'ph-badge--gap' : 'ph-badge--ok'">
                {{ t(`tools.phase.${binaryView.statusKey}`) }}
              </span>
            </dd>
          </dl>
          <p class="hy-note">{{ t("tools.phase.binaryNote") }}</p>
        </template>
      </template>

      <template v-else>
        <div class="hy-form-row">
          <div class="hy-field hy-field--plain"><label for="phase-tomega">Ω（J/mol）</label><input id="phase-tomega" v-model="tOmega" class="hy-input ph-mono" type="text" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="phase-ttemp">T（K）</label><input id="phase-ttemp" v-model="tTemp" class="hy-input ph-mono" type="text" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="phase-tx1">x₁</label><input id="phase-tx1" v-model="tx1Input" class="hy-input ph-mono" type="text" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="phase-tx2">x₂</label><input id="phase-tx2" v-model="tx2Input" class="hy-input ph-mono" type="text" autocomplete="off" spellcheck="false" /></div>
        </div>
        <p v-if="ternaryView.error" id="phase-terror" class="hy-error" role="alert">{{ ternaryView.error }}</p>
        <template v-else>
          <div class="ph-layout">
            <svg class="ph-svg ph-tri" viewBox="0 0 420 350" role="img" :aria-label="t('tools.phase.tabs.ternary')">
              <polygon :points="`${TRI_A.x},${TRI_A.y} ${TRI_B.x},${TRI_B.y} ${TRI_C.x},${TRI_C.y}`" class="ph-tri-frame" />
              <line v-for="line in gridLines" :key="line.key" :x1="line.x1" :y1="line.y1" :x2="line.x2" :y2="line.y2" class="ph-tri-grid" />
              <circle v-for="dot in ternaryView.dots" :key="dot.key" :cx="dot.cx" :cy="dot.cy" r="3.6" :class="dot.stable ? 'ph-dot ph-dot--stable' : 'ph-dot ph-dot--unstable'" />
              <circle v-if="ternaryView.marker" :cx="ternaryView.marker.x" :cy="ternaryView.marker.y" r="6.5" class="ph-tri-marker" />
              <text :x="TRI_A.x" :y="TRI_A.y - 8" text-anchor="middle" class="ph-tri-label">x₁ = 1</text>
              <text :x="TRI_B.x + 2" :y="TRI_B.y + 18" text-anchor="start" class="ph-tri-label">x₂ = 1</text>
              <text :x="TRI_C.x - 2" :y="TRI_C.y + 18" text-anchor="end" class="ph-tri-label">x₃ = 1</text>
            </svg>
            <dl id="phase-ternary-out" class="hy-kv ph-kv">
              <dt>χ</dt>
              <dd><span id="phase-tchi" class="hy-code">{{ ternaryView.chiText }}</span></dd>
              <dt>x₃ = 1 − x₁ − x₂</dt>
              <dd><span id="phase-x3" class="hy-code">{{ ternaryView.x3Text }}</span></dd>
              <dt>g = G/RT</dt>
              <dd><span id="phase-g" class="hy-code">{{ ternaryView.gText }}</span></dd>
              <dt>H₁₁</dt>
              <dd><span id="phase-h11" class="hy-code">{{ ternaryView.h11 }}</span></dd>
              <dt>H₁₂</dt>
              <dd><span id="phase-h12" class="hy-code">{{ ternaryView.h12 }}</span></dd>
              <dt>H₂₂</dt>
              <dd><span id="phase-h22" class="hy-code">{{ ternaryView.h22 }}</span></dd>
              <dt>det H</dt>
              <dd><span id="phase-det" class="hy-code">{{ ternaryView.det }}</span></dd>
              <dt>{{ t("tools.phase.outputs.status") }}</dt>
              <dd>
                <span id="phase-tstatus" class="ph-badge" :class="ternaryView.statusKey === 'ternaryUnstable' ? 'ph-badge--gap' : 'ph-badge--ok'">
                  {{ t(`tools.phase.${ternaryView.statusKey}`) }}
                </span>
              </dd>
            </dl>
          </div>
          <p class="hy-note">{{ t("tools.phase.ternaryNote") }}</p>
        </template>
      </template>
    </section>
  </div>
</template>

<style scoped>
.ph-mono {
  font-family: var(--hy-mono);
}
.ph-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: flex-start;
}
.ph-figure {
  margin: 0;
  flex: 1 1 300px;
  min-width: 0;
}
.ph-svg {
  width: 100%;
  max-width: 440px;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
}
.ph-tri {
  max-width: 420px;
}
.ph-shade {
  fill: #dc2626;
  opacity: 0.12;
}
.ph-curve {
  stroke: var(--hy-accent);
  stroke-width: 2;
}
.ph-tangent {
  stroke: #d97706;
  stroke-width: 1.6;
  stroke-dasharray: 6 4;
}
.ph-binodal {
  fill: #d97706;
}
.ph-spinodal {
  fill: #dc2626;
}
.ph-spinodal-line {
  stroke: #dc2626;
  stroke-width: 1.3;
  stroke-dasharray: 4 3;
}
.ph-binodal-line {
  stroke: var(--hy-accent);
  stroke-width: 1.8;
}
.ph-current {
  stroke: #2563eb;
  stroke-width: 1.4;
  stroke-dasharray: 6 4;
}
.ph-kv {
  min-width: 230px;
  flex: 1 1 240px;
  margin-top: 4px;
}
.ph-badge {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 12px;
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.5;
}
.ph-badge--ok {
  background: var(--hy-add-bg);
  color: var(--hy-add-text);
}
.ph-badge--gap {
  background: var(--hy-danger-soft);
  color: var(--hy-danger);
}
.ph-tri-frame {
  fill: var(--hy-surface);
  stroke: var(--hy-border);
  stroke-width: 1.5;
}
.ph-tri-grid {
  stroke: var(--hy-border);
  stroke-width: 1;
  opacity: 0.7;
}
.ph-dot--stable {
  fill: var(--hy-accent);
  opacity: 0.75;
}
.ph-dot--unstable {
  fill: #dc2626;
  opacity: 0.75;
}
.ph-tri-marker {
  fill: #111827;
  stroke: #ffffff;
  stroke-width: 2;
}
.ph-tri-label {
  font-family: var(--hy-mono);
  font-size: 12px;
  fill: var(--hy-muted);
}
</style>
