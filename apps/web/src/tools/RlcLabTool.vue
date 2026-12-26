<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  resonanceParams,
  rlcAtFrequency,
  sweepRlc,
  type RlcInput,
  type RlcPoint,
  type RlcResonance,
  type RlcSweepResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

const rInput = ref("10");
const lInput = ref("10");
const cInput = ref("1");
const vInput = ref("10");
const ratioInput = ref("1");

function readNumber(text: string): number | null {
  const value = text.trim();
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function fmt(value: number, digits = 3): string {
  if (!Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

interface RlcView {
  error: string;
  sweep: RlcSweepResult | null;
  resonance: RlcResonance | null;
  point: RlcPoint | null;
  ratio: number;
}

const view = computed<RlcView>(() => {
  const empty: RlcView = { error: t("tools.rlc-lab.invalid"), sweep: null, resonance: null, point: null, ratio: 1 };
  const resistance = readNumber(rInput.value);
  const inductance = readNumber(lInput.value);
  const capacitance = readNumber(cInput.value);
  const voltage = readNumber(vInput.value);
  const ratio = readNumber(ratioInput.value);
  if ([resistance, inductance, capacitance, voltage, ratio].some((v) => v === null)) return empty;
  if ((ratio as number) < 0.1 || (ratio as number) > 3) return empty;
  try {
    const input: RlcInput = {
      resistance: resistance as number,
      inductance: inductance as number,
      capacitance: capacitance as number,
      voltage: voltage as number,
    };
    const resonance = resonanceParams(input);
    const sweep = sweepRlc(input, 241, 2);
    const point = rlcAtFrequency(input, resonance.f0 * (ratio as number));
    return { error: "", sweep, resonance, point, ratio: ratio as number };
  } catch {
    return empty;
  }
});

const regimeLabel = computed(() => {
  const regime = view.value.resonance?.regime;
  return regime ? t(`tools.rlc-lab.regimes.${regime}`) : "—";
});

function onSlider(event: Event): void {
  const input = event.target as HTMLInputElement;
  ratioInput.value = Number(input.value).toFixed(2);
}

const MAG = { W: 520, H: 228, left: 52, right: 16, top: 14, bottom: 44 };
const VOLT = { W: 520, H: 214, left: 52, right: 16, top: 14, bottom: 44 };

const magPlot = computed(() => {
  const v = view.value;
  if (!v.sweep || !v.point) return null;
  const plotW = MAG.W - MAG.left - MAG.right;
  const plotH = MAG.H - MAG.top - MAG.bottom;
  const xOf = (r: number): number => MAG.left + ((Math.log10(r) + 2) / 4) * plotW;
  const yOf = (value: number): number => MAG.top + ((1.06 - value) / 1.06) * plotH;
  const path = v.sweep.points
    .map((p, i) => {
      const r = p.freq / v.sweep!.resonance.f0;
      return `${i === 0 ? "M" : "L"}${xOf(r).toFixed(2)},${yOf(Math.min(1.06, p.currentNorm)).toFixed(2)}`;
    })
    .join("");
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((value) => ({ value, y: yOf(value) }));
  const xTicks = [0.01, 0.1, 1, 10, 100].map((value) => ({ value, x: xOf(value), label: String(value) }));
  return {
    path,
    yTicks,
    xTicks,
    xOf,
    yOf,
    markerX: xOf(v.ratio),
    markerY: yOf(Math.min(1.06, v.point.currentNorm)),
    resX: xOf(1),
    plotW,
    plotH,
  };
});

const voltPlot = computed(() => {
  const v = view.value;
  if (!v.sweep || !v.point) return null;
  const plotW = VOLT.W - VOLT.left - VOLT.right;
  const plotH = VOLT.H - VOLT.top - VOLT.bottom;
  const all = v.sweep.points.flatMap((p) => [p.vCNorm, p.vLNorm]);
  const yMax = Math.max(1.1, ...all, v.point.vCNorm, v.point.vLNorm) * 1.08;
  const yOf = (value: number): number => VOLT.top + ((yMax - value) / yMax) * plotH;
  const xOf = (r: number): number => VOLT.left + ((Math.log10(r) + 2) / 4) * plotW;
  const makePath = (getter: (p: RlcPoint) => number): string =>
    v.sweep!.points
      .map((p, i) => {
        const r = p.freq / v.sweep!.resonance.f0;
        return `${i === 0 ? "M" : "L"}${xOf(r).toFixed(2)},${yOf(Math.min(yMax, getter(p))).toFixed(2)}`;
      })
      .join("");
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => yMax * f).map((value) => ({ value, y: yOf(value) }));
  const xTicks = [0.01, 0.1, 1, 10, 100].map((value) => ({ value, x: xOf(value), label: String(value) }));
  return {
    capPath: makePath((p) => p.vCNorm),
    indPath: makePath((p) => p.vLNorm),
    yTicks,
    xTicks,
    xOf,
    yOf,
    markerX: xOf(v.ratio),
    capMarkerY: yOf(v.point.vCNorm),
    indMarkerY: yOf(v.point.vLNorm),
    resX: xOf(1),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.rlc-lab.name") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.rlc-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="rlc-r">{{ t("tools.rlc-lab.fields.resistance") }}</label>
          <input id="rlc-r" v-model="rInput" class="hy-input rl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rlc-l">{{ t("tools.rlc-lab.fields.inductance") }}</label>
          <input id="rlc-l" v-model="lInput" class="hy-input rl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rlc-c">{{ t("tools.rlc-lab.fields.capacitance") }}</label>
          <input id="rlc-c" v-model="cInput" class="hy-input rl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rlc-v">{{ t("tools.rlc-lab.fields.voltage") }}</label>
          <input id="rlc-v" v-model="vInput" class="hy-input rl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rlc-ratio">{{ t("tools.rlc-lab.fields.ratio") }}</label>
          <input id="rlc-ratio" v-model="ratioInput" class="hy-input rl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="rlc-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.sweep && view.resonance && view.point && magPlot && voltPlot">
        <div class="rl-slider-row">
          <span class="hy-note">{{ t("tools.rlc-lab.labels.frequencyRatio") }}</span>
          <input
            id="rlc-ratio-range"
            class="rl-slider"
            type="range"
            min="0.1"
            max="3"
            step="0.01"
            :value="view.ratio"
            :aria-label="t('tools.rlc-lab.labels.frequencyRatio')"
            @input="onSlider"
          />
          <span class="hy-code">f / f0 = {{ fmt(view.ratio, 2) }}</span>
        </div>

        <div class="rl-layout">
          <div class="rl-charts">
            <div class="rl-chart-head">
              <span class="rl-sub">{{ t("tools.rlc-lab.labels.magChart") }}</span>
              <span class="hy-note">{{ t("tools.rlc-lab.labels.currentNorm") }} = {{ fmt(view.point.currentNorm, 4) }}</span>
            </div>
            <svg id="rlc-svg-mag" class="rl-svg" :viewBox="`0 0 ${MAG.W} ${MAG.H}`" role="img" :aria-label="t('tools.rlc-lab.labels.magChart')">
              <line v-for="(tick, i) in magPlot.yTicks" :key="`ry${i}`" :x1="MAG.left" :y1="tick.y" :x2="MAG.W - MAG.right" :y2="tick.y" class="rl-grid" />
              <line v-for="(tick, i) in magPlot.xTicks" :key="`rx${i}`" :x1="tick.x" :y1="MAG.top" :x2="tick.x" :y2="MAG.H - MAG.bottom" class="rl-grid" />
              <line :x1="magPlot.resX" :y1="MAG.top" :x2="magPlot.resX" :y2="MAG.H - MAG.bottom" class="rl-resline" />
              <line :x1="magPlot.markerX" :y1="MAG.top" :x2="magPlot.markerX" :y2="MAG.H - MAG.bottom" class="rl-marker" />
              <path :d="magPlot.path" class="rl-curve" fill="none" />
              <circle :cx="magPlot.markerX" :cy="magPlot.markerY" r="4.5" class="rl-dot" />
              <text v-for="(tick, i) in magPlot.yTicks" :key="`ryl${i}`" :x="MAG.left - 8" :y="tick.y + 4" class="rl-tick" text-anchor="end">{{ tick.value }}</text>
              <text v-for="(tick, i) in magPlot.xTicks" :key="`rxl${i}`" :x="tick.x" :y="MAG.H - 19" class="rl-tick" text-anchor="middle">{{ tick.label }}</text>
              <text :x="MAG.left + magPlot.plotW / 2" :y="MAG.H - 4" class="rl-ax" text-anchor="middle">{{ t("tools.rlc-lab.labels.axisRatio") }}</text>
              <text :x="14" :y="MAG.top + magPlot.plotH / 2" class="rl-ax" text-anchor="middle" :transform="`rotate(-90 14 ${MAG.top + magPlot.plotH / 2})`">{{ t("tools.rlc-lab.labels.axisCurrent") }}</text>
            </svg>

            <div class="rl-chart-head">
              <span class="rl-sub">{{ t("tools.rlc-lab.labels.voltChart") }}</span>
              <span class="rl-legend">
                <span class="rl-swatch rl-swatch--cap" />{{ t("tools.rlc-lab.labels.vC") }}
                <span class="rl-swatch rl-swatch--ind" />{{ t("tools.rlc-lab.labels.vL") }}
              </span>
            </div>
            <svg id="rlc-svg-volt" class="rl-svg" :viewBox="`0 0 ${VOLT.W} ${VOLT.H}`" role="img" :aria-label="t('tools.rlc-lab.labels.voltChart')">
              <line v-for="(tick, i) in voltPlot.yTicks" :key="`vy${i}`" :x1="VOLT.left" :y1="tick.y" :x2="VOLT.W - VOLT.right" :y2="tick.y" class="rl-grid" />
              <line v-for="(tick, i) in voltPlot.xTicks" :key="`vx${i}`" :x1="tick.x" :y1="VOLT.top" :x2="tick.x" :y2="VOLT.H - VOLT.bottom" class="rl-grid" />
              <line :x1="voltPlot.resX" :y1="VOLT.top" :x2="voltPlot.resX" :y2="VOLT.H - VOLT.bottom" class="rl-resline" />
              <line :x1="voltPlot.markerX" :y1="VOLT.top" :x2="voltPlot.markerX" :y2="VOLT.H - VOLT.bottom" class="rl-marker" />
              <path :d="voltPlot.capPath" class="rl-curve rl-curve--cap" fill="none" />
              <path :d="voltPlot.indPath" class="rl-curve rl-curve--ind" fill="none" />
              <circle :cx="voltPlot.markerX" :cy="voltPlot.capMarkerY" r="4.2" class="rl-dot rl-dot--cap" />
              <circle :cx="voltPlot.markerX" :cy="voltPlot.indMarkerY" r="4.2" class="rl-dot rl-dot--ind" />
              <text v-for="(tick, i) in voltPlot.yTicks" :key="`vyl${i}`" :x="VOLT.left - 8" :y="tick.y + 4" class="rl-tick" text-anchor="end">{{ fmt(tick.value, 1) }}</text>
              <text v-for="(tick, i) in voltPlot.xTicks" :key="`vxl${i}`" :x="tick.x" :y="VOLT.H - 19" class="rl-tick" text-anchor="middle">{{ tick.label }}</text>
              <text :x="VOLT.left + voltPlot.plotW / 2" :y="VOLT.H - 4" class="rl-ax" text-anchor="middle">{{ t("tools.rlc-lab.labels.axisRatio") }}</text>
              <text :x="14" :y="VOLT.top + voltPlot.plotH / 2" class="rl-ax" text-anchor="middle" :transform="`rotate(-90 14 ${VOLT.top + voltPlot.plotH / 2})`">{{ t("tools.rlc-lab.labels.axisVolt") }}</text>
            </svg>
          </div>

          <div class="rl-side">
            <h3 class="rl-sub">{{ t("tools.rlc-lab.labels.resonance") }}</h3>
            <dl class="hy-kv rl-kv">
              <dt>{{ t("tools.rlc-lab.labels.f0") }}</dt>
              <dd><span id="rlc-f0" class="hy-code">{{ fmt(view.resonance.f0, 2) }} Hz</span></dd>
              <dt>{{ t("tools.rlc-lab.labels.z0") }}</dt>
              <dd><span id="rlc-z0" class="hy-code">{{ fmt(view.resonance.z0, 2) }} Ω</span></dd>
              <dt>{{ t("tools.rlc-lab.labels.q") }}</dt>
              <dd><span id="rlc-q" class="hy-code">{{ fmt(view.resonance.q, 4) }}</span></dd>
              <dt>{{ t("tools.rlc-lab.labels.bandwidth") }}</dt>
              <dd><span id="rlc-bw" class="hy-code">{{ fmt(view.resonance.bandwidth, 2) }} Hz</span></dd>
              <dt>{{ t("tools.rlc-lab.labels.cutoffs") }}</dt>
              <dd><span id="rlc-cutoffs" class="hy-code">{{ fmt(view.resonance.fLow, 1) }} – {{ fmt(view.resonance.fHigh, 1) }} Hz</span></dd>
              <dt>{{ t("tools.rlc-lab.labels.zeta") }}</dt>
              <dd><span id="rlc-zeta" class="hy-code">{{ fmt(view.resonance.dampingRatio, 4) }}</span></dd>
              <dt>{{ t("tools.rlc-lab.labels.regime") }}</dt>
              <dd><span id="rlc-regime" class="hy-code">{{ regimeLabel }}</span></dd>
            </dl>

            <h3 class="rl-sub rl-sub--gap">{{ t("tools.rlc-lab.labels.selected") }}</h3>
            <dl class="hy-kv rl-kv">
              <dt>{{ t("tools.rlc-lab.labels.freq") }}</dt>
              <dd><span id="rlc-f" class="hy-code">{{ fmt(view.point.freq, 2) }} Hz</span></dd>
              <dt>{{ t("tools.rlc-lab.labels.impedance") }}</dt>
              <dd><span id="rlc-z" class="hy-code">{{ fmt(view.point.magZ, 3) }} Ω</span></dd>
              <dt>{{ t("tools.rlc-lab.labels.current") }}</dt>
              <dd><span id="rlc-current" class="hy-code">{{ fmt(view.point.current, 4) }} A</span></dd>
              <dt>{{ t("tools.rlc-lab.labels.phase") }}</dt>
              <dd><span id="rlc-phase" class="hy-code">{{ fmt(view.point.phaseDeg, 2) }}°</span></dd>
              <dt>{{ t("tools.rlc-lab.labels.vR") }}</dt>
              <dd><span id="rlc-vr" class="hy-code">{{ fmt(view.point.vR, 3) }} V</span></dd>
              <dt>{{ t("tools.rlc-lab.labels.vL") }}</dt>
              <dd><span id="rlc-vl" class="hy-code">{{ fmt(view.point.vL, 3) }} V</span></dd>
              <dt>{{ t("tools.rlc-lab.labels.vC") }}</dt>
              <dd><span id="rlc-vc" class="hy-code">{{ fmt(view.point.vC, 3) }} V</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.rlc-lab.notes.resonance", { q: fmt(view.resonance.q, 3) }) }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.rl-mono {
  font-family: var(--hy-mono);
}
.rl-slider-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin: 4px 0 10px;
}
.rl-slider {
  flex: 1 1 180px;
  max-width: 380px;
}
.rl-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.rl-charts {
  flex: 1 1 460px;
  min-width: 280px;
}
.rl-side {
  flex: 0 0 280px;
  min-width: 250px;
}
.rl-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 4px 0 5px;
}
.rl-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.rl-sub--gap {
  margin-top: 14px;
}
.rl-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.rl-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.rl-resline {
  stroke: var(--hy-muted);
  stroke-width: 1;
  stroke-dasharray: 2 4;
}
.rl-marker {
  stroke: #dc2626;
  stroke-width: 1.2;
  stroke-dasharray: 4 3;
}
.rl-curve {
  stroke: var(--hy-accent);
  stroke-width: 2;
  stroke-linejoin: round;
}
.rl-curve--cap {
  stroke: #d97706;
}
.rl-curve--ind {
  stroke: #2563eb;
}
.rl-dot {
  fill: var(--hy-accent);
  stroke: var(--hy-surface);
  stroke-width: 1.2;
}
.rl-dot--cap {
  fill: #d97706;
}
.rl-dot--ind {
  fill: #2563eb;
}
.rl-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.rl-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.rl-kv {
  min-width: 0;
  margin: 0;
}
.rl-kv dt,
.rl-kv dd {
  white-space: nowrap;
}
.rl-legend {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--hy-muted);
}
.rl-swatch {
  width: 12px;
  height: 4px;
  border-radius: 2px;
  display: inline-block;
}
.rl-swatch--cap {
  background: #d97706;
}
.rl-swatch--ind {
  background: #2563eb;
}
</style>
