<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  DEWATER_MODES,
  solveDewatering,
  type DewaterMode,
  type DewateringInput,
  type DewateringResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

interface DwPreset {
  key: "singleStd" | "singleClay" | "pitStd" | "pitDeep";
  mode: DewaterMode;
  h: string;
  k: string;
  s: string;
  rw: string;
  area: string;
  wells: string;
  obs: string;
}

const PRESETS: DwPreset[] = [
  { key: "singleStd", mode: "single", h: "20", k: "10", s: "6", rw: "0.3", area: "400", wells: "4", obs: "20" },
  { key: "singleClay", mode: "single", h: "15", k: "0.2", s: "5", rw: "0.3", area: "400", wells: "4", obs: "10" },
  { key: "pitStd", mode: "pit", h: "18", k: "8", s: "6", rw: "0.4", area: "400", wells: "8", obs: "30" },
  { key: "pitDeep", mode: "pit", h: "25", k: "15", s: "10", rw: "0.5", area: "1600", wells: "12", obs: "30" },
];

const mode = ref<DewaterMode>(PRESETS[0]!.mode);
const hInput = ref(PRESETS[0]!.h);
const kInput = ref(PRESETS[0]!.k);
const sInput = ref(PRESETS[0]!.s);
const rwInput = ref(PRESETS[0]!.rw);
const areaInput = ref(PRESETS[0]!.area);
const wellsInput = ref(PRESETS[0]!.wells);
const obsInput = ref(PRESETS[0]!.obs);

