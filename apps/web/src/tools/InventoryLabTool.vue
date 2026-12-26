<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  INVENTORY_MODELS,
  eoqCostCurve,
  newsvendorCurve,
  reorderPolicy,
  solveEoq,
  solveNewsvendor,
  type EoqCurvePoint,
  type EoqResult,
  type EoqInput,
  type InventoryModel,
  type NewsvendorCurvePoint,
  type NewsvendorInput,
  type NewsvendorResult,
  type ReorderResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

const model = ref<InventoryModel>("eoq");
const demandInput = ref("12000");
const orderInput = ref("150");
const holdInput = ref("10");
const shortInput = ref("0");
const unitInput = ref("25");
const leadInput = ref("7");
const sigmaInput = ref("12");
const serviceInput = ref("95");

const meanInput = ref("200");
const stdInput = ref("40");
const costInput = ref("12");
const priceInput = ref("20");
const salvageInput = ref("4");

interface InvPreset {
  key: "eoq-basic" | "eoq-shortage" | "nv-standard" | "nv-fashion";
  model: InventoryModel;
  demand: string;
  order: string;
  hold: string;
  shortage: string;
  unit: string;
  lead: string;
  sigma: string;
  service: string;
  mean: string;
  std: string;
  cost: string;
  price: string;
  salvage: string;
}

const PRESETS: InvPreset[] = [
  {
    key: "eoq-basic",
    model: "eoq",
    demand: "12000",
    order: "150",
    hold: "10",
    shortage: "0",
    unit: "25",
    lead: "7",
    sigma: "12",
    service: "95",
    mean: "200",
    std: "40",
    cost: "12",
    price: "20",
    salvage: "4",
  },
  {
    key: "eoq-shortage",
    model: "eoq",
    demand: "12000",
    order: "150",
    hold: "10",
    shortage: "20",
    unit: "25",
    lead: "7",
    sigma: "12",
    service: "95",
    mean: "200",
    std: "40",
    cost: "12",
    price: "20",
    salvage: "4",
  },
  {
    key: "nv-standard",
    model: "newsvendor",
    demand: "12000",
    order: "150",
    hold: "10",
    shortage: "0",
    unit: "25",
    lead: "7",
    sigma: "12",
    service: "95",
    mean: "200",
    std: "40",
    cost: "12",
    price: "20",
    salvage: "4",
  },
  {
    key: "nv-fashion",
    model: "newsvendor",
    demand: "12000",
    order: "150",
    hold: "10",
    shortage: "0",
    unit: "25",
    lead: "7",
    sigma: "12",
    service: "95",
    mean: "1000",
    std: "250",
    cost: "30",
    price: "80",
    salvage: "10",
  },
];

