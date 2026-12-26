<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  OPTION_KINDS,
  blackScholes,
  optionProfile,
  type OptionInput,
  type OptionKind,
  type OptionProfilePoint,
  type OptionResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

const kind = ref<OptionKind>("call");
const spotInput = ref("100");
const strikeInput = ref("100");
const volInput = ref("0.2");
const rateInput = ref("0.05");
const divInput = ref("0");
const timeInput = ref("1");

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

interface OptionView {
  error: string;
  result: OptionResult | null;
  profile: OptionProfilePoint[] | null;
}

const view = computed<OptionView>(() => {
  const spot = readNumber(spotInput.value);
  const strike = readNumber(strikeInput.value);
  const volatility = readNumber(volInput.value);
  const rate = readNumber(rateInput.value);
  const dividendYield = readNumber(divInput.value);
  const timeYears = readNumber(timeInput.value);
  if ([spot, strike, volatility, rate, dividendYield, timeYears].some((v) => v === null)) {
    return { error: t("tools.option-lab.invalid"), result: null, profile: null };
  }
  try {
    const input: OptionInput = {
      spot: spot as number,
      strike: strike as number,
      volatility: volatility as number,
      rate: rate as number,
      dividendYield: dividendYield as number,
      timeYears: timeYears as number,
      kind: kind.value,
    };
    return { error: "", result: blackScholes(input), profile: optionProfile(input, 81, 0.5) };
  } catch {
    return { error: t("tools.option-lab.invalid"), result: null, profile: null };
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

const CH = { W: 580, H: 302, left: 56, right: 18, top: 16, bottom: 40 };

const chart = computed(() => {
  const v = view.value;
  if (!v.result || !v.profile) return null;
  const pts = v.profile;
  const minSpot = pts[0]!.spot;
  const maxSpot = pts[pts.length - 1]!.spot;
  let minY = Math.min(0, ...pts.map((p) => Math.min(p.price, p.payoff, p.profit)));
  let maxY = Math.max(0, ...pts.map((p) => Math.max(p.price, p.payoff, p.profit)));
  const pad = Math.max(0.5, (maxY - minY) * 0.1);
  minY -= pad;
  maxY += pad;
  const plotW = CH.W - CH.left - CH.right;
  const plotH = CH.H - CH.top - CH.bottom;
  const xOf = (s: number): number => CH.left + ((s - minSpot) / (maxSpot - minSpot)) * plotW;
  const yOf = (val: number): number => CH.top + ((maxY - val) / (maxY - minY)) * plotH;
  const makePath = (getter: (p: OptionProfilePoint) => number): string =>
    pts.map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.spot).toFixed(2)},${yOf(getter(p)).toFixed(2)}`).join("");
  const pricePath = makePath((p) => p.price);
  const payoffPath = makePath((p) => p.payoff);
  const profitPath = makePath((p) => p.profit);
  const zeroY = yOf(0);
  const strikeX = xOf(v.result.input.strike);
  const markerX = xOf(v.result.input.spot);
  const markerY = yOf(v.result.price);
  return {
    pricePath,
    payoffPath,
    profitPath,
    zeroY,
    strikeX,
    markerX,
    markerY,
    yMin: minY,
    yMax: maxY,
    xTicks: niceTicks(minSpot, maxSpot, 4).map((value) => ({ value, x: xOf(value) })),
    yTicks: niceTicks(minY, maxY, 4).map((value) => ({ value, y: yOf(value) })),
    plotW,
    plotH,
    profitText: `${fmt(v.result.input.spot, 2)} / ${fmt(v.result.price, 4)}`,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.option-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="item in OPTION_KINDS"
            :id="`option-kind-${item}`"
            :key="item"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': kind === item }"
            @click="kind = item"
          >
            {{ t(`tools.option-lab.kinds.${item}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.option-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="option-spot">{{ t("tools.option-lab.fields.spot") }}</label>
          <input id="option-spot" v-model="spotInput" class="hy-input op-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="option-strike">{{ t("tools.option-lab.fields.strike") }}</label>
          <input id="option-strike" v-model="strikeInput" class="hy-input op-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="option-vol">{{ t("tools.option-lab.fields.volatility") }}</label>
          <input id="option-vol" v-model="volInput" class="hy-input op-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="option-rate">{{ t("tools.option-lab.fields.rate") }}</label>
          <input id="option-rate" v-model="rateInput" class="hy-input op-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="option-div">{{ t("tools.option-lab.fields.dividend") }}</label>
          <input id="option-div" v-model="divInput" class="hy-input op-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="option-t">{{ t("tools.option-lab.fields.time") }}</label>
          <input id="option-t" v-model="timeInput" class="hy-input op-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="option-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && chart">
        <div class="op-layout">
          <div class="op-main">
            <div class="op-chart-head">
              <span class="op-sub">{{ t("tools.option-lab.labels.chart") }}</span>
              <span class="op-legend">
                <span><i class="op-swatch op-swatch--price" />{{ t("tools.option-lab.labels.priceCurve") }}</span>
                <span><i class="op-swatch op-swatch--payoff" />{{ t("tools.option-lab.labels.payoffLine") }}</span>
                <span><i class="op-swatch op-swatch--profit" />{{ t("tools.option-lab.labels.profitLine") }}</span>
              </span>
            </div>
            <svg id="option-svg" class="op-svg" :viewBox="`0 0 ${CH.W} ${CH.H}`" role="img" :aria-label="t('tools.option-lab.labels.chart')">
              <line v-for="(tick, i) in chart.yTicks" :key="`oy${i}`" :x1="CH.left" :y1="tick.y" :x2="CH.W - CH.right" :y2="tick.y" class="op-grid" />
              <line v-for="(tick, i) in chart.xTicks" :key="`ox${i}`" :x1="tick.x" :y1="CH.top" :x2="tick.x" :y2="CH.H - CH.bottom" class="op-grid" />
              <line :x1="CH.left" :y1="chart.zeroY" :x2="CH.W - CH.right" :y2="chart.zeroY" class="op-zero" />
              <line :x1="chart.strikeX" :y1="CH.top" :x2="chart.strikeX" :y2="CH.H - CH.bottom" class="op-strike" />
              <line :x1="chart.markerX" :y1="CH.top" :x2="chart.markerX" :y2="CH.H - CH.bottom" class="op-markerline" />
              <path :d="chart.payoffPath" class="op-curve op-curve--payoff" fill="none" />
              <path :d="chart.profitPath" class="op-curve op-curve--profit" fill="none" />
              <path :d="chart.pricePath" class="op-curve op-curve--price" fill="none" />
              <circle :cx="chart.markerX" :cy="chart.markerY" r="5" class="op-dot" />
              <text :x="chart.markerX + 8" :y="Math.max(CH.top + 10, chart.markerY - 8)" class="op-marker-label">{{ chart.profitText }}</text>
              <text :x="chart.strikeX" :y="CH.top - 4" class="op-strike-label" text-anchor="middle">K</text>
              <text v-for="(tick, i) in chart.yTicks" :key="`oyl${i}`" :x="CH.left - 8" :y="tick.y + 4" class="op-tick" text-anchor="end">{{ fmt(tick.value, 1) }}</text>
              <text v-for="(tick, i) in chart.xTicks" :key="`oxl${i}`" :x="tick.x" :y="CH.H - 18" class="op-tick" text-anchor="middle">{{ fmt(tick.value, 1) }}</text>
              <text :x="CH.left + chart.plotW / 2" :y="CH.H - 4" class="op-ax" text-anchor="middle">{{ t("tools.option-lab.labels.axisSpot") }}</text>
              <text :x="14" :y="CH.top + chart.plotH / 2" class="op-ax" text-anchor="middle" :transform="`rotate(-90 14 ${CH.top + chart.plotH / 2})`">{{ t("tools.option-lab.labels.axisValue") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.option-lab.notes.chart") }}</p>
          </div>

          <div class="op-side">
            <h3 class="op-sub">{{ t("tools.option-lab.labels.priceGroup") }}</h3>
            <dl class="hy-kv op-kv">
              <dt>{{ t("tools.option-lab.labels.price") }}</dt>
              <dd><span id="option-price" class="hy-code">{{ fmt(view.result.price, 4) }}</span></dd>
              <dt>{{ t("tools.option-lab.labels.intrinsic") }}</dt>
              <dd><span id="option-intrinsic" class="hy-code">{{ fmt(view.result.intrinsic, 4) }}</span></dd>
              <dt>{{ t("tools.option-lab.labels.timeValue") }}</dt>
              <dd><span id="option-timevalue" class="hy-code">{{ fmt(view.result.timeValue, 4) }}</span></dd>
              <dt>{{ t("tools.option-lab.labels.d1") }}</dt>
              <dd><span id="option-d1" class="hy-code">{{ fmt(view.result.d1, 4) }}</span></dd>
              <dt>{{ t("tools.option-lab.labels.d2") }}</dt>
              <dd><span id="option-d2" class="hy-code">{{ fmt(view.result.d2, 4) }}</span></dd>
              <dt>{{ t("tools.option-lab.labels.probabilityItm") }}</dt>
              <dd><span id="option-probitm" class="hy-code">{{ fmt(view.result.probabilityItm * 100, 2) }} %</span></dd>
              <dt>{{ t("tools.option-lab.labels.breakeven") }}</dt>
              <dd><span id="option-breakeven" class="hy-code">{{ fmt(view.result.breakeven, 3) }}</span></dd>
            </dl>

            <h3 class="op-sub op-sub--gap">{{ t("tools.option-lab.labels.greeks") }}</h3>
            <dl class="hy-kv op-kv">
              <dt>Delta</dt>
              <dd><span id="option-delta" class="hy-code">{{ fmt(view.result.delta, 4) }}</span></dd>
              <dt>Gamma</dt>
              <dd><span id="option-gamma" class="hy-code">{{ fmt(view.result.gamma, 5) }}</span></dd>
              <dt>{{ t("tools.option-lab.labels.vegaPct") }}</dt>
              <dd><span id="option-vega" class="hy-code">{{ fmt(view.result.vegaPerPct, 4) }}</span></dd>
              <dt>{{ t("tools.option-lab.labels.thetaDay") }}</dt>
              <dd><span id="option-theta" class="hy-code">{{ fmt(view.result.thetaPerDay, 4) }}</span></dd>
              <dt>{{ t("tools.option-lab.labels.rhoPct") }}</dt>
              <dd><span id="option-rho" class="hy-code">{{ fmt(view.result.rhoPerPct, 4) }}</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.option-lab.notes.greeks") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.op-mono {
  font-family: var(--hy-mono);
}
.op-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.op-main {
  flex: 1 1 460px;
  min-width: 280px;
}
.op-side {
  flex: 0 0 264px;
  min-width: 240px;
}
.op-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 5px 0 5px;
}
.op-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.op-sub--gap {
  margin-top: 12px;
}
.op-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.op-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.op-zero {
  stroke: var(--hy-muted);
  stroke-width: 1;
  stroke-dasharray: 4 3;
}
.op-strike {
  stroke: #94a3b8;
  stroke-width: 1;
  stroke-dasharray: 5 4;
}
.op-markerline {
  stroke: #dc2626;
  stroke-width: 1;
  stroke-dasharray: 2 4;
}
.op-curve {
  stroke-linejoin: round;
}
.op-curve--price {
  stroke: #2563eb;
  stroke-width: 2.4;
}
.op-curve--payoff {
  stroke: #64748b;
  stroke-width: 1.8;
  stroke-dasharray: 6 4;
}
.op-curve--profit {
  stroke: #d97706;
  stroke-width: 1.6;
  stroke-dasharray: 2 3;
}
.op-dot {
  fill: #dc2626;
  stroke: var(--hy-surface);
  stroke-width: 1.5;
}
.op-marker-label {
  font-size: 10.5px;
  font-weight: 700;
  fill: #b91c1c;
  font-family: var(--hy-mono);
}
.op-strike-label {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.op-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.op-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.op-kv {
  min-width: 0;
  margin: 0 0 6px;
}
.op-kv dt,
.op-kv dd {
  white-space: nowrap;
}
.op-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
}
.op-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.op-swatch {
  width: 14px;
  height: 4px;
  border-radius: 2px;
  display: inline-block;
}
.op-swatch--price {
  background: #2563eb;
}
.op-swatch--payoff {
  background: #64748b;
}
.op-swatch--profit {
  background: #d97706;
}
@media (max-width: 560px) {
  .op-layout {
    flex-direction: column;
  }
  .op-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