function applyPreset(p: DwPreset): void {
  mode.value = p.mode;
  hInput.value = p.h;
  kInput.value = p.k;
  sInput.value = p.s;
  rwInput.value = p.rw;
  areaInput.value = p.area;
  wellsInput.value = p.wells;
  obsInput.value = p.obs;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.mode === mode.value &&
      p.h === hInput.value.trim() &&
      p.k === kInput.value.trim() &&
      p.s === sInput.value.trim() &&
      p.rw === rwInput.value.trim() &&
      p.area === areaInput.value.trim() &&
      p.wells === wellsInput.value.trim() &&
      p.obs === obsInput.value.trim(),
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

const view = computed<{ result: DewateringResult | null; error: string }>(() => {
  const h = readNumber(hInput.value);
  const k = readNumber(kInput.value);
  const s = readNumber(sInput.value);
  const rw = readNumber(rwInput.value);
  const obs = readNumber(obsInput.value);
  const area = readNumber(areaInput.value);
  const wells = readNumber(wellsInput.value);
  if ([h, k, s, rw, obs].some((v) => v === null)) {
    return { result: null, error: t("tools.dewatering-lab.invalid") };
  }
  if (mode.value === "pit" && (area === null || wells === null)) {
    return { result: null, error: t("tools.dewatering-lab.invalid") };
  }
  try {
    const input: DewateringInput = {
      mode: mode.value,
      aquiferThicknessM: h!,
      permeabilityMPerDay: k!,
      drawdownM: s!,
      wellRadiusM: rw!,
      areaM2: area ?? 400,
      wellCount: wells ?? 4,
      obsDistanceM: obs!,
    };
    return { result: solveDewatering(input), error: "" };
  } catch {
    return { result: null, error: t("tools.dewatering-lab.invalid") };
  }
});

const PROF = { W: 540, H: 286, left: 54, right: 18, top: 18, bottom: 42 };

const profilePlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = PROF.W - PROF.left - PROF.right;
  const plotH = PROF.H - PROF.top - PROF.bottom;
  const h = r.input.aquiferThicknessM;
  let hMin = r.headAtRadiusM;
  for (const p of r.profile) hMin = Math.min(hMin, p.h);
  const yLo = Math.max(0, hMin * 0.9);
  const yHi = h * 1.06;
  const xOf = (rad: number): number => PROF.left + (rad / r.influenceRadiusM) * plotW;
  const yOf = (val: number): number => PROF.top + ((yHi - val) / (yHi - yLo)) * plotH;
  const path = r.profile
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.r).toFixed(2)},${yOf(p.h).toFixed(2)}`)
    .join("");
  const obsR = Math.min(r.input.obsDistanceM, r.influenceRadiusM);
  return {
    path,
    waterY: yOf(h),
    levelY: yOf(r.headAtRadiusM),
    obsX: xOf(obsR),
    obsY: yOf(h - r.drawdownAtObs),
    xTicks: niceTicks(0, r.influenceRadiusM, 4).map((v) => ({ v, x: xOf(v) })),
    yTicks: niceTicks(yLo, yHi, 4).map((v) => ({ v, y: yOf(v) })),
    plotW,
    plotH,
  };
});

const QCH = { W: 540, H: 250, left: 58, right: 18, top: 18, bottom: 42 };

const qPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = QCH.W - QCH.left - QCH.right;
  const plotH = QCH.H - QCH.top - QCH.bottom;
  const sMax = r.qCurve[r.qCurve.length - 1]!.s;
  let qMax = r.totalQ;
  for (const p of r.qCurve) qMax = Math.max(qMax, p.q);
  qMax *= 1.1;
  const xOf = (s: number): number => QCH.left + (s / sMax) * plotW;
  const yOf = (q: number): number => QCH.top + (1 - q / qMax) * plotH;
  const path = r.qCurve
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.s).toFixed(2)},${yOf(p.q).toFixed(2)}`)
    .join("");
  return {
    path,
    dotX: xOf(r.input.drawdownM),
    dotY: yOf(r.totalQ),
    xTicks: niceTicks(0, sMax, 4).map((v) => ({ v, x: xOf(v) })),
    yTicks: niceTicks(0, qMax, 4).map((v) => ({ v, y: yOf(v) })),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.dewatering-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`dw-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.dewatering-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.dewatering-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="dw-mode">{{ t("tools.dewatering-lab.fields.mode") }}</label>
          <select id="dw-mode" v-model="mode" class="hy-input dw-mono">
            <option v-for="m in DEWATER_MODES" :key="m" :value="m">{{ t(`tools.dewatering-lab.modes.${m}`) }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="dw-h">{{ t("tools.dewatering-lab.fields.aquiferThicknessM") }}</label>
          <input id="dw-h" v-model="hInput" class="hy-input dw-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="dw-k">{{ t("tools.dewatering-lab.fields.permeabilityMPerDay") }}</label>
          <input id="dw-k" v-model="kInput" class="hy-input dw-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="dw-s">{{ t("tools.dewatering-lab.fields.drawdownM") }}</label>
          <input id="dw-s" v-model="sInput" class="hy-input dw-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="dw-rw">{{ t("tools.dewatering-lab.fields.wellRadiusM") }}</label>
          <input id="dw-rw" v-model="rwInput" class="hy-input dw-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="dw-area">{{ t("tools.dewatering-lab.fields.areaM2") }}</label>
          <input id="dw-area" v-model="areaInput" class="hy-input dw-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :disabled="mode === 'single'" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="dw-n">{{ t("tools.dewatering-lab.fields.wellCount") }}</label>
          <input id="dw-n" v-model="wellsInput" class="hy-input dw-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" :disabled="mode === 'single'" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="dw-obs">{{ t("tools.dewatering-lab.fields.obsDistanceM") }}</label>
          <input id="dw-obs" v-model="obsInput" class="hy-input dw-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="dw-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && profilePlot && qPlot">
        <div class="dw-layout">
          <div class="dw-main">
            <div class="dw-chart-head">
              <span class="dw-sub">{{ t("tools.dewatering-lab.labels.chartProfile") }}</span>
              <span class="dw-legend">
                <span><i class="dw-swatch dw-swatch--water" />{{ t("tools.dewatering-lab.labels.legendWater") }}</span>
                <span><i class="dw-swatch dw-swatch--level" />{{ t("tools.dewatering-lab.labels.legendLevel") }}</span>
                <span><i class="dw-swatch dw-swatch--profile" />{{ t("tools.dewatering-lab.labels.legendProfile") }}</span>
                <span><i class="dw-dot" />{{ t("tools.dewatering-lab.labels.legendObs") }}</span>
              </span>
            </div>
            <svg id="dw-svg-profile" class="dw-svg" :viewBox="`0 0 ${PROF.W} ${PROF.H}`" role="img" :aria-label="t('tools.dewatering-lab.labels.chartProfile')">
              <line v-for="(tick, i) in profilePlot.yTicks" :key="`py${i}`" :x1="PROF.left" :y1="tick.y" :x2="PROF.W - PROF.right" :y2="tick.y" class="dw-grid" />
              <line v-for="(tick, i) in profilePlot.xTicks" :key="`px${i}`" :x1="tick.x" :y1="PROF.top" :x2="tick.x" :y2="PROF.H - PROF.bottom" class="dw-grid" />
              <line :x1="PROF.left" :y1="profilePlot.waterY" :x2="PROF.W - PROF.right" :y2="profilePlot.waterY" class="dw-water" />
              <line :x1="PROF.left" :y1="profilePlot.levelY" :x2="PROF.W - PROF.right" :y2="profilePlot.levelY" class="dw-level" />
              <path id="dw-path-profile" :d="profilePlot.path" class="dw-curve" fill="none" />
              <line :x1="profilePlot.obsX" :y1="PROF.top" :x2="profilePlot.obsX" :y2="PROF.H - PROF.bottom" class="dw-obsline" />
              <circle id="dw-dot-obs" :cx="profilePlot.obsX" :cy="profilePlot.obsY" r="4.2" class="dw-point" />
              <text v-for="(tick, i) in profilePlot.yTicks" :key="`pyl${i}`" :x="PROF.left - 8" :y="tick.y + 4" class="dw-tick" text-anchor="end">{{ fmt(tick.v, tick.v < 10 ? 1 : 0) }}</text>
              <text v-for="(tick, i) in profilePlot.xTicks" :key="`pxl${i}`" :x="tick.x" :y="PROF.H - 22" class="dw-tick" text-anchor="middle">{{ fmt(tick.v, tick.v < 10 ? 1 : 0) }}</text>
              <text :x="PROF.left + profilePlot.plotW / 2" :y="PROF.H - 5" class="dw-ax" text-anchor="middle">{{ t("tools.dewatering-lab.labels.axisRadius") }}</text>
              <text :x="14" :y="PROF.top + profilePlot.plotH / 2" class="dw-ax" text-anchor="middle" :transform="`rotate(-90 14 ${PROF.top + profilePlot.plotH / 2})`">{{ t("tools.dewatering-lab.labels.axisHead") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.dewatering-lab.notes.profile") }}</p>

            <div class="dw-chart-head">
              <span class="dw-sub">{{ t("tools.dewatering-lab.labels.chartQ") }}</span>
              <span class="dw-legend">
                <span><i class="dw-swatch dw-swatch--profile" />{{ t("tools.dewatering-lab.labels.legendQ") }}</span>
                <span><i class="dw-dot" />{{ t("tools.dewatering-lab.labels.legendNow") }}</span>
              </span>
            </div>
            <svg id="dw-svg-q" class="dw-svg" :viewBox="`0 0 ${QCH.W} ${QCH.H}`" role="img" :aria-label="t('tools.dewatering-lab.labels.chartQ')">
              <line v-for="(tick, i) in qPlot.yTicks" :key="`qy${i}`" :x1="QCH.left" :y1="tick.y" :x2="QCH.W - QCH.right" :y2="tick.y" class="dw-grid" />
              <line v-for="(tick, i) in qPlot.xTicks" :key="`qx${i}`" :x1="tick.x" :y1="QCH.top" :x2="tick.x" :y2="QCH.H - QCH.bottom" class="dw-grid" />
              <path id="dw-path-q" :d="qPlot.path" class="dw-curve" stroke="#2563eb" fill="none" />
              <circle id="dw-dot-q" :cx="qPlot.dotX" :cy="qPlot.dotY" r="4.2" class="dw-point" />
              <text v-for="(tick, i) in qPlot.yTicks" :key="`qyl${i}`" :x="QCH.left - 8" :y="tick.y + 4" class="dw-tick" text-anchor="end">{{ fmt(tick.v, tick.v < 10 ? 1 : 0) }}</text>
              <text v-for="(tick, i) in qPlot.xTicks" :key="`qxl${i}`" :x="tick.x" :y="QCH.H - 22" class="dw-tick" text-anchor="middle">{{ fmt(tick.v, tick.v < 10 ? 1 : 0) }}</text>
              <text :x="QCH.left + qPlot.plotW / 2" :y="QCH.H - 5" class="dw-ax" text-anchor="middle">{{ t("tools.dewatering-lab.labels.axisDrawdown") }}</text>
              <text :x="14" :y="QCH.top + qPlot.plotH / 2" class="dw-ax" text-anchor="middle" :transform="`rotate(-90 14 ${QCH.top + qPlot.plotH / 2})`">{{ t("tools.dewatering-lab.labels.axisQ") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.dewatering-lab.notes.qcurve") }}</p>
          </div>

          <div class="dw-side">
            <h3 class="dw-sub">{{ t("tools.dewatering-lab.labels.groupParams") }}</h3>
            <dl class="hy-kv dw-kv">
              <dt>{{ t("tools.dewatering-lab.labels.radius") }}</dt>
              <dd><span id="dw-r0" class="hy-code">{{ fmt(view.result.radiusM, 3) }} m</span></dd>
              <dt>{{ t("tools.dewatering-lab.labels.influence") }}</dt>
              <dd><span id="dw-R" class="hy-code">{{ fmt(view.result.influenceRadiusM, 2) }} m</span></dd>
              <dt>{{ t("tools.dewatering-lab.labels.totalQ") }}</dt>
              <dd><span id="dw-q" class="hy-code">{{ fmt(view.result.totalQ, 2) }} m³/d</span></dd>
              <template v-if="view.result.singleQ !== null">
                <dt>{{ t("tools.dewatering-lab.labels.singleQ") }}</dt>
                <dd><span id="dw-sq" class="hy-code">{{ fmt(view.result.singleQ, 2) }} m³/d</span></dd>
              </template>
              <dt>{{ t("tools.dewatering-lab.labels.headRadius") }}</dt>
              <dd><span id="dw-hw" class="hy-code">{{ fmt(view.result.headAtRadiusM, 2) }} m</span></dd>
            </dl>
            <h3 class="dw-sub">{{ t("tools.dewatering-lab.labels.groupObs") }}</h3>
            <dl class="hy-kv dw-kv">
              <dt>{{ t("tools.dewatering-lab.labels.drawdownObs") }}</dt>
              <dd><span id="dw-sobs" class="hy-code">{{ fmt(view.result.drawdownAtObs, 4) }} m</span></dd>
            </dl>
            <p class="hy-note">{{ t(`tools.dewatering-lab.notes.${view.result.input.mode}`) }}</p>
            <p class="hy-note">{{ t("tools.dewatering-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.dw-mono {
  font-family: var(--hy-mono);
}
.dw-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.dw-main {
  flex: 1 1 460px;
  min-width: 280px;
}
.dw-side {
  flex: 0 0 240px;
  min-width: 212px;
}
.dw-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.dw-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 10px 0 4px;
}
.dw-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.dw-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.dw-water {
  stroke: #0891b2;
  stroke-width: 1.3;
  stroke-dasharray: 6 4;
}
.dw-level {
  stroke: #059669;
  stroke-width: 1.3;
  stroke-dasharray: 4 3;
}
.dw-curve {
  stroke: #2563eb;
  stroke-width: 2.2;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.dw-obsline {
  stroke: #d97706;
  stroke-width: 1.1;
  stroke-dasharray: 3 3;
}
.dw-point {
  fill: #d97706;
  stroke: #fff;
  stroke-width: 1.2;
}
.dw-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.dw-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.dw-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.dw-swatch {
  display: inline-block;
  width: 13px;
  height: 3px;
  margin-right: 4px;
  vertical-align: middle;
  border-radius: 2px;
}
.dw-swatch--water {
  background: repeating-linear-gradient(90deg, #0891b2 0 4px, transparent 4px 7px);
}
.dw-swatch--level {
  background: repeating-linear-gradient(90deg, #059669 0 4px, transparent 4px 7px);
}
.dw-swatch--profile {
  background: #2563eb;
}
.dw-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  margin-right: 4px;
  border-radius: 50%;
  background: #d97706;
  vertical-align: middle;
}
.dw-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.dw-kv dt {
  font-size: 12.5px;
}
.dw-kv dd {
  font-size: 13px;
}
.dw-kv dt,
.dw-kv dd {
  white-space: nowrap;
}
</style>
