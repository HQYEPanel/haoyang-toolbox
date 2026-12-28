<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solvePhase, type PhaseInput, type PhaseMode, type PhaseResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface PhForm {
  mode: PhaseMode;
  mu: string;
  x1v: string;
  x2v: string;
  x1p: string;
  x2p: string;
  damping: string;
  gravity: string;
  length: string;
  duration: string;
}

interface PhPreset {
  key: "vdp1" | "vdp3" | "vdp04" | "pendUnder" | "pendCritical" | "pendLarge";
  data: PhForm;
}

const PRESETS: PhPreset[] = [
  { key: "vdp1", data: { mode: "vanDerPol", mu: "1", x1v: "0.2", x2v: "0", x1p: "0.6", x2p: "0", damping: "0.3", gravity: "9.81", length: "1", duration: "30" } },
  { key: "vdp3", data: { mode: "vanDerPol", mu: "3", x1v: "2.5", x2v: "0", x1p: "0.6", x2p: "0", damping: "0.3", gravity: "9.81", length: "1", duration: "40" } },
  { key: "vdp04", data: { mode: "vanDerPol", mu: "0.4", x1v: "0.1", x2v: "0", x1p: "0.6", x2p: "0", damping: "0.3", gravity: "9.81", length: "1", duration: "60" } },
  { key: "pendUnder", data: { mode: "pendulum", mu: "1", x1v: "0.2", x2v: "0", x1p: "0.6", x2p: "0", damping: "0.3", gravity: "9.81", length: "1", duration: "30" } },
  { key: "pendCritical", data: { mode: "pendulum", mu: "1", x1v: "0.2", x2v: "0", x1p: "0.6", x2p: "0", damping: "6.264", gravity: "9.81", length: "1", duration: "6" } },
  { key: "pendLarge", data: { mode: "pendulum", mu: "1", x1v: "0.2", x2v: "0", x1p: "2.4", x2p: "0", damping: "0.1", gravity: "9.81", length: "1", duration: "20" } },
];

const form = ref<PhForm>({ ...PRESETS[0]!.data });
const numKeys = ["mu", "x1v", "x2v", "x1p", "x2p", "damping", "gravity", "length", "duration"] as const;
type NumKey = (typeof numKeys)[number];

function applyPreset(p: PhPreset): void {
  form.value = { ...p.data };
}

