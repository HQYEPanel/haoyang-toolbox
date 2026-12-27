<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solveEpidemic, type EpidemicResult } from "@haoyang/science-tools";

const { t } = useI18n();

const populationInput = ref("10000");
const initialInput = ref("10");
const r0Input = ref("2.5");
const infectiousInput = ref("10");
const vaccinatedInput = ref("0");
const daysInput = ref("120");
const capacityInput = ref("500");

interface EpPreset {
  key: "standard" | "vaccination" | "low-r0" | "measles";
  pop: string;
  i0: string;
  r0: string;
  infectious: string;
  vacc: string;
  days: string;
  capacity: string;
}

const PRESETS: EpPreset[] = [
  { key: "standard", pop: "10000", i0: "10", r0: "2.5", infectious: "10", vacc: "0", days: "120", capacity: "500" },
  { key: "vaccination", pop: "10000", i0: "10", r0: "2.5", infectious: "10", vacc: "4000", days: "120", capacity: "500" },
  { key: "low-r0", pop: "10000", i0: "10", r0: "1.2", infectious: "14", vacc: "0", days: "300", capacity: "500" },
  { key: "measles", pop: "10000", i0: "10", r0: "12", infectious: "8", vacc: "0", days: "60", capacity: "1000" },
];

function applyPreset(preset: EpPreset): void {
  populationInput.value = preset.pop;
  initialInput.value = preset.i0;
  r0Input.value = preset.r0;
  infectiousInput.value = preset.infectious;
  vaccinatedInput.value = preset.vacc;
  daysInput.value = preset.days;
  capacityInput.value = preset.capacity;
}

