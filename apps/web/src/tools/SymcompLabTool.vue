<script setup lang="ts">
import { computed, reactive } from "vue";
import { useI18n } from "vue-i18n";
import {
  FAULT_TYPES,
  solveSymComp,
  type FaultType,
  type Phasor,
  type SymCompInput,
  type SymCompResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

interface ScForm {
  ft: FaultType;
  e: string;
  r1: string;
  x1: string;
  r2: string;
  x2: string;
  r0: string;
  x0: string;
}

const PRESETS: { key: string; form: ScForm }[] = [
  { key: "single", form: { ft: "single", e: "5.8", r1: "0.08", x1: "0.4", r2: "0.08", x2: "0.4", r0: "0.12", x0: "1.2" } },
  { key: "lineLine", form: { ft: "lineLine", e: "5.8", r1: "0.08", x1: "0.4", r2: "0.08", x2: "0.4", r0: "0.12", x0: "1.2" } },
  { key: "dlg", form: { ft: "doubleLineGround", e: "5.8", r1: "0.08", x1: "0.4", r2: "0.08", x2: "0.4", r0: "0.12", x0: "1.2" } },
  { key: "three", form: { ft: "threePhase", e: "5.8", r1: "0.1", x1: "0.6", r2: "0.1", x2: "0.6", r0: "0.15", x0: "1.8" } },
];

const form = reactive<ScForm>({ ...PRESETS[0]!.form });
const FORM_KEYS = Object.keys(PRESETS[0]!.form) as (keyof ScForm)[];

function applyPreset(p: { form: ScForm }): void {
  Object.assign(form, p.form);
}

const activePreset = computed(() => PRESETS.find((p) => FORM_KEYS.every((k) => p.form[k] === form[k]))?.key ?? "");

function readNumber(text: string): number | null {
  const v = text.trim();
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function fmt(value: number, digits = 3): string {
  if (!Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

const view = computed<{ result: SymCompResult | null; error: string }>(() => {
  const e = readNumber(form.e);
  const r1 = readNumber(form.r1);
  const x1 = readNumber(form.x1);
  const r2 = readNumber(form.r2);
  const x2 = readNumber(form.x2);
  const r0 = readNumber(form.r0);
  const x0 = readNumber(form.x0);
  if ([e, r1, x1, r2, x2, r0, x0].some((v) => v === null)) {
    return { result: null, error: t("tools.symcomp-lab.invalid") };
  }
  try {
    const input: SymCompInput = {
      faultType: form.ft,
      prefaultVoltageKv: e!,
      r1Ohm: r1!,
      x1Ohm: x1!,
      r2Ohm: r2!,
      x2Ohm: x2!,
      r0Ohm: r0!,
      x0Ohm: x0!,
    };
    return { result: solveSymComp(input), error: "" };
  } catch {
    return { result: null, error: t("tools.symcomp-lab.invalid") };
  }
});

const PH = { W: 520, H: 330, cx: 260, cy: 165, R: 116 };
const PHASE_COLORS = { A: "#dc2626", B: "#059669", C: "#2563eb" };

const plot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const ia = r.ia;
  const ib = r.ib;
  const ic = r.ic;
  const maxMag = Math.max(ia.mag, ib.mag, ic.mag, 1e-6);
  const scale = PH.R / maxMag;
  const vec = (label: "A" | "B" | "C", p: Phasor) => {
    const rad = (p.angDeg * Math.PI) / 180;
    const ex = PH.cx + p.mag * Math.cos(rad) * scale;
    const ey = PH.cy - p.mag * Math.sin(rad) * scale;
    const lx = PH.cx + (p.mag * scale + 16) * Math.cos(rad);
    const ly = PH.cy - (p.mag * scale + 16) * Math.sin(rad);
    return {
      label,
      color: PHASE_COLORS[label],
      x2: ex,
      y2: ey,
      lx,
      ly,
      mag: p.mag,
      ang: p.angDeg,
      visible: p.mag > 1e-6,
    };
  };
  return {
    vectors: [vec("A", ia), vec("B", ib), vec("C", ic)],
    zero: { x: PH.cx, y: PH.cy },
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.symcomp-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`sym-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.symcomp-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.symcomp-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="sym-type">{{ t("tools.symcomp-lab.fields.faultType") }}</label>
          <select id="sym-type" v-model="form.ft" class="hy-input sc-mono">
            <option v-for="ft in FAULT_TYPES" :key="ft" :value="ft">{{ t(`tools.symcomp-lab.types.${ft}`) }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sym-e">{{ t("tools.symcomp-lab.fields.voltage") }}</label>
          <input id="sym-e" v-model="form.e" class="hy-input sc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sym-r1">{{ t("tools.symcomp-lab.fields.r1") }}</label>
          <input id="sym-r1" v-model="form.r1" class="hy-input sc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sym-x1">{{ t("tools.symcomp-lab.fields.x1") }}</label>
          <input id="sym-x1" v-model="form.x1" class="hy-input sc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sym-r2">{{ t("tools.symcomp-lab.fields.r2") }}</label>
          <input id="sym-r2" v-model="form.r2" class="hy-input sc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sym-x2">{{ t("tools.symcomp-lab.fields.x2") }}</label>
          <input id="sym-x2" v-model="form.x2" class="hy-input sc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sym-r0">{{ t("tools.symcomp-lab.fields.r0") }}</label>
          <input id="sym-r0" v-model="form.r0" class="hy-input sc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sym-x0">{{ t("tools.symcomp-lab.fields.x0") }}</label>
          <input id="sym-x0" v-model="form.x0" class="hy-input sc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="sym-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && plot">
        <div class="sym-layout">
          <div class="sym-main">
            <div class="sym-chart-head">
              <span class="sym-sub">{{ t("tools.symcomp-lab.labels.chartPhasor") }}</span>
              <span class="sym-legend">
                <span v-for="l in ['A', 'B', 'C']" :key="l">
                  <i class="sym-swatch" :style="{ background: PHASE_COLORS[l as 'A' | 'B' | 'C'] }" />{{ l }}
                </span>
              </span>
            </div>
            <svg id="sym-svg-phasor" class="sym-svg" :viewBox="`0 0 ${PH.W} ${PH.H}`" role="img" :aria-label="t('tools.symcomp-lab.labels.chartPhasor')">
              <circle :cx="PH.cx" :cy="PH.cy" :r="PH.R" class="sym-ref" />
              <line :x1="PH.cx - PH.R - 18" :y1="PH.cy" :x2="PH.cx + PH.R + 18" :y2="PH.cy" class="sym-axis" />
              <line :x1="PH.cx" :y1="PH.cy - PH.R - 18" :x2="PH.cx" :y2="PH.cy + PH.R + 18" class="sym-axis" />
              <text :x="PH.cx + PH.R + 22" :y="PH.cy + 3" class="sym-ax" text-anchor="start">Re</text>
              <text :x="PH.cx + 5" :y="PH.cy - PH.R - 14" class="sym-ax" text-anchor="start">Im</text>
              <text :x="PH.cx - PH.R - 6" :y="PH.cy - 4" class="sym-tick" text-anchor="end">180°</text>
              <text :x="PH.cx + 4" :y="PH.cy - PH.R - 4" class="sym-tick" text-anchor="start">90°</text>
              <g v-for="v in plot.vectors.filter((x) => x.visible)" :key="v.label">
                <line :x1="plot.zero.x" :y1="plot.zero.y" :x2="v.x2" :y2="v.y2" :stroke="v.color" stroke-width="2.2" />
                <circle :cx="v.x2" :cy="v.y2" r="4" :fill="v.color" />
                <text :x="v.lx" :y="v.ly + 4" class="sym-vlabel" text-anchor="middle" :fill="v.color">{{ v.label }}</text>
              </g>
              <circle :cx="plot.zero.x" :cy="plot.zero.y" r="2.5" fill="#57534e" />
            </svg>
            <p class="hy-note">{{ t("tools.symcomp-lab.notes.phasor") }}</p>
          </div>

          <div class="sym-side">
            <h3 class="sym-sub">{{ t("tools.symcomp-lab.labels.groupSummary") }}</h3>
            <dl class="hy-kv sym-kv">
              <dt>{{ t("tools.symcomp-lab.labels.faultType") }}</dt>
              <dd><span id="sym-fault" class="hy-code">{{ t(`tools.symcomp-lab.types.${view.result.phaseLabel}`) }}</span></dd>
              <dt>{{ t("tools.symcomp-lab.labels.maxCurrent") }}</dt>
              <dd><span id="sym-max" class="hy-code">{{ fmt(view.result.maxCurrentKa, 3) }} kA</span></dd>
            </dl>
            <h3 class="sym-sub">{{ t("tools.symcomp-lab.labels.groupSeq") }}</h3>
            <dl class="hy-kv sym-kv">
              <dt>{{ t("tools.symcomp-lab.labels.i0") }}</dt>
              <dd>
                <span id="sym-i0m" class="hy-code">{{ fmt(view.result.i0.mag, 3) }} kA</span>
                ∠<span id="sym-i0a" class="hy-code">{{ fmt(view.result.i0.angDeg, 1) }}°</span>
              </dd>
              <dt>{{ t("tools.symcomp-lab.labels.i1") }}</dt>
              <dd>
                <span id="sym-i1m" class="hy-code">{{ fmt(view.result.i1.mag, 3) }} kA</span>
                ∠<span id="sym-i1a" class="hy-code">{{ fmt(view.result.i1.angDeg, 1) }}°</span>
              </dd>
              <dt>{{ t("tools.symcomp-lab.labels.i2") }}</dt>
              <dd>
                <span id="sym-i2m" class="hy-code">{{ fmt(view.result.i2.mag, 3) }} kA</span>
                ∠<span id="sym-i2a" class="hy-code">{{ fmt(view.result.i2.angDeg, 1) }}°</span>
              </dd>
            </dl>
            <h3 class="sym-sub">{{ t("tools.symcomp-lab.labels.groupPhase") }}</h3>
            <dl class="hy-kv sym-kv">
              <dt>{{ t("tools.symcomp-lab.labels.phaseA") }}</dt>
              <dd>
                <span id="sym-iam" class="hy-code">{{ fmt(view.result.ia.mag, 3) }} kA</span>
                ∠<span id="sym-iaa" class="hy-code">{{ fmt(view.result.ia.angDeg, 1) }}°</span>
              </dd>
              <dt>{{ t("tools.symcomp-lab.labels.phaseB") }}</dt>
              <dd>
                <span id="sym-ibm" class="hy-code">{{ fmt(view.result.ib.mag, 3) }} kA</span>
                ∠<span id="sym-iba" class="hy-code">{{ fmt(view.result.ib.angDeg, 1) }}°</span>
              </dd>
              <dt>{{ t("tools.symcomp-lab.labels.phaseC") }}</dt>
              <dd>
                <span id="sym-icm" class="hy-code">{{ fmt(view.result.ic.mag, 3) }} kA</span>
                ∠<span id="sym-ica" class="hy-code">{{ fmt(view.result.ic.angDeg, 1) }}°</span>
              </dd>
            </dl>
            <h3 class="sym-sub">{{ t("tools.symcomp-lab.labels.groupVoltage") }}</h3>
            <dl class="hy-kv sym-kv">
              <dt>{{ t("tools.symcomp-lab.labels.voltageA") }}</dt>
              <dd>
                <span id="sym-vam" class="hy-code">{{ fmt(view.result.va.mag, 3) }} kV</span>
                ∠<span id="sym-vaa" class="hy-code">{{ fmt(view.result.va.angDeg, 1) }}°</span>
              </dd>
              <dt>{{ t("tools.symcomp-lab.labels.voltageB") }}</dt>
              <dd>
                <span id="sym-vbm" class="hy-code">{{ fmt(view.result.vb.mag, 3) }} kV</span>
                ∠<span id="sym-vba" class="hy-code">{{ fmt(view.result.vb.angDeg, 1) }}°</span>
              </dd>
              <dt>{{ t("tools.symcomp-lab.labels.voltageC") }}</dt>
              <dd>
                <span id="sym-vcm" class="hy-code">{{ fmt(view.result.vc.mag, 3) }} kV</span>
                ∠<span id="sym-vca" class="hy-code">{{ fmt(view.result.vc.angDeg, 1) }}°</span>
              </dd>
            </dl>
            <p class="hy-note">{{ t("tools.symcomp-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.sc-mono {
  font-family: var(--hy-mono);
}
.sym-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.sym-main {
  flex: 1 1 420px;
  min-width: 270px;
}
.sym-side {
  flex: 0 0 292px;
  min-width: 250px;
}
.sym-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 4px 0 5px;
}
.sym-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 10px 0 4px;
}
.sym-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.sym-ref {
  fill: none;
  stroke: var(--hy-border);
  stroke-width: 1;
  stroke-dasharray: 4 4;
}
.sym-axis {
  stroke: #a8a29e;
  stroke-width: 1;
}
.sym-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.sym-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.sym-vlabel {
  font-size: 13px;
  font-weight: 700;
}
.sym-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.sym-swatch {
  display: inline-block;
  width: 14px;
  height: 3px;
  border-radius: 2px;
  margin-right: 4px;
  vertical-align: middle;
}
.sym-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.sym-kv dt {
  font-size: 12.5px;
}
.sym-kv dd {
  font-size: 13px;
  white-space: nowrap;
}
</style>