const activePreset = computed(() => {
  const f = form.value;
  return (
    PRESETS.find(
      (p) =>
        p.data.mode === f.mode &&
        p.data.mu === f.mu &&
        p.data.x1v === f.x1v &&
        p.data.x2v === f.x2v &&
        p.data.x1p === f.x1p &&
        p.data.x2p === f.x2p &&
        p.data.damping === f.damping &&
        p.data.gravity === f.gravity &&
        p.data.length === f.length &&
        p.data.duration === f.duration,
    )?.key ?? ""
  );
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

function fmtRatio(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  if (value > 0 && value < 0.001) return value.toExponential(2);
  return fmt(value, 4);
}

const view = computed<{ result: PhaseResult | null; error: string }>(() => {
  const parsed: Partial<Record<NumKey, number>> = {};
  for (const key of numKeys) {
    const n = readNumber(form.value[key]);
    if (n === null) return { result: null, error: t("tools.phaseplane-lab.invalid") };
    parsed[key] = n;
  }
  const mode = form.value.mode;
  try {
    const input: PhaseInput =
      mode === "vanDerPol"
        ? {
            mode,
            mu: parsed.mu!,
            x10: parsed.x1v!,
            x20: parsed.x2v!,
            damping: parsed.damping!,
            gravity: parsed.gravity!,
            lengthM: parsed.length!,
            durationS: parsed.duration!,
          }
        : {
            mode,
            mu: parsed.mu!,
            x10: parsed.x1p!,
            x20: parsed.x2p!,
            damping: parsed.damping!,
            gravity: parsed.gravity!,
            lengthM: parsed.length!,
            durationS: parsed.duration!,
          };
    return { result: solvePhase(input), error: "" };
  } catch {
    return { result: null, error: t("tools.phaseplane-lab.invalid") };
  }
});

const PW = 420;
const PH = 348;
const M = { left: 46, right: 16, top: 16, bottom: 38 };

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
  const midX = (Math.max(0, r.x1Max) + Math.min(0, r.x1Min)) / 2;
  const midY = (Math.max(0, r.x2Max) + Math.min(0, r.x2Min)) / 2;
  const spanX = Math.max(1e-6, Math.max(0, r.x1Max) - Math.min(0, r.x1Min));
  const spanY = Math.max(1e-6, Math.max(0, r.x2Max) - Math.min(0, r.x2Min));
  const scale = Math.min((plotW * 0.88) / spanX, (plotH * 0.88) / spanY);
  const cx = M.left + plotW / 2;
  const cy = M.top + plotH / 2;
  const xOf = (v: number): number => cx + (v - midX) * scale;
  const yOf = (v: number): number => cy - (v - midY) * scale;
  const path = r.samples
    .map((s, i) => `${i === 0 ? "M" : "L"}${xOf(s.x1).toFixed(2)},${yOf(s.x2).toFixed(2)}`)
    .join(" ");
  const xMin = midX - (plotW / 2) / scale;
  const xMax = midX + (plotW / 2) / scale;
  const yMin = midY - (plotH / 2) / scale;
  const yMax = midY + (plotH / 2) / scale;
  return {
    path,
    scale,
    start: { x: xOf(r.samples[0]!.x1), y: yOf(r.samples[0]!.x2) },
    end: { x: xOf(r.samples[r.samples.length - 1]!.x1), y: yOf(r.samples[r.samples.length - 1]!.x2) },
    originX: xOf(0),
    originY: yOf(0),
    xTicks: niceTicks(xMin, xMax, 4).map((v) => ({ v, x: xOf(v) })),
    yTicks: niceTicks(yMin, yMax, 5).map((v) => ({ v, y: yOf(v) })),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.phaseplane-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`ph-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.phaseplane-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.phaseplane-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="ph-mode">{{ t("tools.phaseplane-lab.fields.mode") }}</label>
          <select id="ph-mode" v-model="form.mode" class="hy-input ph-mono">
            <option value="vanDerPol">{{ t("tools.phaseplane-lab.labels.modeVdp") }}</option>
            <option value="pendulum">{{ t("tools.phaseplane-lab.labels.modePend") }}</option>
          </select>
        </div>
        <template v-if="form.mode === 'vanDerPol'">
          <div class="hy-field hy-field--plain">
            <label for="ph-mu">{{ t("tools.phaseplane-lab.fields.mu") }}</label>
            <input id="ph-mu" v-model="form.mu" class="hy-input ph-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="ph-x1v">{{ t("tools.phaseplane-lab.fields.x1v") }}</label>
            <input id="ph-x1v" v-model="form.x1v" class="hy-input ph-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="ph-x2v">{{ t("tools.phaseplane-lab.fields.x2v") }}</label>
            <input id="ph-x2v" v-model="form.x2v" class="hy-input ph-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
        </template>
        <template v-else>
          <div class="hy-field hy-field--plain">
            <label for="ph-x1p">{{ t("tools.phaseplane-lab.fields.x1p") }}</label>
            <input id="ph-x1p" v-model="form.x1p" class="hy-input ph-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="ph-x2p">{{ t("tools.phaseplane-lab.fields.x2p") }}</label>
            <input id="ph-x2p" v-model="form.x2p" class="hy-input ph-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="ph-c">{{ t("tools.phaseplane-lab.fields.damping") }}</label>
            <input id="ph-c" v-model="form.damping" class="hy-input ph-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="ph-g">{{ t("tools.phaseplane-lab.fields.gravity") }}</label>
            <input id="ph-g" v-model="form.gravity" class="hy-input ph-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="ph-l">{{ t("tools.phaseplane-lab.fields.length") }}</label>
            <input id="ph-l" v-model="form.length" class="hy-input ph-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
        </template>
        <div class="hy-field hy-field--plain">
          <label for="ph-dur">{{ t("tools.phaseplane-lab.fields.duration") }}</label>
          <input id="ph-dur" v-model="form.duration" class="hy-input ph-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="ph-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && chart">
        <div class="ph-layout">
          <div class="ph-main">
            <span class="ph-sub">{{ t("tools.phaseplane-lab.labels.chartPhase") }}</span>
            <svg id="ph-svg-phase" class="ph-svg" :viewBox="`0 0 ${PW} ${PH}`" role="img" :aria-label="t('tools.phaseplane-lab.labels.chartPhase')">
              <line v-for="(tick, i) in chart.yTicks" :key="`phy${i}`" :x1="M.left" :y1="tick.y" :x2="PW - M.right" :y2="tick.y" class="ph-grid" />
              <line v-for="(tick, i) in chart.xTicks" :key="`phx${i}`" :x1="tick.x" :y1="M.top" :x2="tick.x" :y2="PH - M.bottom" class="ph-grid" />
              <line :x1="M.left" :y1="chart.originY" :x2="PW - M.right" :y2="chart.originY" class="ph-axis" />
              <line :x1="chart.originX" :y1="M.top" :x2="chart.originX" :y2="PH - M.bottom" class="ph-axis" />
              <circle
                v-if="view.result.mode === 'vanDerPol'"
                id="ph-ref-cycle"
                :cx="chart.originX"
                :cy="chart.originY"
                :r="2 * chart.scale"
                class="ph-ref"
                fill="none"
              />
              <path id="ph-path-trajectory" :d="chart.path" class="ph-curve" fill="none" />
              <circle id="ph-dot-start" :cx="chart.start.x" :cy="chart.start.y" r="4" class="ph-start" />
              <circle :cx="chart.end.x" :cy="chart.end.y" r="3.5" class="ph-end" />
              <text v-for="(tick, i) in chart.yTicks" :key="`phyl${i}`" :x="M.left - 6" :y="tick.y + 3" class="ph-tick" text-anchor="end">{{ fmt(tick.v, 1) }}</text>
              <text v-for="(tick, i) in chart.xTicks" :key="`phxl${i}`" :x="tick.x" :y="PH - 16" class="ph-tick" text-anchor="middle">{{ fmt(tick.v, 1) }}</text>
              <text :x="M.left + chart.plotW / 2" :y="PH - 2" class="ph-ax" text-anchor="middle">{{ t("tools.phaseplane-lab.labels.axisX1") }}</text>
              <text :x="12" :y="M.top + chart.plotH / 2" class="ph-ax" text-anchor="middle" :transform="`rotate(-90 12 ${M.top + chart.plotH / 2})`">{{ t("tools.phaseplane-lab.labels.axisX2") }}</text>
            </svg>
            <p class="hy-note">{{ t(view.result.mode === "vanDerPol" ? "tools.phaseplane-lab.notes.methodVdp" : "tools.phaseplane-lab.notes.methodPend") }}</p>
          </div>

          <div class="ph-side">
            <template v-if="view.result.mode === 'vanDerPol'">
              <h3 class="ph-sub">{{ t("tools.phaseplane-lab.labels.groupVdp") }}</h3>
              <dl class="hy-kv ph-kv">
                <dt>{{ t("tools.phaseplane-lab.labels.amp") }}</dt>
                <dd><span id="ph-amp" class="hy-code">{{ fmt(view.result.limitCycleAmp, 3) }}</span></dd>
                <dt>{{ t("tools.phaseplane-lab.labels.varPct") }}</dt>
                <dd><span id="ph-var" class="hy-code">{{ view.result.ampVariationPct === null ? "—" : `${fmt(view.result.ampVariationPct, 3)} %` }}</span></dd>
                <dt>{{ t("tools.phaseplane-lab.labels.reached") }}</dt>
                <dd>
                  <span id="ph-reached" class="hy-code" :class="view.result.limitCycleReached ? 'ph-ok' : ''">{{ view.result.limitCycleReached === null ? "—" : t(view.result.limitCycleReached ? "tools.phaseplane-lab.labels.yes" : "tools.phaseplane-lab.labels.no") }}</span>
                </dd>
                <dt>{{ t("tools.phaseplane-lab.labels.period") }}</dt>
                <dd><span id="ph-period" class="hy-code">{{ view.result.periodS === null ? "—" : `${fmt(view.result.periodS, 4)} s` }}</span></dd>
                <dt>{{ t("tools.phaseplane-lab.labels.periodTheory") }}</dt>
                <dd><span id="ph-ttheory" class="hy-code">{{ fmt(view.result.periodTheoryS, 4) }} s</span></dd>
              </dl>
            </template>
            <template v-else>
              <h3 class="ph-sub">{{ t("tools.phaseplane-lab.labels.groupPend") }}</h3>
              <dl class="hy-kv ph-kv">
                <dt>{{ t("tools.phaseplane-lab.labels.w0") }}</dt>
                <dd><span id="ph-w0" class="hy-code">{{ fmt(view.result.omega0, 4) }} rad/s</span></dd>
                <dt>{{ t("tools.phaseplane-lab.labels.zeta") }}</dt>
                <dd><span id="ph-zeta" class="hy-code">{{ fmt(view.result.zeta, 4) }}</span></dd>
                <dt>{{ t("tools.phaseplane-lab.labels.dampingType") }}</dt>
                <dd><span id="ph-dtype" class="hy-code">{{ view.result.dampingType ? t(`tools.phaseplane-lab.labels.${view.result.dampingType}`) : "—" }}</span></dd>
                <dt>{{ t("tools.phaseplane-lab.labels.period") }}</dt>
                <dd><span id="ph-period" class="hy-code">{{ view.result.periodS === null ? "—" : `${fmt(view.result.periodS, 4)} s` }}</span></dd>
                <dt>{{ t("tools.phaseplane-lab.labels.periodTheory") }}</dt>
                <dd><span id="ph-ttheory" class="hy-code">{{ fmt(view.result.periodTheoryS, 4) }} s</span></dd>
                <dt>{{ t("tools.phaseplane-lab.labels.maxAngle") }}</dt>
                <dd><span id="ph-maxdeg" class="hy-code">{{ fmt(view.result.maxAngleDeg, 2) }}°</span></dd>
                <dt>{{ t("tools.phaseplane-lab.labels.energy") }}</dt>
                <dd><span id="ph-energy" class="hy-code">{{ fmt(view.result.energyInitial, 4) }}</span></dd>
                <dt>{{ t("tools.phaseplane-lab.labels.energyRatio") }}</dt>
                <dd><span id="ph-eratio" class="hy-code">{{ fmtRatio(view.result.energyRatio) }}</span></dd>
                <dt>{{ t("tools.phaseplane-lab.labels.finalAngle") }}</dt>
                <dd><span id="ph-final" class="hy-code">{{ fmt(view.result.finalAngleRad, 4) }} rad</span></dd>
              </dl>
            </template>
            <p class="hy-note">{{ t("tools.phaseplane-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.ph-mono {
  font-family: var(--hy-mono);
}
.ph-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.ph-main {
  flex: 1 1 380px;
  min-width: 270px;
}
.ph-side {
  flex: 0 0 252px;
  min-width: 214px;
}
.ph-sub {
  font-size: 14px;
  font-weight: 600;
  display: block;
  margin: 10px 0 4px;
}
.ph-svg {
  width: 100%;
  max-width: 460px;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.ph-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.ph-axis {
  stroke: #94a3b8;
  stroke-width: 1.1;
}
.ph-ref {
  stroke: #0f766e;
  stroke-width: 1.4;
  stroke-dasharray: 5 4;
}
.ph-curve {
  stroke: #2563eb;
  stroke-width: 1.8;
  stroke-linejoin: round;
}
.ph-start {
  fill: #f97316;
  stroke: #ffffff;
  stroke-width: 1;
}
.ph-end {
  fill: #dc2626;
  stroke: #ffffff;
  stroke-width: 1;
}
.ph-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.ph-ax {
  font-size: 10px;
  fill: var(--hy-muted);
}
.ph-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.ph-kv dt {
  font-size: 12.5px;
}
.ph-kv dd {
  font-size: 13px;
}
.ph-kv dt,
.ph-kv dd {
  white-space: nowrap;
}
.ph-ok {
  color: #047857;
}
</style>
