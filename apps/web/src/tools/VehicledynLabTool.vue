<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solveVehicle, type VehicleInput, type VehicleResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface VdForm {
  mass: string;
  iz: string;
  a: string;
  b: string;
  cf: string;
  cr: string;
  speed: string;
  steer: string;
  duration: string;
}

interface VdPreset {
  key: "sedanUnder" | "neutral" | "oversteer" | "lowSpeed" | "highSpeed";
  data: VdForm;
}

const PRESETS: VdPreset[] = [
  { key: "sedanUnder", data: { mass: "1500", iz: "2500", a: "1.2", b: "1.5", cf: "110000", cr: "80000", speed: "25", steer: "2", duration: "6" } },
  { key: "neutral", data: { mass: "1500", iz: "2500", a: "1.2", b: "1.5", cf: "100000", cr: "80000", speed: "25", steer: "2", duration: "6" } },
  { key: "oversteer", data: { mass: "1500", iz: "2500", a: "1.2", b: "1.5", cf: "70000", cr: "90000", speed: "20", steer: "2", duration: "6" } },
  { key: "lowSpeed", data: { mass: "1500", iz: "2500", a: "1.2", b: "1.5", cf: "110000", cr: "80000", speed: "10", steer: "2", duration: "6" } },
  { key: "highSpeed", data: { mass: "1500", iz: "2500", a: "1.2", b: "1.5", cf: "110000", cr: "80000", speed: "32", steer: "2", duration: "6" } },
];

const form = ref<VdForm>({ ...PRESETS[0]!.data });
const numKeys = ["mass", "iz", "a", "b", "cf", "cr", "speed", "steer", "duration"] as const;
type NumKey = (typeof numKeys)[number];

function applyPreset(p: VdPreset): void {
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

function fmtSci(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  if (value !== 0 && Math.abs(value) < 0.001) return value.toExponential(2);
  return fmt(value, 6);
}

const view = computed<{ result: VehicleResult | null; error: string }>(() => {
  const parsed: Partial<Record<NumKey, number>> = {};
  for (const key of numKeys) {
    const n = readNumber(form.value[key]);
    if (n === null) return { result: null, error: t("tools.vehicledyn-lab.invalid") };
    parsed[key] = n;
  }
  try {
    const input: VehicleInput = {
      massKg: parsed.mass!, izKgM2: parsed.iz!, aM: parsed.a!, bM: parsed.b!,
      cfNrad: parsed.cf!, crNrad: parsed.cr!, speedMs: parsed.speed!,
      steerDeg: parsed.steer!, durationS: parsed.duration!,
    };
    return { result: solveVehicle(input), error: "" };
  } catch {
    return { result: null, error: t("tools.vehicledyn-lab.invalid") };
  }
});

const PW = 430;
const PH = 318;
const M = { left: 52, right: 16, top: 16, bottom: 44 };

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
  const vals = r.samples.map((s) => s.r);
  const rawMin = Math.min(0, ...vals, r.yawRateSs);
  const rawMax = Math.max(0, ...vals, r.yawRateSs);
  const pad = Math.max(0.02, (rawMax - rawMin) * 0.1);
  const yMin = rawMin - pad;
  const yMax = rawMax + pad;
  const tMax = Math.max(1e-6, r.input.durationS);
  const xOf = (v: number): number => M.left + (v / tMax) * plotW;
  const yOf = (v: number): number => M.top + plotH - ((v - yMin) / (yMax - yMin)) * plotH;
  const path = r.samples
    .map((s, i) => `${i === 0 ? "M" : "L"}${xOf(s.t).toFixed(2)},${yOf(s.r).toFixed(2)}`)
    .join(" ");
  return {
    path,
    ssY: yOf(r.yawRateSs),
    axisY0: yOf(0),
    xTicks: niceTicks(0, tMax, 4).map((v) => ({ v, x: xOf(v) })),
    yTicks: niceTicks(yMin, yMax, 5).map((v) => ({ v, y: yOf(v) })),
    plotW,
    plotH,
  };
});

