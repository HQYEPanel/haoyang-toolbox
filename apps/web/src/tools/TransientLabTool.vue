<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { TRANSIENT_KINDS, solveTransient, type TransientKind, type TransientResult } from "@haoyang/science-tools";

const { t } = useI18n();

const kind = ref<TransientKind>("rc");
const resistanceInput = ref("1000");
const inductanceInput = ref("0.01");
const capacitanceInput = ref("1e-6");
const voltageInput = ref("10");

interface TrPreset {
  key: "rc" | "rl" | "rlc-under" | "rlc-critical" | "rlc-over";
  kind: TransientKind;
  r: string;
  l: string;
  c: string;
  v: string;
}

const PRESETS: TrPreset[] = [
  { key: "rc", kind: "rc", r: "1000", l: "0.01", c: "1e-6", v: "10" },
  { key: "rl", kind: "rl", r: "10", l: "0.1", c: "1e-6", v: "10" },
  { key: "rlc-under", kind: "rlc", r: "200", l: "0.1", c: "1e-6", v: "10" },
  { key: "rlc-critical", kind: "rlc", r: "632.4555", l: "0.1", c: "1e-6", v: "10" },
  { key: "rlc-over", kind: "rlc", r: "2000", l: "0.1", c: "1e-6", v: "10" },
];

function applyPreset(preset: TrPreset): void {
  kind.value = preset.kind;
  resistanceInput.value = preset.r;
  inductanceInput.value = preset.l;
  capacitanceInput.value = preset.c;
  voltageInput.value = preset.v;
}