const activePreset = computed(() => {
  const m = PRESETS.find(
    (p) =>
      p.pop === populationInput.value.trim() &&
      p.i0 === initialInput.value.trim() &&
      p.r0 === r0Input.value.trim() &&
      p.infectious === infectiousInput.value.trim() &&
      p.vacc === vaccinatedInput.value.trim() &&
      p.days === daysInput.value.trim() &&
      p.capacity === capacityInput.value.trim(),
  );
  return m?.key ?? "";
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

interface EpView {
  error: string;
  result: EpidemicResult | null;
}

const view = computed<EpView>(() => {
  const population = readNumber(populationInput.value);
  const initial = readNumber(initialInput.value);
  const r0 = readNumber(r0Input.value);
  const infectious = readNumber(infectiousInput.value);
  const vacc = readNumber(vaccinatedInput.value);
  const days = readNumber(daysInput.value);
  const capacity = readNumber(capacityInput.value);
  if ([population, initial, r0, infectious, vacc, days, capacity].some((v) => v === null)) {
    return { error: t("tools.epidemic-lab.invalid"), result: null };
  }
  try {
    const result = solveEpidemic({
      population: population as number,
      initialInfected: initial as number,
      r0: r0 as number,
      infectiousDays: infectious as number,
      vaccinated: vacc as number,
      days: days as number,
      capacity: capacity as number,
    });
    return { error: "", result };
  } catch {
    return { error: t("tools.epidemic-lab.invalid"), result: null };
  }
});

const SIR = { W: 560, H: 290, left: 60, right: 18, top: 16, bottom: 42 };
const RT = { W: 560, H: 202, left: 60, right: 18, top: 16, bottom: 42 };

function dayTicks(days: number): number[] {
  const step = Math.max(1, Math.ceil(days / 5));
  const out: number[] = [0];
  for (let d = step; d < days; d += step) out.push(d);
  out.push(days);
  return out;
}

const sirPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const days = r.curve[r.curve.length - 1]!.day;
  const yMax = Math.max(r.nonImmune, r.capacity) * 1.05 || 1;
  const plotW = SIR.W - SIR.left - SIR.right;
  const plotH = SIR.H - SIR.top - SIR.bottom;
  const xOf = (day: number): number => SIR.left + (day / days) * plotW;
  const yOf = (v: number): number => SIR.top + (1 - Math.min(yMax, Math.max(0, v)) / yMax) * plotH;
  const pathOf = (getter: (p: EpidemicResult["curve"][number]) => number): string =>
    r.curve.map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.day).toFixed(2)},${yOf(getter(p)).toFixed(2)}`).join("");
  return {
    sPath: pathOf((p) => p.susceptible),
    iPath: pathOf((p) => p.infected),
    rPath: pathOf((p) => p.recovered),
    hasCapacity: r.capacity > 0,
    capacityY: yOf(r.capacity),
    peak: { x: xOf(r.peakDay), y: yOf(r.peakInfected) },
    xTicks: dayTicks(days).map((day) => ({ day, x: xOf(day) })),
    yTicks: niceTicks(0, yMax, 4).map((value) => ({ value, y: yOf(value) })),
    plotW,
    plotH,
  };
});

const rtPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const days = r.curve[r.curve.length - 1]!.day;
  const yMax = Math.max(1, ...r.curve.map((p) => p.rt)) * 1.12 || 1.2;
  const plotW = RT.W - RT.left - RT.right;
  const plotH = RT.H - RT.top - RT.bottom;
  const xOf = (day: number): number => RT.left + (day / days) * plotW;
  const yOf = (v: number): number => RT.top + (1 - Math.min(yMax, Math.max(0, v)) / yMax) * plotH;
  const path = r.curve.map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.day).toFixed(2)},${yOf(p.rt).toFixed(2)}`).join("");
  return {
    path,
    thresholdY: yOf(1),
    xTicks: dayTicks(days).map((day) => ({ day, x: xOf(day) })),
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
        <h2>{{ t("tools.epidemic-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`ep-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.epidemic-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.epidemic-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="ep-pop">{{ t("tools.epidemic-lab.fields.population") }}</label>
          <input id="ep-pop" v-model="populationInput" class="hy-input ep-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ep-i0">{{ t("tools.epidemic-lab.fields.initialInfected") }}</label>
          <input id="ep-i0" v-model="initialInput" class="hy-input ep-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ep-r0">{{ t("tools.epidemic-lab.fields.r0") }}</label>
          <input id="ep-r0" v-model="r0Input" class="hy-input ep-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ep-infectious">{{ t("tools.epidemic-lab.fields.infectiousDays") }}</label>
          <input id="ep-infectious" v-model="infectiousInput" class="hy-input ep-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ep-vacc">{{ t("tools.epidemic-lab.fields.vaccinated") }}</label>
          <input id="ep-vacc" v-model="vaccinatedInput" class="hy-input ep-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ep-days">{{ t("tools.epidemic-lab.fields.days") }}</label>
          <input id="ep-days" v-model="daysInput" class="hy-input ep-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ep-capacity">{{ t("tools.epidemic-lab.fields.capacity") }}</label>
          <input id="ep-capacity" v-model="capacityInput" class="hy-input ep-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="ep-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && sirPlot && rtPlot">
        <div class="ep-layout">
          <div class="ep-main">
            <div class="ep-chart-head">
              <span class="ep-sub">{{ t("tools.epidemic-lab.labels.sirChart") }}</span>
              <span class="ep-legend">
                <span><i class="ep-swatch ep-swatch--s" />{{ t("tools.epidemic-lab.labels.susceptible") }}</span>
                <span><i class="ep-swatch ep-swatch--i" />{{ t("tools.epidemic-lab.labels.infected") }}</span>
                <span><i class="ep-swatch ep-swatch--r" />{{ t("tools.epidemic-lab.labels.recovered") }}</span>
                <span v-if="sirPlot.hasCapacity"><i class="ep-swatch ep-swatch--cap" />{{ t("tools.epidemic-lab.labels.capacityLine") }}</span>
              </span>
            </div>
            <svg id="ep-svg" class="ep-svg" :viewBox="`0 0 ${SIR.W} ${SIR.H}`" role="img" :aria-label="t('tools.epidemic-lab.labels.sirChart')">
              <line v-for="(tick, i) in sirPlot.yTicks" :key="`sy${i}`" :x1="SIR.left" :y1="tick.y" :x2="SIR.W - SIR.right" :y2="tick.y" class="ep-grid" />
              <line v-for="(tick, i) in sirPlot.xTicks" :key="`sx${i}`" :x1="tick.x" :y1="SIR.top" :x2="tick.x" :y2="SIR.H - SIR.bottom" class="ep-grid" />
              <line v-if="sirPlot.hasCapacity" :x1="SIR.left" :y1="sirPlot.capacityY" :x2="SIR.W - SIR.right" :y2="sirPlot.capacityY" class="ep-capacity" />
              <path :d="sirPlot.sPath" class="ep-curve ep-curve--s" fill="none" />
              <path :d="sirPlot.rPath" class="ep-curve ep-curve--r" fill="none" />
              <path :d="sirPlot.iPath" class="ep-curve ep-curve--i" fill="none" />
              <circle id="ep-peak-dot" :cx="sirPlot.peak.x" :cy="sirPlot.peak.y" r="4.6" class="ep-peak" />
              <text v-for="(tick, i) in sirPlot.yTicks" :key="`syl${i}`" :x="SIR.left - 7" :y="tick.y + 4" class="ep-tick" text-anchor="end">{{ fmt(tick.value, 0) }}</text>
              <text v-for="(tick, i) in sirPlot.xTicks" :key="`sxl${i}`" :x="tick.x" :y="SIR.H - 20" class="ep-tick" text-anchor="middle">{{ tick.day }}</text>
              <text :x="SIR.left + sirPlot.plotW / 2" :y="SIR.H - 5" class="ep-ax" text-anchor="middle">{{ t("tools.epidemic-lab.labels.axisDay") }}</text>
              <text :x="13" :y="SIR.top + sirPlot.plotH / 2" class="ep-ax" text-anchor="middle" :transform="`rotate(-90 13 ${SIR.top + sirPlot.plotH / 2})`">{{ t("tools.epidemic-lab.labels.axisPersons") }}</text>
            </svg>

            <div class="ep-chart-head">
              <span class="ep-sub">{{ t("tools.epidemic-lab.labels.rtChart") }}</span>
              <span class="ep-legend">
                <span><i class="ep-swatch ep-swatch--rt" />{{ t("tools.epidemic-lab.labels.rtCurve") }}</span>
                <span><i class="ep-swatch ep-swatch--one" />{{ t("tools.epidemic-lab.labels.threshold") }}</span>
              </span>
            </div>
            <svg id="ep-svg-rt" class="ep-svg ep-svg--short" :viewBox="`0 0 ${RT.W} ${RT.H}`" role="img" :aria-label="t('tools.epidemic-lab.labels.rtChart')">
              <line v-for="(tick, i) in rtPlot.yTicks" :key="`ry${i}`" :x1="RT.left" :y1="tick.y" :x2="RT.W - RT.right" :y2="tick.y" class="ep-grid" />
              <line v-for="(tick, i) in rtPlot.xTicks" :key="`rx${i}`" :x1="tick.x" :y1="RT.top" :x2="tick.x" :y2="RT.H - RT.bottom" class="ep-grid" />
              <line :x1="RT.left" :y1="rtPlot.thresholdY" :x2="RT.W - RT.right" :y2="rtPlot.thresholdY" class="ep-threshold" />
              <path :d="rtPlot.path" class="ep-curve ep-curve--rt" fill="none" />
              <text v-for="(tick, i) in rtPlot.yTicks" :key="`ryl${i}`" :x="RT.left - 7" :y="tick.y + 4" class="ep-tick" text-anchor="end">{{ fmt(tick.value, 1) }}</text>
              <text v-for="(tick, i) in rtPlot.xTicks" :key="`rxl${i}`" :x="tick.x" :y="RT.H - 20" class="ep-tick" text-anchor="middle">{{ tick.day }}</text>
              <text :x="RT.left + rtPlot.plotW / 2" :y="RT.H - 5" class="ep-ax" text-anchor="middle">{{ t("tools.epidemic-lab.labels.axisDay") }}</text>
              <text :x="13" :y="RT.top + rtPlot.plotH / 2" class="ep-ax" text-anchor="middle" :transform="`rotate(-90 13 ${RT.top + rtPlot.plotH / 2})`">Rt</text>
            </svg>
            <p class="hy-note">{{ t("tools.epidemic-lab.notes.chart") }}</p>
          </div>

          <div class="ep-side">
            <p id="ep-cap" class="ep-badge" :class="view.result.capacityExceeded ? 'ep-badge--bad' : 'ep-badge--ok'">
              {{ view.result.capacityExceeded ? t("tools.epidemic-lab.labels.capExceeded") : t("tools.epidemic-lab.labels.capOk") }}
            </p>
            <dl class="hy-kv ep-kv">
              <dt>{{ t("tools.epidemic-lab.labels.rEff") }}</dt>
              <dd><span id="ep-reff" class="hy-code">{{ fmt(view.result.rEff, 4) }}</span></dd>
              <dt>{{ t("tools.epidemic-lab.labels.herd") }}</dt>
              <dd><span id="ep-herd" class="hy-code">{{ fmt(view.result.herdImmunity * 100, 1) }}%</span></dd>
              <dt>{{ t("tools.epidemic-lab.labels.beta") }}</dt>
              <dd><span id="ep-beta" class="hy-code">{{ fmt(view.result.beta, 4) }}</span></dd>
              <dt>{{ t("tools.epidemic-lab.labels.gamma") }}</dt>
              <dd><span id="ep-gamma" class="hy-code">{{ fmt(view.result.gamma, 4) }}</span></dd>
              <dt>{{ t("tools.epidemic-lab.labels.peak") }}</dt>
              <dd><span id="ep-peak" class="hy-code">{{ fmt(view.result.peakInfected, 1) }}</span></dd>
              <dt>{{ t("tools.epidemic-lab.labels.peakDay") }}</dt>
              <dd><span id="ep-peakday" class="hy-code">{{ fmt(view.result.peakDay, 0) }}</span></dd>
              <dt>{{ t("tools.epidemic-lab.labels.totalInfected") }}</dt>
              <dd><span id="ep-total" class="hy-code">{{ fmt(view.result.totalInfected, 1) }}</span></dd>
              <dt>{{ t("tools.epidemic-lab.labels.attackRate") }}</dt>
              <dd><span id="ep-attack" class="hy-code">{{ fmt(view.result.attackRate * 100, 2) }}%</span></dd>
              <dt>{{ t("tools.epidemic-lab.labels.finalSusceptible") }}</dt>
              <dd><span id="ep-finals" class="hy-code">{{ fmt(view.result.finalSusceptible, 1) }}</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.epidemic-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.ep-mono {
  font-family: var(--hy-mono);
}
.ep-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.ep-main {
  flex: 1 1 470px;
  min-width: 280px;
}
.ep-side {
  flex: 0 0 236px;
  min-width: 210px;
}
.ep-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 6px 0 5px;
}
.ep-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.ep-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.ep-svg--short {
  margin-bottom: 4px;
}
.ep-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.ep-capacity {
  stroke: #d97706;
  stroke-width: 1.4;
  stroke-dasharray: 6 4;
}
.ep-threshold {
  stroke: #dc2626;
  stroke-width: 1.2;
  stroke-dasharray: 5 3;
  opacity: 0.75;
}
.ep-curve {
  stroke-width: 2.2;
  stroke-linejoin: round;
}
.ep-curve--s {
  stroke: #2563eb;
}
.ep-curve--i {
  stroke: #dc2626;
  stroke-width: 2.5;
}
.ep-curve--r {
  stroke: #059669;
}
.ep-curve--rt {
  stroke: #7c3aed;
}
.ep-peak {
  fill: #dc2626;
  stroke: var(--hy-surface);
  stroke-width: 1.3;
}
.ep-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.ep-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.ep-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
}
.ep-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.ep-swatch {
  width: 14px;
  height: 4px;
  border-radius: 2px;
  display: inline-block;
}
.ep-swatch--s {
  background: #2563eb;
}
.ep-swatch--i {
  background: #dc2626;
}
.ep-swatch--r {
  background: #059669;
}
.ep-swatch--cap {
  background: #d97706;
}
.ep-swatch--rt {
  background: #7c3aed;
}
.ep-swatch--one {
  background: #dc2626;
}
.ep-badge {
  display: inline-block;
  font-size: 12.5px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 8px;
  margin: 0 0 8px;
  border: 1px solid var(--hy-border);
}
.ep-badge--ok {
  color: #047857;
  border-color: #059669;
  background: rgba(5, 150, 105, 0.08);
}
.ep-badge--bad {
  color: #b91c1c;
  border-color: #dc2626;
  background: rgba(220, 38, 38, 0.08);
}
.ep-kv {
  min-width: 0;
  margin: 0 0 6px;
}
.ep-kv dt,
.ep-kv dd {
  white-space: nowrap;
}
.ep-sub + .ep-legend {
  margin-left: 0;
}
@media (max-width: 560px) {
  .ep-layout {
    flex-direction: column;
  }
  .ep-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