const steerTypeKey = computed(() => {
  const type = view.value.result?.steeringType;
  if (type === "understeer") return "tools.vehicledyn-lab.labels.typeUnder";
  if (type === "oversteer") return "tools.vehicledyn-lab.labels.typeOver";
  return type ? "tools.vehicledyn-lab.labels.typeNeutral" : "";
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.vehicledyn-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`vd-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.vehicledyn-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.vehicledyn-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="vd-mass">{{ t("tools.vehicledyn-lab.fields.mass") }}</label>
          <input id="vd-mass" v-model="form.mass" class="hy-input vd-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="vd-iz">{{ t("tools.vehicledyn-lab.fields.iz") }}</label>
          <input id="vd-iz" v-model="form.iz" class="hy-input vd-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="vd-a">{{ t("tools.vehicledyn-lab.fields.a") }}</label>
          <input id="vd-a" v-model="form.a" class="hy-input vd-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="vd-b">{{ t("tools.vehicledyn-lab.fields.b") }}</label>
          <input id="vd-b" v-model="form.b" class="hy-input vd-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="vd-cf">{{ t("tools.vehicledyn-lab.fields.cf") }}</label>
          <input id="vd-cf" v-model="form.cf" class="hy-input vd-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="vd-cr">{{ t("tools.vehicledyn-lab.fields.cr") }}</label>
          <input id="vd-cr" v-model="form.cr" class="hy-input vd-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="vd-speed">{{ t("tools.vehicledyn-lab.fields.speed") }}</label>
          <input id="vd-speed" v-model="form.speed" class="hy-input vd-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="vd-steer">{{ t("tools.vehicledyn-lab.fields.steer") }}</label>
          <input id="vd-steer" v-model="form.steer" class="hy-input vd-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="vd-duration">{{ t("tools.vehicledyn-lab.fields.duration") }}</label>
          <input id="vd-duration" v-model="form.duration" class="hy-input vd-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="vd-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && chart">
        <div class="vd-layout">
          <div class="vd-main">
            <span class="vd-sub">{{ t("tools.vehicledyn-lab.labels.chartStep") }}</span>
            <svg id="vd-svg-step" class="vd-svg" :viewBox="`0 0 ${PW} ${PH}`" role="img" :aria-label="t('tools.vehicledyn-lab.labels.chartStep')">
              <line v-for="(tick, i) in chart.yTicks" :key="`vdy${i}`" :x1="M.left" :y1="tick.y" :x2="PW - M.right" :y2="tick.y" class="vd-grid" />
              <line v-for="(tick, i) in chart.xTicks" :key="`vdx${i}`" :x1="tick.x" :y1="M.top" :x2="tick.x" :y2="PH - M.bottom" class="vd-grid" />
              <line :x1="M.left" :y1="chart.axisY0" :x2="PW - M.right" :y2="chart.axisY0" class="vd-axis" />
              <line id="vd-line-ss" :x1="M.left" :y1="chart.ssY" :x2="PW - M.right" :y2="chart.ssY" class="vd-ss" />
              <path id="vd-path-r" :d="chart.path" class="vd-curve" fill="none" />
              <text v-for="(tick, i) in chart.yTicks" :key="`vdyl${i}`" :x="M.left - 6" :y="tick.y + 3" class="vd-tick" text-anchor="end">{{ fmt(tick.v, 2) }}</text>
              <text v-for="(tick, i) in chart.xTicks" :key="`vdxl${i}`" :x="tick.x" :y="PH - 24" class="vd-tick" text-anchor="middle">{{ fmt(tick.v, 1) }}</text>
              <text :x="M.left + chart.plotW / 2" :y="PH - 6" class="vd-ax" text-anchor="middle">{{ t("tools.vehicledyn-lab.labels.axisTime") }}</text>
              <text :x="10" :y="M.top + chart.plotH / 2" class="vd-ax" text-anchor="middle" :transform="`rotate(-90 10 ${M.top + chart.plotH / 2})`">{{ t("tools.vehicledyn-lab.labels.axisYaw") }}</text>
            </svg>
            <div class="vd-legend">
              <span><i class="vd-swatch vd-sw-yaw"></i>{{ t("tools.vehicledyn-lab.labels.legendYaw") }}</span>
              <span><i class="vd-swatch vd-sw-ss"></i>{{ t("tools.vehicledyn-lab.labels.legendSs") }}</span>
            </div>
            <p class="hy-note">{{ t("tools.vehicledyn-lab.notes.method") }}</p>
          </div>

          <div class="vd-side">
            <h3 class="vd-sub">{{ t("tools.vehicledyn-lab.labels.groupModel") }}</h3>
            <dl class="hy-kv vd-kv">
              <dt>{{ t("tools.vehicledyn-lab.labels.traceA") }}</dt>
              <dd><span id="vd-trace" class="hy-code">{{ fmt(view.result.traceA, 4) }}</span></dd>
              <dt>{{ t("tools.vehicledyn-lab.labels.detA") }}</dt>
              <dd><span id="vd-det" class="hy-code">{{ fmt(view.result.detA, 4) }}</span></dd>
              <dt>{{ t("tools.vehicledyn-lab.labels.omegaN") }}</dt>
              <dd><span id="vd-wn" class="hy-code">{{ view.result.omegaN === null ? "—" : `${fmt(view.result.omegaN, 4)} rad/s` }}</span></dd>
              <dt>{{ t("tools.vehicledyn-lab.labels.zeta") }}</dt>
              <dd><span id="vd-zeta" class="hy-code">{{ fmt(view.result.zeta, 4) }}</span></dd>
              <dt>{{ t("tools.vehicledyn-lab.labels.stable") }}</dt>
              <dd><span id="vd-stable" class="hy-code">{{ t(view.result.stable ? "tools.vehicledyn-lab.labels.yes" : "tools.vehicledyn-lab.labels.no") }}</span></dd>
            </dl>

            <h3 class="vd-sub">{{ t("tools.vehicledyn-lab.labels.groupSteady") }}</h3>
            <dl class="hy-kv vd-kv">
              <dt>{{ t("tools.vehicledyn-lab.labels.steerType") }}</dt>
              <dd><span id="vd-steertype" class="hy-code">{{ steerTypeKey ? t(steerTypeKey) : "—" }}</span></dd>
              <dt>{{ t("tools.vehicledyn-lab.labels.understeerK") }}</dt>
              <dd><span id="vd-k" class="hy-code">{{ fmtSci(view.result.understeerK) }}</span></dd>
              <dt>{{ t("tools.vehicledyn-lab.labels.charSpeed") }}</dt>
              <dd><span id="vd-ch" class="hy-code">{{ view.result.characteristicSpeedMs === null ? "—" : `${fmt(view.result.characteristicSpeedMs, 3)} m/s` }}</span></dd>
              <dt>{{ t("tools.vehicledyn-lab.labels.critSpeed") }}</dt>
              <dd><span id="vd-crit" class="hy-code">{{ view.result.criticalSpeedMs === null ? "—" : `${fmt(view.result.criticalSpeedMs, 3)} m/s` }}</span></dd>
              <dt>{{ t("tools.vehicledyn-lab.labels.yawSs") }}</dt>
              <dd><span id="vd-rss" class="hy-code">{{ fmt(view.result.yawRateSs, 4) }} rad/s</span></dd>
              <dt>{{ t("tools.vehicledyn-lab.labels.yawGain") }}</dt>
              <dd><span id="vd-gain" class="hy-code">{{ fmt(view.result.yawGainSs, 4) }}</span></dd>
              <dt>{{ t("tools.vehicledyn-lab.labels.beta") }}</dt>
              <dd><span id="vd-beta" class="hy-code">{{ fmt(view.result.betaDegSs, 3) }}°</span></dd>
              <dt>{{ t("tools.vehicledyn-lab.labels.radius") }}</dt>
              <dd><span id="vd-radius" class="hy-code">{{ fmt(view.result.radiusSs, 3) }} m</span></dd>
              <dt>{{ t("tools.vehicledyn-lab.labels.ay") }}</dt>
              <dd><span id="vd-ay" class="hy-code">{{ fmt(view.result.lateralAccSs, 3) }} m/s²</span></dd>
            </dl>

            <h3 class="vd-sub">{{ t("tools.vehicledyn-lab.labels.groupTransient") }}</h3>
            <dl class="hy-kv vd-kv">
              <dt>{{ t("tools.vehicledyn-lab.labels.peak") }}</dt>
              <dd><span id="vd-peak" class="hy-code">{{ fmt(view.result.peakYawRate, 4) }} rad/s</span></dd>
              <dt>{{ t("tools.vehicledyn-lab.labels.os") }}</dt>
              <dd><span id="vd-os" class="hy-code">{{ fmt(view.result.overshootPct, 3) }} %</span></dd>
              <dt>{{ t("tools.vehicledyn-lab.labels.rise") }}</dt>
              <dd><span id="vd-rise" class="hy-code">{{ view.result.riseTimeS === null ? "—" : `${fmt(view.result.riseTimeS, 3)} s` }}</span></dd>
              <dt>{{ t("tools.vehicledyn-lab.labels.settle") }}</dt>
              <dd><span id="vd-settle" class="hy-code">{{ view.result.settleTimeS === null ? "—" : `${fmt(view.result.settleTimeS, 3)} s` }}</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.vehicledyn-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.vd-mono { font-family: var(--hy-mono); }
.vd-layout { display: flex; flex-wrap: wrap; gap: 18px; align-items: flex-start; }
.vd-main { flex: 1 1 380px; min-width: 270px; }
.vd-side { flex: 0 0 256px; min-width: 220px; }
.vd-sub { font-size: 14px; font-weight: 600; display: block; margin: 10px 0 4px; }
.vd-svg { width: 100%; max-width: 460px; height: auto; border: 1px solid var(--hy-border); border-radius: 10px; background: var(--hy-surface-2); display: block; }
.vd-grid { stroke: var(--hy-border); stroke-width: 0.7; }
.vd-axis { stroke: #94a3b8; stroke-width: 1.1; }
.vd-ss { stroke: #059669; stroke-width: 1.4; stroke-dasharray: 5 4; }
.vd-curve { stroke: #2563eb; stroke-width: 2; }
.vd-tick { font-size: 10px; fill: var(--hy-muted); font-family: var(--hy-mono); }
.vd-ax { font-size: 10px; fill: var(--hy-muted); }
.vd-kv { min-width: 0; margin: 0 0 8px; }
.vd-kv dt { font-size: 12.5px; }
.vd-kv dd { font-size: 13px; }
.vd-kv dt, .vd-kv dd { white-space: nowrap; }
.vd-legend { display: flex; flex-wrap: wrap; gap: 8px 14px; margin-top: 6px; font-size: 11.5px; color: var(--hy-muted); }
.vd-legend span { display: inline-flex; align-items: center; gap: 5px; }
.vd-swatch { display: inline-block; width: 14px; height: 3px; border-radius: 2px; }
.vd-sw-yaw { background: #2563eb; }
.vd-sw-ss { border-top: 2px dashed #059669; height: 0; }
</style>
