<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  DIGITAL_MOD_MODES,
  solveDigitalMod,
  type DigitalModInput,
  type DigitalModMode,
  type DigitalModResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

const mode = ref<DigitalModMode>("bpsk");
const ebN0Input = ref("4");
const seedInput = ref("20261227");

interface DmPreset {
  key: "bpsk4" | "qpsk6" | "8psk8" | "16qam10";
  mode: DigitalModMode;
  eb: string;
}

const PRESETS: DmPreset[] = [
  { key: "bpsk4", mode: "bpsk", eb: "4" },
  { key: "qpsk6", mode: "qpsk", eb: "6" },
  { key: "8psk8", mode: "8psk", eb: "8" },
  { key: "16qam10", mode: "16qam", eb: "10" },
];

function applyPreset(preset: DmPreset): void {
  mode.value = preset.mode;
  ebN0Input.value = preset.eb;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) => p.mode === mode.value && p.eb === ebN0Input.value.trim(),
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

function fmtProb(value: number): string {
  if (!Number.isFinite(value)) return "—";
  if (value === 0) return "0";
  if (value < 1e-3) return value.toExponential(2);
  return value.toFixed(5);
}

interface DmView {
  error: string;
  result: DigitalModResult | null;
}

const view = computed<DmView>(() => {
  const eb = readNumber(ebN0Input.value);
  const seed = readNumber(seedInput.value);
  if (eb === null || seed === null) {
    return { error: t("tools.digitalmod-lab.invalid"), result: null };
  }
  const input: DigitalModInput = { mode: mode.value, ebN0Db: eb, seed };
  try {
    return { error: "", result: solveDigitalMod(input) };
  } catch {
    return { error: t("tools.digitalmod-lab.invalid"), result: null };
  }
});

const CONST = { W: 560, H: 330, cx: 280, cy: 165, R: 138 };
const EYE = { W: 560, H: 196, left: 46, right: 14, top: 12, bottom: 34 };

const constPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  let maxAbs = 1;
  for (const p of r.received) maxAbs = Math.max(maxAbs, Math.abs(p.i), Math.abs(p.q));
  const domain = Math.max(1.15, maxAbs * 1.06);
  const scale = CONST.R / domain;
  const xOf = (v: number): number => CONST.cx + v * scale;
  const yOf = (v: number): number => CONST.cy - v * scale;
  const dots = r.received.map((p) => ({
    x: xOf(p.i),
    y: yOf(p.q),
    err: !p.correct,
  }));
  const ideals = r.points.map((p) => ({ x: xOf(p.i), y: yOf(p.q), index: p.index }));
  const unitR = scale;
  return { dots, ideals, unitR, domain };
});

function buildEye(segments: number[][]): { paths: string[]; zeroY: number; yTicks: { y: number; label: string }[] } | null {
  if (segments.length === 0) return null;
  let minV = Infinity;
  let maxV = -Infinity;
  for (const seg of segments) {
    for (const v of seg) {
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
    }
  }
  const span = Math.max(1e-6, maxV - minV);
  minV -= span * 0.1;
  maxV += span * 0.1;
  const plotW = EYE.W - EYE.left - EYE.right;
  const plotH = EYE.H - EYE.top - EYE.bottom;
  const xOf = (idx: number, len: number): number => EYE.left + (idx / (len - 1)) * plotW;
  const yOf = (v: number): number => EYE.top + ((maxV - v) / (maxV - minV)) * plotH;
  const paths: string[] = [];
  for (const seg of segments) {
    let d = "";
    seg.forEach((v, idx) => {
      d += `${idx === 0 ? "M" : "L"}${xOf(idx, seg.length).toFixed(2)},${yOf(v).toFixed(2)}`;
    });
    paths.push(d);
  }
  const zeroY = yOf(0);
  const labels: [number, string][] = [
    [minV, fmt(minV, 2)],
    [0, "0"],
    [maxV, fmt(maxV, 2)],
  ];
  const yTicks = labels
    .filter(([v], i, arr) => arr.findIndex(([w]) => Math.abs(w - v) < (maxV - minV) * 0.08) === i)
    .map(([v, label]) => ({ y: yOf(v), label }));
  return { paths, zeroY, yTicks };
}

const eyePlotI = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  return buildEye(r.eyeI);
});

const eyePlotQ = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  return buildEye(r.eyeQ);
});

