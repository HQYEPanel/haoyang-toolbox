<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  OLIGOPOLY_MODES,
  solveOligopoly,
  type OligopolyInput,
  type OligopolyMode,
  type OligopolyResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

const mode = ref<OligopolyMode>("cournot");
const firmsInput = ref("3");
const aInput = ref("100");
const bInput = ref("1");
const cInput = ref("20");

interface OlPreset {
  key: "triopoly" | "duopoly" | "stackelberg" | "cartel";
  mode: OligopolyMode;
  n: string;
  a: string;
  b: string;
  c: string;
}

const PRESETS: OlPreset[] = [
  { key: "triopoly", mode: "cournot", n: "3", a: "100", b: "1", c: "20" },
  { key: "duopoly", mode: "cournot", n: "2", a: "100", b: "1", c: "20" },
  { key: "stackelberg", mode: "stackelberg", n: "3", a: "100", b: "1", c: "20" },
  { key: "cartel", mode: "cartel", n: "2", a: "100", b: "1", c: "20" },
];

function applyPreset(preset: OlPreset): void {
  mode.value = preset.mode;
  firmsInput.value = preset.n;
  aInput.value = preset.a;
  bInput.value = preset.b;
  cInput.value = preset.c;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.mode === mode.value &&
      p.n === firmsInput.value.trim() &&
      p.a === aInput.value.trim() &&
      p.b === bInput.value.trim() &&
      p.c === cInput.value.trim(),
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

interface OlView {
  error: string;
  result: OligopolyResult | null;
}

const view = computed<OlView>(() => {
  const n = readNumber(firmsInput.value);
  const a = readNumber(aInput.value);
  const b = readNumber(bInput.value);
  const c = readNumber(cInput.value);
  if ([n, a, b, c].some((v) => v === null)) {
    return { error: t("tools.oligopoly-lab.invalid"), result: null };
  }
  const input: OligopolyInput = {
    mode: mode.value,
    firms: n as number,
    demandIntercept: a as number,
    demandSlope: b as number,
    marginalCost: c as number,
  };
  try {
    return { error: "", result: solveOligopoly(input) };
  } catch {
    return { error: t("tools.oligopoly-lab.invalid"), result: null };
  }
});

const compareRows = computed(() => {
  const r = view.value.result;
  if (!r) return [];
  return OLIGOPOLY_MODES.map((m) => {
    const x = solveOligopoly({
      mode: m,
      firms: r.firms,
      demandIntercept: r.demandIntercept,
      demandSlope: r.demandSlope,
      marginalCost: r.marginalCost,
    });
    return {
      mode: m,
      label: t(`tools.oligopoly-lab.modes.${m}`),
      price: x.price,
      quantity: x.totalQuantity,
      profit: x.totalProfit,
      active: m === r.mode,
    };
  });
});

const firmRows = computed(() => {
  const r = view.value.result;
  if (!r) return [];
  return r.outputs.map((q, i) => ({
    index: i,
    label:
      r.mode === "stackelberg"
        ? i === 0
          ? t("tools.oligopoly-lab.labels.leader")
          : t("tools.oligopoly-lab.labels.follower", { n: i })
        : t("tools.oligopoly-lab.labels.firm", { n: i + 1 }),
    output: q,
    profit: r.profits[i] ?? 0,
    leader: r.mode === "stackelberg" && i === 0,
  }));
});

const DEM = { W: 560, H: 258, left: 58, right: 18, top: 16, bottom: 42 };
const FIRM = { W: 560, H: 224, left: 58, right: 18, top: 16, bottom: 42 };

const demandPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = DEM.W - DEM.left - DEM.right;
  const plotH = DEM.H - DEM.top - DEM.bottom;
  const xMax = r.competitiveQuantity * 1.05;
  const yMax = r.demandIntercept * 1.06;
  const xOf = (q: number): number => DEM.left + (q / xMax) * plotW;
  const yOf = (p: number): number => DEM.top + (1 - Math.max(0, p) / yMax) * plotH;
  const endPrice = Math.max(0, r.demandIntercept - r.demandSlope * xMax);
  return {
    path: `M${xOf(0).toFixed(2)},${yOf(r.demandIntercept).toFixed(2)}L${xOf(xMax).toFixed(2)},${yOf(endPrice).toFixed(2)}`,
    eq: { x: xOf(r.totalQuantity), y: yOf(r.price) },
    comp: { x: xOf(r.competitiveQuantity), y: yOf(r.marginalCost) },
    xTicks: niceTicks(0, xMax, 4).map((value) => ({ value, x: xOf(value) })),
    yTicks: niceTicks(0, yMax, 4).map((value) => ({ value, y: yOf(value) })),
    xAxisY: DEM.H - DEM.bottom,
    yAxisX: DEM.left,
    plotW,
    plotH,
  };
});

const firmPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = FIRM.W - FIRM.left - FIRM.right;
  const plotH = FIRM.H - FIRM.top - FIRM.bottom;
  let maxOut = 0;
  for (const q of r.outputs) maxOut = Math.max(maxOut, q);
  const yMax = Math.max(1e-9, maxOut * 1.16);
  const yBase = FIRM.H - FIRM.bottom;
  const slot = plotW / r.outputs.length;
  const barW = Math.max(4, Math.min(46, slot * 0.56));
  const yOf = (v: number): number => FIRM.top + (1 - v / yMax) * plotH;
  const bars = r.outputs.map((q, i) => {
    const xc = FIRM.left + slot * (i + 0.5);
    const top = yOf(q);
    return {
      index: i,
      x: xc - barW / 2,
      y: top,
      w: barW,
      h: Math.max(0, yBase - top),
      cx: xc,
      value: q,
      leader: r.mode === "stackelberg" && i === 0,
      label:
        r.mode === "stackelberg" && i === 0
          ? t("tools.oligopoly-lab.labels.leaderShort")
          : String(i + 1),
    };
  });
  return {
    bars,
    yTicks: niceTicks(0, yMax, 4).map((value) => ({ value, y: yOf(value) })),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.oligopoly-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`ol-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.oligopoly-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.oligopoly-lab.hint") }}</p>

      <div class="ol-mode-row">
        <span class="ol-mode-title">{{ t("tools.oligopoly-lab.labels.mode") }}</span>
        <button
          v-for="item in OLIGOPOLY_MODES"
          :id="`ol-mode-${item}`"
          :key="item"
          type="button"
          class="hy-chip hy-chip--btn"
          :class="{ 'hy-chip--active': mode === item }"
          @click="mode = item"
        >
          {{ t(`tools.oligopoly-lab.modes.${item}`) }}
        </button>
      </div>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="ol-firms">{{ t("tools.oligopoly-lab.fields.firms") }}</label>
          <input id="ol-firms" v-model="firmsInput" class="hy-input ol-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ol-a">{{ t("tools.oligopoly-lab.fields.demandIntercept") }}</label>
          <input id="ol-a" v-model="aInput" class="hy-input ol-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ol-b">{{ t("tools.oligopoly-lab.fields.demandSlope") }}</label>
          <input id="ol-b" v-model="bInput" class="hy-input ol-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ol-c">{{ t("tools.oligopoly-lab.fields.marginalCost") }}</label>
          <input id="ol-c" v-model="cInput" class="hy-input ol-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="ol-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && demandPlot && firmPlot">
        <div class="ol-layout">
          <div class="ol-main">
            <div class="ol-chart-head">
              <span class="ol-sub">{{ t("tools.oligopoly-lab.labels.chartDemand") }}</span>
              <span class="ol-legend">
                <span><i class="ol-swatch ol-swatch--demand" />{{ t("tools.oligopoly-lab.labels.demandCurve") }}</span>
                <span><i class="ol-dot-legend ol-dot-legend--eq" />{{ t("tools.oligopoly-lab.labels.equilibriumPoint") }}</span>
                <span><i class="ol-dot-legend ol-dot-legend--comp" />{{ t("tools.oligopoly-lab.labels.competitivePoint") }}</span>
              </span>
            </div>
            <svg id="ol-svg-demand" class="ol-svg" :viewBox="`0 0 ${DEM.W} ${DEM.H}`" role="img" :aria-label="t('tools.oligopoly-lab.labels.chartDemand')">
              <line v-for="(tick, i) in demandPlot.yTicks" :key="`dy${i}`" :x1="DEM.left" :y1="tick.y" :x2="DEM.W - DEM.right" :y2="tick.y" class="ol-grid" />
              <line v-for="(tick, i) in demandPlot.xTicks" :key="`dx${i}`" :x1="tick.x" :y1="DEM.top" :x2="tick.x" :y2="DEM.H - DEM.bottom" class="ol-grid" />
              <path id="ol-demand" :d="demandPlot.path" class="ol-curve ol-curve--demand" fill="none" />
              <line :x1="demandPlot.eq.x" :y1="DEM.top" :x2="demandPlot.eq.x" :y2="demandPlot.xAxisY" class="ol-guide" />
              <line :x1="demandPlot.yAxisX" :y1="demandPlot.eq.y" :x2="demandPlot.eq.x" :y2="demandPlot.eq.y" class="ol-guide" />
              <circle id="ol-eq-dot" :cx="demandPlot.eq.x" :cy="demandPlot.eq.y" r="5" class="ol-pt ol-pt--eq" />
              <circle :cx="demandPlot.comp.x" :cy="demandPlot.comp.y" r="4.5" class="ol-pt ol-pt--comp" />
              <text v-for="(tick, i) in demandPlot.yTicks" :key="`dyl${i}`" :x="DEM.left - 7" :y="tick.y + 4" class="ol-tick" text-anchor="end">{{ fmt(tick.value, 0) }}</text>
              <text v-for="(tick, i) in demandPlot.xTicks" :key="`dxl${i}`" :x="tick.x" :y="DEM.H - 20" class="ol-tick" text-anchor="middle">{{ fmt(tick.value, 0) }}</text>
              <text :x="DEM.left + demandPlot.plotW / 2" :y="DEM.H - 5" class="ol-ax" text-anchor="middle">{{ t("tools.oligopoly-lab.labels.axisQuantity") }}</text>
              <text :x="13" :y="DEM.top + demandPlot.plotH / 2" class="ol-ax" text-anchor="middle" :transform="`rotate(-90 13 ${DEM.top + demandPlot.plotH / 2})`">{{ t("tools.oligopoly-lab.labels.axisPrice") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.oligopoly-lab.notes.demand") }}</p>

            <div class="ol-chart-head">
              <span class="ol-sub">{{ t("tools.oligopoly-lab.labels.chartFirms") }}</span>
              <span class="ol-legend">
                <span><i class="ol-swatch ol-swatch--firm" />{{ t("tools.oligopoly-lab.labels.firmBar") }}</span>
                <span><i class="ol-swatch ol-swatch--leader" />{{ t("tools.oligopoly-lab.labels.leaderBar") }}</span>
              </span>
            </div>
            <svg id="ol-svg-firms" class="ol-svg" :viewBox="`0 0 ${FIRM.W} ${FIRM.H}`" role="img" :aria-label="t('tools.oligopoly-lab.labels.chartFirms')">
              <line v-for="(tick, i) in firmPlot.yTicks" :key="`fy${i}`" :x1="FIRM.left" :y1="tick.y" :x2="FIRM.W - FIRM.right" :y2="tick.y" class="ol-grid" />
              <line :x1="FIRM.left" :y1="FIRM.H - FIRM.bottom" :x2="FIRM.W - FIRM.right" :y2="FIRM.H - FIRM.bottom" class="ol-axis" />
              <g v-for="b in firmPlot.bars" :key="`bar${b.index}`">
                <rect
                  :id="`ol-bar-${b.index}`"
                  :x="b.x"
                  :y="b.y"
                  :width="b.w"
                  :height="b.h"
                  rx="3"
                  class="ol-bar"
                  :class="{ 'ol-bar--leader': b.leader }"
                />
                <text :x="b.cx" :y="b.y - 5" class="ol-bar-val" text-anchor="middle">{{ fmt(b.value, 1) }}</text>
                <text :x="b.cx" :y="FIRM.H - FIRM.bottom + 16" class="ol-tick" text-anchor="middle">{{ b.label }}</text>
              </g>
              <text v-for="(tick, i) in firmPlot.yTicks" :key="`fyl${i}`" :x="FIRM.left - 7" :y="tick.y + 4" class="ol-tick" text-anchor="end">{{ fmt(tick.value, 1) }}</text>
              <text :x="FIRM.left + firmPlot.plotW / 2" :y="FIRM.H - 5" class="ol-ax" text-anchor="middle">{{ t("tools.oligopoly-lab.labels.axisFirm") }}</text>
              <text :x="13" :y="FIRM.top + firmPlot.plotH / 2" class="ol-ax" text-anchor="middle" :transform="`rotate(-90 13 ${FIRM.top + firmPlot.plotH / 2})`">{{ t("tools.oligopoly-lab.labels.axisOutput") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.oligopoly-lab.notes.firms") }}</p>
          </div>

          <div class="ol-side">
            <h3 class="ol-sub">{{ t("tools.oligopoly-lab.labels.marketGroup") }}</h3>
            <dl class="hy-kv ol-kv">
              <dt>{{ t("tools.oligopoly-lab.labels.price") }}</dt>
              <dd><span id="ol-price" class="hy-code">{{ fmt(view.result.price, 2) }}</span></dd>
              <dt>{{ t("tools.oligopoly-lab.labels.totalQuantity") }}</dt>
              <dd><span id="ol-q" class="hy-code">{{ fmt(view.result.totalQuantity, 2) }}</span></dd>
              <dt>{{ t("tools.oligopoly-lab.labels.totalProfit") }}</dt>
              <dd><span id="ol-profit" class="hy-code">{{ fmt(view.result.totalProfit, 2) }}</span></dd>
              <dt>{{ t("tools.oligopoly-lab.labels.consumerSurplus") }}</dt>
              <dd><span id="ol-cs" class="hy-code">{{ fmt(view.result.consumerSurplus, 2) }}</span></dd>
              <dt>{{ t("tools.oligopoly-lab.labels.welfare") }}</dt>
              <dd><span id="ol-welfare" class="hy-code">{{ fmt(view.result.welfare, 2) }}</span></dd>
              <dt>{{ t("tools.oligopoly-lab.labels.dwl") }}</dt>
              <dd><span id="ol-dwl" class="hy-code">{{ fmt(view.result.deadweightLoss, 2) }}</span></dd>
              <dt>{{ t("tools.oligopoly-lab.labels.hhi") }}</dt>
              <dd><span id="ol-hhi" class="hy-code">{{ fmt(view.result.hhi, 1) }}</span></dd>
              <dt>{{ t("tools.oligopoly-lab.labels.lerner") }}</dt>
              <dd><span id="ol-lerner" class="hy-code">{{ fmt(view.result.lernerIndex, 4) }}</span></dd>
              <dt>{{ t("tools.oligopoly-lab.labels.outputShare") }}</dt>
              <dd><span id="ol-share" class="hy-code">{{ fmt(view.result.outputSharePct, 2) }}%</span></dd>
            </dl>

            <h3 class="ol-sub">{{ t("tools.oligopoly-lab.labels.firmsGroup") }}</h3>
            <table id="ol-firms-table" class="ol-table">
              <thead>
                <tr>
                  <th>{{ t("tools.oligopoly-lab.labels.firmCol") }}</th>
                  <th>{{ t("tools.oligopoly-lab.labels.outputCol") }}</th>
                  <th>{{ t("tools.oligopoly-lab.labels.profitCol") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="f in firmRows" :key="`firm${f.index}`" :class="{ 'ol-row--leader': f.leader }">
                  <td>{{ f.label }}</td>
                  <td class="ol-num">{{ fmt(f.output, 2) }}</td>
                  <td class="ol-num">{{ fmt(f.profit, 2) }}</td>
                </tr>
              </tbody>
            </table>

            <h3 class="ol-sub">{{ t("tools.oligopoly-lab.labels.compareGroup") }}</h3>
            <table class="ol-table">
              <thead>
                <tr>
                  <th>{{ t("tools.oligopoly-lab.labels.modeCol") }}</th>
                  <th>{{ t("tools.oligopoly-lab.labels.priceCol") }}</th>
                  <th>{{ t("tools.oligopoly-lab.labels.profitCol") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in compareRows" :key="r.mode" class="ol-comp-row" :class="{ 'ol-row--leader': r.active }">
                  <td>{{ r.label }}</td>
                  <td class="ol-num">{{ fmt(r.price, 2) }}</td>
                  <td class="ol-num">{{ fmt(r.profit, 2) }}</td>
                </tr>
              </tbody>
            </table>
            <p class="hy-note">{{ t("tools.oligopoly-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.ol-mono {
  font-family: var(--hy-mono);
}
.ol-mode-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin: 0 0 10px;
}
.ol-mode-title {
  font-size: 12.5px;
  color: var(--hy-muted);
  margin-right: 2px;
}
.ol-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.ol-main {
  flex: 1 1 470px;
  min-width: 280px;
}
.ol-side {
  flex: 0 0 270px;
  min-width: 236px;
}
.ol-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.ol-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.ol-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.ol-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.ol-axis {
  stroke: #94a3b8;
  stroke-width: 1;
}
.ol-guide {
  stroke: #cbd5e1;
  stroke-width: 1;
  stroke-dasharray: 4 3;
}
.ol-curve {
  stroke-width: 2.3;
  stroke-linejoin: round;
}
.ol-curve--demand {
  stroke: #2563eb;
}
.ol-pt {
  stroke: var(--hy-surface);
  stroke-width: 1.3;
}
.ol-pt--eq {
  fill: #dc2626;
}
.ol-pt--comp {
  fill: #ffffff;
  stroke: #059669;
  stroke-width: 1.8;
}
.ol-bar {
  fill: #60a5fa;
}
.ol-bar--leader {
  fill: #dc2626;
}
.ol-bar-val {
  font-size: 10px;
  fill: var(--hy-text);
  font-family: var(--hy-mono);
}
.ol-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.ol-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.ol-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
}
.ol-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.ol-swatch {
  width: 14px;
  height: 4px;
  border-radius: 2px;
  display: inline-block;
}
.ol-swatch--demand {
  background: #2563eb;
}
.ol-swatch--firm {
  width: 10px;
  height: 10px;
  border-radius: 2px;
  background: #60a5fa;
}
.ol-swatch--leader {
  width: 10px;
  height: 10px;
  border-radius: 2px;
  background: #dc2626;
}
.ol-dot-legend {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
}
.ol-dot-legend--eq {
  background: #dc2626;
}
.ol-dot-legend--comp {
  border: 1.6px solid #059669;
  background: transparent;
}
.ol-kv {
  min-width: 0;
  margin: 0 0 10px;
}
.ol-kv dt,
.ol-kv dd {
  white-space: nowrap;
}
.ol-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
  margin-bottom: 8px;
}
.ol-table th,
.ol-table td {
  text-align: left;
  padding: 3px 6px 3px 0;
  border-bottom: 1px solid var(--hy-border);
  white-space: nowrap;
}
.ol-table th {
  font-size: 11.5px;
  color: var(--hy-muted);
  font-weight: 600;
}
.ol-num {
  font-family: var(--hy-mono);
  text-align: right;
}
.ol-row--leader td {
  color: #b91c1c;
  font-weight: 600;
}
@media (max-width: 560px) {
  .ol-layout {
    flex-direction: column;
  }
  .ol-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
