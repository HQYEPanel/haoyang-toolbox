<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { satProps, solveRankine, type RankineInput, type RankineResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface RkForm {
  boiler: string;
  condenser: string;
  inletTemp: string;
  turbineEff: string;
  pumpEff: string;
  massFlow: string;
}

interface RkPreset {
  key: "standard" | "subcriticalLow" | "superheatHigh" | "ideal" | "highBackpressure";
  data: RkForm;
}

const PRESETS: RkPreset[] = [
  { key: "standard", data: { boiler: "4", condenser: "0.01", inletTemp: "500", turbineEff: "0.85", pumpEff: "0.8", massFlow: "100" } },
  { key: "subcriticalLow", data: { boiler: "2", condenser: "0.01", inletTemp: "400", turbineEff: "0.82", pumpEff: "0.75", massFlow: "50" } },
  { key: "superheatHigh", data: { boiler: "8", condenser: "0.005", inletTemp: "560", turbineEff: "0.88", pumpEff: "0.85", massFlow: "150" } },
  { key: "ideal", data: { boiler: "3", condenser: "0.02", inletTemp: "450", turbineEff: "1", pumpEff: "1", massFlow: "20" } },
  { key: "highBackpressure", data: { boiler: "1", condenser: "0.2", inletTemp: "300", turbineEff: "0.8", pumpEff: "0.8", massFlow: "30" } },
];

const form = ref<RkForm>({ ...PRESETS[0]!.data });
const numKeys = ["boiler", "condenser", "inletTemp", "turbineEff", "pumpEff", "massFlow"] as const;
type NumKey = (typeof numKeys)[number];

function applyPreset(p: RkPreset): void {
  form.value = { ...p.data };
}

const activePreset = computed(() => {
  const f = form.value;
  return PRESETS.find((p) => {
    for (const k of numKeys) if (p.data[k] !== f[k]) return false;
    return true;
  })?.key ?? "";
});

function readNumber(text: string): number | null {
  const v = text.trim();
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function fmt(value: number | null, digits = 3): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

const view = computed<{ result: RankineResult | null; error: string }>(() => {
  const parsed: Partial<Record<NumKey, number>> = {};
  for (const key of numKeys) {
    const n = readNumber(form.value[key]);
    if (n === null) return { result: null, error: t("tools.rankine-lab.invalid") };
    parsed[key] = n;
  }
  try {
    const input: RankineInput = {
      boilerMpa: parsed.boiler!, condenserMpa: parsed.condenser!,
      inletTempC: parsed.inletTemp!, turbineEff: parsed.turbineEff!,
      pumpEff: parsed.pumpEff!, massFlowKgs: parsed.massFlow!,
    };
    return { result: solveRankine(input), error: "" };
  } catch {
    return { result: null, error: t("tools.rankine-lab.invalid") };
  }
});

const PW = 430;
const PH = 330;
const M = { left: 44, right: 16, top: 16, bottom: 54 };

function niceTicks(min: number, max: number, count = 5): number[] {
  const span = max - min;
  if (!(span > 0)) return [min];
  const raw = span / count;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * pow).find((c) => c >= raw) ?? 10 * pow;
  const out: number[] = [];
  for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + step * 1e-6; v += step) {
    out.push(Number(v.toPrecision(10)));
  }
  return out;
}