const eyeXLabels = ["-1T", "-0.5T", "0", "+0.5T", "+1T"];
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.digitalmod-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`dm-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.digitalmod-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.digitalmod-lab.hint") }}</p>

      <div class="dm-mode-row">
        <span class="dm-mode-title">{{ t("tools.digitalmod-lab.labels.mode") }}</span>
        <button
          v-for="item in DIGITAL_MOD_MODES"
          :id="`dm-mode-${item}`"
          :key="item"
          type="button"
          class="hy-chip hy-chip--btn"
          :class="{ 'hy-chip--active': mode === item }"
          @click="mode = item"
        >
          {{ t(`tools.digitalmod-lab.modes.${item}`) }}
        </button>
      </div>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="dm-ebn0">{{ t("tools.digitalmod-lab.fields.ebN0Db") }}</label>
          <input id="dm-ebn0" v-model="ebN0Input" class="hy-input dm-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="dm-seed">{{ t("tools.digitalmod-lab.fields.seed") }}</label>
          <input id="dm-seed" v-model="seedInput" class="hy-input dm-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="dm-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && constPlot && eyePlotI && eyePlotQ">
        <div class="dm-layout">
          <div class="dm-main">
            <div class="dm-chart-head">
              <span class="dm-sub">{{ t("tools.digitalmod-lab.labels.chartConstellation") }}</span>
              <span class="dm-legend">
                <span><i class="dm-dot-legend dm-dot-legend--ideal" />{{ t("tools.digitalmod-lab.labels.ideal") }}</span>
                <span><i class="dm-dot-legend dm-dot-legend--ok" />{{ t("tools.digitalmod-lab.labels.received") }}</span>
                <span><i class="dm-dot-legend dm-dot-legend--err" />{{ t("tools.digitalmod-lab.labels.error") }}</span>
              </span>
            </div>
            <svg id="dm-svg-const" class="dm-svg" :viewBox="`0 0 ${CONST.W} ${CONST.H}`" role="img" :aria-label="t('tools.digitalmod-lab.labels.chartConstellation')">
              <line :x1="CONST.cx - CONST.R" :y1="CONST.cy" :x2="CONST.cx + CONST.R" :y2="CONST.cy" class="dm-axis" />
              <line :x1="CONST.cx" :y1="CONST.cy - CONST.R" :x2="CONST.cx" :y2="CONST.cy + CONST.R" class="dm-axis" />
              <circle :cx="CONST.cx" :cy="CONST.cy" :r="constPlot.unitR" class="dm-unit-circle" />
              <circle :cx="CONST.cx" :cy="CONST.cy" :r="constPlot.unitR / 2" class="dm-unit-circle dm-unit-circle--inner" />
              <g class="dm-dots">
                <circle
                  v-for="(p, i) in constPlot.dots"
                  :key="`d${i}`"
                  :cx="p.x"
                  :cy="p.y"
                  r="1.9"
                  class="dm-dot"
                  :class="{ 'dm-dot--err': p.err }"
                />
              </g>
              <circle
                v-for="p in constPlot.ideals"
                :key="`ideal${p.index}`"
                :cx="p.x"
                :cy="p.y"
                r="5"
                class="dm-ideal"
              />
              <text :x="CONST.cx + CONST.R + 6" :y="CONST.cy + 4" class="dm-ax" text-anchor="start">I</text>
              <text :x="CONST.cx + 5" :y="CONST.cy - CONST.R - 4" class="dm-ax" text-anchor="start">Q</text>
              <text :x="CONST.W - 16" :y="CONST.H - 12" class="dm-scale" text-anchor="end">{{ t("tools.digitalmod-lab.labels.constAxes", { max: fmt(constPlot.domain, 2) }) }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.digitalmod-lab.notes.constellation") }}</p>

            <div class="dm-chart-head">
              <span class="dm-sub">{{ t("tools.digitalmod-lab.labels.chartEyeI") }}</span>
              <span class="dm-legend">
                <span><i class="dm-swatch dm-swatch--i" />{{ t("tools.digitalmod-lab.labels.eyeI") }}</span>
              </span>
            </div>
            <svg id="dm-svg-eye-i" class="dm-svg" :viewBox="`0 0 ${EYE.W} ${EYE.H}`" role="img" :aria-label="t('tools.digitalmod-lab.labels.chartEyeI')">
              <line :x1="EYE.left" :y1="eyePlotI.zeroY" :x2="EYE.W - EYE.right" :y2="eyePlotI.zeroY" class="dm-zero" />
              <path v-for="(d, i) in eyePlotI.paths" :key="`ei${i}`" :d="d" class="dm-eye-line dm-eye-line--i" fill="none" />
              <line v-for="(frac, i) in [0, 0.25, 0.5, 0.75, 1]" :key="`eig${i}`" :x1="EYE.left + frac * (EYE.W - EYE.left - EYE.right)" :y1="EYE.top" :x2="EYE.left + frac * (EYE.W - EYE.left - EYE.right)" :y2="EYE.H - EYE.bottom" class="dm-eye-grid" />
              <text v-for="(label, i) in eyeXLabels" :key="`eil${i}`" :x="EYE.left + (i / 4) * (EYE.W - EYE.left - EYE.right)" :y="EYE.H - 16" class="dm-tick" text-anchor="middle">{{ label }}</text>
              <text v-for="(tick, i) in eyePlotI.yTicks" :key="`eiy${i}`" :x="EYE.left - 6" :y="tick.y + 3" class="dm-tick" text-anchor="end">{{ tick.label }}</text>
              <text :x="EYE.left + (EYE.W - EYE.left - EYE.right) / 2" :y="EYE.H - 3" class="dm-ax" text-anchor="middle">{{ t("tools.digitalmod-lab.labels.axisEye") }}</text>
            </svg>

            <div class="dm-chart-head">
              <span class="dm-sub">{{ t("tools.digitalmod-lab.labels.chartEyeQ") }}</span>
              <span class="dm-legend">
                <span><i class="dm-swatch dm-swatch--q" />{{ t("tools.digitalmod-lab.labels.eyeQ") }}</span>
              </span>
            </div>
            <svg id="dm-svg-eye-q" class="dm-svg" :viewBox="`0 0 ${EYE.W} ${EYE.H}`" role="img" :aria-label="t('tools.digitalmod-lab.labels.chartEyeQ')">
              <line :x1="EYE.left" :y1="eyePlotQ.zeroY" :x2="EYE.W - EYE.right" :y2="eyePlotQ.zeroY" class="dm-zero" />
              <path v-for="(d, i) in eyePlotQ.paths" :key="`eq${i}`" :d="d" class="dm-eye-line dm-eye-line--q" fill="none" />
              <line v-for="(frac, i) in [0, 0.25, 0.5, 0.75, 1]" :key="`eqg${i}`" :x1="EYE.left + frac * (EYE.W - EYE.left - EYE.right)" :y1="EYE.top" :x2="EYE.left + frac * (EYE.W - EYE.left - EYE.right)" :y2="EYE.H - EYE.bottom" class="dm-eye-grid" />
              <text v-for="(label, i) in eyeXLabels" :key="`eql${i}`" :x="EYE.left + (i / 4) * (EYE.W - EYE.left - EYE.right)" :y="EYE.H - 16" class="dm-tick" text-anchor="middle">{{ label }}</text>
              <text v-for="(tick, i) in eyePlotQ.yTicks" :key="`eqy${i}`" :x="EYE.left - 6" :y="tick.y + 3" class="dm-tick" text-anchor="end">{{ tick.label }}</text>
              <text :x="EYE.left + (EYE.W - EYE.left - EYE.right) / 2" :y="EYE.H - 3" class="dm-ax" text-anchor="middle">{{ t("tools.digitalmod-lab.labels.axisEye") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.digitalmod-lab.notes.eye") }}</p>
          </div>

          <div class="dm-side">
            <h3 class="dm-sub">{{ t("tools.digitalmod-lab.labels.theory") }}</h3>
            <dl class="hy-kv dm-kv">
              <dt>{{ t("tools.digitalmod-lab.labels.style") }}</dt>
              <dd><span id="dm-style" class="hy-code">{{ t(`tools.digitalmod-lab.modes.${view.result.mode}`) }}</span></dd>
              <dt>{{ t("tools.digitalmod-lab.labels.esn0") }}</dt>
              <dd><span id="dm-esn0" class="hy-code">{{ fmt(view.result.esN0Db, 2) }} dB</span></dd>
              <dt>{{ t("tools.digitalmod-lab.labels.berTheory") }}</dt>
              <dd><span id="dm-ber-theory" class="hy-code">{{ fmtProb(view.result.berTheory) }}</span></dd>
              <dt>{{ t("tools.digitalmod-lab.labels.serTheory") }}</dt>
              <dd><span id="dm-ser-theory" class="hy-code">{{ fmtProb(view.result.serTheory) }}</span></dd>
              <dt>{{ t("tools.digitalmod-lab.labels.eff") }}</dt>
              <dd><span id="dm-eff" class="hy-code">{{ fmt(view.result.spectralEfficiency, 2) }} bit/s/Hz</span></dd>
            </dl>

            <h3 class="dm-sub">{{ t("tools.digitalmod-lab.labels.monteCarlo") }}</h3>
            <dl class="hy-kv dm-kv">
              <dt>{{ t("tools.digitalmod-lab.labels.bitErrors") }}</dt>
              <dd><span id="dm-bit-err" class="hy-code">{{ view.result.bitErrors }} / {{ view.result.symbolsTested * view.result.bitsPerSymbol }}</span></dd>
              <dt>{{ t("tools.digitalmod-lab.labels.symbolErrors") }}</dt>
              <dd><span id="dm-sym-err" class="hy-code">{{ view.result.symbolErrors }} / {{ view.result.symbolsTested }}</span></dd>
              <dt>{{ t("tools.digitalmod-lab.labels.berMeasured") }}</dt>
              <dd><span id="dm-ber-measured" class="hy-code">{{ fmtProb(view.result.berMeasured) }}</span></dd>
              <dt>{{ t("tools.digitalmod-lab.labels.serMeasured") }}</dt>
              <dd><span id="dm-ser-measured" class="hy-code">{{ fmtProb(view.result.serMeasured) }}</span></dd>
            </dl>

            <h3 class="dm-sub">{{ t("tools.digitalmod-lab.labels.evmGroup") }}</h3>
            <dl class="hy-kv dm-kv">
              <dt>{{ t("tools.digitalmod-lab.labels.evmRms") }}</dt>
              <dd><span id="dm-evm" class="hy-code">{{ fmt(view.result.evmRmsPct, 2) }}%</span></dd>
              <dt>{{ t("tools.digitalmod-lab.labels.evmTheory") }}</dt>
              <dd><span id="dm-evm-theory" class="hy-code">{{ fmt(view.result.evmTheoryPct, 2) }}%</span></dd>
              <dt>{{ t("tools.digitalmod-lab.labels.rolloff") }}</dt>
              <dd><span id="dm-rolloff" class="hy-code">{{ fmt(view.result.rolloff, 2) }}</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.digitalmod-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.dm-mono {
  font-family: var(--hy-mono);
}
.dm-mode-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin: 0 0 10px;
}
.dm-mode-title {
  font-size: 12.5px;
  color: var(--hy-muted);
  margin-right: 2px;
}
.dm-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.dm-main {
  flex: 1 1 470px;
  min-width: 280px;
}
.dm-side {
  flex: 0 0 244px;
  min-width: 220px;
}
.dm-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.dm-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.dm-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.dm-axis {
  stroke: #94a3b8;
  stroke-width: 1;
}
.dm-unit-circle {
  fill: none;
  stroke: #cbd5e1;
  stroke-width: 0.8;
  stroke-dasharray: 4 3;
}
.dm-unit-circle--inner {
  stroke-dasharray: 2 4;
  opacity: 0.6;
}
.dm-dot {
  fill: #2563eb;
  opacity: 0.55;
}
.dm-dot--err {
  fill: #dc2626;
  opacity: 0.95;
}
.dm-ideal {
  fill: none;
  stroke: #0f172a;
  stroke-width: 1.6;
}
.dm-ax {
  font-size: 11px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.dm-scale {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.dm-eye-line {
  stroke-width: 0.9;
  opacity: 0.28;
}
.dm-eye-line--i {
  stroke: #2563eb;
}
.dm-eye-line--q {
  stroke: #d97706;
}
.dm-zero {
  stroke: #64748b;
  stroke-width: 1;
  stroke-dasharray: 4 3;
}
.dm-eye-grid {
  stroke: var(--hy-border);
  stroke-width: 0.6;
}
.dm-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.dm-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
}
.dm-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.dm-dot-legend {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
}
.dm-dot-legend--ideal {
  border: 1.5px solid #0f172a;
  background: transparent;
}
.dm-dot-legend--ok {
  background: #2563eb;
}
.dm-dot-legend--err {
  background: #dc2626;
}
.dm-swatch {
  width: 14px;
  height: 4px;
  border-radius: 2px;
  display: inline-block;
}
.dm-swatch--i {
  background: #2563eb;
}
.dm-swatch--q {
  background: #d97706;
}
.dm-kv {
  min-width: 0;
  margin: 0 0 10px;
}
.dm-kv dt,
.dm-kv dd {
  white-space: nowrap;
}
@media (max-width: 560px) {
  .dm-layout {
    flex-direction: column;
  }
  .dm-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
