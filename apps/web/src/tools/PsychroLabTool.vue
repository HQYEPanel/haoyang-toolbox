<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { psychroChart, solvePsychro, type PsychroChart, type PsychroResult } from "@haoyang/science-tools";

const { t } = useI18n();

const dryBulbInput = ref("30");
const rhInput = ref("60");
const pressureInput = ref("101.325");

interface PsyPreset {
  key: "comfort" | "hot-humid" | "cold-dry" | "high-altitude";
  dryBulb: string;
  rh: string;
  pressure: string;
}

const PRESETS: PsyPreset[] = [
  { key: "comfort", dryBulb: "24", rh: "50", pressure: "101.325" },
  { key: "hot-humid", dryBulb: "32", rh: "75", pressure: "101.325" },
  { key: "cold-dry", dryBulb: "2", rh: "30", pressure: "101.325" },
  { key: "high-altitude", dryBulb: "20", rh: "50", pressure: "80" },
];

function applyPreset(preset: PsyPreset): void {
  dryBulbInput.value = preset.dryBulb;
  rhInput.value = preset.rh;
  pressureInput.value = preset.pressure;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.dryBulb === dryBulbInput.value.trim() &&
      p.rh === rhInput.value.trim() &&
      p.pressure === pressureInput.value.trim(),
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

interface PsyView {
  error: string;
  result: PsychroResult | null;
  chart: PsychroChart | null;
}

const view = computed<PsyView>(() => {
  const dry = readNumber(dryBulbInput.value);
  const rhPct = readNumber(rhInput.value);
  const pressure = readNumber(pressureInput.value);
  if (dry === null || rhPct === null || pressure === null) {
    return { error: t("tools.psychro-lab.invalid"), result: null, chart: null };
  }
  try {
    const result = solvePsychro({ dryBulbC: dry, relativeHumidity: rhPct / 100, pressureKpa: pressure });
    const tMin = Math.min(-10, Math.floor(dry / 5) * 5);
    const tMax = Math.max(50, Math.ceil(dry / 5) * 5);
    const wMax = Math.min(60, Math.max(30, Math.ceil((result.humidityRatioGkg + 2) / 5) * 5));
    const chart = psychroChart(pressure, tMin, tMax, wMax);
    return { error: "", result, chart };
  } catch {
    return { error: t("tools.psychro-lab.invalid"), result: null, chart: null };
  }
});

const CH = { W: 560, H: 410, left: 52, right: 18, top: 16, bottom: 42 };

function curvePath(points: { dryBulbC: number; humidityGkg: number }[], xOf: (v: number) => number, yOf: (v: number) => number): string {
  return points.map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.dryBulbC).toFixed(2)},${yOf(p.humidityGkg).toFixed(2)}`).join("");
}

const plot = computed(() => {
  const v = view.value;
  const { result, chart } = v;
  if (!result || !chart) return null;
  const { tMin, tMax, wMax } = chart;
  const plotW = CH.W - CH.left - CH.right;
  const plotH = CH.H - CH.top - CH.bottom;
  const xOf = (degC: number): number => CH.left + ((degC - tMin) / (tMax - tMin)) * plotW;
  const yOf = (wGkg: number): number => CH.top + (1 - wGkg / wMax) * plotH;
  const rhPaths = chart.rhCurves.map((c) => ({
    rh: c.rh,
    d: curvePath(c.points, xOf, yOf),
    label: c.points[c.points.length - 1]
      ? { x: xOf(c.points[c.points.length - 1]!.dryBulbC), y: yOf(c.points[c.points.length - 1]!.humidityGkg) }
      : null,
  }));
  const satPath = curvePath(chart.saturation, xOf, yOf);
  const satLast = chart.saturation[chart.saturation.length - 1] ?? null;
  const enthalpyPaths = chart.enthalpyLines.map((l) => ({
    h: l.h,
    d: curvePath(l.points, xOf, yOf),
    label: l.points[0] ? { x: xOf(l.points[0]!.dryBulbC), y: yOf(l.points[0]!.humidityGkg) } : null,
  }));
  const sx = xOf(result.input.dryBulbC);
  const sy = yOf(result.humidityRatioGkg);
  const dewX = xOf(result.dewPointC);
  const xTickStep = tMax - tMin > 60 ? 10 : 10;
  const xTicks: number[] = [];
  for (let v = Math.ceil(tMin / xTickStep) * xTickStep; v <= tMax + 1e-9; v += xTickStep) xTicks.push(v);
  const yStep = wMax <= 30 ? 5 : 10;
  const yTicks: number[] = [];
  for (let v = 0; v <= wMax + 1e-9; v += yStep) yTicks.push(v);
  return {
    rhPaths,
    satPath,
    satLast: satLast ? { x: xOf(satLast.dryBulbC), y: yOf(satLast.humidityGkg) } : null,
    enthalpyPaths,
    point: { x: sx, y: sy },
    dewPoint: { x: dewX, y: sy },
    xTicks: xTicks.map((value) => ({ value, x: xOf(value) })),
    yTicks: yTicks.map((value) => ({ value, y: yOf(value) })),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.psychro-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`psy-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.psychro-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.psychro-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="psy-db">{{ t("tools.psychro-lab.fields.dryBulb") }}</label>
          <input id="psy-db" v-model="dryBulbInput" class="hy-input psy-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="psy-rh">{{ t("tools.psychro-lab.fields.relativeHumidity") }}</label>
          <input id="psy-rh" v-model="rhInput" class="hy-input psy-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="psy-pressure">{{ t("tools.psychro-lab.fields.pressure") }}</label>
          <input id="psy-pressure" v-model="pressureInput" class="hy-input psy-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="psy-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && view.chart && plot">
        <div class="psy-layout">
          <div class="psy-main">
            <div class="psy-chart-head">
              <span class="psy-sub">{{ t("tools.psychro-lab.labels.chart") }}</span>
              <span class="psy-legend">
                <span><i class="psy-swatch psy-swatch--sat" />{{ t("tools.psychro-lab.labels.saturation") }}</span>
                <span><i class="psy-swatch psy-swatch--rh" />{{ t("tools.psychro-lab.labels.rhCurves") }}</span>
                <span><i class="psy-swatch psy-swatch--h" />{{ t("tools.psychro-lab.labels.enthalpyLines") }}</span>
                <span><i class="psy-swatch psy-swatch--point" />{{ t("tools.psychro-lab.labels.statePoint") }}</span>
              </span>
            </div>
            <svg id="psy-svg" class="psy-svg" :viewBox="`0 0 ${CH.W} ${CH.H}`" role="img" :aria-label="t('tools.psychro-lab.labels.chart')">
              <line v-for="(tick, i) in plot.yTicks" :key="`py${i}`" :x1="CH.left" :y1="tick.y" :x2="CH.W - CH.right" :y2="tick.y" class="psy-grid" />
              <line v-for="(tick, i) in plot.xTicks" :key="`px${i}`" :x1="tick.x" :y1="CH.top" :x2="tick.x" :y2="CH.H - CH.bottom" class="psy-grid" />
              <path v-for="(line, i) in plot.enthalpyPaths" :key="`eh${i}`" :d="line.d" class="psy-enthalpy" fill="none" />
              <path v-for="line in plot.rhPaths" :key="line.rh" :d="line.d" class="psy-rh" fill="none" />
              <path :d="plot.satPath" class="psy-sat" fill="none" />
              <text
                v-if="plot.satLast"
                :x="plot.satLast.x - 4"
                :y="plot.satLast.y + 12"
                class="psy-curve-label"
                text-anchor="end"
              >100%</text>
              <text
                v-for="(line, i) in plot.enthalpyPaths"
                :key="`ehl${i}`"
                :x="line.label ? line.label.x + 3 : 0"
                :y="line.label ? line.label.y - 4 : 0"
                class="psy-enthalpy-label"
              >{{ line.h }}</text>
              <line :x1="plot.dewPoint.x" :y1="plot.dewPoint.y" :x2="plot.point.x" :y2="plot.point.y" class="psy-dewline" />
              <line :x1="plot.point.x" :y1="plot.point.y" :x2="plot.point.x" :y2="CH.H - CH.bottom" class="psy-dropline" />
              <circle id="psy-dew-dot" :cx="plot.dewPoint.x" :cy="plot.dewPoint.y" r="4" class="psy-dot psy-dot--dew" />
              <circle id="psy-point" :cx="plot.point.x" :cy="plot.point.y" r="5.5" class="psy-dot psy-dot--state" />
              <text v-for="(tick, i) in plot.yTicks" :key="`pyl${i}`" :x="CH.left - 7" :y="tick.y + 4" class="psy-tick" text-anchor="end">{{ tick.value }}</text>
              <text v-for="(tick, i) in plot.xTicks" :key="`pxl${i}`" :x="tick.x" :y="CH.H - 20" class="psy-tick" text-anchor="middle">{{ tick.value }}</text>
              <text :x="CH.left + plot.plotW / 2" :y="CH.H - 5" class="psy-ax" text-anchor="middle">{{ t("tools.psychro-lab.labels.axisTemp") }}</text>
              <text :x="13" :y="CH.top + plot.plotH / 2" class="psy-ax" text-anchor="middle" :transform="`rotate(-90 13 ${CH.top + plot.plotH / 2})`">{{ t("tools.psychro-lab.labels.axisHumidity") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.psychro-lab.notes.chart") }}</p>
          </div>

          <div class="psy-side">
            <h3 class="psy-sub">{{ t("tools.psychro-lab.labels.readouts") }}</h3>
            <dl class="hy-kv psy-kv">
              <dt>{{ t("tools.psychro-lab.labels.rh") }}</dt>
              <dd><span id="psy-rh-out" class="hy-code">{{ fmt(view.result.relativeHumidity * 100, 1) }}%</span></dd>
              <dt>{{ t("tools.psychro-lab.labels.humidityRatio") }}</dt>
              <dd><span id="psy-w" class="hy-code">{{ fmt(view.result.humidityRatioGkg, 3) }} g/kg</span></dd>
              <dt>{{ t("tools.psychro-lab.labels.saturationRatio") }}</dt>
              <dd><span id="psy-ws" class="hy-code">{{ fmt(view.result.saturationHumidityRatio * 1000, 3) }} g/kg</span></dd>
              <dt>{{ t("tools.psychro-lab.labels.degreeSat") }}</dt>
              <dd><span id="psy-mu" class="hy-code">{{ fmt(view.result.degreeOfSaturation * 100, 2) }}%</span></dd>
              <dt>{{ t("tools.psychro-lab.labels.vaporPressure") }}</dt>
              <dd><span id="psy-pv" class="hy-code">{{ fmt(view.result.vaporPressureKpa, 3) }} kPa</span></dd>
              <dt>{{ t("tools.psychro-lab.labels.saturationPressure") }}</dt>
              <dd><span id="psy-pws" class="hy-code">{{ fmt(view.result.saturationPressurePa / 1000, 3) }} kPa</span></dd>
              <dt>{{ t("tools.psychro-lab.labels.enthalpy") }}</dt>
              <dd><span id="psy-h" class="hy-code">{{ fmt(view.result.enthalpyKjKg, 2) }} kJ/kg</span></dd>
              <dt>{{ t("tools.psychro-lab.labels.specificVolume") }}</dt>
              <dd><span id="psy-v" class="hy-code">{{ fmt(view.result.specificVolumeM3Kg, 4) }} m³/kg</span></dd>
              <dt>{{ t("tools.psychro-lab.labels.density") }}</dt>
              <dd><span id="psy-rho" class="hy-code">{{ fmt(view.result.densityKgM3, 4) }} kg/m³</span></dd>
              <dt>{{ t("tools.psychro-lab.labels.dewPoint") }}</dt>
              <dd><span id="psy-dew" class="hy-code">{{ fmt(view.result.dewPointC, 2) }} °C</span></dd>
              <dt>{{ t("tools.psychro-lab.labels.wetBulb") }}</dt>
              <dd><span id="psy-wet" class="hy-code">{{ fmt(view.result.wetBulbC, 2) }} °C</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.psychro-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.psy-mono {
  font-family: var(--hy-mono);
}
.psy-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.psy-main {
  flex: 1 1 480px;
  min-width: 280px;
}
.psy-side {
  flex: 0 0 250px;
  min-width: 220px;
}
.psy-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 6px 0 5px;
}
.psy-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.psy-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.psy-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.psy-rh {
  stroke: #93c5fd;
  stroke-width: 1.1;
}
.psy-sat {
  stroke: #2563eb;
  stroke-width: 2;
}
.psy-enthalpy {
  stroke: #9ca3af;
  stroke-width: 0.9;
  stroke-dasharray: 5 4;
}
.psy-enthalpy-label {
  font-size: 9px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.psy-curve-label {
  font-size: 10px;
  fill: #2563eb;
  font-weight: 600;
}
.psy-dewline {
  stroke: #d97706;
  stroke-width: 1.4;
  stroke-dasharray: 4 3;
}
.psy-dropline {
  stroke: #94a3b8;
  stroke-width: 1;
  stroke-dasharray: 3 3;
}
.psy-dot {
  stroke: var(--hy-surface);
  stroke-width: 1.4;
}
.psy-dot--state {
  fill: #dc2626;
}
.psy-dot--dew {
  fill: #d97706;
}
.psy-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.psy-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.psy-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
}
.psy-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.psy-swatch {
  width: 14px;
  height: 4px;
  border-radius: 2px;
  display: inline-block;
}
.psy-swatch--sat {
  background: #2563eb;
}
.psy-swatch--rh {
  background: #93c5fd;
}
.psy-swatch--h {
  background: #9ca3af;
}
.psy-swatch--point {
  background: #dc2626;
}
.psy-kv {
  min-width: 0;
  margin: 0 0 6px;
}
.psy-kv dt,
.psy-kv dd {
  white-space: nowrap;
}
@media (max-width: 560px) {
  .psy-layout {
    flex-direction: column;
  }
  .psy-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
