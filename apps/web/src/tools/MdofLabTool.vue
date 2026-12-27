<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  solveMdof,
  type MdofInput,
  type MdofResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

interface MdPreset {
  key: "symmetric" | "asymmetric" | "softstory" | "near";
  m1: string;
  m2: string;
  k1: string;
  k2: string;
  zeta: string;
  u1: string;
  u2: string;
}

const PRESETS: MdPreset[] = [
  { key: "symmetric", m1: "100", m2: "100", k1: "20000", k2: "20000", zeta: "0.05", u1: "10", u2: "0" },
  { key: "asymmetric", m1: "120", m2: "80", k1: "25000", k2: "15000", zeta: "0.05", u1: "8", u2: "4" },
  { key: "softstory", m1: "100", m2: "100", k1: "30000", k2: "8000", zeta: "0.05", u1: "5", u2: "10" },
  { key: "near", m1: "100", m2: "140", k1: "18000", k2: "12000", zeta: "0.05", u1: "12", u2: "-6" },
];

const m1Input = ref(PRESETS[0]!.m1);
const m2Input = ref(PRESETS[0]!.m2);
const k1Input = ref(PRESETS[0]!.k1);
const k2Input = ref(PRESETS[0]!.k2);
const zetaInput = ref(PRESETS[0]!.zeta);
const u1Input = ref(PRESETS[0]!.u1);
const u2Input = ref(PRESETS[0]!.u2);

function applyPreset(p: MdPreset): void {
  m1Input.value = p.m1;
  m2Input.value = p.m2;
  k1Input.value = p.k1;
  k2Input.value = p.k2;
  zetaInput.value = p.zeta;
  u1Input.value = p.u1;
  u2Input.value = p.u2;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.m1 === m1Input.value.trim() &&
      p.m2 === m2Input.value.trim() &&
      p.k1 === k1Input.value.trim() &&
      p.k2 === k2Input.value.trim() &&
      p.zeta === zetaInput.value.trim() &&
      p.u1 === u1Input.value.trim() &&
      p.u2 === u2Input.value.trim(),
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

const view = computed<{ result: MdofResult | null; error: string }>(() => {
  const nums = [
    readNumber(m1Input.value),
    readNumber(m2Input.value),
    readNumber(k1Input.value),
    readNumber(k2Input.value),
    readNumber(zetaInput.value),
    readNumber(u1Input.value),
    readNumber(u2Input.value),
  ];
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.mdof-lab.invalid") };
  try {
    const [m1T, m2T, k1KnM, k2KnM, dampingRatio, u1InitMm, u2InitMm] = nums as number[];
    const input: MdofInput = {
      m1T: m1T!,
      m2T: m2T!,
      k1KnM: k1KnM!,
      k2KnM: k2KnM!,
      dampingRatio: dampingRatio!,
      u1InitMm: u1InitMm!,
      u2InitMm: u2InitMm!,
    };
    return { result: solveMdof(input), error: "" };
  } catch {
    return { result: null, error: t("tools.mdof-lab.invalid") };
  }
});

const HIST = { W: 540, H: 300, left: 58, right: 18, top: 18, bottom: 42 };
const MODES = { W: 540, H: 236 };

const histPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = HIST.W - HIST.left - HIST.right;
  const plotH = HIST.H - HIST.top - HIST.bottom;
  let lo = 0;
  let hi = 0;
  for (const p of r.points) {
    lo = Math.min(lo, p.u1Mm, p.u2Mm);
    hi = Math.max(hi, p.u1Mm, p.u2Mm);
  }
  const pad = Math.max(0.5, (hi - lo) * 0.08);
  lo -= pad;
  hi += pad;
  const xOf = (tS: number): number => HIST.left + (tS / r.durationS) * plotW;
  const yOf = (u: number): number => HIST.top + ((hi - u) / (hi - lo)) * plotH;
  const u1Path = r.points.map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.tS).toFixed(2)},${yOf(p.u1Mm).toFixed(2)}`).join("");
  const u2Path = r.points.map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.tS).toFixed(2)},${yOf(p.u2Mm).toFixed(2)}`).join("");
  return {
    u1Path,
    u2Path,
    zeroY: yOf(0),
    xTicks: niceTicks(0, r.durationS, 4).map((v) => ({ v, x: xOf(v) })),
    yTicks: niceTicks(lo, hi, 4).map((v) => ({ v, y: yOf(v) })),
    plotW,
    plotH,
  };
});

const modesPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const baseY = 200;
  const floor1Y = 148;
  const floor2Y = 96;
  const topY = 70;
  return r.modes.map((mode, idx) => {
    const cx = idx === 0 ? 148 : 392;
    const maxAbs = Math.max(Math.abs(mode.shape[0]), Math.abs(mode.shape[1]));
    const scale = 36 / maxAbs;
    const off1 = mode.shape[0] * scale;
    const off2 = mode.shape[1] * scale;
    const p0 = { x: cx, y: baseY };
    const p1 = { x: cx + off1, y: floor1Y };
    const p2 = { x: cx + off2, y: floor2Y };
    return {
      index: idx + 1,
      whole: `M${p0.x.toFixed(2)},${p0.y.toFixed(2)}L${p1.x.toFixed(2)},${p1.y.toFixed(2)}L${p2.x.toFixed(2)},${p2.y.toFixed(2)}`,
      floors: [p1, p2],
      base: { x1: cx - 66, x2: cx + 66, y: baseY },
      frame: { x: cx, y1: topY, y2: baseY },
      cx,
      mode,
    };
  });
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.mdof-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`md-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.mdof-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.mdof-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="md-m1">{{ t("tools.mdof-lab.fields.m1T") }}</label>
          <input id="md-m1" v-model="m1Input" class="hy-input md-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="md-m2">{{ t("tools.mdof-lab.fields.m2T") }}</label>
          <input id="md-m2" v-model="m2Input" class="hy-input md-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="md-k1">{{ t("tools.mdof-lab.fields.k1KnM") }}</label>
          <input id="md-k1" v-model="k1Input" class="hy-input md-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="md-k2">{{ t("tools.mdof-lab.fields.k2KnM") }}</label>
          <input id="md-k2" v-model="k2Input" class="hy-input md-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="md-zeta">{{ t("tools.mdof-lab.fields.dampingRatio") }}</label>
          <input id="md-zeta" v-model="zetaInput" class="hy-input md-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="md-u1">{{ t("tools.mdof-lab.fields.u1InitMm") }}</label>
          <input id="md-u1" v-model="u1Input" class="hy-input md-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="md-u2">{{ t("tools.mdof-lab.fields.u2InitMm") }}</label>
          <input id="md-u2" v-model="u2Input" class="hy-input md-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="md-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && histPlot && modesPlot">
        <div class="md-layout">
          <div class="md-main">
            <div class="md-chart-head">
              <span class="md-sub">{{ t("tools.mdof-lab.labels.chartHist") }}</span>
              <span class="md-legend">
                <span><i class="md-swatch md-swatch--u1" />{{ t("tools.mdof-lab.labels.floor1") }}</span>
                <span><i class="md-swatch md-swatch--u2" />{{ t("tools.mdof-lab.labels.floor2") }}</span>
              </span>
            </div>
            <svg id="md-svg-hist" class="md-svg" :viewBox="`0 0 ${HIST.W} ${HIST.H}`" role="img" :aria-label="t('tools.mdof-lab.labels.chartHist')">
              <line v-for="(tick, i) in histPlot.yTicks" :key="`hy${i}`" :x1="HIST.left" :y1="tick.y" :x2="HIST.W - HIST.right" :y2="tick.y" class="md-grid" />
              <line v-for="(tick, i) in histPlot.xTicks" :key="`hx${i}`" :x1="tick.x" :y1="HIST.top" :x2="tick.x" :y2="HIST.H - HIST.bottom" class="md-grid" />
              <line :x1="HIST.left" :y1="histPlot.zeroY" :x2="HIST.W - HIST.right" :y2="histPlot.zeroY" class="md-zero" />
              <path id="md-curve-u1" :d="histPlot.u1Path" class="md-curve md-curve--u1" fill="none" />
              <path id="md-curve-u2" :d="histPlot.u2Path" class="md-curve md-curve--u2" fill="none" />
              <text v-for="(tick, i) in histPlot.yTicks" :key="`hyl${i}`" :x="HIST.left - 8" :y="tick.y + 4" class="md-tick" text-anchor="end">{{ fmt(tick.v, 1) }}</text>
              <text v-for="(tick, i) in histPlot.xTicks" :key="`hxl${i}`" :x="tick.x" :y="HIST.H - 20" class="md-tick" text-anchor="middle">{{ fmt(tick.v, 2) }}</text>
              <text :x="HIST.left + histPlot.plotW / 2" :y="HIST.H - 5" class="md-ax" text-anchor="middle">{{ t("tools.mdof-lab.labels.axisTime") }}</text>
              <text :x="14" :y="HIST.top + histPlot.plotH / 2" class="md-ax" text-anchor="middle" :transform="`rotate(-90 14 ${HIST.top + histPlot.plotH / 2})`">{{ t("tools.mdof-lab.labels.axisDisp") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.mdof-lab.notes.hist") }}</p>

            <div class="md-chart-head">
              <span class="md-sub">{{ t("tools.mdof-lab.labels.chartModes") }}</span>
              <span class="md-legend">
                <span><i class="md-swatch md-swatch--shape" />{{ t("tools.mdof-lab.labels.modeShape") }}</span>
              </span>
            </div>
            <svg id="md-svg-modes" class="md-svg" :viewBox="`0 0 ${MODES.W} ${MODES.H}`" role="img" :aria-label="t('tools.mdof-lab.labels.chartModes')">
              <g v-for="mp in modesPlot" :key="`mode${mp.index}`">
                <line :x1="mp.frame.x" :y1="mp.frame.y1" :x2="mp.frame.x" :y2="mp.frame.y2" class="md-frame" />
                <line :x1="mp.base.x1" :y1="mp.base.y" :x2="mp.base.x2" :y2="mp.base.y" class="md-base" />
                <line :x1="mp.cx - 72" :y1="mp.base.y + 11" :x2="mp.base.x2 + 6" :y2="mp.base.y + 11" class="md-frame" />
                <path :id="`md-mode-path-${mp.index}`" :d="mp.whole" class="md-mode-path" fill="none" />
                <circle v-for="(f, fi) in mp.floors" :key="`f${fi}`" :cx="f.x" :cy="f.y" r="5" class="md-mode-dot" />
              </g>
              <text x="148" y="226" class="md-mode-label" text-anchor="middle">{{ t("tools.mdof-lab.labels.modeLabel", { n: 1 }) }}</text>
              <text x="392" y="226" class="md-mode-label" text-anchor="middle">{{ t("tools.mdof-lab.labels.modeLabel", { n: 2 }) }}</text>
            </svg>
            <div class="md-mode-caps">
              <span id="md-mode1-cap">{{ t("tools.mdof-lab.labels.modeCap", { n: 1, f: fmt(view.result.modes[0].freqHz, 3) }) }}</span>
              <span id="md-mode2-cap">{{ t("tools.mdof-lab.labels.modeCap", { n: 2, f: fmt(view.result.modes[1].freqHz, 3) }) }}</span>
            </div>
            <p class="hy-note">{{ t("tools.mdof-lab.notes.modes") }}</p>
          </div>

          <div class="md-side">
            <h3 class="md-sub">{{ t("tools.mdof-lab.labels.modeGroup", { n: 1 }) }}</h3>
            <dl class="hy-kv md-kv">
              <dt>{{ t("tools.mdof-lab.labels.omega") }}</dt>
              <dd><span id="md-w1" class="hy-code">{{ fmt(view.result.modes[0].omegaRadS, 3) }} rad/s</span></dd>
              <dt>{{ t("tools.mdof-lab.labels.freq") }}</dt>
              <dd><span id="md-f1" class="hy-code">{{ fmt(view.result.modes[0].freqHz, 4) }} Hz</span></dd>
              <dt>{{ t("tools.mdof-lab.labels.period") }}</dt>
              <dd><span id="md-t1" class="hy-code">{{ fmt(view.result.modes[0].periodS, 4) }} s</span></dd>
              <dt>{{ t("tools.mdof-lab.labels.shape") }}</dt>
              <dd><span id="md-shape1" class="hy-code">1 : {{ fmt(view.result.modes[0].shape[1], 4) }}</span></dd>
              <dt>{{ t("tools.mdof-lab.labels.effMass") }}</dt>
              <dd><span id="md-eff1" class="hy-code">{{ fmt(view.result.modes[0].effectiveMassPct, 2) }}%</span></dd>
            </dl>
            <h3 class="md-sub">{{ t("tools.mdof-lab.labels.modeGroup", { n: 2 }) }}</h3>
            <dl class="hy-kv md-kv">
              <dt>{{ t("tools.mdof-lab.labels.omega") }}</dt>
              <dd><span id="md-w2" class="hy-code">{{ fmt(view.result.modes[1].omegaRadS, 3) }} rad/s</span></dd>
              <dt>{{ t("tools.mdof-lab.labels.freq") }}</dt>
              <dd><span id="md-f2" class="hy-code">{{ fmt(view.result.modes[1].freqHz, 4) }} Hz</span></dd>
              <dt>{{ t("tools.mdof-lab.labels.period") }}</dt>
              <dd><span id="md-t2" class="hy-code">{{ fmt(view.result.modes[1].periodS, 4) }} s</span></dd>
              <dt>{{ t("tools.mdof-lab.labels.shape") }}</dt>
              <dd><span id="md-shape2" class="hy-code">1 : {{ fmt(view.result.modes[1].shape[1], 4) }}</span></dd>
              <dt>{{ t("tools.mdof-lab.labels.effMass") }}</dt>
              <dd><span id="md-eff2" class="hy-code">{{ fmt(view.result.modes[1].effectiveMassPct, 2) }}%</span></dd>
            </dl>
            <h3 class="md-sub">{{ t("tools.mdof-lab.labels.responseGroup") }}</h3>
            <dl class="hy-kv md-kv">
              <dt>{{ t("tools.mdof-lab.labels.maxU1") }}</dt>
              <dd><span id="md-maxu1" class="hy-code">{{ fmt(view.result.maxAbsU1Mm, 3) }} mm</span></dd>
              <dt>{{ t("tools.mdof-lab.labels.maxU2") }}</dt>
              <dd><span id="md-maxu2" class="hy-code">{{ fmt(view.result.maxAbsU2Mm, 3) }} mm</span></dd>
              <dt>{{ t("tools.mdof-lab.labels.maxDrift") }}</dt>
              <dd><span id="md-maxdrift" class="hy-code">{{ fmt(view.result.maxAbsDriftMm, 3) }} mm</span></dd>
              <dt>{{ t("tools.mdof-lab.labels.maxShear") }}</dt>
              <dd><span id="md-maxshear" class="hy-code">{{ fmt(view.result.maxAbsBaseShearKn, 2) }} kN</span></dd>
              <dt>{{ t("tools.mdof-lab.labels.duration") }}</dt>
              <dd><span id="md-dur" class="hy-code">{{ fmt(view.result.durationS, 3) }} s</span></dd>
              <dt>{{ t("tools.mdof-lab.labels.totalMass") }}</dt>
              <dd><span id="md-mass" class="hy-code">{{ fmt(view.result.totalMassT, 1) }} t</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.mdof-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.md-mono {
  font-family: var(--hy-mono);
}
.md-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.md-main {
  flex: 1 1 460px;
  min-width: 280px;
}
.md-side {
  flex: 0 0 256px;
  min-width: 224px;
}
.md-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.md-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.md-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.md-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.md-zero {
  stroke: #9ca3af;
  stroke-width: 1.1;
  stroke-dasharray: 4 4;
}
.md-curve {
  stroke-width: 2.2;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.md-curve--u1 {
  stroke: #2563eb;
}
.md-curve--u2 {
  stroke: #dc2626;
}
.md-frame {
  stroke: #9ca3af;
  stroke-width: 1.2;
  stroke-dasharray: 4 4;
}
.md-base {
  stroke: #44403c;
  stroke-width: 2.6;
  stroke-linecap: round;
}
.md-mode-path {
  stroke: #7c3aed;
  stroke-width: 2.6;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.md-mode-dot {
  fill: #7c3aed;
  stroke: var(--hy-surface);
  stroke-width: 1.3;
}
.md-mode-label {
  font-size: 12px;
  fill: var(--hy-muted);
  font-weight: 600;
}
.md-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.md-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.md-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.md-swatch {
  display: inline-block;
  width: 12px;
  height: 3px;
  margin-right: 4px;
  vertical-align: middle;
  border-radius: 2px;
}
.md-swatch--u1 {
  background: #2563eb;
}
.md-swatch--u2 {
  background: #dc2626;
}
.md-swatch--shape {
  background: #7c3aed;
}
.md-mode-caps {
  display: flex;
  justify-content: space-around;
  gap: 12px;
  font-size: 12px;
  color: var(--hy-muted);
  margin: 6px 0 2px;
}
.md-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.md-kv dt,
.md-kv dd {
  white-space: nowrap;
}
</style>
