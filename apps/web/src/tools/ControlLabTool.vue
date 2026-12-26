<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { analyzeControl, type ControlResult } from "@haoyang/science-tools";

const { t } = useI18n();

const gainInput = ref("1");
const wnInput = ref("1");
const zetaInput = ref("0.5");
const kpInput = ref("3");
const kiInput = ref("2");
const kdInput = ref("1");

function readNumber(text: string): number | null {
  const value = text.trim();
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function fmt(value: number | null | undefined, digits = 3): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

const view = computed<{ error: string; result: ControlResult | null }>(() => {
  const gain = readNumber(gainInput.value);
  const omegaN = readNumber(wnInput.value);
  const zeta = readNumber(zetaInput.value);
  const kp = readNumber(kpInput.value);
  const ki = readNumber(kiInput.value);
  const kd = readNumber(kdInput.value);
  if ([gain, omegaN, zeta, kp, ki, kd].some((v) => v === null)) {
    return { error: t("tools.control-lab.invalid"), result: null };
  }
  try {
    return {
      error: "",
      result: analyzeControl({
        plant: { gain: gain as number, omegaN: omegaN as number, zeta: zeta as number },
        pid: { kp: kp as number, ki: ki as number, kd: kd as number },
      }),
    };
  } catch {
    return { error: t("tools.control-lab.invalid"), result: null };
  }
});

interface Preset {
  key: "p" | "pi" | "pid";
  kp: string;
  ki: string;
  kd: string;
}

const PRESETS: Preset[] = [
  { key: "p", kp: "2", ki: "0", kd: "0" },
  { key: "pi", kp: "3", ki: "2", kd: "0" },
  { key: "pid", kp: "3", ki: "2", kd: "1" },
];

function applyPreset(preset: Preset): void {
  kpInput.value = preset.kp;
  kiInput.value = preset.ki;
  kdInput.value = preset.kd;
}

const activePreset = computed(() => {
  const kp = readNumber(kpInput.value);
  const ki = readNumber(kiInput.value);
  const kd = readNumber(kdInput.value);
  return PRESETS.find((p) => Number(p.kp) === kp && Number(p.ki) === ki && Number(p.kd) === kd)?.key ?? "";
});

const formLabel = computed(() => {
  const form = view.value.result?.controllerForm;
  return form ? t(`tools.control-lab.forms.${form}`) : "—";
});

const MAG = { W: 560, H: 210, left: 54, right: 16, top: 14, bottom: 42 };
const PH = { W: 560, H: 196, left: 54, right: 16, top: 12, bottom: 42 };
const STEP = { W: 560, H: 226, left: 54, right: 16, top: 16, bottom: 42 };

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

const bodePlot = computed(() => {
  const result = view.value.result;
  if (!result) return null;
  const pts = result.bode.points;
  const logMin = Math.log10(pts[0]!.omega);
  const logMax = Math.log10(pts[pts.length - 1]!.omega);
  const magPts = pts.map((p) => p.magDb);
  let magMin = Math.min(0, ...magPts);
  let magMax = Math.max(0, ...magPts);
  if (magMax - magMin < 1) {
    magMax += 5;
    magMin -= 5;
  }
  const magPad = (magMax - magMin) * 0.08;
  magMin -= magPad;
  magMax += magPad;
  const phasePts = pts.map((p) => p.phaseDeg);
  let phMin = Math.min(-180, ...phasePts);
  let phMax = Math.max(0, ...phasePts);
  const phPad = Math.max(12, (phMax - phMin) * 0.08);
  phMin -= phPad;
  phMax += phPad;

  const magW = MAG.W - MAG.left - MAG.right;
  const magH = MAG.H - MAG.top - MAG.bottom;
  const phH = PH.H - PH.top - PH.bottom;
  const xOf = (omega: number): number => MAG.left + ((Math.log10(omega) - logMin) / (logMax - logMin)) * magW;
  const yMag = (db: number): number => MAG.top + ((magMax - db) / (magMax - magMin)) * magH;
  const yPhase = (deg: number): number => PH.top + ((phMax - deg) / (phMax - phMin)) * phH;

  const magPath = pts
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.omega).toFixed(2)},${yMag(p.magDb).toFixed(2)}`)
    .join("");
  const phasePath = pts
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.omega).toFixed(2)},${yPhase(p.phaseDeg).toFixed(2)}`)
    .join("");
  const xTicks: { label: string; x: number }[] = [];
  const startDec = Math.ceil(logMin - 1e-9);
  const endDec = Math.floor(logMax + 1e-9);
  const stepDec = Math.max(1, Math.ceil((endDec - startDec) / 6));
  const supDigits = ["⁰", "¹", "²", "³", "⁴", "⁵", "⁶", "⁷", "⁸", "⁹"];
  const sup = (n: number): string =>
    String(n)
      .split("")
      .map((ch) => (ch === "-" ? "⁻" : supDigits[Number(ch)] ?? ch))
      .join("");
  for (let k = startDec; k <= endDec; k += stepDec) {
    const label = `10${sup(k)}`;
    xTicks.push({ label, x: xOf(Math.pow(10, k)) });
  }
  const gc = result.bode.gainCrossover;
  const pc = result.bode.phaseCrossover;
  return {
    magPath,
    phasePath,
    magTicks: niceTicks(magMin, magMax, 4).map((value) => ({ value, y: yMag(value) })),
    phaseTicks: niceTicks(phMin, phMax, 4).map((value) => ({ value, y: yPhase(value) })),
    xTicks,
    magX: xOf,
    yMag,
    yPhase,
    gcX: gc !== null ? xOf(gc) : null,
    pcX: pc !== null ? xOf(pc) : null,
    zeroLineY: magMin <= 0 && magMax >= 0 ? yMag(0) : null,
    neg180Y: phMin <= -180 && phMax >= -180 ? yPhase(-180) : null,
    magW,
    magH,
    phH,
    plots: { MAG, PH },
  };
});