const activePreset = computed(() => {
  const m = PRESETS.find(
    (p) =>
      p.kind === kind.value &&
      p.r === resistanceInput.value.trim() &&
      p.l === inductanceInput.value.trim() &&
      p.c === capacitanceInput.value.trim() &&
      p.v === voltageInput.value.trim(),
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

interface TrView {
  error: string;
  result: TransientResult | null;
}

const view = computed<TrView>(() => {
  const resistance = readNumber(resistanceInput.value);
  const inductance = readNumber(inductanceInput.value);
  const capacitance = readNumber(capacitanceInput.value);
  const voltage = readNumber(voltageInput.value);
  if ([resistance, inductance, capacitance, voltage].some((v) => v === null)) {
    return { error: t("tools.transient-lab.invalid"), result: null };
  }
  try {
    const result = solveTransient({
      kind: kind.value,
      resistance: resistance as number,
      inductance: inductance as number,
      capacitance: capacitance as number,
      voltage: voltage as number,
    });
    return { error: "", result };
  } catch {
    return { error: t("tools.transient-lab.invalid"), result: null };
  }
});

const VCH = { W: 560, H: 246, left: 56, right: 18, top: 16, bottom: 42 };
const ICH = { W: 560, H: 214, left: 56, right: 18, top: 16, bottom: 42 };

const voltPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const duration = r.durationMs;
  const hasC = r.kind !== "rl";
  const hasL = r.kind !== "rc";
  let lo = 0;
  let hi = 0;
  for (const pt of r.curve) {
    for (const v of [pt.vC, pt.vR, pt.vL]) {
      if (v !== null) {
        lo = Math.min(lo, v);
        hi = Math.max(hi, v);
      }
    }
  }
  if (hi - lo < 1e-9) hi = lo + 1;
  const pad = (hi - lo) * 0.09;
  lo -= pad;
  hi += pad;
  const plotW = VCH.W - VCH.left - VCH.right;
  const plotH = VCH.H - VCH.top - VCH.bottom;
  const xOf = (ms: number): number => VCH.left + (ms / duration) * plotW;
  const yOf = (v: number): number => VCH.top + ((hi - v) / (hi - lo)) * plotH;
  const pathOf = (getter: (p: TransientResult["curve"][number]) => number | null): string => {
    const parts: string[] = [];
    let started = false;
    for (const pt of r.curve) {
      const value = getter(pt);
      if (value === null) continue;
      parts.push(`${started ? "L" : "M"}${xOf(pt.timeMs).toFixed(2)},${yOf(value).toFixed(2)}`);
      started = true;
    }
    return parts.join("");
  };
  return {
    hasC,
    hasL,
    cPath: hasC ? pathOf((p) => p.vC) : "",
    rPath: pathOf((p) => p.vR),
    lPath: hasL ? pathOf((p) => p.vL) : "",
    xTicks: niceTicks(0, duration, 5).map((value) => ({ value, x: xOf(value) })),
    yTicks: niceTicks(lo, hi, 4).map((value) => ({ value, y: yOf(value) })),
    plotW,
    plotH,
  };
});

const curPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const duration = r.durationMs;
  const hi = Math.max(...r.curve.map((p) => Math.abs(p.current))) * 1.12 || 1;
  const plotW = ICH.W - ICH.left - ICH.right;
  const plotH = ICH.H - ICH.top - ICH.bottom;
  const xOf = (ms: number): number => ICH.left + (ms / duration) * plotW;
  const yOf = (v: number): number => ICH.top + (1 - Math.max(0, v) / hi) * plotH;
  const path = r.curve.map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.timeMs).toFixed(2)},${yOf(p.current).toFixed(2)}`).join("");
  return {
    path,
    xTicks: niceTicks(0, duration, 5).map((value) => ({ value, x: xOf(value) })),
    yTicks: niceTicks(0, hi, 4).map((value) => ({ value, y: yOf(value) })),
    plotW,
    plotH,
  };
});

const regimeText = computed(() => {
  const r = view.value.result;
  if (!r) return "—";
  return r.regime ? t(`tools.transient-lab.regimes.${r.regime}`) : "—";
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.transient-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`tr-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.transient-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.transient-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="tr-kind">{{ t("tools.transient-lab.fields.kind") }}</label>
          <select id="tr-kind" v-model="kind" class="hy-input tr-mono">
            <option v-for="k in TRANSIENT_KINDS" :key="k" :value="k">{{ t(`tools.transient-lab.kinds.${k}`) }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tr-r">{{ t("tools.transient-lab.fields.resistance") }}</label>
          <input id="tr-r" v-model="resistanceInput" class="hy-input tr-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tr-l">{{ t("tools.transient-lab.fields.inductance") }}</label>
          <input id="tr-l" v-model="inductanceInput" class="hy-input tr-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :disabled="kind === 'rc'" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tr-c">{{ t("tools.transient-lab.fields.capacitance") }}</label>
          <input id="tr-c" v-model="capacitanceInput" class="hy-input tr-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :disabled="kind === 'rl'" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tr-v">{{ t("tools.transient-lab.fields.voltage") }}</label>
          <input id="tr-v" v-model="voltageInput" class="hy-input tr-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="tr-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && voltPlot && curPlot">
        <div class="tr-layout">
          <div class="tr-main">
            <div class="tr-chart-head">
              <span class="tr-sub">{{ t("tools.transient-lab.labels.voltChart") }}</span>
              <span class="tr-legend">
                <span v-if="voltPlot.hasC"><i class="tr-swatch tr-swatch--c" />{{ t("tools.transient-lab.labels.vC") }}</span>
                <span><i class="tr-swatch tr-swatch--r" />{{ t("tools.transient-lab.labels.vR") }}</span>
                <span v-if="voltPlot.hasL"><i class="tr-swatch tr-swatch--l" />{{ t("tools.transient-lab.labels.vL") }}</span>
              </span>
            </div>
            <svg id="tr-svg-volt" class="tr-svg" :viewBox="`0 0 ${VCH.W} ${VCH.H}`" role="img" :aria-label="t('tools.transient-lab.labels.voltChart')">
              <line v-for="(tick, i) in voltPlot.yTicks" :key="`vy${i}`" :x1="VCH.left" :y1="tick.y" :x2="VCH.W - VCH.right" :y2="tick.y" class="tr-grid" />
              <line v-for="(tick, i) in voltPlot.xTicks" :key="`vx${i}`" :x1="tick.x" :y1="VCH.top" :x2="tick.x" :y2="VCH.H - VCH.bottom" class="tr-grid" />
              <path v-if="voltPlot.hasL" :d="voltPlot.lPath" class="tr-curve tr-curve--l" fill="none" />
              <path :d="voltPlot.rPath" class="tr-curve tr-curve--r" fill="none" />
              <path v-if="voltPlot.hasC" :d="voltPlot.cPath" class="tr-curve tr-curve--c" fill="none" />
              <text v-for="(tick, i) in voltPlot.yTicks" :key="`vyl${i}`" :x="VCH.left - 7" :y="tick.y + 4" class="tr-tick" text-anchor="end">{{ fmt(tick.value, 1) }}</text>
              <text v-for="(tick, i) in voltPlot.xTicks" :key="`vxl${i}`" :x="tick.x" :y="VCH.H - 20" class="tr-tick" text-anchor="middle">{{ fmt(tick.value, 2) }}</text>
              <text :x="VCH.left + voltPlot.plotW / 2" :y="VCH.H - 5" class="tr-ax" text-anchor="middle">{{ t("tools.transient-lab.labels.axisTime") }}</text>
              <text :x="13" :y="VCH.top + voltPlot.plotH / 2" class="tr-ax" text-anchor="middle" :transform="`rotate(-90 13 ${VCH.top + voltPlot.plotH / 2})`">{{ t("tools.transient-lab.labels.axisVolt") }}</text>
            </svg>

            <div class="tr-chart-head">
              <span class="tr-sub">{{ t("tools.transient-lab.labels.currentChart") }}</span>
              <span class="tr-legend">
                <span><i class="tr-swatch tr-swatch--i" />{{ t("tools.transient-lab.labels.current") }}</span>
              </span>
            </div>
            <svg id="tr-svg-cur" class="tr-svg tr-svg--short" :viewBox="`0 0 ${ICH.W} ${ICH.H}`" role="img" :aria-label="t('tools.transient-lab.labels.currentChart')">
              <line v-for="(tick, i) in curPlot.yTicks" :key="`iy${i}`" :x1="ICH.left" :y1="tick.y" :x2="ICH.W - ICH.right" :y2="tick.y" class="tr-grid" />
              <line v-for="(tick, i) in curPlot.xTicks" :key="`ix${i}`" :x1="tick.x" :y1="ICH.top" :x2="tick.x" :y2="ICH.H - ICH.bottom" class="tr-grid" />
              <path :d="curPlot.path" class="tr-curve tr-curve--i" fill="none" />
              <text v-for="(tick, i) in curPlot.yTicks" :key="`iyl${i}`" :x="ICH.left - 7" :y="tick.y + 4" class="tr-tick" text-anchor="end">{{ fmt(tick.value, 3) }}</text>
              <text v-for="(tick, i) in curPlot.xTicks" :key="`ixl${i}`" :x="tick.x" :y="ICH.H - 20" class="tr-tick" text-anchor="middle">{{ fmt(tick.value, 2) }}</text>
              <text :x="ICH.left + curPlot.plotW / 2" :y="ICH.H - 5" class="tr-ax" text-anchor="middle">{{ t("tools.transient-lab.labels.axisTime") }}</text>
              <text :x="13" :y="ICH.top + curPlot.plotH / 2" class="tr-ax" text-anchor="middle" :transform="`rotate(-90 13 ${ICH.top + curPlot.plotH / 2})`">{{ t("tools.transient-lab.labels.axisCurrent") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.transient-lab.notes.chart") }}</p>
          </div>

          <div class="tr-side">
            <p id="tr-regime" class="tr-badge" :class="view.result.regime ? `tr-badge--${view.result.regime}` : 'tr-badge--plain'">{{ regimeText }}</p>
            <dl class="hy-kv tr-kv">
              <dt>{{ t("tools.transient-lab.labels.tau") }}</dt>
              <dd><span id="tr-tau" class="hy-code">{{ view.result.tau === null ? "—" : `${fmt(view.result.tau, 4)} s` }}</span></dd>
              <dt>{{ t("tools.transient-lab.labels.alpha") }}</dt>
              <dd><span id="tr-alpha" class="hy-code">{{ view.result.alpha === null ? "—" : `${fmt(view.result.alpha, 2)} s⁻¹` }}</span></dd>
              <dt>{{ t("tools.transient-lab.labels.omega0") }}</dt>
              <dd><span id="tr-w0" class="hy-code">{{ view.result.omega0 === null ? "—" : `${fmt(view.result.omega0, 2)} rad/s` }}</span></dd>
              <dt>{{ t("tools.transient-lab.labels.zeta") }}</dt>
              <dd><span id="tr-zeta" class="hy-code">{{ view.result.zeta === null ? "—" : fmt(view.result.zeta, 4) }}</span></dd>
              <dt>{{ t("tools.transient-lab.labels.duration") }}</dt>
              <dd><span id="tr-duration" class="hy-code">{{ fmt(view.result.durationMs, 2) }} ms</span></dd>
              <dt>{{ t("tools.transient-lab.labels.steadyCurrent") }}</dt>
              <dd><span id="tr-steady-i" class="hy-code">{{ fmt(view.result.steadyCurrent, 4) }} A</span></dd>
              <dt>{{ t("tools.transient-lab.labels.steadyVC") }}</dt>
              <dd><span id="tr-steady-vc" class="hy-code">{{ view.result.steadyVC === null ? "—" : `${fmt(view.result.steadyVC, 4)} V` }}</span></dd>
              <dt>{{ t("tools.transient-lab.labels.peakCurrent") }}</dt>
              <dd><span id="tr-peak-i" class="hy-code">{{ fmt(view.result.peakCurrent, 5) }} A</span></dd>
              <dt>{{ t("tools.transient-lab.labels.overshoot") }}</dt>
              <dd><span id="tr-overshoot" class="hy-code">{{ view.result.overshootPct === null ? "—" : `${fmt(view.result.overshootPct, 2)}%` }}</span></dd>
              <dt>{{ t("tools.transient-lab.labels.peakTime") }}</dt>
              <dd><span id="tr-tpeak" class="hy-code">{{ view.result.peakTimeMs === null ? "—" : `${fmt(view.result.peakTimeMs, 3)} ms` }}</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.transient-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.tr-mono {
  font-family: var(--hy-mono);
}
.tr-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.tr-main {
  flex: 1 1 470px;
  min-width: 280px;
}
.tr-side {
  flex: 0 0 250px;
  min-width: 220px;
}
.tr-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 6px 0 5px;
}
.tr-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.tr-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.tr-svg--short {
  margin-bottom: 4px;
}
.tr-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.tr-curve {
  stroke-width: 2.2;
  stroke-linejoin: round;
}
.tr-curve--c {
  stroke: #2563eb;
}
.tr-curve--r {
  stroke: #059669;
  stroke-dasharray: 6 4;
}
.tr-curve--l {
  stroke: #d97706;
  stroke-dasharray: 2 4;
}
.tr-curve--i {
  stroke: #7c3aed;
}
.tr-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.tr-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.tr-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
}
.tr-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.tr-swatch {
  width: 14px;
  height: 4px;
  border-radius: 2px;
  display: inline-block;
}
.tr-swatch--c {
  background: #2563eb;
}
.tr-swatch--r {
  background: #059669;
}
.tr-swatch--l {
  background: #d97706;
}
.tr-swatch--i {
  background: #7c3aed;
}
.tr-badge {
  display: inline-block;
  font-size: 13px;
  font-weight: 600;
  padding: 4px 12px;
  border-radius: 8px;
  margin: 0 0 8px;
  border: 1px solid var(--hy-border);
}
.tr-badge--plain {
  color: var(--hy-muted);
}
.tr-badge--underdamped {
  color: #047857;
  border-color: #059669;
  background: rgba(5, 150, 105, 0.08);
}
.tr-badge--critical {
  color: #1d4ed8;
  border-color: #2563eb;
  background: rgba(37, 99, 235, 0.08);
}
.tr-badge--overdamped {
  color: #b45309;
  border-color: #d97706;
  background: rgba(217, 119, 6, 0.08);
}
.tr-kv {
  min-width: 0;
  margin: 0 0 6px;
}
.tr-kv dt,
.tr-kv dd {
  white-space: nowrap;
}
@media (max-width: 560px) {
  .tr-layout {
    flex-direction: column;
  }
  .tr-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
