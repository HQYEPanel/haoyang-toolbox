<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  solvePump,
  type PumpInput,
  type PumpResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

interface PuPreset {
  key: "standard" | "highstatic" | "vfd" | "largepipe";
  h0: string;
  qr: string;
  hr: string;
  hst: string;
  qd: string;
  hld: string;
  eta: string;
  speed: string;
  rho: string;
}

const BASE = {
  h0: "50",
  qr: "100",
  hr: "40",
  hst: "20",
  qd: "100",
  hld: "10",
  eta: "0.75",
  speed: "1",
  rho: "1000",
};

const PRESETS: PuPreset[] = [
  { key: "standard", ...BASE },
  { key: "highstatic", h0: "60", qr: "100", hr: "48", hst: "35", qd: "100", hld: "12", eta: "0.78", speed: "1", rho: "1000" },
  { key: "vfd", ...BASE, speed: "0.85" },
  { key: "largepipe", ...BASE, hr: "42", hst: "15", hld: "20", eta: "0.76" },
];

const h0Input = ref(BASE.h0);
const qrInput = ref(BASE.qr);
const hrInput = ref(BASE.hr);
const hstInput = ref(BASE.hst);
const qdInput = ref(BASE.qd);
const hldInput = ref(BASE.hld);
const etaInput = ref(BASE.eta);
const speedInput = ref(BASE.speed);
const rhoInput = ref(BASE.rho);