const stepPlot = computed(() => {
  const result = view.value.result;
  if (!result || !result.step.stable) return null;
  const pts = result.step.points;
  const tEnd = pts[pts.length - 1]!.t || 1;
  const steady = result.step.steady ?? 0;
  let yMin = Math.min(0, ...pts.map((p) => p.y));
  let yMax = Math.max(0.1, steady, ...pts.map((p) => p.y));
  const pad = (yMax - yMin) * 0.1 + 1e-6;
  yMin -= pad;
  yMax += pad;
  const plotW = STEP.W - STEP.left - STEP.right;
  const plotH = STEP.H - STEP.top - STEP.bottom;
  const xOf = (t: number): number => STEP.left + (t / tEnd) * plotW;
  const yOf = (y: number): number => STEP.top + ((yMax - y) / (yMax - yMin)) * plotH;
  const path = pts
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.t).toFixed(2)},${yOf(p.y).toFixed(2)}`)
    .join("");
  const xTicks = niceTicks(0, tEnd, 4).map((v) => ({ value: v, x: xOf(v) }));
  const yTicks = niceTicks(yMin, yMax, 4).map((v) => ({ value: v, y: yOf(v) }));
  return {
    path,
    xTicks,
    yTicks,
    steadyY: yOf(steady),
    bandTopY: yOf(steady * 1.02),
    bandBottomY: yOf(steady * 0.98),
    steady,
    tEnd,
    STEP,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.control-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`ctrl-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.control-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.control-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="ctrl-k">{{ t("tools.control-lab.fields.gain") }}</label>
          <input id="ctrl-k" v-model="gainInput" class="hy-input ct-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ctrl-wn">{{ t("tools.control-lab.fields.omegaN") }}</label>
          <input id="ctrl-wn" v-model="wnInput" class="hy-input ct-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ctrl-zeta">{{ t("tools.control-lab.fields.zeta") }}</label>
          <input id="ctrl-zeta" v-model="zetaInput" class="hy-input ct-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ctrl-kp">{{ t("tools.control-lab.fields.kp") }}</label>
          <input id="ctrl-kp" v-model="kpInput" class="hy-input ct-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ctrl-ki">{{ t("tools.control-lab.fields.ki") }}</label>
          <input id="ctrl-ki" v-model="kiInput" class="hy-input ct-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ctrl-kd">{{ t("tools.control-lab.fields.kd") }}</label>
          <input id="ctrl-kd" v-model="kdInput" class="hy-input ct-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="ctrl-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && bodePlot">
        <div class="ct-badges">
          <span id="ctrl-stable" class="ct-badge" :class="view.result.bode.stable ? 'ct-badge--ok' : 'ct-badge--bad'">
            {{ view.result.bode.stable ? t("tools.control-lab.labels.stable") : t("tools.control-lab.labels.unstable") }}
          </span>
          <span id="ctrl-form" class="ct-badge">{{ t("tools.control-lab.labels.controller") }}: {{ formLabel }}</span>
          <span class="ct-badge ct-badge--plain">
            PM: <span id="ctrl-pm" class="hy-code">{{ view.result.bode.phaseMargin === null ? t("tools.control-lab.labels.infinite") : `${fmt(view.result.bode.phaseMargin, 2)}°` }}</span>
          </span>
          <span class="ct-badge ct-badge--plain">
            GM: <span id="ctrl-gm" class="hy-code">{{ view.result.bode.gainMarginDb === null ? t("tools.control-lab.labels.infinite") : `${fmt(view.result.bode.gainMarginDb, 2)} dB` }}</span>
          </span>
        </div>

        <div class="ct-layout">
          <div class="ct-main">
            <div class="ct-chart-head">
              <span class="ct-sub">{{ t("tools.control-lab.labels.bodeMag") }}</span>
              <span class="hy-note">
                {{ t("tools.control-lab.labels.gainCrossover") }}: {{ view.result.bode.gainCrossover === null ? t("tools.control-lab.labels.infinite") : `${fmt(view.result.bode.gainCrossover, 3)} rad/s` }}
              </span>
            </div>
            <svg id="ctrl-svg-mag" class="ct-svg" :viewBox="`0 0 ${bodePlot.plots.MAG.W} ${bodePlot.plots.MAG.H}`" role="img" :aria-label="t('tools.control-lab.labels.bodeMag')">
              <line v-for="(tick, i) in bodePlot.magTicks" :key="`mg${i}`" :x1="bodePlot.plots.MAG.left" :y1="tick.y" :x2="bodePlot.plots.MAG.W - bodePlot.plots.MAG.right" :y2="tick.y" class="ct-grid" />
              <line v-for="(tick, i) in bodePlot.xTicks" :key="`mx${i}`" :x1="tick.x" :y1="bodePlot.plots.MAG.top" :x2="tick.x" :y2="bodePlot.plots.MAG.H - bodePlot.plots.MAG.bottom" class="ct-grid" />
              <line v-if="bodePlot.zeroLineY !== null" :x1="bodePlot.plots.MAG.left" :y1="bodePlot.zeroLineY" :x2="bodePlot.plots.MAG.W - bodePlot.plots.MAG.right" :y2="bodePlot.zeroLineY" class="ct-zero" />
              <line v-if="bodePlot.gcX !== null" :x1="bodePlot.gcX" :y1="bodePlot.plots.MAG.top" :x2="bodePlot.gcX" :y2="bodePlot.plots.MAG.H - bodePlot.plots.MAG.bottom" class="ct-marker" />
              <line v-if="bodePlot.pcX !== null" :x1="bodePlot.pcX" :y1="bodePlot.plots.MAG.top" :x2="bodePlot.pcX" :y2="bodePlot.plots.MAG.H - bodePlot.plots.MAG.bottom" class="ct-marker ct-marker--phase" />
              <path :d="bodePlot.magPath" class="ct-curve" fill="none" />
              <text v-for="(tick, i) in bodePlot.magTicks" :key="`ml${i}`" :x="bodePlot.plots.MAG.left - 8" :y="tick.y + 4" class="ct-tick" text-anchor="end">{{ fmt(tick.value, 0) }}</text>
              <text v-for="(tick, i) in bodePlot.xTicks" :key="`mt${i}`" :x="tick.x" :y="bodePlot.plots.MAG.H - 18" class="ct-tick" text-anchor="middle">{{ tick.label }}</text>
              <text :x="bodePlot.plots.MAG.left + bodePlot.magW / 2" :y="bodePlot.plots.MAG.H - 4" class="ct-ax" text-anchor="middle">{{ t("tools.control-lab.labels.axisOmega") }}</text>
              <text :x="14" :y="bodePlot.plots.MAG.top + bodePlot.magH / 2" class="ct-ax" text-anchor="middle" :transform="`rotate(-90 14 ${bodePlot.plots.MAG.top + bodePlot.magH / 2})`">{{ t("tools.control-lab.labels.axisMag") }}</text>
            </svg>

            <div class="ct-chart-head">
              <span class="ct-sub">{{ t("tools.control-lab.labels.bodePhase") }}</span>
              <span class="hy-note">
                {{ t("tools.control-lab.labels.phaseCrossover") }}: {{ view.result.bode.phaseCrossover === null ? t("tools.control-lab.labels.infinite") : `${fmt(view.result.bode.phaseCrossover, 3)} rad/s` }}
              </span>
            </div>
            <svg id="ctrl-svg-phase" class="ct-svg" :viewBox="`0 0 ${bodePlot.plots.PH.W} ${bodePlot.plots.PH.H}`" role="img" :aria-label="t('tools.control-lab.labels.bodePhase')">
              <line v-for="(tick, i) in bodePlot.phaseTicks" :key="`pg${i}`" :x1="bodePlot.plots.PH.left" :y1="tick.y" :x2="bodePlot.plots.PH.W - bodePlot.plots.PH.right" :y2="tick.y" class="ct-grid" />
              <line v-for="(tick, i) in bodePlot.xTicks" :key="`px${i}`" :x1="tick.x" :y1="bodePlot.plots.PH.top" :x2="tick.x" :y2="bodePlot.plots.PH.H - bodePlot.plots.PH.bottom" class="ct-grid" />
              <line v-if="bodePlot.neg180Y !== null" :x1="bodePlot.plots.PH.left" :y1="bodePlot.neg180Y" :x2="bodePlot.plots.PH.W - bodePlot.plots.PH.right" :y2="bodePlot.neg180Y" class="ct-zero" />
              <line v-if="bodePlot.gcX !== null" :x1="bodePlot.gcX" :y1="bodePlot.plots.PH.top" :x2="bodePlot.gcX" :y2="bodePlot.plots.PH.H - bodePlot.plots.PH.bottom" class="ct-marker" />
              <line v-if="bodePlot.pcX !== null" :x1="bodePlot.pcX" :y1="bodePlot.plots.PH.top" :x2="bodePlot.pcX" :y2="bodePlot.plots.PH.H - bodePlot.plots.PH.bottom" class="ct-marker ct-marker--phase" />
              <path :d="bodePlot.phasePath" class="ct-curve ct-curve--phase" fill="none" />
              <text v-for="(tick, i) in bodePlot.phaseTicks" :key="`pl${i}`" :x="bodePlot.plots.PH.left - 8" :y="tick.y + 4" class="ct-tick" text-anchor="end">{{ fmt(tick.value, 0) }}</text>
              <text v-for="(tick, i) in bodePlot.xTicks" :key="`pt${i}`" :x="tick.x" :y="bodePlot.plots.PH.H - 18" class="ct-tick" text-anchor="middle">{{ tick.label }}</text>
              <text :x="bodePlot.plots.PH.left + bodePlot.magW / 2" :y="bodePlot.plots.PH.H - 4" class="ct-ax" text-anchor="middle">{{ t("tools.control-lab.labels.axisOmega") }}</text>
              <text :x="14" :y="bodePlot.plots.PH.top + bodePlot.phH / 2" class="ct-ax" text-anchor="middle" :transform="`rotate(-90 14 ${bodePlot.plots.PH.top + bodePlot.phH / 2})`">{{ t("tools.control-lab.labels.axisPhase") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.control-lab.notes.bode") }}</p>
          </div>

          <div class="ct-side">
            <dl class="hy-kv ct-kv">
              <dt>{{ t("tools.control-lab.labels.steady") }}</dt>
              <dd><span id="ctrl-steady" class="hy-code">{{ view.result.step.steady === null ? "—" : fmt(view.result.step.steady, 4) }}</span></dd>
              <dt>{{ t("tools.control-lab.labels.overshoot") }}</dt>
              <dd><span id="ctrl-overshoot" class="hy-code">{{ view.result.step.overshootPct === null ? "—" : `${fmt(view.result.step.overshootPct, 2)} %` }}</span></dd>
              <dt>{{ t("tools.control-lab.labels.riseTime") }}</dt>
              <dd><span id="ctrl-rise" class="hy-code">{{ view.result.step.riseTime === null ? "—" : `${fmt(view.result.step.riseTime, 3)} s` }}</span></dd>
              <dt>{{ t("tools.control-lab.labels.settlingTime") }}</dt>
              <dd><span id="ctrl-settling" class="hy-code">{{ view.result.step.settlingTime === null ? "—" : `${fmt(view.result.step.settlingTime, 3)} s` }}</span></dd>
              <dt>{{ t("tools.control-lab.labels.peakTime") }}</dt>
              <dd><span id="ctrl-peak-time" class="hy-code">{{ view.result.step.peakTime === null ? "—" : `${fmt(view.result.step.peakTime, 3)} s` }}</span></dd>
              <dt>{{ t("tools.control-lab.labels.a2") }}</dt>
              <dd><span class="hy-code">{{ fmt(view.result.coefficients.a2, 4) }}</span></dd>
              <dt>{{ t("tools.control-lab.labels.a1") }}</dt>
              <dd><span class="hy-code">{{ fmt(view.result.coefficients.a1, 4) }}</span></dd>
              <dt>{{ t("tools.control-lab.labels.a0") }}</dt>
              <dd><span class="hy-code">{{ fmt(view.result.coefficients.a0, 4) }}</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.control-lab.notes.step") }}</p>
          </div>
        </div>

        <div class="ct-step">
          <div class="ct-chart-head">
            <span class="ct-sub">{{ t("tools.control-lab.labels.stepChart") }}</span>
          </div>
          <p v-if="!view.result.step.stable" id="ctrl-unstable" class="hy-error" role="alert">
            {{ t("tools.control-lab.labels.stepUnstable") }}
          </p>
          <svg v-else-if="stepPlot" id="ctrl-svg-step" class="ct-svg" :viewBox="`0 0 ${stepPlot.STEP.W} ${stepPlot.STEP.H}`" role="img" :aria-label="t('tools.control-lab.labels.stepChart')">
            <rect
              :x="stepPlot.STEP.left"
              :y="stepPlot.bandTopY"
              :width="stepPlot.STEP.W - stepPlot.STEP.left - stepPlot.STEP.right"
              :height="Math.max(0, stepPlot.bandBottomY - stepPlot.bandTopY)"
              class="ct-band"
            />
            <line v-for="(tick, i) in stepPlot.yTicks" :key="`sy${i}`" :x1="stepPlot.STEP.left" :y1="tick.y" :x2="stepPlot.STEP.W - stepPlot.STEP.right" :y2="tick.y" class="ct-grid" />
            <line v-for="(tick, i) in stepPlot.xTicks" :key="`sx${i}`" :x1="tick.x" :y1="stepPlot.STEP.top" :x2="tick.x" :y2="stepPlot.STEP.H - stepPlot.STEP.bottom" class="ct-grid" />
            <line :x1="stepPlot.STEP.left" :y1="stepPlot.steadyY" :x2="stepPlot.STEP.W - stepPlot.STEP.right" :y2="stepPlot.steadyY" class="ct-stepline" />
            <path :d="stepPlot.path" class="ct-curve ct-curve--step" fill="none" />
            <text v-for="(tick, i) in stepPlot.yTicks" :key="`syl${i}`" :x="stepPlot.STEP.left - 8" :y="tick.y + 4" class="ct-tick" text-anchor="end">{{ fmt(tick.value, 2) }}</text>
            <text v-for="(tick, i) in stepPlot.xTicks" :key="`sxl${i}`" :x="tick.x" :y="stepPlot.STEP.H - 18" class="ct-tick" text-anchor="middle">{{ fmt(tick.value, 1) }}</text>
            <text :x="stepPlot.STEP.left + (stepPlot.STEP.W - stepPlot.STEP.left - stepPlot.STEP.right) / 2" :y="stepPlot.STEP.H - 4" class="ct-ax" text-anchor="middle">{{ t("tools.control-lab.labels.axisTime") }}</text>
            <text :x="14" :y="stepPlot.STEP.top + (stepPlot.STEP.H - stepPlot.STEP.top - stepPlot.STEP.bottom) / 2" class="ct-ax" text-anchor="middle" :transform="`rotate(-90 14 ${stepPlot.STEP.top + (stepPlot.STEP.H - stepPlot.STEP.top - stepPlot.STEP.bottom) / 2})`">{{ t("tools.control-lab.labels.axisY") }}</text>
          </svg>
          <p class="hy-note">{{ t("tools.control-lab.notes.step") }}</p>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.ct-mono {
  font-family: var(--hy-mono);
}
.ct-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 6px 0 10px;
}
.ct-badge {
  font-size: 12px;
  padding: 3px 10px;
  border-radius: 999px;
  border: 1px solid var(--hy-border);
  background: var(--hy-surface-2);
  color: var(--hy-text);
}
.ct-badge--plain {
  font-family: var(--hy-mono);
}
.ct-badge--ok {
  border-color: #059669;
  color: #059669;
  font-weight: 600;
}
.ct-badge--bad {
  border-color: #dc2626;
  color: #dc2626;
  font-weight: 600;
}
.ct-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.ct-main {
  flex: 1 1 460px;
  min-width: 280px;
}
.ct-side {
  flex: 0 1 244px;
  min-width: 220px;
}
.ct-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 4px 0 5px;
}
.ct-sub {
  font-size: 14px;
  font-weight: 600;
}
.ct-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.ct-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.ct-zero {
  stroke: var(--hy-muted);
  stroke-width: 1;
  stroke-dasharray: 2 4;
}
.ct-marker {
  stroke: #d97706;
  stroke-width: 1.2;
  stroke-dasharray: 4 3;
}
.ct-marker--phase {
  stroke: #7c3aed;
}
.ct-curve {
  stroke: var(--hy-accent);
  stroke-width: 2;
  stroke-linejoin: round;
}
.ct-curve--phase {
  stroke: #7c3aed;
}
.ct-curve--step {
  stroke: #059669;
}
.ct-stepline {
  stroke: var(--hy-muted);
  stroke-width: 1;
  stroke-dasharray: 5 4;
}
.ct-band {
  fill: rgba(5, 150, 105, 0.09);
}
.ct-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.ct-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.ct-kv {
  min-width: 0;
  margin: 0;
}
.ct-step {
  margin-top: 14px;
}
@media (max-width: 560px) {
  .ct-layout {
    flex-direction: column;
  }
}
</style>