function applyPreset(preset: InvPreset): void {
  model.value = preset.model;
  demandInput.value = preset.demand;
  orderInput.value = preset.order;
  holdInput.value = preset.hold;
  shortInput.value = preset.shortage;
  unitInput.value = preset.unit;
  leadInput.value = preset.lead;
  sigmaInput.value = preset.sigma;
  serviceInput.value = preset.service;
  meanInput.value = preset.mean;
  stdInput.value = preset.std;
  costInput.value = preset.cost;
  priceInput.value = preset.price;
  salvageInput.value = preset.salvage;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.model === model.value &&
      p.demand === demandInput.value.trim() &&
      p.order === orderInput.value.trim() &&
      p.hold === holdInput.value.trim() &&
      p.shortage === shortInput.value.trim() &&
      p.unit === unitInput.value.trim() &&
      p.lead === leadInput.value.trim() &&
      p.sigma === sigmaInput.value.trim() &&
      p.service === serviceInput.value.trim() &&
      (p.model !== "newsvendor" ||
        (p.mean === meanInput.value.trim() &&
          p.std === stdInput.value.trim() &&
          p.cost === costInput.value.trim() &&
          p.price === priceInput.value.trim() &&
          p.salvage === salvageInput.value.trim())),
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

interface InvView {
  error: string;
  eoq: { result: EoqResult; curve: EoqCurvePoint[]; reorder: ReorderResult } | null;
  nv: { result: NewsvendorResult; curve: NewsvendorCurvePoint[] } | null;
}

const view = computed<InvView>(() => {
  if (model.value === "eoq") {
    const demand = readNumber(demandInput.value);
    const orderCost = readNumber(orderInput.value);
    const holdingCost = readNumber(holdInput.value);
    const shortageCost = shortInput.value.trim() === "" ? 0 : readNumber(shortInput.value);
    const unitCost = unitInput.value.trim() === "" ? 0 : readNumber(unitInput.value);
    const lead = readNumber(leadInput.value);
    const sigma = readNumber(sigmaInput.value);
    const servicePct = readNumber(serviceInput.value);
    if (
      [demand, orderCost, holdingCost, shortageCost, unitCost, lead, sigma, servicePct].some((v) => v === null)
    ) {
      return { error: t("tools.inventory-lab.invalid"), eoq: null, nv: null };
    }
    try {
      const input: EoqInput = {
        demand: demand as number,
        orderCost: orderCost as number,
        holdingCost: holdingCost as number,
        shortageCost: shortageCost as number,
        unitCost: unitCost as number,
      };
      const result = solveEoq(input);
      const curve = eoqCostCurve(input, 121);
      const reorder = reorderPolicy({
        dailyDemand: (demand as number) / 365,
        dailyDemandStd: sigma as number,
        leadTimeDays: lead as number,
        serviceLevel: (servicePct as number) / 100,
      });
      return { error: "", eoq: { result, curve, reorder }, nv: null };
    } catch {
      return { error: t("tools.inventory-lab.invalid"), eoq: null, nv: null };
    }
  }
  const mean = readNumber(meanInput.value);
  const std = readNumber(stdInput.value);
  const cost = readNumber(costInput.value);
  const price = readNumber(priceInput.value);
  const salvage = readNumber(salvageInput.value);
  if ([mean, std, cost, price, salvage].some((v) => v === null)) {
    return { error: t("tools.inventory-lab.invalid"), eoq: null, nv: null };
  }
  try {
    const input: NewsvendorInput = {
      meanDemand: mean as number,
      stdDemand: std as number,
      cost: cost as number,
      price: price as number,
      salvage: salvage as number,
    };
    const result = solveNewsvendor(input);
    const curve = newsvendorCurve(input, 121);
    return { error: "", eoq: null, nv: { result, curve } };
  } catch {
    return { error: t("tools.inventory-lab.invalid"), eoq: null, nv: null };
  }
});

const EOQ_CH = { W: 560, H: 280, left: 56, right: 18, top: 16, bottom: 42 };
const NV_CH = { W: 560, H: 280, left: 56, right: 18, top: 16, bottom: 42 };

const eoqPlot = computed(() => {
  const data = view.value.eoq;
  if (!data) return null;
  const { curve, result } = data;
  const quantityLo = curve[0]!.quantity;
  const quantityHi = curve[curve.length - 1]!.quantity;
  let costMax = 0;
  for (const pt of curve) {
    costMax = Math.max(costMax, pt.totalCost, pt.orderCost, pt.holdingCost, pt.shortageCost);
  }
  costMax *= 1.08;
  const plotW = EOQ_CH.W - EOQ_CH.left - EOQ_CH.right;
  const plotH = EOQ_CH.H - EOQ_CH.top - EOQ_CH.bottom;
  const xOf = (q: number): number => EOQ_CH.left + ((q - quantityLo) / (quantityHi - quantityLo)) * plotW;
  const yOf = (c: number): number => EOQ_CH.top + (1 - c / costMax) * plotH;
  const pathOf = (getter: (p: EoqCurvePoint) => number): string =>
    curve.map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.quantity).toFixed(2)},${yOf(getter(p)).toFixed(2)}`).join("");
  return {
    total: pathOf((p) => p.totalCost),
    order: pathOf((p) => p.orderCost),
    holding: pathOf((p) => p.holdingCost),
    shortage: pathOf((p) => p.shortageCost),
    hasShortage: result.backorder,
    xTicks: niceTicks(quantityLo, quantityHi, 4).map((value) => ({ value, x: xOf(value) })),
    yTicks: niceTicks(0, costMax, 4).map((value) => ({ value, y: yOf(value) })),
    markerX: xOf(result.quantity),
    markerY: yOf(result.totalCost),
    plotW,
    plotH,
  };
});

const nvPlot = computed(() => {
  const data = view.value.nv;
  if (!data) return null;
  const { curve, result } = data;
  const quantityLo = curve[0]!.quantity;
  const quantityHi = curve[curve.length - 1]!.quantity;
  let profitMin = Infinity;
  let profitMax = -Infinity;
  for (const pt of curve) {
    profitMin = Math.min(profitMin, pt.profit);
    profitMax = Math.max(profitMax, pt.profit);
  }
  if (profitMax - profitMin < 1e-9) {
    profitMin -= 1;
    profitMax += 1;
  }
  const pad = (profitMax - profitMin) * 0.12;
  const lo = profitMin - pad;
  const hi = profitMax + pad;
  const plotW = NV_CH.W - NV_CH.left - NV_CH.right;
  const plotH = NV_CH.H - NV_CH.top - NV_CH.bottom;
  const xOf = (q: number): number => NV_CH.left + ((q - quantityLo) / (quantityHi - quantityLo)) * plotW;
  const yOf = (p: number): number => NV_CH.top + ((hi - p) / (hi - lo)) * plotH;
  const path = curve
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.quantity).toFixed(2)},${yOf(p.profit).toFixed(2)}`)
    .join("");
  return {
    path,
    xTicks: niceTicks(quantityLo, quantityHi, 4).map((value) => ({ value, x: xOf(value) })),
    yTicks: niceTicks(lo, hi, 4).map((value) => ({ value, y: yOf(value) })),
    zeroY: yOf(0),
    showZero: lo < 0 && hi > 0,
    markerX: xOf(result.quantity),
    markerY: yOf(result.expectedProfit),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.inventory-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`inv-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.inventory-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.inventory-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="inv-model">{{ t("tools.inventory-lab.fields.model") }}</label>
          <select id="inv-model" v-model="model" class="hy-input iv-mono">
            <option v-for="m in INVENTORY_MODELS" :key="m" :value="m">{{ t(`tools.inventory-lab.models.${m}`) }}</option>
          </select>
        </div>
      </div>

      <div v-if="model === 'eoq'" class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="inv-demand">{{ t("tools.inventory-lab.fields.demand") }}</label>
          <input id="inv-demand" v-model="demandInput" class="hy-input iv-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="inv-order">{{ t("tools.inventory-lab.fields.orderCost") }}</label>
          <input id="inv-order" v-model="orderInput" class="hy-input iv-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="inv-hold">{{ t("tools.inventory-lab.fields.holdingCost") }}</label>
          <input id="inv-hold" v-model="holdInput" class="hy-input iv-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="inv-short">{{ t("tools.inventory-lab.fields.shortageCost") }}</label>
          <input id="inv-short" v-model="shortInput" class="hy-input iv-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="inv-unit">{{ t("tools.inventory-lab.fields.unitCost") }}</label>
          <input id="inv-unit" v-model="unitInput" class="hy-input iv-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="inv-lead">{{ t("tools.inventory-lab.fields.leadTime") }}</label>
          <input id="inv-lead" v-model="leadInput" class="hy-input iv-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="inv-sigma">{{ t("tools.inventory-lab.fields.dailyStd") }}</label>
          <input id="inv-sigma" v-model="sigmaInput" class="hy-input iv-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="inv-service">{{ t("tools.inventory-lab.fields.serviceLevel") }}</label>
          <input id="inv-service" v-model="serviceInput" class="hy-input iv-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <div v-else class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="inv-mean">{{ t("tools.inventory-lab.fields.meanDemand") }}</label>
          <input id="inv-mean" v-model="meanInput" class="hy-input iv-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="inv-std">{{ t("tools.inventory-lab.fields.stdDemand") }}</label>
          <input id="inv-std" v-model="stdInput" class="hy-input iv-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="inv-cost">{{ t("tools.inventory-lab.fields.unitCostNv") }}</label>
          <input id="inv-cost" v-model="costInput" class="hy-input iv-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="inv-price">{{ t("tools.inventory-lab.fields.price") }}</label>
          <input id="inv-price" v-model="priceInput" class="hy-input iv-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="inv-salvage">{{ t("tools.inventory-lab.fields.salvage") }}</label>
          <input id="inv-salvage" v-model="salvageInput" class="hy-input iv-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="inv-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.eoq && eoqPlot">
        <div class="iv-layout">
          <div class="iv-main">
            <div class="iv-chart-head">
              <span class="iv-sub">{{ t("tools.inventory-lab.labels.eoqChart") }}</span>
              <span class="iv-legend">
                <span><i class="iv-swatch iv-swatch--total" />{{ t("tools.inventory-lab.labels.totalCurve") }}</span>
                <span><i class="iv-swatch iv-swatch--order" />{{ t("tools.inventory-lab.labels.orderCurve") }}</span>
                <span><i class="iv-swatch iv-swatch--holding" />{{ t("tools.inventory-lab.labels.holdingCurve") }}</span>
                <span v-if="eoqPlot.hasShortage"><i class="iv-swatch iv-swatch--shortage" />{{ t("tools.inventory-lab.labels.shortageCurve") }}</span>
              </span>
            </div>
            <svg id="inv-svg-eoq" class="iv-svg" :viewBox="`0 0 ${EOQ_CH.W} ${EOQ_CH.H}`" role="img" :aria-label="t('tools.inventory-lab.labels.eoqChart')">
              <line v-for="(tick, i) in eoqPlot.yTicks" :key="`ey${i}`" :x1="EOQ_CH.left" :y1="tick.y" :x2="EOQ_CH.W - EOQ_CH.right" :y2="tick.y" class="iv-grid" />
              <line v-for="(tick, i) in eoqPlot.xTicks" :key="`ex${i}`" :x1="tick.x" :y1="EOQ_CH.top" :x2="tick.x" :y2="EOQ_CH.H - EOQ_CH.bottom" class="iv-grid" />
              <line :x1="eoqPlot.markerX" :y1="EOQ_CH.top" :x2="eoqPlot.markerX" :y2="EOQ_CH.H - EOQ_CH.bottom" class="iv-markerline" />
              <path v-if="eoqPlot.hasShortage" :d="eoqPlot.shortage" class="iv-curve iv-curve--shortage" fill="none" />
              <path :d="eoqPlot.order" class="iv-curve iv-curve--order" fill="none" />
              <path :d="eoqPlot.holding" class="iv-curve iv-curve--holding" fill="none" />
              <path :d="eoqPlot.total" class="iv-curve iv-curve--total" fill="none" />
              <circle :cx="eoqPlot.markerX" :cy="eoqPlot.markerY" r="4.5" class="iv-dot" />
              <text v-for="(tick, i) in eoqPlot.yTicks" :key="`eyl${i}`" :x="EOQ_CH.left - 7" :y="tick.y + 4" class="iv-tick" text-anchor="end">{{ fmt(tick.value, 0) }}</text>
              <text v-for="(tick, i) in eoqPlot.xTicks" :key="`exl${i}`" :x="tick.x" :y="EOQ_CH.H - 20" class="iv-tick" text-anchor="middle">{{ fmt(tick.value, 0) }}</text>
              <text :x="EOQ_CH.left + eoqPlot.plotW / 2" :y="EOQ_CH.H - 5" class="iv-ax" text-anchor="middle">{{ t("tools.inventory-lab.labels.axisQty") }}</text>
              <text :x="13" :y="EOQ_CH.top + eoqPlot.plotH / 2" class="iv-ax" text-anchor="middle" :transform="`rotate(-90 13 ${EOQ_CH.top + eoqPlot.plotH / 2})`">{{ t("tools.inventory-lab.labels.axisCost") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.inventory-lab.notes.eoq") }}</p>
          </div>

          <div class="iv-side">
            <h3 class="iv-sub">{{ t("tools.inventory-lab.labels.readouts") }}</h3>
            <dl class="hy-kv iv-kv">
              <dt>{{ t("tools.inventory-lab.labels.qStar") }}</dt>
              <dd><span id="inv-qstar" class="hy-code">{{ fmt(view.eoq.result.quantity, 2) }}</span></dd>
              <dt>{{ t("tools.inventory-lab.labels.maxShortage") }}</dt>
              <dd><span id="inv-b" class="hy-code">{{ fmt(view.eoq.result.maxShortage, 2) }}</span></dd>
              <dt>{{ t("tools.inventory-lab.labels.orders") }}</dt>
              <dd><span id="inv-orders" class="hy-code">{{ fmt(view.eoq.result.ordersPerYear, 2) }}</span></dd>
              <dt>{{ t("tools.inventory-lab.labels.cycle") }}</dt>
              <dd><span id="inv-cycle" class="hy-code">{{ fmt(view.eoq.result.cycleDays, 2) }}</span></dd>
              <dt>{{ t("tools.inventory-lab.labels.totalCost") }}</dt>
              <dd><span id="inv-total" class="hy-code">{{ fmt(view.eoq.result.totalCost, 2) }}</span></dd>
              <dt>{{ t("tools.inventory-lab.labels.orderCostOut") }}</dt>
              <dd><span id="inv-order-cost" class="hy-code">{{ fmt(view.eoq.result.orderCost, 2) }}</span></dd>
              <dt>{{ t("tools.inventory-lab.labels.holdingCostOut") }}</dt>
              <dd><span id="inv-hold-cost" class="hy-code">{{ fmt(view.eoq.result.holdingCost, 2) }}</span></dd>
              <dt>{{ t("tools.inventory-lab.labels.shortageCostOut") }}</dt>
              <dd><span id="inv-short-cost" class="hy-code">{{ fmt(view.eoq.result.shortageCost, 2) }}</span></dd>
              <dt>{{ t("tools.inventory-lab.labels.purchaseCost") }}</dt>
              <dd><span id="inv-purchase" class="hy-code">{{ fmt(view.eoq.result.purchaseCost, 2) }}</span></dd>
              <dt>{{ t("tools.inventory-lab.labels.serviceZ") }}</dt>
              <dd><span id="inv-z" class="hy-code">{{ fmt(view.eoq.reorder.z, 4) }}</span></dd>
              <dt>{{ t("tools.inventory-lab.labels.safetyStock") }}</dt>
              <dd><span id="inv-ss" class="hy-code">{{ fmt(view.eoq.reorder.safetyStock, 2) }}</span></dd>
              <dt>{{ t("tools.inventory-lab.labels.reorderPoint") }}</dt>
              <dd><span id="inv-rop" class="hy-code">{{ fmt(view.eoq.reorder.reorderPoint, 2) }}</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.inventory-lab.notes.reorder") }}</p>
          </div>
        </div>
      </template>

      <template v-else-if="view.nv && nvPlot">
        <div class="iv-layout">
          <div class="iv-main">
            <div class="iv-chart-head">
              <span class="iv-sub">{{ t("tools.inventory-lab.labels.nvChart") }}</span>
            </div>
            <svg id="inv-svg-nv" class="iv-svg" :viewBox="`0 0 ${NV_CH.W} ${NV_CH.H}`" role="img" :aria-label="t('tools.inventory-lab.labels.nvChart')">
              <line v-for="(tick, i) in nvPlot.yTicks" :key="`ny${i}`" :x1="NV_CH.left" :y1="tick.y" :x2="NV_CH.W - NV_CH.right" :y2="tick.y" class="iv-grid" />
              <line v-for="(tick, i) in nvPlot.xTicks" :key="`nx${i}`" :x1="tick.x" :y1="NV_CH.top" :x2="tick.x" :y2="NV_CH.H - NV_CH.bottom" class="iv-grid" />
              <line v-if="nvPlot.showZero" :x1="NV_CH.left" :y1="nvPlot.zeroY" :x2="NV_CH.W - NV_CH.right" :y2="nvPlot.zeroY" class="iv-zero" />
              <line :x1="nvPlot.markerX" :y1="NV_CH.top" :x2="nvPlot.markerX" :y2="NV_CH.H - NV_CH.bottom" class="iv-markerline" />
              <path :d="nvPlot.path" class="iv-curve iv-curve--profit" fill="none" />
              <circle :cx="nvPlot.markerX" :cy="nvPlot.markerY" r="4.5" class="iv-dot" />
              <text v-for="(tick, i) in nvPlot.yTicks" :key="`nyl${i}`" :x="NV_CH.left - 7" :y="tick.y + 4" class="iv-tick" text-anchor="end">{{ fmt(tick.value, 0) }}</text>
              <text v-for="(tick, i) in nvPlot.xTicks" :key="`nxl${i}`" :x="tick.x" :y="NV_CH.H - 20" class="iv-tick" text-anchor="middle">{{ fmt(tick.value, 0) }}</text>
              <text :x="NV_CH.left + nvPlot.plotW / 2" :y="NV_CH.H - 5" class="iv-ax" text-anchor="middle">{{ t("tools.inventory-lab.labels.axisQty") }}</text>
              <text :x="13" :y="NV_CH.top + nvPlot.plotH / 2" class="iv-ax" text-anchor="middle" :transform="`rotate(-90 13 ${NV_CH.top + nvPlot.plotH / 2})`">{{ t("tools.inventory-lab.labels.axisProfit") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.inventory-lab.notes.nv") }}</p>
          </div>

          <div class="iv-side">
            <h3 class="iv-sub">{{ t("tools.inventory-lab.labels.readouts") }}</h3>
            <dl class="hy-kv iv-kv">
              <dt>{{ t("tools.inventory-lab.labels.criticalRatio") }}</dt>
              <dd><span id="inv-cr" class="hy-code">{{ fmt(view.nv.result.criticalRatio, 4) }}</span></dd>
              <dt>{{ t("tools.inventory-lab.labels.zQuantile") }}</dt>
              <dd><span id="inv-z-nv" class="hy-code">{{ fmt(view.nv.result.z, 4) }}</span></dd>
              <dt>{{ t("tools.inventory-lab.labels.qStar") }}</dt>
              <dd><span id="inv-qopt" class="hy-code">{{ fmt(view.nv.result.quantity, 2) }}</span></dd>
              <dt>{{ t("tools.inventory-lab.labels.expectedProfit") }}</dt>
              <dd><span id="inv-profit" class="hy-code">{{ fmt(view.nv.result.expectedProfit, 2) }}</span></dd>
              <dt>{{ t("tools.inventory-lab.labels.expectedSales") }}</dt>
              <dd><span id="inv-sales" class="hy-code">{{ fmt(view.nv.result.expectedSales, 2) }}</span></dd>
              <dt>{{ t("tools.inventory-lab.labels.expectedShortage") }}</dt>
              <dd><span id="inv-shortage" class="hy-code">{{ fmt(view.nv.result.expectedShortage, 2) }}</span></dd>
              <dt>{{ t("tools.inventory-lab.labels.expectedLeftover") }}</dt>
              <dd><span id="inv-leftover" class="hy-code">{{ fmt(view.nv.result.expectedLeftover, 2) }}</span></dd>
              <dt>{{ t("tools.inventory-lab.labels.serviceLevelOut") }}</dt>
              <dd><span id="inv-sl" class="hy-code">{{ fmt(view.nv.result.serviceLevel * 100, 2) }}%</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.inventory-lab.notes.nvReadout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.iv-mono {
  font-family: var(--hy-mono);
}
.iv-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.iv-main {
  flex: 1 1 480px;
  min-width: 280px;
}
.iv-side {
  flex: 0 0 250px;
  min-width: 220px;
}
.iv-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 6px 0 5px;
}
.iv-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.iv-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.iv-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.iv-zero {
  stroke: var(--hy-muted);
  stroke-width: 1;
  stroke-dasharray: 4 3;
}
.iv-markerline {
  stroke: #dc2626;
  stroke-width: 1;
  stroke-dasharray: 4 3;
}
.iv-curve {
  stroke-width: 2;
  stroke-linejoin: round;
}
.iv-curve--total,
.iv-curve--profit {
  stroke: #7c3aed;
  stroke-width: 2.4;
}
.iv-curve--order {
  stroke: #2563eb;
}
.iv-curve--holding {
  stroke: #059669;
}
.iv-curve--shortage {
  stroke: #d97706;
  stroke-dasharray: 5 3;
}
.iv-dot {
  fill: #dc2626;
  stroke: var(--hy-surface);
  stroke-width: 1.2;
}
.iv-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.iv-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.iv-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
}
.iv-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.iv-swatch {
  width: 14px;
  height: 4px;
  border-radius: 2px;
  display: inline-block;
}
.iv-swatch--total {
  background: #7c3aed;
}
.iv-swatch--order {
  background: #2563eb;
}
.iv-swatch--holding {
  background: #059669;
}
.iv-swatch--shortage {
  background: #d97706;
}
.iv-kv {
  min-width: 0;
  margin: 0 0 6px;
}
.iv-kv dt,
.iv-kv dd {
  white-space: nowrap;
}
@media (max-width: 560px) {
  .iv-layout {
    flex-direction: column;
  }
  .iv-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
