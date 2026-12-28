<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solvePunchMoment, type PunchMomentInput, type PunchMomentResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface PmForm {
  c1Mm: string;
  c2Mm: string;
  dMm: string;
  fcMpa: string;
  vuKn: string;
  muKnm: string;
  phi: string;
  alphaS: string;
}

interface PmPreset {
  key: "interiorOk" | "interiorFail" | "edgeOk" | "largeColumn";
  data: PmForm;
}

const PRESETS: PmPreset[] = [
  {
    key: "interiorOk",
    data: { c1Mm: "400", c2Mm: "400", dMm: "200", fcMpa: "30", vuKn: "400", muKnm: "80", phi: "0.75", alphaS: "40" },
  },
  {
    key: "interiorFail",
    data: { c1Mm: "400", c2Mm: "400", dMm: "200", fcMpa: "30", vuKn: "500", muKnm: "200", phi: "0.75", alphaS: "40" },
  },
  {
    key: "edgeOk",
    data: { c1Mm: "300", c2Mm: "500", dMm: "200", fcMpa: "30", vuKn: "400", muKnm: "60", phi: "0.75", alphaS: "30" },
  },
  {
    key: "largeColumn",
    data: { c1Mm: "1200", c2Mm: "500", dMm: "300", fcMpa: "40", vuKn: "400", muKnm: "80", phi: "0.75", alphaS: "20" },
  },
];

const KEYS: (keyof PmForm)[] = ["c1Mm", "c2Mm", "dMm", "fcMpa", "vuKn", "muKnm", "phi"];

const form = ref<PmForm>({ ...PRESETS[0]!.data });

function applyPreset(p: PmPreset): void {
  form.value = { ...p.data };
}

const activePreset = computed(() => {
  const f = form.value;
  return (
    PRESETS.find((p) => (Object.keys(p.data) as (keyof PmForm)[]).every((k) => p.data[k] === f[k]))?.key ?? ""
  );
});

