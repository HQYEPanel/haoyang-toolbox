<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { simulateGenetics, type GeneticsResult } from "@haoyang/science-tools";

const { t } = useI18n();

const p0Input = ref("0.2");
const wAAInput = ref("0.8");
const wAaInput = ref("1");
const waaInput = ref("0.6");
const generationsInput = ref("150");
const neInput = ref("0");
const seedInput = ref("42");

interface GenPreset {
  key: "overdominance" | "neutral-drift" | "recessive-lethal" | "directional";
  p0: string;
  wAA: string;
  wAa: string;
  waa: string;
  generations: string;
  ne: string;
  seed: string;
}

const PRESETS: GenPreset[] = [
  { key: "overdominance", p0: "0.2", wAA: "0.8", wAa: "1", waa: "0.6", generations: "150", ne: "0", seed: "42" },
  { key: "neutral-drift", p0: "0.5", wAA: "1", wAa: "1", waa: "1", generations: "100", ne: "50", seed: "42" },
  { key: "recessive-lethal", p0: "0.5", wAA: "1", wAa: "1", waa: "0", generations: "100", ne: "0", seed: "42" },
  { key: "directional", p0: "0.5", wAA: "1", wAa: "0.95", waa: "0.8", generations: "80", ne: "0", seed: "42" },
];

function applyPreset(preset: GenPreset): void {
  p0Input.value = preset.p0;
  wAAInput.value = preset.wAA;
  wAaInput.value = preset.wAa;
  waaInput.value = preset.waa;
  generationsInput.value = preset.generations;
  neInput.value = preset.ne;
  seedInput.value = preset.seed;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.p0 === p0Input.value.trim() &&
      p.wAA === wAAInput.value.trim() &&
      p.wAa === wAaInput.value.trim() &&
      p.waa === waaInput.value.trim() &&
      p.generations === generationsInput.value.trim() &&
      p.ne === neInput.value.trim() &&
      p.seed === seedInput.value.trim(),
  );
  return match?.key ?? "";
});

function readNumber(text: string): number | null {
  const value = text.trim();
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function fmt(value: number, digits = 4): string {
  if (!Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

function pct(value: number): string {
  return `${fmt(value * 100, 1)} %`;
}

const view = computed<{ error: string; result: GeneticsResult | null }>(() => {
  const p0 = readNumber(p0Input.value);
  const wAA = readNumber(wAAInput.value);
  const wAa = readNumber(wAaInput.value);
  const waa = readNumber(waaInput.value);
  const generations = readNumber(generationsInput.value);
  const populationSize = readNumber(neInput.value);
  const seed = readNumber(seedInput.value);
  if ([p0, wAA, wAa, waa, generations, populationSize, seed].some((v) => v === null)) {
    return { error: t("tools.genetics-lab.invalid"), result: null };
  }
  try {
    const result = simulateGenetics({
      initialP: p0 as number,
      generations: generations as number,
      fitnessAA: wAA as number,
      fitnessAa: wAa as number,
      fitnessaa: waa as number,
      populationSize: populationSize as number,
      seed: seed as number,
    });
    return { error: "", result };
  } catch {
    return { error: t("tools.genetics-lab.invalid"), result: null };
  }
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

const CH = { W: 580, H: 302, left: 52, right: 18, top: 18, bottom: 40 };

const chart = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const gens = r.input.generations;
  const plotW = CH.W - CH.left - CH.right;
  const plotH = CH.H - CH.top - CH.bottom;
  const xOf = (g: number): number => CH.left + (g / gens) * plotW;
  const yOf = (p: number): number => CH.top + (1 - p) * plotH;
  const actualPath = r.points
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.generation).toFixed(2)},${yOf(p.p).toFixed(2)}`)
    .join("");
  const expectedPath = r.points
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.generation).toFixed(2)},${yOf(p.expectedP).toFixed(2)}`)
    .join("");
  const last = r.points[r.points.length - 1]!;
  const xTickRaw = niceTicks(0, gens, 5);
  return {
    actualPath,
    expectedPath,
    finalX: xOf(last.generation),
    finalY: yOf(last.p),
    xTicks: xTickRaw.map((value) => ({ value, x: xOf(value) })),
    yTicks: [0, 0.25, 0.5, 0.75, 1].map((value) => ({ value, y: yOf(value) })),
    plotW,
    plotH,
  };
});