const chart = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = PW - M.left - M.right;
  const plotH = PH - M.top - M.bottom;
  const dome = r.dome;
  const sMin = Math.min(...dome.map((d) => d.sf), ...r.states.map((s) => s.entropyKjkgk)) - 0.3;
  const sMax = Math.max(...dome.map((d) => d.sg), ...r.states.map((s) => s.entropyKjkgk)) + 0.3;
  const tMin = 0;
  const tMax = Math.max(r.input.inletTempC, ...dome.map((d) => d.tempC)) * 1.08 + 10;
  const xOf = (v: number): number => M.left + ((v - sMin) / (sMax - sMin)) * plotW;
  const yOf = (v: number): number => M.top + plotH - ((v - tMin) / (tMax - tMin)) * plotH;
  const left = dome.map((d, i) => `${i === 0 ? "M" : "L"}${xOf(d.sf).toFixed(2)},${yOf(d.tempC).toFixed(2)}`).join(" ");
  const right = dome.slice().reverse().map((d, i) => `${i === 0 ? "L" : "L"}${xOf(d.sg).toFixed(2)},${yOf(d.tempC).toFixed(2)}`).join(" ");
  const domePath = left + " " + right;
  const cyclePath = r.states
    .concat([r.states[0]!])
    .map((s, i) => `${i === 0 ? "M" : "L"}${xOf(s.entropyKjkgk).toFixed(2)},${yOf(s.tempC).toFixed(2)}`)
    .join(" ");
  const dots = r.states.map((s) => ({ x: xOf(s.entropyKjkgk), y: yOf(s.tempC), label: s.label }));
  return {
    domePath,
    cyclePath,
    dots,
    xTicks: niceTicks(sMin, sMax, 5).map((v) => ({ v, x: xOf(v) })),
    yTicks: niceTicks(tMin, tMax, 5).map((v) => ({ v, y: yOf(v) })),
    axisY0: yOf(tMin),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.rankine-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`rk-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.rankine-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.rankine-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="rk-boiler">{{ t("tools.rankine-lab.fields.boiler") }}</label>
          <input id="rk-boiler" v-model="form.boiler" class="hy-input rk-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rk-condenser">{{ t("tools.rankine-lab.fields.condenser") }}</label>
          <input id="rk-condenser" v-model="form.condenser" class="hy-input rk-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rk-temp">{{ t("tools.rankine-lab.fields.inletTemp") }}</label>
          <input id="rk-temp" v-model="form.inletTemp" class="hy-input rk-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rk-etat">{{ t("tools.rankine-lab.fields.turbineEff") }}</label>
          <input id="rk-etat" v-model="form.turbineEff" class="hy-input rk-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rk-etap">{{ t("tools.rankine-lab.fields.pumpEff") }}</label>
          <input id="rk-etap" v-model="form.pumpEff" class="hy-input rk-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rk-flow">{{ t("tools.rankine-lab.fields.massFlow") }}</label>
          <input id="rk-flow" v-model="form.massFlow" class="hy-input rk-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="rk-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && chart">
        <div class="rk-layout">
          <div class="rk-main">
            <span class="rk-sub">{{ t("tools.rankine-lab.labels.chartTs") }}</span>
            <svg id="rk-svg-ts" class="rk-svg" :viewBox="`0 0 ${PW} ${PH}`" role="img" :aria-label="t('tools.rankine-lab.labels.chartTs')">
              <line v-for="(tick, i) in chart.yTicks" :key="`rky${i}`" :x1="M.left" :y1="tick.y" :x2="PW - M.right" :y2="tick.y" class="rk-grid" />
              <line v-for="(tick, i) in chart.xTicks" :key="`rkx${i}`" :x1="tick.x" :y1="M.top" :x2="tick.x" :y2="PH - M.bottom" class="rk-grid" />
              <line :x1="M.left" :y1="chart.axisY0" :x2="PW - M.right" :y2="chart.axisY0" class="rk-axis" />
              <path id="rk-path-dome" :d="chart.domePath" class="rk-dome" fill="none" />
              <path id="rk-path-cycle" :d="chart.cyclePath" class="rk-cycle" fill="none" />
              <g id="rk-dots">
                <template v-for="dot in chart.dots" :key="dot.label">
                  <circle :id="'rk-dot-' + dot.label" :cx="dot.x" :cy="dot.y" r="3.8" class="rk-dot" />
                  <text :x="dot.x + 6" :y="dot.y - 5" class="rk-dot-label">{{ dot.label }}</text>
                </template>
              </g>
              <text v-for="(tick, i) in chart.yTicks" :key="`rkyl${i}`" :x="M.left - 6" :y="tick.y + 3" class="rk-tick" text-anchor="end">{{ fmt(tick.v, 0) }}</text>
              <text v-for="(tick, i) in chart.xTicks" :key="`rkxl${i}`" :x="tick.x" :y="PH - 34" class="rk-tick" text-anchor="middle">{{ fmt(tick.v, 1) }}</text>
              <text :x="M.left + chart.plotW / 2" :y="PH - 16" class="rk-ax" text-anchor="middle">{{ t("tools.rankine-lab.labels.axisS") }}</text>
              <text :x="10" :y="M.top + chart.plotH / 2" class="rk-ax" text-anchor="middle" :transform="`rotate(-90 10 ${M.top + chart.plotH / 2})`">{{ t("tools.rankine-lab.labels.axisT") }}</text>
              <text :x="M.left" :y="PH - 2" class="rk-legend rk-leg-dome">{{ t("tools.rankine-lab.labels.legendDome") }}</text>
              <text :x="M.left + chart.plotW" :y="PH - 2" class="rk-legend rk-leg-cycle" text-anchor="end">{{ t("tools.rankine-lab.labels.legendCycle") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.rankine-lab.notes.method") }}</p>
          </div>

          <div class="rk-side">
            <h3 class="rk-sub">{{ t("tools.rankine-lab.labels.groupInputs") }}</h3>
            <dl class="hy-kv rk-kv">
              <dt>{{ t("tools.rankine-lab.labels.boilerTs") }}</dt>
              <dd><span id="rk-tsb" class="hy-code">{{ fmt(satProps(view.result.input.boilerMpa).ts, 2) }} °C</span></dd>
              <dt>{{ t("tools.rankine-lab.labels.condenserTs") }}</dt>
              <dd><span id="rk-tsc" class="hy-code">{{ fmt(view.result.states[0]!.tempC, 2) }} °C</span></dd>
            </dl>

            <h3 class="rk-sub">{{ t("tools.rankine-lab.labels.groupStates") }}</h3>
            <dl class="hy-kv rk-kv">
              <dt>{{ t("tools.rankine-lab.labels.state1") }}</dt>
              <dd><span id="rk-h1" class="hy-code">{{ fmt(view.result.states[0]!.enthalpyKjkg, 2) }} kJ/kg</span> · <span class="hy-code">{{ fmt(view.result.states[0]!.entropyKjkgk, 4) }}</span></dd>
              <dt>{{ t("tools.rankine-lab.labels.state2") }}</dt>
              <dd><span id="rk-h2" class="hy-code">{{ fmt(view.result.states[1]!.enthalpyKjkg, 2) }} kJ/kg</span> · <span class="hy-code">{{ fmt(view.result.states[1]!.entropyKjkgk, 4) }}</span></dd>
              <dt>{{ t("tools.rankine-lab.labels.state3") }}</dt>
              <dd><span id="rk-h3" class="hy-code">{{ fmt(view.result.states[2]!.enthalpyKjkg, 2) }} kJ/kg</span> · <span class="hy-code">{{ fmt(view.result.states[2]!.entropyKjkgk, 4) }}</span></dd>
              <dt>{{ t("tools.rankine-lab.labels.state4") }}</dt>
              <dd><span id="rk-h4" class="hy-code">{{ fmt(view.result.states[3]!.enthalpyKjkg, 2) }} kJ/kg</span> · <span class="hy-code">{{ fmt(view.result.states[3]!.entropyKjkgk, 4) }}</span></dd>
            </dl>

            <h3 class="rk-sub">{{ t("tools.rankine-lab.labels.groupPerf") }}</h3>
            <dl class="hy-kv rk-kv">
              <dt>{{ t("tools.rankine-lab.labels.pumpWork") }}</dt>
              <dd><span id="rk-wp" class="hy-code">{{ fmt(view.result.pumpWorkKjkg, 3) }} kJ/kg</span></dd>
              <dt>{{ t("tools.rankine-lab.labels.turbineWork") }}</dt>
              <dd><span id="rk-wt" class="hy-code">{{ fmt(view.result.turbineWorkKjkg, 3) }} kJ/kg</span></dd>
              <dt>{{ t("tools.rankine-lab.labels.netWork") }}</dt>
              <dd><span id="rk-wnet" class="hy-code">{{ fmt(view.result.netWorkKjkg, 3) }} kJ/kg</span></dd>
              <dt>{{ t("tools.rankine-lab.labels.heatIn") }}</dt>
              <dd><span id="rk-qin" class="hy-code">{{ fmt(view.result.heatInKjkg, 3) }} kJ/kg</span></dd>
              <dt>{{ t("tools.rankine-lab.labels.heatOut") }}</dt>
              <dd><span id="rk-qout" class="hy-code">{{ fmt(view.result.heatOutKjkg, 3) }} kJ/kg</span></dd>
              <dt>{{ t("tools.rankine-lab.labels.efficiency") }}</dt>
              <dd><span id="rk-eta" class="hy-code">{{ fmt(view.result.efficiency * 100, 3) }} %</span></dd>
              <dt>{{ t("tools.rankine-lab.labels.power") }}</dt>
              <dd><span id="rk-power" class="hy-code">{{ fmt(view.result.powerKw, 2) }} kW</span></dd>
              <dt>{{ t("tools.rankine-lab.labels.steamRate") }}</dt>
              <dd><span id="rk-srate" class="hy-code">{{ fmt(view.result.steamRateKgkwh, 3) }} kg/kWh</span></dd>
              <dt>{{ t("tools.rankine-lab.labels.heatRate") }}</dt>
              <dd><span id="rk-hrate" class="hy-code">{{ fmt(view.result.heatRateKjkwh, 2) }} kJ/kWh</span></dd>
              <dt>{{ t("tools.rankine-lab.labels.x4") }}</dt>
              <dd><span id="rk-x4" class="hy-code">{{ view.result.exhaustQuality === null ? "—" : fmt(view.result.exhaustQuality, 4) }}</span></dd>
              <dt>{{ t("tools.rankine-lab.labels.sh4") }}</dt>
              <dd><span id="rk-sh4" class="hy-code">{{ view.result.exhaustSuperheatC === null ? "—" : `${fmt(view.result.exhaustSuperheatC, 3)} °C` }}</span></dd>
              <dt>{{ t("tools.rankine-lab.labels.x4s") }}</dt>
              <dd><span id="rk-x4s" class="hy-code">{{ view.result.isentropicQuality === null ? "—" : fmt(view.result.isentropicQuality, 4) }}</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.rankine-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.rk-mono { font-family: var(--hy-mono); }
.rk-layout { display: flex; flex-wrap: wrap; gap: 18px; align-items: flex-start; }
.rk-main { flex: 1 1 380px; min-width: 270px; }
.rk-side { flex: 0 0 268px; min-width: 230px; }
.rk-sub { font-size: 14px; font-weight: 600; display: block; margin: 10px 0 4px; }
.rk-svg { width: 100%; max-width: 460px; height: auto; border: 1px solid var(--hy-border); border-radius: 10px; background: var(--hy-surface-2); display: block; }
.rk-grid { stroke: var(--hy-border); stroke-width: 0.7; }
.rk-axis { stroke: #94a3b8; stroke-width: 1.1; }
.rk-dome { stroke: #94a3b8; stroke-width: 1.5; }
.rk-cycle { stroke: #2563eb; stroke-width: 2; }
.rk-dot { fill: #dc2626; stroke: #ffffff; stroke-width: 1; }
.rk-dot-label { font-size: 10px; fill: #b91c1c; font-weight: 600; }
.rk-tick { font-size: 10px; fill: var(--hy-muted); font-family: var(--hy-mono); }
.rk-ax { font-size: 10px; fill: var(--hy-muted); }
.rk-legend { font-size: 9.5px; }
.rk-leg-dome { fill: #64748b; }
.rk-leg-cycle { fill: #2563eb; }
.rk-kv { min-width: 0; margin: 0 0 8px; }
.rk-kv dt { font-size: 12.5px; }
.rk-kv dd { font-size: 13px; }
.rk-kv dt, .rk-kv dd { white-space: nowrap; }
</style>