function readNumber(text: string): number | null {
  const v = text.trim();
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function fmt(value: number | null, digits = 4): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

function fmtBig(value: number): string {
  if (!Number.isFinite(value)) return "—";
  if (Math.abs(value) >= 1e9) return `${(value / 1e9).toFixed(4)}e9`;
  return value.toFixed(0);
}

const view = computed<{ result: PunchMomentResult | null; error: string }>(() => {
  const parsed: Partial<Record<keyof PmForm, number>> = {};
  for (const key of KEYS) {
    const n = readNumber(form.value[key]);
    if (n === null) return { result: null, error: t("tools.punchmoment-lab.invalid") };
    parsed[key] = n;
  }
  const alphaS = readNumber(form.value.alphaS);
  if (alphaS === null) return { result: null, error: t("tools.punchmoment-lab.invalid") };
  try {
    const input: PunchMomentInput = {
      c1Mm: parsed.c1Mm!,
      c2Mm: parsed.c2Mm!,
      dMm: parsed.dMm!,
      fcMpa: parsed.fcMpa!,
      vuKn: parsed.vuKn!,
      muKnm: parsed.muKnm!,
      phi: parsed.phi!,
      alphaS,
    };
    return { result: solvePunchMoment(input), error: "" };
  } catch {
    return { result: null, error: t("tools.punchmoment-lab.invalid") };
  }
});

const SVG_W = 440;
const SVG_H = 270;

const chart = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const cx = 122;
  const cy = 140;
  const scale = 188 / Math.max(r.b1Mm, r.b2Mm);
  const critW = r.b1Mm * scale;
  const critH = r.b2Mm * scale;
  const colW = r.input.c1Mm * scale;
  const colH = r.input.c2Mm * scale;
  const axisX = 300;
  const yTop = 40;
  const yBottom = 240;
  const vMax = Math.max(r.vMaxMpa, r.phiVcMpa);
  const k = 90 / Math.max(vMax, 0.1);
  const poly = [
    `${axisX},${yTop}`,
    `${(axisX + r.vMaxMpa * k).toFixed(2)},${yTop}`,
    `${(axisX + r.vMinMpa * k).toFixed(2)},${yBottom}`,
    `${axisX},${yBottom}`,
  ].join(" ");
  return {
    cx,
    cy,
    critX: cx - critW / 2,
    critY: cy - critH / 2,
    critW,
    critH,
    colX: cx - colW / 2,
    colY: cy - colH / 2,
    colW,
    colH,
    axisX,
    yTop,
    yBottom,
    poly,
    meanX: axisX + r.stressDirectMpa * k,
    capX: axisX + r.phiVcMpa * k,
    vMaxX: axisX + r.vMaxMpa * k,
    vMinX: axisX + r.vMinMpa * k,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.punchmoment-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`pr-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.punchmoment-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.punchmoment-lab.hint") }}</p>

      <div class="hy-form-row">
        <div v-for="key in KEYS" :key="key" class="hy-field hy-field--plain">
          <label :for="`pr-${key}`">{{ t(`tools.punchmoment-lab.fields.${key}`) }}</label>
          <input :id="`pr-${key}`" v-model="form[key]" class="hy-input pr-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pr-alphaS">{{ t("tools.punchmoment-lab.fields.alphaS") }}</label>
          <select id="pr-alphaS" v-model="form.alphaS" class="hy-input pr-mono">
            <option value="40">{{ t("tools.punchmoment-lab.labels.alphaInterior") }}</option>
            <option value="30">{{ t("tools.punchmoment-lab.labels.alphaEdge") }}</option>
            <option value="20">{{ t("tools.punchmoment-lab.labels.alphaCorner") }}</option>
          </select>
        </div>
      </div>

      <p v-if="view.error" id="pr-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && chart">
        <div class="pr-layout">
          <div class="pr-main">
            <span class="pr-sub">{{ t("tools.punchmoment-lab.labels.chartSection") }}</span>
            <svg id="pr-svg" class="pr-svg" :viewBox="`0 0 ${SVG_W} ${SVG_H}`" role="img" :aria-label="t('tools.punchmoment-lab.labels.chartSection')">
              <rect id="pr-crit-rect" :x="chart.critX" :y="chart.critY" :width="chart.critW" :height="chart.critH" class="pr-crit" />
              <rect id="pr-col-rect" :x="chart.colX" :y="chart.colY" :width="chart.colW" :height="chart.colH" class="pr-col" />
              <text :x="chart.cx" :y="chart.critY - 6" class="pr-tick" text-anchor="middle">b1 = {{ fmt(view.result.b1Mm, 0) }}</text>
              <text :x="chart.critX + chart.critW + 6" :y="chart.cy + 3" class="pr-tick">b2 = {{ fmt(view.result.b2Mm, 0) }}</text>
              <line :x1="chart.cx" :y1="chart.colY + chart.colH + 5" :x2="chart.cx" :y2="chart.colY + chart.colH + 22" class="pr-arrow" />
              <text :x="chart.cx" :y="chart.colY + chart.colH + 36" class="pr-tick" text-anchor="middle">{{ t("tools.punchmoment-lab.labels.eccDir") }}</text>

              <line :x1="chart.axisX" :y1="chart.yTop - 6" :x2="chart.axisX" :y2="chart.yBottom + 8" class="pr-axis" />
              <polygon id="pr-stress-poly" :points="chart.poly" class="pr-stress" />
              <line id="pr-mean-line" :x1="chart.meanX" :y1="chart.yTop" :x2="chart.meanX" :y2="chart.yBottom" class="pr-mean" />
              <line id="pr-cap-line" :x1="chart.capX" :y1="chart.yTop - 8" :x2="chart.capX" :y2="chart.yBottom + 4" class="pr-cap" />
              <text :x="Math.max(chart.vMaxX, chart.axisX) + 4" :y="chart.yTop + 2" class="pr-tick pr-tick--stress">{{ fmt(view.result.vMaxMpa, 3) }}</text>
              <text :x="Math.min(chart.vMinX, chart.axisX) - 4" :y="chart.yBottom - 2" class="pr-tick pr-tick--stress" text-anchor="end">{{ fmt(view.result.vMinMpa, 3) }}</text>
              <text :x="chart.axisX" :y="chart.yBottom + 24" class="pr-tick" text-anchor="middle">{{ t("tools.punchmoment-lab.labels.axisStress") }}</text>
            </svg>
            <p class="pr-legend-row">
              <span><i class="pr-swatch pr-swatch--crit" />{{ t("tools.punchmoment-lab.labels.legendCrit") }}</span>
              <span><i class="pr-swatch pr-swatch--col" />{{ t("tools.punchmoment-lab.labels.legendCol") }}</span>
              <span><i class="pr-swatch pr-swatch--cap" />{{ t("tools.punchmoment-lab.labels.legendCap") }}</span>
            </p>
            <p class="hy-note">{{ t("tools.punchmoment-lab.notes.chart") }}</p>
          </div>

          <div class="pr-side">
            <h3 class="pr-sub">{{ t("tools.punchmoment-lab.labels.groupSection") }}</h3>
            <dl class="hy-kv pr-kv">
              <dt>{{ t("tools.punchmoment-lab.labels.b1") }}</dt>
              <dd><span id="pr-b1" class="hy-code">{{ fmt(view.result.b1Mm, 1) }} mm</span></dd>
              <dt>{{ t("tools.punchmoment-lab.labels.b2") }}</dt>
              <dd><span id="pr-b2" class="hy-code">{{ fmt(view.result.b2Mm, 1) }} mm</span></dd>
              <dt>{{ t("tools.punchmoment-lab.labels.bo") }}</dt>
              <dd><span id="pr-bo" class="hy-code">{{ fmt(view.result.boMm, 1) }} mm</span></dd>
              <dt>{{ t("tools.punchmoment-lab.labels.beta") }}</dt>
              <dd><span id="pr-beta" class="hy-code">{{ fmt(view.result.beta, 4) }}</span></dd>
              <dt>{{ t("tools.punchmoment-lab.labels.gv") }}</dt>
              <dd><span id="pr-gv" class="hy-code">{{ fmt(view.result.gammaV, 4) }}</span></dd>
              <dt>{{ t("tools.punchmoment-lab.labels.gm") }}</dt>
              <dd><span id="pr-gm" class="hy-code">{{ fmt(view.result.gammaM, 4) }}</span></dd>
              <dt>{{ t("tools.punchmoment-lab.labels.jc") }}</dt>
              <dd><span id="pr-jc" class="hy-code">{{ fmtBig(view.result.jcMm4) }} mm⁴</span></dd>
            </dl>

            <h3 class="pr-sub">{{ t("tools.punchmoment-lab.labels.groupStress") }}</h3>
            <dl class="hy-kv pr-kv">
              <dt>{{ t("tools.punchmoment-lab.labels.vv") }}</dt>
              <dd><span id="pr-vv" class="hy-code">{{ fmt(view.result.stressDirectMpa, 4) }} MPa</span></dd>
              <dt>{{ t("tools.punchmoment-lab.labels.vm") }}</dt>
              <dd><span id="pr-vm" class="hy-code">{{ fmt(view.result.stressMomentMpa, 4) }} MPa</span></dd>
              <dt>{{ t("tools.punchmoment-lab.labels.vmax") }}</dt>
              <dd><span id="pr-vmax" class="hy-code">{{ fmt(view.result.vMaxMpa, 4) }} MPa</span></dd>
              <dt>{{ t("tools.punchmoment-lab.labels.vmin") }}</dt>
              <dd><span id="pr-vmin" class="hy-code">{{ fmt(view.result.vMinMpa, 4) }} MPa</span></dd>
            </dl>

            <h3 class="pr-sub">{{ t("tools.punchmoment-lab.labels.groupCapacity") }}</h3>
            <dl class="hy-kv pr-kv">
              <dt>{{ t("tools.punchmoment-lab.labels.vc") }}</dt>
              <dd><span id="pr-vc" class="hy-code">{{ fmt(view.result.vcMpa, 4) }} MPa</span></dd>
              <dt>{{ t("tools.punchmoment-lab.labels.phivc") }}</dt>
              <dd><span id="pr-phivc" class="hy-code">{{ fmt(view.result.phiVcMpa, 4) }} MPa</span></dd>
              <dt>{{ t("tools.punchmoment-lab.labels.util") }}</dt>
              <dd><span id="pr-util" class="hy-code">{{ fmt(view.result.util, 4) }}</span></dd>
              <dt>{{ t("tools.punchmoment-lab.labels.verdict") }}</dt>
              <dd><span id="pr-verdict" class="hy-code" :class="view.result.pass ? 'pr-ok' : 'pr-bad'">{{ t(view.result.pass ? "tools.punchmoment-lab.labels.pass" : "tools.punchmoment-lab.labels.fail") }}</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.punchmoment-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.pr-mono { font-family: var(--hy-mono); }
.pr-layout { display: flex; flex-wrap: wrap; gap: 18px; align-items: flex-start; }
.pr-main { flex: 1 1 400px; min-width: 270px; }
.pr-side { flex: 0 0 242px; min-width: 214px; }
.pr-sub { font-size: 14px; font-weight: 600; display: block; margin: 10px 0 4px; }
.pr-svg { width: 100%; max-width: 440px; height: auto; border: 1px solid var(--hy-border); border-radius: 10px; background: var(--hy-surface-2); display: block; }
.pr-crit { fill: none; stroke: #2563eb; stroke-width: 1.4; stroke-dasharray: 6 4; }
.pr-col { fill: #e2e8f0; stroke: #475569; stroke-width: 1.4; }
.pr-arrow { stroke: #dc2626; stroke-width: 1.4; }
.pr-axis { stroke: #94a3b8; stroke-width: 1.2; }
.pr-stress { fill: rgba(249, 115, 22, 0.28); stroke: #ea580c; stroke-width: 1.4; }
.pr-mean { stroke: #0f766e; stroke-width: 1.2; stroke-dasharray: 5 4; }
.pr-cap { stroke: #dc2626; stroke-width: 1.4; stroke-dasharray: 6 4; }
.pr-tick { font-size: 10px; fill: var(--hy-muted); font-family: var(--hy-mono); }
.pr-tick--stress { fill: #c2410c; }
.pr-legend-row { display: flex; flex-wrap: wrap; gap: 12px; font-size: 12px; color: var(--hy-muted); margin: 6px 0; }
.pr-swatch { display: inline-block; width: 12px; height: 3px; vertical-align: middle; margin-right: 4px; }
.pr-swatch--crit { background: #2563eb; }
.pr-swatch--col { background: #475569; }
.pr-swatch--cap { background: #dc2626; }
.pr-kv { min-width: 0; margin: 0 0 8px; }
.pr-kv dt { font-size: 12.5px; }
.pr-kv dd { font-size: 13px; }
.pr-ok { color: #047857; }
.pr-bad { color: #dc2626; }
</style>