function applyPreset(preset: PuPreset): void {
  h0Input.value = preset.h0;
  qrInput.value = preset.qr;
  hrInput.value = preset.hr;
  hstInput.value = preset.hst;
  qdInput.value = preset.qd;
  hldInput.value = preset.hld;
  etaInput.value = preset.eta;
  speedInput.value = preset.speed;
  rhoInput.value = preset.rho;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.h0 === h0Input.value.trim() &&
      p.qr === qrInput.value.trim() &&
      p.hr === hrInput.value.trim() &&
      p.hst === hstInput.value.trim() &&
      p.qd === qdInput.value.trim() &&
      p.hld === hldInput.value.trim() &&
      p.eta === etaInput.value.trim() &&
      p.speed === speedInput.value.trim() &&
      p.rho === rhoInput.value.trim(),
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

interface PuView {
  error: string;
  result: PumpResult | null;
}

const view = computed<PuView>(() => {
  const nums = [
    readNumber(h0Input.value),
    readNumber(qrInput.value),
    readNumber(hrInput.value),
    readNumber(hstInput.value),
    readNumber(qdInput.value),
    readNumber(hldInput.value),
    readNumber(etaInput.value),
    readNumber(speedInput.value),
    readNumber(rhoInput.value),
  ];
  if (nums.some((v) => v === null)) {
    return { error: t("tools.pump-lab.invalid"), result: null };
  }
  const input: PumpInput = {
    shutoffHeadM: nums[0] as number,
    ratedFlowM3h: nums[1] as number,
    ratedHeadM: nums[2] as number,
    staticHeadM: nums[3] as number,
    designFlowM3h: nums[4] as number,
    designLossM: nums[5] as number,
    maxEfficiency: nums[6] as number,
    speedRatio: nums[7] as number,
    densityKgM3: nums[8] as number,
  };
  try {
    return { error: "", result: solvePump(input) };
  } catch {
    return { error: t("tools.pump-lab.invalid"), result: null };
  }
});

const statusLabel = computed(() => {
  const r = view.value.result;
  if (!r) return "";
  return t(`tools.pump-lab.status.${r.status}`);
});

const HQ = { W: 560, H: 264, left: 58, right: 18, top: 16, bottom: 42 };
const ETA = { W: 560, H: 208, left: 58, right: 18, top: 16, bottom: 42 };

const hqPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = HQ.W - HQ.left - HQ.right;
  const plotH = HQ.H - HQ.top - HQ.bottom;
  const xMax = r.chartMaxFlowM3h;
  let yMax = r.effectiveShutoffHeadM;
  for (const p of [...r.pumpCurve, ...r.systemCurve]) yMax = Math.max(yMax, p.headM);
  yMax *= 1.12;
  const xOf = (q: number): number => HQ.left + (q / xMax) * plotW;
  const yOf = (h: number): number => HQ.top + (1 - h / yMax) * plotH;
  const pathOf = (pts: { flowM3h: number; headM: number }[]): string =>
    pts
      .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.flowM3h).toFixed(2)},${yOf(p.headM).toFixed(2)}`)
      .join("");
  return {
    pumpPath: pathOf(r.pumpCurve),
    sysPath: pathOf(r.systemCurve),
    op: r.operating ? { x: xOf(r.operating.flowM3h), y: yOf(r.operating.headM) } : null,
    xTicks: niceTicks(0, xMax, 4).map((value) => ({ value, x: xOf(value) })),
    yTicks: niceTicks(0, yMax, 4).map((value) => ({ value, y: yOf(value) })),
    plotW,
    plotH,
  };
});

const etaPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = ETA.W - ETA.left - ETA.right;
  const plotH = ETA.H - ETA.top - ETA.bottom;
  const xMax = 2 * r.ratedFlowM3h;
  const yMax = r.maxEfficiency * 100 * 1.12;
  const xOf = (q: number): number => ETA.left + (q / xMax) * plotW;
  const yOf = (etaPct: number): number => ETA.top + (1 - etaPct / yMax) * plotH;
  const path = r.efficiencyCurve
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.flowM3h).toFixed(2)},${yOf(p.efficiency * 100).toFixed(2)}`)
    .join("");
  const op =
    r.operatingFlowM3h !== null && r.efficiencyPct !== null
      ? { x: xOf(r.operatingFlowM3h), y: yOf(r.efficiencyPct) }
      : null;
  return {
    path,
    op,
    xTicks: niceTicks(0, xMax, 4).map((value) => ({ value, x: xOf(value) })),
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
        <h2>{{ t("tools.pump-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`pu-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.pump-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.pump-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="pu-h0">{{ t("tools.pump-lab.fields.shutoffHeadM") }}</label>
          <input id="pu-h0" v-model="h0Input" class="hy-input pu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pu-qr">{{ t("tools.pump-lab.fields.ratedFlowM3h") }}</label>
          <input id="pu-qr" v-model="qrInput" class="hy-input pu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pu-hr">{{ t("tools.pump-lab.fields.ratedHeadM") }}</label>
          <input id="pu-hr" v-model="hrInput" class="hy-input pu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pu-hst">{{ t("tools.pump-lab.fields.staticHeadM") }}</label>
          <input id="pu-hst" v-model="hstInput" class="hy-input pu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pu-qd">{{ t("tools.pump-lab.fields.designFlowM3h") }}</label>
          <input id="pu-qd" v-model="qdInput" class="hy-input pu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pu-hld">{{ t("tools.pump-lab.fields.designLossM") }}</label>
          <input id="pu-hld" v-model="hldInput" class="hy-input pu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pu-eta">{{ t("tools.pump-lab.fields.maxEfficiency") }}</label>
          <input id="pu-eta" v-model="etaInput" class="hy-input pu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pu-speed">{{ t("tools.pump-lab.fields.speedRatio") }}</label>
          <input id="pu-speed" v-model="speedInput" class="hy-input pu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pu-rho">{{ t("tools.pump-lab.fields.densityKgM3") }}</label>
          <input id="pu-rho" v-model="rhoInput" class="hy-input pu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="pu-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && hqPlot && etaPlot">
        <div class="pu-layout">
          <div class="pu-main">
            <div class="pu-chart-head">
              <span class="pu-sub">{{ t("tools.pump-lab.labels.chartHq") }}</span>
              <span class="pu-legend">
                <span><i class="pu-swatch pu-swatch--pump" />{{ t("tools.pump-lab.labels.pumpCurve") }}</span>
                <span><i class="pu-swatch pu-swatch--sys" />{{ t("tools.pump-lab.labels.systemCurve") }}</span>
                <span><i class="pu-dot-legend pu-dot-legend--op" />{{ t("tools.pump-lab.labels.operatingPoint") }}</span>
              </span>
            </div>
            <svg id="pu-svg-hq" class="pu-svg" :viewBox="`0 0 ${HQ.W} ${HQ.H}`" role="img" :aria-label="t('tools.pump-lab.labels.chartHq')">
              <line v-for="(tick, i) in hqPlot.yTicks" :key="`hy${i}`" :x1="HQ.left" :y1="tick.y" :x2="HQ.W - HQ.right" :y2="tick.y" class="pu-grid" />
              <line v-for="(tick, i) in hqPlot.xTicks" :key="`hx${i}`" :x1="tick.x" :y1="HQ.top" :x2="tick.x" :y2="HQ.H - HQ.bottom" class="pu-grid" />
              <path id="pu-pump" :d="hqPlot.pumpPath" class="pu-curve pu-curve--pump" fill="none" />
              <path id="pu-system" :d="hqPlot.sysPath" class="pu-curve pu-curve--sys" fill="none" />
              <circle v-if="hqPlot.op" id="pu-dot" :cx="hqPlot.op.x" :cy="hqPlot.op.y" r="5.5" class="pu-dot pu-dot--op" />
              <text v-for="(tick, i) in hqPlot.yTicks" :key="`hyl${i}`" :x="HQ.left - 7" :y="tick.y + 4" class="pu-tick" text-anchor="end">{{ fmt(tick.value, 1) }}</text>
              <text v-for="(tick, i) in hqPlot.xTicks" :key="`hxl${i}`" :x="tick.x" :y="HQ.H - 20" class="pu-tick" text-anchor="middle">{{ fmt(tick.value, 0) }}</text>
              <text :x="HQ.left + hqPlot.plotW / 2" :y="HQ.H - 5" class="pu-ax" text-anchor="middle">{{ t("tools.pump-lab.labels.axisFlow") }}</text>
              <text :x="13" :y="HQ.top + hqPlot.plotH / 2" class="pu-ax" text-anchor="middle" :transform="`rotate(-90 13 ${HQ.top + hqPlot.plotH / 2})`">{{ t("tools.pump-lab.labels.axisHead") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.pump-lab.notes.hq") }}</p>

            <div class="pu-chart-head">
              <span class="pu-sub">{{ t("tools.pump-lab.labels.chartEta") }}</span>
              <span class="pu-legend">
                <span><i class="pu-swatch pu-swatch--eta" />{{ t("tools.pump-lab.labels.etaCurve") }}</span>
                <span><i class="pu-dot-legend pu-dot-legend--op" />{{ t("tools.pump-lab.labels.operatingPoint") }}</span>
              </span>
            </div>
            <svg id="pu-svg-eta" class="pu-svg" :viewBox="`0 0 ${ETA.W} ${ETA.H}`" role="img" :aria-label="t('tools.pump-lab.labels.chartEta')">
              <line v-for="(tick, i) in etaPlot.yTicks" :key="`ey${i}`" :x1="ETA.left" :y1="tick.y" :x2="ETA.W - ETA.right" :y2="tick.y" class="pu-grid" />
              <line v-for="(tick, i) in etaPlot.xTicks" :key="`ex${i}`" :x1="tick.x" :y1="ETA.top" :x2="tick.x" :y2="ETA.H - ETA.bottom" class="pu-grid" />
              <path id="pu-eta" :d="etaPlot.path" class="pu-curve pu-curve--eta" fill="none" />
              <circle v-if="etaPlot.op" id="pu-eta-dot" :cx="etaPlot.op.x" :cy="etaPlot.op.y" r="5" class="pu-dot pu-dot--eta" />
              <text v-for="(tick, i) in etaPlot.yTicks" :key="`eyl${i}`" :x="ETA.left - 7" :y="tick.y + 4" class="pu-tick" text-anchor="end">{{ fmt(tick.value, 0) }}</text>
              <text v-for="(tick, i) in etaPlot.xTicks" :key="`exl${i}`" :x="tick.x" :y="ETA.H - 20" class="pu-tick" text-anchor="middle">{{ fmt(tick.value, 0) }}</text>
              <text :x="ETA.left + etaPlot.plotW / 2" :y="ETA.H - 5" class="pu-ax" text-anchor="middle">{{ t("tools.pump-lab.labels.axisFlow") }}</text>
              <text :x="13" :y="ETA.top + etaPlot.plotH / 2" class="pu-ax" text-anchor="middle" :transform="`rotate(-90 13 ${ETA.top + etaPlot.plotH / 2})`">{{ t("tools.pump-lab.labels.axisEfficiency") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.pump-lab.notes.eta") }}</p>
          </div>

          <div class="pu-side">
            <p class="pu-status" :class="`pu-status--${view.result.status}`">
              <span id="pu-status">{{ statusLabel }}</span>
            </p>
            <p v-if="view.result.status !== 'ok'" id="pu-warn" class="hy-note">{{ t(`tools.pump-lab.notes.${view.result.status}`) }}</p>
            <h3 class="pu-sub">{{ t("tools.pump-lab.labels.operatingGroup") }}</h3>
            <dl class="hy-kv pu-kv">
              <dt>{{ t("tools.pump-lab.labels.flow") }}</dt>
              <dd><span id="pu-q" class="hy-code">{{ view.result.operatingFlowM3h === null ? "—" : `${fmt(view.result.operatingFlowM3h, 2)} m³/h` }}</span></dd>
              <dt>{{ t("tools.pump-lab.labels.head") }}</dt>
              <dd><span id="pu-h" class="hy-code">{{ view.result.operatingHeadM === null ? "—" : `${fmt(view.result.operatingHeadM, 2)} m` }}</span></dd>
              <dt>{{ t("tools.pump-lab.labels.pipeLoss") }}</dt>
              <dd><span id="pu-loss" class="hy-code">{{ view.result.pipeLossM === null ? "—" : `${fmt(view.result.pipeLossM, 2)} m` }}</span></dd>
              <dt>{{ t("tools.pump-lab.labels.flowRatio") }}</dt>
              <dd><span id="pu-ratio" class="hy-code">{{ view.result.flowRatio === null ? "—" : fmt(view.result.flowRatio, 3) }}</span></dd>
            </dl>
            <h3 class="pu-sub">{{ t("tools.pump-lab.labels.powerGroup") }}</h3>
            <dl class="hy-kv pu-kv">
              <dt>{{ t("tools.pump-lab.labels.efficiency") }}</dt>
              <dd><span id="pu-eff" class="hy-code">{{ view.result.efficiencyPct === null ? "—" : `${fmt(view.result.efficiencyPct, 2)}%` }}</span></dd>
              <dt>{{ t("tools.pump-lab.labels.hydraulicPower") }}</dt>
              <dd><span id="pu-phyd" class="hy-code">{{ view.result.hydraulicPowerKw === null ? "—" : `${fmt(view.result.hydraulicPowerKw, 3)} kW` }}</span></dd>
              <dt>{{ t("tools.pump-lab.labels.shaftPower") }}</dt>
              <dd><span id="pu-pshaft" class="hy-code">{{ view.result.shaftPowerKw === null ? "—" : `${fmt(view.result.shaftPowerKw, 3)} kW` }}</span></dd>
              <dt>{{ t("tools.pump-lab.labels.effectiveShutoff") }}</dt>
              <dd><span id="pu-effh0" class="hy-code">{{ fmt(view.result.effectiveShutoffHeadM, 2) }} m</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.pump-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.pu-mono {
  font-family: var(--hy-mono);
}
.pu-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.pu-main {
  flex: 1 1 470px;
  min-width: 280px;
}
.pu-side {
  flex: 0 0 250px;
  min-width: 220px;
}
.pu-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.pu-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.pu-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.pu-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.pu-curve {
  stroke-width: 2.3;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.pu-curve--pump {
  stroke: #2563eb;
}
.pu-curve--sys {
  stroke: #d97706;
}
.pu-curve--eta {
  stroke: #0f766e;
}
.pu-dot {
  stroke: var(--hy-surface);
  stroke-width: 1.4;
}
.pu-dot--op {
  fill: #dc2626;
}
.pu-dot--eta {
  fill: #0f766e;
}
.pu-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.pu-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.pu-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
}
.pu-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.pu-swatch {
  width: 14px;
  height: 4px;
  border-radius: 2px;
  display: inline-block;
}
.pu-swatch--pump {
  background: #2563eb;
}
.pu-swatch--sys {
  background: #d97706;
}
.pu-swatch--eta {
  background: #0f766e;
}
.pu-dot-legend {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
}
.pu-dot-legend--op {
  background: #dc2626;
}
.pu-status {
  display: inline-block;
  margin: 0 0 6px;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 12.5px;
  font-weight: 600;
}
.pu-status--ok {
  background: color-mix(in srgb, #059669 16%, transparent);
  color: #047857;
}
.pu-status--noflow,
.pu-status--overload {
  background: color-mix(in srgb, #dc2626 16%, transparent);
  color: #b91c1c;
}
.pu-kv {
  min-width: 0;
  margin: 0 0 10px;
}
.pu-kv dt,
.pu-kv dd {
  white-space: nowrap;
}
@media (max-width: 560px) {
  .pu-layout {
    flex-direction: column;
  }
  .pu-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
