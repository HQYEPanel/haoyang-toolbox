<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  solveAbsorber,
  type AbsorberInput,
  type AbsorberResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

interface AbPreset {
  key: "standard" | "high-liquid" | "lean" | "refractory";
  yin: string;
  rec: string;
  xin: string;
  m: string;
  gas: string;
  factor: string;
  kya: string;
  area: string;
}

const PRESETS: AbPreset[] = [
  { key: "standard", yin: "0.05", rec: "95", xin: "0", m: "1.2", gas: "500", factor: "1.5", kya: "300", area: "1.2" },
  { key: "high-liquid", yin: "0.05", rec: "95", xin: "0", m: "1.2", gas: "500", factor: "2.5", kya: "300", area: "1.2" },
  { key: "lean", yin: "0.01", rec: "90", xin: "0", m: "1.5", gas: "500", factor: "1.4", kya: "240", area: "1" },
  { key: "refractory", yin: "0.03", rec: "92", xin: "0.0005", m: "3", gas: "400", factor: "1.3", kya: "180", area: "1.2" },
];

const yinInput = ref(PRESETS[0]!.yin);
const recInput = ref(PRESETS[0]!.rec);
const xinInput = ref(PRESETS[0]!.xin);
const mInput = ref(PRESETS[0]!.m);
const gasInput = ref(PRESETS[0]!.gas);
const factorInput = ref(PRESETS[0]!.factor);
const kyaInput = ref(PRESETS[0]!.kya);
const areaInput = ref(PRESETS[0]!.area);

function applyPreset(p: AbPreset): void {
  yinInput.value = p.yin;
  recInput.value = p.rec;
  xinInput.value = p.xin;
  mInput.value = p.m;
  gasInput.value = p.gas;
  factorInput.value = p.factor;
  kyaInput.value = p.kya;
  areaInput.value = p.area;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.yin === yinInput.value.trim() &&
      p.rec === recInput.value.trim() &&
      p.xin === xinInput.value.trim() &&
      p.m === mInput.value.trim() &&
      p.gas === gasInput.value.trim() &&
      p.factor === factorInput.value.trim() &&
      p.kya === kyaInput.value.trim() &&
      p.area === areaInput.value.trim(),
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

const view = computed<{ result: AbsorberResult | null; error: string }>(() => {
  const nums = [
    readNumber(yinInput.value),
    readNumber(recInput.value),
    readNumber(xinInput.value),
    readNumber(mInput.value),
    readNumber(gasInput.value),
    readNumber(factorInput.value),
    readNumber(kyaInput.value),
    readNumber(areaInput.value),
  ];
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.absorber-lab.invalid") };
  try {
    const [yIn, recoveryPct, xIn, equilibriumSlope, gasFlowKmolH, liquidRatioFactor, massTransferKya, columnAreaM2] = nums as number[];
    const input: AbsorberInput = {
      yIn: yIn!,
      recoveryPct: recoveryPct!,
      xIn: xIn!,
      equilibriumSlope: equilibriumSlope!,
      gasFlowKmolH: gasFlowKmolH!,
      liquidRatioFactor: liquidRatioFactor!,
      massTransferKya: massTransferKya!,
      columnAreaM2: columnAreaM2!,
    };
    return { result: solveAbsorber(input), error: "" };
  } catch {
    return { result: null, error: t("tools.absorber-lab.invalid") };
  }
});

const XY = { W: 540, H: 280, left: 60, right: 18, top: 18, bottom: 42 };
const PROFILE = { W: 540, H: 268, left: 60, right: 20, top: 16, bottom: 42 };

const xyPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = XY.W - XY.left - XY.right;
  const plotH = XY.H - XY.top - XY.bottom;
  const xMax = Math.max(r.xOut, r.x1Star) * 1.12;
  const yMax = Math.max(r.input.yIn, r.input.equilibriumSlope * xMax) * 1.05;
  const xOf = (x: number): number => XY.left + (x / xMax) * plotW;
  const yOf = (y: number): number => XY.top + (1 - y / yMax) * plotH;
  const eqXEnd = Math.min(xMax, yMax / r.input.equilibriumSlope);
  const eqPath = `M${xOf(0).toFixed(2)},${yOf(0).toFixed(2)}L${xOf(eqXEnd).toFixed(2)},${yOf(r.input.equilibriumSlope * eqXEnd).toFixed(2)}`;
  const opPath = `M${xOf(r.input.xIn).toFixed(2)},${yOf(r.yOut).toFixed(2)}L${xOf(r.xOut).toFixed(2)},${yOf(r.input.yIn).toFixed(2)}`;
  return {
    eqPath,
    opPath,
    topTie: { x1: xOf(r.xOut), y1: yOf(r.input.yIn), x2: xOf(r.x1Star), y2: yOf(r.input.yIn) },
    bottomTie: { x1: xOf(r.input.xIn), y1: yOf(r.yOut), x2: xOf(r.yOut / r.input.equilibriumSlope), y2: yOf(r.yOut) },
    topPt: { x: xOf(r.xOut), y: yOf(r.input.yIn) },
    bottomPt: { x: xOf(r.input.xIn), y: yOf(r.yOut) },
    xTicks: niceTicks(0, xMax, 4).map((v) => ({ v, x: xOf(v) })),
    yTicks: niceTicks(0, yMax, 4).map((v) => ({ v, y: yOf(v) })),
    plotW,
    plotH,
  };
});

const profilePlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = PROFILE.W - PROFILE.left - PROFILE.right;
  const plotH = PROFILE.H - PROFILE.top - PROFILE.bottom;
  const xMax = r.input.yIn * 1.08;
  const Z = r.packingHeightM;
  const xOf = (y: number): number => PROFILE.left + (y / xMax) * plotW;
  const yOf = (z: number): number => PROFILE.top + (z / Z) * plotH;
  const gasPath = r.profile
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.y).toFixed(2)},${yOf(p.zM).toFixed(2)}`)
    .join("");
  const eqPath = r.profile
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.yStar).toFixed(2)},${yOf(p.zM).toFixed(2)}`)
    .join("");
  return {
    gasPath,
    eqPath,
    xTicks: niceTicks(0, xMax, 4).map((v) => ({ v, x: xOf(v) })),
    yTicks: [0, Z * 0.25, Z * 0.5, Z * 0.75, Z].map((v) => ({ v, y: yOf(v) })),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.absorber-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`ab-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.absorber-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.absorber-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="ab-yin">{{ t("tools.absorber-lab.fields.yIn") }}</label>
          <input id="ab-yin" v-model="yinInput" class="hy-input ab-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ab-rec">{{ t("tools.absorber-lab.fields.recoveryPct") }}</label>
          <input id="ab-rec" v-model="recInput" class="hy-input ab-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ab-xin">{{ t("tools.absorber-lab.fields.xIn") }}</label>
          <input id="ab-xin" v-model="xinInput" class="hy-input ab-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ab-m">{{ t("tools.absorber-lab.fields.equilibriumSlope") }}</label>
          <input id="ab-m" v-model="mInput" class="hy-input ab-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ab-gas">{{ t("tools.absorber-lab.fields.gasFlowKmolH") }}</label>
          <input id="ab-gas" v-model="gasInput" class="hy-input ab-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ab-factor">{{ t("tools.absorber-lab.fields.liquidRatioFactor") }}</label>
          <input id="ab-factor" v-model="factorInput" class="hy-input ab-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ab-kya">{{ t("tools.absorber-lab.fields.massTransferKya") }}</label>
          <input id="ab-kya" v-model="kyaInput" class="hy-input ab-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ab-area">{{ t("tools.absorber-lab.fields.columnAreaM2") }}</label>
          <input id="ab-area" v-model="areaInput" class="hy-input ab-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="ab-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && xyPlot && profilePlot">
        <div class="ab-layout">
          <div class="ab-main">
            <div class="ab-chart-head">
              <span class="ab-sub">{{ t("tools.absorber-lab.labels.chartXy") }}</span>
              <span class="ab-legend">
                <span><i class="ab-swatch ab-swatch--eq" />{{ t("tools.absorber-lab.labels.equilibriumLine") }}</span>
                <span><i class="ab-swatch ab-swatch--op" />{{ t("tools.absorber-lab.labels.operatingLine") }}</span>
              </span>
            </div>
            <svg id="ab-svg-xy" class="ab-svg" :viewBox="`0 0 ${XY.W} ${XY.H}`" role="img" :aria-label="t('tools.absorber-lab.labels.chartXy')">
              <line v-for="(tick, i) in xyPlot.yTicks" :key="`ay${i}`" :x1="XY.left" :y1="tick.y" :x2="XY.W - XY.right" :y2="tick.y" class="ab-grid" />
              <line v-for="(tick, i) in xyPlot.xTicks" :key="`ax${i}`" :x1="tick.x" :y1="XY.top" :x2="tick.x" :y2="XY.H - XY.bottom" class="ab-grid" />
              <line :x1="xyPlot.topTie.x1" :y1="xyPlot.topTie.y1" :x2="xyPlot.topTie.x2" :y2="xyPlot.topTie.y2" class="ab-tie" />
              <line :x1="xyPlot.bottomTie.x1" :y1="xyPlot.bottomTie.y1" :x2="xyPlot.bottomTie.x2" :y2="xyPlot.bottomTie.y2" class="ab-tie" />
              <path id="ab-eq" :d="xyPlot.eqPath" class="ab-curve ab-curve--eq" fill="none" />
              <path id="ab-op" :d="xyPlot.opPath" class="ab-curve ab-curve--op" fill="none" />
              <circle id="ab-pt-top" :cx="xyPlot.topPt.x" :cy="xyPlot.topPt.y" r="4.8" class="ab-dot ab-dot--op" />
              <circle id="ab-pt-bottom" :cx="xyPlot.bottomPt.x" :cy="xyPlot.bottomPt.y" r="4.8" class="ab-dot ab-dot--op" />
              <text v-for="(tick, i) in xyPlot.yTicks" :key="`ayl${i}`" :x="XY.left - 8" :y="tick.y + 4" class="ab-tick" text-anchor="end">{{ fmt(tick.v, 3) }}</text>
              <text v-for="(tick, i) in xyPlot.xTicks" :key="`axl${i}`" :x="tick.x" :y="XY.H - 20" class="ab-tick" text-anchor="middle">{{ fmt(tick.v, 3) }}</text>
              <text :x="XY.left + xyPlot.plotW / 2" :y="XY.H - 5" class="ab-ax" text-anchor="middle">{{ t("tools.absorber-lab.labels.axisX") }}</text>
              <text :x="14" :y="XY.top + xyPlot.plotH / 2" class="ab-ax" text-anchor="middle" :transform="`rotate(-90 14 ${XY.top + xyPlot.plotH / 2})`">{{ t("tools.absorber-lab.labels.axisY") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.absorber-lab.notes.xy") }}</p>

            <div class="ab-chart-head">
              <span class="ab-sub">{{ t("tools.absorber-lab.labels.chartProfile") }}</span>
              <span class="ab-legend">
                <span><i class="ab-swatch ab-swatch--gas" />{{ t("tools.absorber-lab.labels.gasCurve") }}</span>
                <span><i class="ab-swatch ab-swatch--eqdash" />{{ t("tools.absorber-lab.labels.eqCurve") }}</span>
              </span>
            </div>
            <svg id="ab-svg-profile" class="ab-svg" :viewBox="`0 0 ${PROFILE.W} ${PROFILE.H}`" role="img" :aria-label="t('tools.absorber-lab.labels.chartProfile')">
              <line v-for="(tick, i) in profilePlot.yTicks" :key="`py${i}`" :x1="PROFILE.left" :y1="tick.y" :x2="PROFILE.W - PROFILE.right" :y2="tick.y" class="ab-grid" />
              <line v-for="(tick, i) in profilePlot.xTicks" :key="`px${i}`" :x1="tick.x" :y1="PROFILE.top" :x2="tick.x" :y2="PROFILE.H - PROFILE.bottom" class="ab-grid" />
              <path id="ab-prof-eq" :d="profilePlot.eqPath" class="ab-curve ab-curve--eq ab-curve--dash" fill="none" />
              <path id="ab-prof-gas" :d="profilePlot.gasPath" class="ab-curve ab-curve--gas" fill="none" />
              <text v-for="(tick, i) in profilePlot.yTicks" :key="`pyl${i}`" :x="PROFILE.left - 8" :y="tick.y + 4" class="ab-tick" text-anchor="end">{{ fmt(tick.v, 2) }}</text>
              <text v-for="(tick, i) in profilePlot.xTicks" :key="`pxl${i}`" :x="tick.x" :y="PROFILE.H - 20" class="ab-tick" text-anchor="middle">{{ fmt(tick.v, 3) }}</text>
              <text :x="PROFILE.left + profilePlot.plotW / 2" :y="PROFILE.H - 5" class="ab-ax" text-anchor="middle">{{ t("tools.absorber-lab.labels.axisY") }}</text>
              <text :x="14" :y="PROFILE.top + profilePlot.plotH / 2" class="ab-ax" text-anchor="middle" :transform="`rotate(-90 14 ${PROFILE.top + profilePlot.plotH / 2})`">{{ t("tools.absorber-lab.labels.axisHeight") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.absorber-lab.notes.profile") }}</p>
          </div>

          <div class="ab-side">
            <h3 class="ab-sub">{{ t("tools.absorber-lab.labels.balanceGroup") }}</h3>
            <dl class="hy-kv ab-kv">
              <dt>{{ t("tools.absorber-lab.labels.yOut") }}</dt>
              <dd><span id="ab-y2" class="hy-code">{{ fmt(view.result.yOut, 5) }}</span></dd>
              <dt>{{ t("tools.absorber-lab.labels.xOut") }}</dt>
              <dd><span id="ab-x1" class="hy-code">{{ fmt(view.result.xOut, 5) }}</span></dd>
              <dt>{{ t("tools.absorber-lab.labels.lgMin") }}</dt>
              <dd><span id="ab-lgmin" class="hy-code">{{ fmt(view.result.lgMin, 4) }}</span></dd>
              <dt>{{ t("tools.absorber-lab.labels.lgActual") }}</dt>
              <dd><span id="ab-lg" class="hy-code">{{ fmt(view.result.lgActual, 4) }}</span></dd>
              <dt>{{ t("tools.absorber-lab.labels.liquidFlow") }}</dt>
              <dd><span id="ab-liquid" class="hy-code">{{ fmt(view.result.liquidFlowKmolH, 1) }} kmol/h</span></dd>
              <dt>{{ t("tools.absorber-lab.labels.absorptionFactor") }}</dt>
              <dd><span id="ab-a" class="hy-code">{{ fmt(view.result.absorptionFactor, 4) }}</span></dd>
            </dl>
            <h3 class="ab-sub">{{ t("tools.absorber-lab.labels.ntuGroup") }}</h3>
            <dl class="hy-kv ab-kv">
              <dt>{{ t("tools.absorber-lab.labels.dyIn") }}</dt>
              <dd><span id="ab-dyin" class="hy-code">{{ fmt(view.result.dyIn, 5) }}</span></dd>
              <dt>{{ t("tools.absorber-lab.labels.dyOut") }}</dt>
              <dd><span id="ab-dyout" class="hy-code">{{ fmt(view.result.dyOut, 5) }}</span></dd>
              <dt>{{ t("tools.absorber-lab.labels.dyLm") }}</dt>
              <dd><span id="ab-dylm" class="hy-code">{{ fmt(view.result.dyLm, 6) }}</span></dd>
              <dt>{{ t("tools.absorber-lab.labels.ntu") }}</dt>
              <dd><span id="ab-ntu" class="hy-code">{{ fmt(view.result.ntu, 3) }}</span></dd>
              <dt>{{ t("tools.absorber-lab.labels.nol") }}</dt>
              <dd><span id="ab-nol" class="hy-code">{{ fmt(view.result.ntuLiquid, 3) }}</span></dd>
              <dt>{{ t("tools.absorber-lab.labels.htu") }}</dt>
              <dd><span id="ab-htu" class="hy-code">{{ fmt(view.result.htuM, 4) }} m</span></dd>
              <dt>{{ t("tools.absorber-lab.labels.packingHeight") }}</dt>
              <dd><span id="ab-z" class="hy-code">{{ fmt(view.result.packingHeightM, 3) }} m</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.absorber-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.ab-mono {
  font-family: var(--hy-mono);
}
.ab-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.ab-main {
  flex: 1 1 460px;
  min-width: 280px;
}
.ab-side {
  flex: 0 0 262px;
  min-width: 228px;
}
.ab-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.ab-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.ab-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.ab-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.ab-tie {
  stroke: #9ca3af;
  stroke-width: 1.1;
  stroke-dasharray: 3 4;
}
.ab-curve {
  stroke-width: 2.3;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.ab-curve--eq {
  stroke: #d97706;
}
.ab-curve--dash {
  stroke-dasharray: 7 5;
  stroke-width: 2;
}
.ab-curve--op {
  stroke: #2563eb;
}
.ab-curve--gas {
  stroke: #2563eb;
}
.ab-dot {
  stroke: var(--hy-surface);
  stroke-width: 1.4;
}
.ab-dot--op {
  fill: #dc2626;
}
.ab-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.ab-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.ab-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.ab-swatch {
  display: inline-block;
  width: 12px;
  height: 3px;
  margin-right: 4px;
  vertical-align: middle;
  border-radius: 2px;
}
.ab-swatch--eq {
  background: #d97706;
}
.ab-swatch--op {
  background: #2563eb;
}
.ab-swatch--gas {
  background: #2563eb;
}
.ab-swatch--eqdash {
  background: repeating-linear-gradient(90deg, #d97706 0 4px, transparent 4px 7px);
}
.ab-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.ab-kv dt,
.ab-kv dd {
  white-space: nowrap;
}
</style>