const fixedText = computed(() => {
  const r = view.value.result;
  if (!r) return "—";
  if (!r.fixed) return t("tools.genetics-lab.labels.notFixed");
  return t("tools.genetics-lab.labels.fixedAt", { gen: r.fixedAt ?? 0, p: fmt(r.finalP, 4) });
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.genetics-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`gen-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.genetics-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.genetics-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="gen-p0">{{ t("tools.genetics-lab.fields.initialP") }}</label>
          <input id="gen-p0" v-model="p0Input" class="hy-input gn-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="gen-wAA">{{ t("tools.genetics-lab.fields.fitnessAA") }}</label>
          <input id="gen-wAA" v-model="wAAInput" class="hy-input gn-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="gen-wAa">{{ t("tools.genetics-lab.fields.fitnessAa") }}</label>
          <input id="gen-wAa" v-model="wAaInput" class="hy-input gn-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="gen-waa">{{ t("tools.genetics-lab.fields.fitnessaa") }}</label>
          <input id="gen-waa" v-model="waaInput" class="hy-input gn-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="gen-generations">{{ t("tools.genetics-lab.fields.generations") }}</label>
          <input id="gen-generations" v-model="generationsInput" class="hy-input gn-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="gen-ne">{{ t("tools.genetics-lab.fields.populationSize") }}</label>
          <input id="gen-ne" v-model="neInput" class="hy-input gn-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="gen-seed">{{ t("tools.genetics-lab.fields.seed") }}</label>
          <input id="gen-seed" v-model="seedInput" class="hy-input gn-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="gen-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && chart">
        <div class="gn-layout">
          <div class="gn-main">
            <div class="gn-chart-head">
              <span class="gn-sub">{{ t("tools.genetics-lab.labels.chart") }}</span>
              <span class="gn-legend">
                <span><i class="gn-swatch gn-swatch--actual" />{{ t("tools.genetics-lab.labels.actualPath") }}</span>
                <span><i class="gn-swatch gn-swatch--expected" />{{ t("tools.genetics-lab.labels.expectedPath") }}</span>
              </span>
            </div>
            <svg id="gen-svg" class="gn-svg" :viewBox="`0 0 ${CH.W} ${CH.H}`" role="img" :aria-label="t('tools.genetics-lab.labels.chart')">
              <line v-for="(tick, i) in chart.yTicks" :key="`gy${i}`" :x1="CH.left" :y1="tick.y" :x2="CH.W - CH.right" :y2="tick.y" class="gn-grid" />
              <line v-for="(tick, i) in chart.xTicks" :key="`gx${i}`" :x1="tick.x" :y1="CH.top" :x2="tick.x" :y2="CH.H - CH.bottom" class="gn-grid" />
              <line :x1="CH.left" :y1="CH.top" :x2="CH.W - CH.right" :y2="CH.top" class="gn-boundary" />
              <line :x1="CH.left" :y1="CH.H - CH.bottom" :x2="CH.W - CH.right" :y2="CH.H - CH.bottom" class="gn-boundary" />
              <path :d="chart.expectedPath" class="gn-curve gn-curve--expected" fill="none" />
              <path :d="chart.actualPath" class="gn-curve gn-curve--actual" fill="none" />
              <circle :cx="chart.finalX" :cy="chart.finalY" r="4.8" class="gn-dot" />
              <text v-for="(tick, i) in chart.yTicks" :key="`gyl${i}`" :x="CH.left - 8" :y="tick.y + 4" class="gn-tick" text-anchor="end">{{ tick.value }}</text>
              <text v-for="(tick, i) in chart.xTicks" :key="`gxl${i}`" :x="tick.x" :y="CH.H - 18" class="gn-tick" text-anchor="middle">{{ fmt(tick.value, 0) }}</text>
              <text :x="CH.left + chart.plotW / 2" :y="CH.H - 4" class="gn-ax" text-anchor="middle">{{ t("tools.genetics-lab.labels.axisGeneration") }}</text>
              <text :x="14" :y="CH.top + chart.plotH / 2" class="gn-ax" text-anchor="middle" :transform="`rotate(-90 14 ${CH.top + chart.plotH / 2})`">{{ t("tools.genetics-lab.labels.axisP") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.genetics-lab.notes.chart") }}</p>
          </div>

          <div class="gn-side">
            <h3 class="gn-sub">{{ t("tools.genetics-lab.labels.readouts") }}</h3>
            <dl class="hy-kv gn-kv">
              <dt>{{ t("tools.genetics-lab.labels.finalP") }}</dt>
              <dd><span id="gen-final-p" class="hy-code">{{ fmt(view.result.finalP, 4) }}</span></dd>
              <dt>{{ t("tools.genetics-lab.labels.expectedP") }}</dt>
              <dd><span id="gen-expected-p" class="hy-code">{{ fmt(view.result.deterministicFinalP, 4) }}</span></dd>
              <dt>{{ t("tools.genetics-lab.labels.finalQ") }}</dt>
              <dd><span id="gen-final-q" class="hy-code">{{ fmt(view.result.finalQ, 4) }}</span></dd>
              <dt>{{ t("tools.genetics-lab.labels.meanFitness") }}</dt>
              <dd><span id="gen-mean-w" class="hy-code">{{ fmt(view.result.finalMeanFitness, 4) }}</span></dd>
              <dt>{{ t("tools.genetics-lab.labels.heterozygosity") }}</dt>
              <dd><span id="gen-hetero" class="hy-code">{{ fmt(view.result.finalHeterozygosity, 4) }}</span></dd>
              <dt>{{ t("tools.genetics-lab.labels.initialDelta") }}</dt>
              <dd><span id="gen-delta" class="hy-code">{{ fmt(view.result.initialDeltaP, 4) }}</span></dd>
              <dt>{{ t("tools.genetics-lab.labels.fixedStatus") }}</dt>
              <dd><span id="gen-fixed" class="hy-code">{{ fixedText }}</span></dd>
            </dl>

            <h3 class="gn-sub gn-sub--gap">{{ t("tools.genetics-lab.labels.genotypes") }}</h3>
            <div class="gn-bar" role="img" :aria-label="t('tools.genetics-lab.labels.genotypes')">
              <span class="gn-seg gn-seg--AA" :style="{ width: `${view.result.finalGenotype.AA * 100}%` }" />
              <span class="gn-seg gn-seg--Aa" :style="{ width: `${view.result.finalGenotype.Aa * 100}%` }" />
              <span class="gn-seg gn-seg--aa" :style="{ width: `${view.result.finalGenotype.aa * 100}%` }" />
            </div>
            <dl class="hy-kv gn-kv">
              <dt>{{ t("tools.genetics-lab.labels.genotypeAA") }}</dt>
              <dd><span id="gen-freq-AA" class="hy-code">{{ pct(view.result.finalGenotype.AA) }}</span></dd>
              <dt>{{ t("tools.genetics-lab.labels.genotypeAa") }}</dt>
              <dd><span id="gen-freq-Aa" class="hy-code">{{ pct(view.result.finalGenotype.Aa) }}</span></dd>
              <dt>{{ t("tools.genetics-lab.labels.genotypeaa") }}</dt>
              <dd><span id="gen-freq-aa" class="hy-code">{{ pct(view.result.finalGenotype.aa) }}</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.genetics-lab.notes.drift") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.gn-mono {
  font-family: var(--hy-mono);
}
.gn-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.gn-main {
  flex: 1 1 460px;
  min-width: 280px;
}
.gn-side {
  flex: 0 0 268px;
  min-width: 240px;
}
.gn-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 5px 0 5px;
}
.gn-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.gn-sub--gap {
  margin-top: 12px;
}
.gn-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.gn-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.gn-boundary {
  stroke: #94a3b8;
  stroke-width: 0.9;
  stroke-dasharray: 5 4;
}
.gn-curve {
  stroke-linejoin: round;
}
.gn-curve--actual {
  stroke: #2563eb;
  stroke-width: 2.4;
}
.gn-curve--expected {
  stroke: #d97706;
  stroke-width: 1.8;
  stroke-dasharray: 6 4;
}
.gn-dot {
  fill: #2563eb;
  stroke: var(--hy-surface);
  stroke-width: 1.6;
}
.gn-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.gn-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.gn-kv {
  min-width: 0;
  margin: 0 0 6px;
}
.gn-kv dt,
.gn-kv dd {
  white-space: nowrap;
}
.gn-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
}
.gn-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.gn-swatch {
  width: 16px;
  height: 0;
  border-top: 2px solid #2563eb;
  display: inline-block;
}
.gn-swatch--expected {
  border-top: 2px dashed #d97706;
}
.gn-bar {
  display: flex;
  width: 100%;
  height: 22px;
  border-radius: 6px;
  overflow: hidden;
  border: 1px solid var(--hy-border);
  margin: 4px 0 8px;
  background: var(--hy-surface-2);
}
.gn-seg {
  display: block;
  height: 100%;
  min-width: 0;
}
.gn-seg--AA {
  background: #2563eb;
}
.gn-seg--Aa {
  background: #d97706;
}
.gn-seg--aa {
  background: #059669;
}
@media (max-width: 560px) {
  .gn-layout {
    flex-direction: column;
  }
  .gn-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
